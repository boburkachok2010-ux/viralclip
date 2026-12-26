'use strict';
/* Paddle Billing. All entitlements come from authenticated, signed server webhooks. */
const crypto = require('crypto');
const SANDBOX_PRODUCTS = Object.freeze({starter:'pro_01ma4x9dqfj2739qq1ydbvn0xr',pro:'pro_01ma4xgg7pe0a4482x5sggr9t6',studio:'pro_01ma4xt75pfn8ka9nhzhh3yb92'});
const SANDBOX_PRICES = Object.freeze({starter:'pri_01ma4xewhk183dbmtvrefjytxj',pro:'pri_01ma4xmwq3v286n6pasjrdjhv9',studio:'pri_01ma4xv6aj0yyheep0wdnpnpg1'});
const fail = (status,code) => Object.assign(new Error(code),{status,code});
const iso = v => { const time=Date.parse(v); return Number.isFinite(time)?time:0; };
const validId = (value,prefix)=>typeof value==='string' && new RegExp('^'+prefix+'_[a-z0-9]{20,40}$','i').test(value);
function verifySignature(raw,header,secret,now=Date.now()){
  if(!Buffer.isBuffer(raw)||typeof header!=='string'||!secret)return false;
  const parts=header.split(';').map(s=>s.trim().split('='));
  const ts=parts.find(p=>p[0]==='ts')?.[1];
  if(!/^\d{1,12}$/.test(ts||'')||Math.abs(now/1000-Number(ts))>300)return false;
  const expected=crypto.createHmac('sha256',secret).update(ts+':').update(raw).digest();
  return parts.some(([key,value])=>key==='h1'&&/^[a-f0-9]{64}$/i.test(value||'')&&crypto.timingSafeEqual(expected,Buffer.from(value,'hex')));
}
function createBilling({products,readUsers,writeUsers,authUser,publicUser,isAdmin,featureLocks,env=process.env,fetcher=global.fetch}){
  // Render values may be pasted with surrounding whitespace or matching quotes.
  // Never infer live from a Sandbox token; never enable live without explicit opt-in.
  const clean=v=>String(v??'').trim().replace(/^(['"])([\s\S]*)\1$/,'$2').trim();
  const setting=key=>clean(env[key]);
  const requestedMode=setting('PADDLE_ENV').toLowerCase();
  const mode=requestedMode==='live'?'live':'sandbox';
  const token=setting('PADDLE_CLIENT_TOKEN')||setting('PADDLE_CLIENT_SIDE_TOKEN');
  const apiKey=setting('PADDLE_API_KEY');
  const secret=setting('PADDLE_WEBHOOK_SECRET');
  const base=mode==='live'?'https://api.paddle.com':'https://sandbox-api.paddle.com';
  const flag=setting('PADDLE_ENABLED').toLowerCase();
  // Keep checkout explicitly opt-in, including in Sandbox.
  const optIn=['1','true','yes','on'].includes(flag);
  const configurationIssues=[];
  if(!optIn)configurationIssues.push('PADDLE_ENABLED: set 1');
  if(requestedMode&&!['sandbox','live'].includes(requestedMode))configurationIssues.push('PADDLE_ENV: use sandbox or live');
  if(!apiKey)configurationIssues.push('PADDLE_API_KEY: missing');
  if(!secret)configurationIssues.push('PADDLE_WEBHOOK_SECRET: missing');
  if(!token)configurationIssues.push('PADDLE_CLIENT_TOKEN: missing');
  else if(!token.startsWith(mode==='sandbox'?'test_':'live_'))configurationIssues.push('PADDLE_CLIENT_TOKEN: wrong token type ('+(mode==='sandbox'?'expected test_':'expected live_')+')');
  if(mode==='live'){
    if(setting('PADDLE_DURABLE_STORAGE_CONFIRMED')!=='1')configurationIssues.push('PADDLE_DURABLE_STORAGE_CONFIRMED: required');
    if(!setting('DATA_DIR'))configurationIssues.push('DATA_DIR: required');
    const sessionSecret=setting('TOKEN_SECRET')||setting('JWT_SECRET');
    if(sessionSecret.length<32||[apiKey,secret,token,setting('OPENAI_API_KEY'),setting('APIFY_TOKEN'),setting('APIFY_API_TOKEN'),setting('STABILITY_API_KEY')].includes(sessionSecret))configurationIssues.push('TOKEN_SECRET: dedicated secret required');
    for(const k of Object.keys(products))if(!validId(setting('PADDLE_PRICE_'+k.toUpperCase()),'pri'))configurationIssues.push('PADDLE_PRICE_'+k.toUpperCase()+': invalid or missing');
  }
  const configured=configurationIssues.length===0;
  const allowTest=new Set(setting('PADDLE_TEST_EMAILS').toLowerCase().split(/[,;\s]+/).filter(Boolean));
  const allowed=u=>mode==='live'||(u&&(allowTest.has(String(u.email).toLowerCase())||isAdmin(u)));
  let priceCache=null, cachedAt=0;
  const checkoutLocks=new Set();
  async function api(path,method='GET',body){
    const resp=await fetcher(base+path,{method,redirect:'error',headers:{Authorization:'Bearer '+apiKey,'Content-Type':'application/json','Paddle-Version':'1'},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(15000)});
    const out=await resp.json().catch(()=>({}));
    if(!resp.ok){ console.warn('[paddle] API',method,resp.status,out?.error?.code||'');throw fail(502,[401,403].includes(resp.status)?'PADDLE_API_AUTH':'PADDLE_API'); }
    return out.data;
  }
  function priceValid(p,k){
    const expectedProduct=setting('PADDLE_PRODUCT_'+k.toUpperCase())||(mode==='sandbox'?SANDBOX_PRODUCTS[k]:'');
    return validId(p?.id,'pri')&&p.status==='active'&&(!expectedProduct||p.product_id===expectedProduct)&&p.billing_cycle?.interval==='month'&&Number(p.billing_cycle.frequency)===1&&!p.trial_period&&p.unit_price?.currency_code==='USD'&&Number(p.unit_price.amount)===products[k].amountUsd*100;
  }
  async function prices(){
    if(priceCache&&Date.now()-cachedAt<300000)return priceCache;
    const next={};
    for(const k of Object.keys(products)){
      const id=setting('PADDLE_PRICE_'+k.toUpperCase())||(mode==='sandbox'?SANDBOX_PRICES[k]:null);
      if(id){
        if(!validId(id,'pri'))throw fail(503,'PADDLE_PRICE');
        const p=await api('/prices/'+id);
        if(!priceValid(p,k))throw fail(503,'PADDLE_PRICE');
        next[k]=p.id;
      }else{
        const pid=setting('PADDLE_PRODUCT_'+k.toUpperCase())||SANDBOX_PRODUCTS[k];
        if(mode!=='sandbox'||!validId(pid,'pro'))throw fail(503,'PADDLE_PRICE');
        const list=await api('/prices?product_id='+encodeURIComponent(pid)+'&status=active&per_page=100');
        const matches=Array.isArray(list)?list.filter(p=>priceValid(p,k)):[];
        if(matches.length!==1)throw fail(503,'PADDLE_PRICE');
        next[k]=matches[0].id;
      }
    }
    if(new Set(Object.values(next)).size!==Object.keys(products).length)throw fail(503,'PADDLE_PRICE');
    priceCache=next;cachedAt=Date.now();return next;
  }
  function state(u){
    if(!u.paddle)u.paddle={};
    if(!u.paddle[mode])u.paddle[mode]={paid:{},refunded:{},subs:{},pending:null};
    const s=u.paddle[mode];s.paid||={};s.refunded||={};s.subs||={};return s;
  }
  function current(u){
    const s=u?.paddle?.[mode];return s?{subscriptionId:s.activeSub||null,hasCustomer:!!s.customerId,status:s.activeSub?s.subs?.[s.activeSub]?.status||'active':null,pending:!!s.pending}:null;
  }
  function findUser(users,d,kind){
    return users.find(u=>{
      const s=u.paddle?.[mode];if(!s)return false;
      return kind==='adjustment'?(Object.hasOwn(s.paid||{},d.transaction_id)||s.pending?.id===d.transaction_id):
        (d.id&&s.pending?.id===d.id)||(d.subscription_id&&Object.hasOwn(s.subs||{},d.subscription_id))||(kind==='subscription'&&Object.hasOwn(s.subs||{},d.id));
    });
  }
  // Access expires only at verified paid period end; cancellation or approved full refund revokes it.
  function clearEntitlement(u,s,subId){
    if(s.activeSub!==subId)return;
    u.plan='free';u.planExpires=null;s.activeSub=null;
  }
  async function checkout(req,res){
    const k=String(req.body?.productId||'');if(!Object.hasOwn(products,k))throw fail(400,'PADDLE_PRICE');
    if(!configured)throw fail(503,'PADDLE_NOT_READY');
    const u=authUser(req);if(!u)throw fail(401,'AUTH');
    if(!allowed(u))throw fail(403,'PADDLE_SANDBOX_ONLY');
    const email=u.email;
    if(checkoutLocks.has(email))throw fail(409,'PADDLE_BUSY');
    checkoutLocks.add(email);
    try {
      const map=await prices();
      let users=readUsers(),user=users.find(x=>x.id===u.id&&x.email===email);if(!user)throw fail(409,'AUTH');
      let s=state(user);
      for(const id of Object.keys(s.subs)){if(s.subs[id].status==='canceled')continue;const sub=await api('/subscriptions/'+id);if(sub.status!=='canceled')throw fail(409,'PADDLE_MANAGE');}
      if(s.pending){
        const tx=await api('/transactions/'+s.pending.id);
        if(['completed','paid','billed'].includes(tx.status))throw fail(409,'PADDLE_PENDING');
        if(['draft','ready'].includes(tx.status)&&s.pending.plan===k){
          return res.json({ok:true,transactionId:tx.id});
        }
        if(['draft','ready'].includes(tx.status)) {
          await api('/transactions/'+tx.id,'PATCH',{status:'canceled'});
        }
      }
      const tx=await api('/transactions','POST',{items:[{price_id:map[k],quantity:1}],collection_mode:'automatic',custom_data:{viralclip:'subscription-v1'}});
      if(!validId(tx?.id,'txn'))throw fail(502,'PADDLE_API');
      users=readUsers();user=users.find(x=>x.id===u.id&&x.email===email);if(!user)throw fail(409,'AUTH');
      s=state(user);s.pending={id:tx.id,plan:k,price:map[k],createdAt:new Date().toISOString()};writeUsers(users);
      return res.json({ok:true,transactionId:tx.id});
    }finally{checkoutLocks.delete(email);}
  }
  async function portal(req,res){
    if(!configured)throw fail(503,'PADDLE_NOT_READY');
    const u=authUser(req);if(!u)throw fail(401,'AUTH');
    if(!allowed(u))throw fail(403,'PADDLE_SANDBOX_ONLY');
    const s=u.paddle?.[mode];if(!validId(s?.customerId,'ctm'))throw fail(404,'PADDLE_NO_SUB');
    const data=await api('/customers/'+s.customerId+'/portal-sessions','POST',s.activeSub?{subscription_ids:[s.activeSub]}:{});
    const url=data?.urls?.general?.overview;
    if(typeof url!=='string'||!/^https:\/\/[^/]*\.paddle\.com\//i.test(url))throw fail(502,'PADDLE_API');
    res.json({ok:true,url});
  }
  async function applyEvent(event){
    const d=event.data||{},type=event.event_type;
    if(!['transaction.completed','subscription.updated','subscription.canceled','subscription.paused','subscription.past_due','subscription.resumed','adjustment.created','adjustment.updated'].includes(type))return;
    // Never trust client custom_data for user identity or entitlements.
    const kind=type.startsWith('transaction.')?'transaction':type.startsWith('adjustment.')?'adjustment':'subscription';
    let users=readUsers(),u=findUser(users,d,kind);
    if(!u){if(kind==='transaction'&&d.custom_data?.viralclip==='subscription-v1')throw fail(503,'PADDLE_UNLINKED');return;} // unrelated Paddle customer
    const email=u.email;
    if(featureLocks.has(String(email).toLowerCase())||checkoutLocks.has(email))throw fail(503,'PADDLE_BUSY');
    const eventAt=iso(event.occurred_at);if(!eventAt)throw fail(400,'PADDLE_EVENT');
    if(kind==='transaction'){
      if(!validId(d.id,'txn')||!validId(d.subscription_id,'sub')||!validId(d.customer_id,'ctm')||d.status!=='completed'||d.collection_mode!=='automatic')return;
      let s=state(u);
      if(Object.hasOwn(s.paid,d.id)||Object.hasOwn(s.refunded,d.id))return;
      const map=await prices();
      const rows=d.items||[];
      if(rows.length!==1||Number(rows[0].quantity)!==1)return;
      const price=rows[0].price?.id||rows[0].price_id;
      const plan=Object.keys(map).find(k=>map[k]===price);
      if(!plan)return;
      // API lookup of subscription confirms status and customer; prevents old webhook replay
      // from restoring a subscription that has since been canceled.
      const sub=await api('/subscriptions/'+d.subscription_id);
      if(sub.customer_id!==d.customer_id||sub.id!==d.subscription_id)return;
      if(!['active','past_due'].includes(sub.status)){if(['canceled','paused'].includes(sub.status))return;throw fail(503,'PADDLE_PENDING');}
      users=readUsers();u=findUser(users,d,kind);if(!u)return;
      if(featureLocks.has(String(u.email).toLowerCase())||checkoutLocks.has(u.email))throw fail(503,'PADDLE_BUSY');
      s=state(u);if(Object.hasOwn(s.paid,d.id)||Object.hasOwn(s.refunded,d.id))return;
      const initial=s.pending?.id===d.id;
      if(!initial&&!Object.hasOwn(s.subs,d.subscription_id))return;
      if(initial&&(s.pending.plan!==plan||s.pending.price!==price))return;
      if(s.customerId&&s.customerId!==d.customer_id)return;
      const period=d.billing_period||(initial?sub.current_billing_period:null);
      const starts=iso(period?.starts_at),ends=iso(period?.ends_at);
      if(!starts||ends<=starts||ends<=Date.now())return;
      const previous=s.subs[d.subscription_id];
      if(previous&&starts<=(previous.lastPaidStart||0))return;
      if(s.activeSub&&s.activeSub!==d.subscription_id)return;
      // Keep a single atomic user record: transaction marker + coins + membership.
      s.customerId=d.customer_id;
      s.activeSub=d.subscription_id;
      s.subs[d.subscription_id]={plan,status:sub.status,lastPaidStart:starts,lastPaidEnd:ends,eventAt};
      delete u.gift;
      s.paid[d.id]={total:d.details?.totals?.grand_total??null,currency:d.currency_code||null,subscriptionId:d.subscription_id,plan,start:starts,end:ends,coins:products[plan].coins};
      if(initial)s.pending=null;
      u.plan=plan;u.planExpires=new Date(ends).toISOString();
      // Monthly allowance is renewed, not stacked. Keep any pre-existing balance as
      // the first-payment additive bonus; later renewal replaces remaining allowance.
      u.coins=previous?products[plan].coins:(Number(u.coins)||0)+products[plan].coins;
      u.billingEnvironment=mode;
      writeUsers(users);return;
    }
    const s=state(u);
    if(kind==='adjustment'){
      if(d.status!=='approved'||!['refund','chargeback'].includes(d.action)||!validId(d.transaction_id,'txn'))return;
      const paid=s.paid[d.transaction_id];if(s.refunded[d.transaction_id])return;
      // Full refund or a chargeback revokes the current paid period; partial refunds
      // don't automatically change access.
      if(d.type!=='full'&&d.action!=='chargeback')return;
      s.refunded[d.transaction_id]=true;
      if(!paid){if(s.pending?.id===d.transaction_id)s.pending=null;writeUsers(users);return;}
      if(s.subs[paid.subscriptionId]?.lastPaidStart===paid.start&&s.activeSub===paid.subscriptionId){
        u.coins=Math.max(0,(Number(u.coins)||0)-paid.coins);
        clearEntitlement(u,s,paid.subscriptionId);
      }
      writeUsers(users);return;
    }
    const sub=s.subs[d.id];if(!sub||eventAt<(sub.eventAt||0))return;
    sub.eventAt=eventAt;sub.status=d.status;sub.stop=d.scheduled_change?.action==='cancel'?d.scheduled_change.effective_at:null;
    if(['canceled','paused'].includes(d.status))clearEntitlement(u,s,d.id);
    // "scheduled_change" cancellation leaves access until end; past_due does not
    // extend any entitlement. Only a paid transaction extends planExpires.
    writeUsers(users);
  }
  function wrap(handler){return async(req,res)=>{try{await handler(req,res)}catch(e){console.warn('[paddle]',e.code||'internal');res.status(e.status||500).json({error:e.code||'PADDLE_ERROR',code:e.code||'PADDLE_ERROR'});}};}
  const webhook=wrap(async(req,res)=>{
    if(!configured)return res.status(503).json({error:'PADDLE_NOT_READY'});
    if(!verifySignature(req.body,req.headers['paddle-signature'],secret))return res.status(401).json({error:'INVALID_SIGNATURE'});
    let event;try{event=JSON.parse(req.body.toString('utf8'))}catch{throw fail(400,'PADDLE_EVENT')}
    await applyEvent(event);res.json({ok:true});
  });
  async function stopRenewal(u,id){
    if(!configured||!validId(id,'sub')||id!==current(u)?.subscriptionId)throw fail(409,'PADDLE_MANAGE');
    const sub=await api('/subscriptions/'+id);
    if(!sub?.customer_id||sub.id!==id||sub.customer_id!==u.paddle[mode].customerId||sub.status!=='active')throw fail(409,'PADDLE_MANAGE');
    const result=sub.scheduled_change?sub:await api('/subscriptions/'+id+'/cancel','POST',{effective_from:'next_billing_period'});
    const change=result?.scheduled_change;
    if(result?.id!==id||change?.action!=='cancel'||!Number.isFinite(Date.parse(change.effective_at)))throw fail(409,'PADDLE_MANAGE');
    return change.effective_at;
  }
  return {stopRenewal,configured,configurationIssues,mode,token,allowed,current,config:u=>({configured,configurationIssues:[...configurationIssues],enabled:configured&&(mode==='live'||!!u&&allowed(u)),environment:mode,clientToken:configured&&allowed(u)?token:null,subscription:current(u)}),checkout:wrap(checkout),portal:wrap(portal),webhook,applyEvent,prices};
}
module.exports={createBilling,verifySignature,SANDBOX_PRODUCTS};
