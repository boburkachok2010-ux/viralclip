'use strict';
const assert=require('node:assert/strict'),crypto=require('crypto');
const {createBilling,verifySignature,SANDBOX_PRODUCTS}=require('../paddle-billing');
const products={starter:{amountUsd:10,coins:100},pro:{amountUsd:16,coins:250},studio:{amountUsd:24,coins:450}};
const priceIds={starter:'pri_01ma4xewhk183dbmtvrefjytxj',pro:'pri_01ma4xmwq3v286n6pasjrdjhv9',studio:'pri_01ma4xv6aj0yyheep0wdnpnpg1'};
const env={PADDLE_ENABLED:'1',PADDLE_ENV:'sandbox',PADDLE_CLIENT_TOKEN:'test_mock_token',PADDLE_API_KEY:'mock-secret',PADDLE_WEBHOOK_SECRET:'mock-webhook-secret',PADDLE_TEST_EMAILS:'test@example.com'};
let users=[{id:'user1',email:'test@example.com',coins:10,plan:'free'},{id:'user2',email:'other@example.com',coins:10,plan:'free'}],txs={},subs={},calls=0,seq=0;
const locks=new Set();
const id=(prefix,n)=>prefix+'_'+String(n).padStart(26,'0');
const start=Date.now()-1000,end=Date.now()+30*86400000;
const customer=id('ctm',1),subId=id('sub',1);
const priceRows=Object.fromEntries(Object.keys(products).map(k=>[priceIds[k],{id:priceIds[k],status:'active',product_id:SANDBOX_PRODUCTS[k],billing_cycle:{interval:'month',frequency:1},trial_period:null,unit_price:{currency_code:'USD',amount:String(products[k].amountUsd*100)}}]));
const opt={products,readUsers:()=>structuredClone(users),writeUsers:u=>{users=structuredClone(u)},authUser:r=>users.find(u=>u.email===r.email),publicUser:u=>u,isAdmin:()=>false,featureLocks:locks,env,fetcher:async (url,o)=>{
  calls++;assert.ok(url.startsWith('https://sandbox-api.paddle.com/'));assert.equal(o.headers.Authorization,'Bearer mock-secret');
  let path=new URL(url).pathname.split('/').filter(Boolean),data;
  if(path[0]==='prices')data=priceRows[path[1]];
  if(path[0]==='transactions'){
    if(o.method==='POST'){const b=JSON.parse(o.body);assert.equal(b.items.length,1);assert.equal(b.items[0].quantity,1);assert.equal(b.collection_mode,'automatic');assert.deepEqual(b.custom_data,{viralclip:'subscription-v1'});const t=id('txn',++seq);data=txs[t]={id:t,status:'ready',...b};}
    else if(o.method==='PATCH'){data=txs[path[1]];data.status='canceled';}
    else data=txs[path[1]];
  }
  if(path[0]==='subscriptions'){
    data=subs[path[1]];
    if(path[2]==='cancel'){
      assert.equal(o.method,'POST');assert.equal(JSON.parse(o.body).effective_from,'next_billing_period');
      data={...data,scheduled_change:{action:'cancel',effective_at:new Date(end).toISOString()}};
    }
  }
  if(path[0]==='customers')data={urls:{general:{overview:'https://sandbox-customer-portal.paddle.com/session/mock'}}};
  return {ok:!!data,status:data?200:404,json:async()=>({data})};
}};
const b=createBilling(opt);
function response(){return{statusCode:200,status(n){this.statusCode=n;return this},json(x){this.body=x;return this}}}
async function checkout(email,plan){const r=response();await b.checkout({email,body:{productId:plan}},r);return r}
const period=(s,e)=>({starts_at:new Date(s).toISOString(),ends_at:new Date(e).toISOString()});
const event=(d,type='transaction.completed',time=Date.now())=>({event_type:type,occurred_at:new Date(time).toISOString(),data:d});
const paid=(txn,price,s=subId,p=period(start,end))=>({id:txn,status:'completed',collection_mode:'automatic',customer_id:customer,subscription_id:s,billing_period:p,items:[{quantity:1,price:{id:price}}]});
function webhook(e,good=true,old=false){const raw=Buffer.from(JSON.stringify(e)),ts=Math.floor(Date.now()/1000)-(old?600:0),h=crypto.createHmac('sha256',good?env.PADDLE_WEBHOOK_SECRET:'bad').update(ts+':').update(raw).digest('hex');const r=response();return b.webhook({body:raw,headers:{'paddle-signature':'ts='+ts+';h1='+h}},r).then(()=>r)}
(async()=>{
 assert(b.configured);assert.equal(b.config(null).enabled,false);assert.equal(b.config(users[0]).enabled,true);
 assert.equal((await checkout('other@example.com','starter')).statusCode,403);
 assert.equal((await checkout('test@example.com','pack50')).statusCode,400);
 assert.equal((await checkout('test@example.com','__proto__')).statusCode,400);
 assert.equal((await checkout('missing@example.com','starter')).statusCode,401);
 const c=await checkout('test@example.com','starter');assert.equal(c.statusCode,200);const txn=c.body.transactionId;
 assert.equal(users[0].coins,10);assert.equal(users[0].plan,'free');
 assert.equal((await checkout('test@example.com','starter')).body.transactionId,txn);
 subs[subId]={id:subId,status:'active',customer_id:customer,current_billing_period:period(start,end)};
 const d=paid(txn,priceIds.starter,subId,null);
 assert.equal((await webhook(event(d),false)).statusCode,401);assert.equal(users[0].coins,10);
 assert.equal((await webhook(event(d),true,true)).statusCode,401);
 const wrong=paid(txn,priceIds.pro);await webhook(event(wrong));assert.equal(users[0].coins,10);
 const unknown=paid(id('txn',999),priceIds.starter,id('sub',999));unknown.custom_data={userId:'user1'};await webhook(event(unknown));assert.equal(users[0].coins,10);
 locks.add('test@example.com');assert.equal((await webhook(event(d))).statusCode,503);locks.clear();
 assert.equal((await webhook(event(d))).statusCode,200);assert.equal(users[0].coins,110);assert.equal(users[0].plan,'starter');assert.equal(users[0].planExpires,new Date(end).toISOString());
 await webhook(event(d));assert.equal(users[0].coins,110);
 assert.equal(await b.stopRenewal(users[0],subId),new Date(end).toISOString());
 await assert.rejects(b.stopRenewal(users[0],id('sub',98)));
 assert.equal((await checkout('test@example.com','studio')).statusCode,409);
 const r=response();await b.portal({email:'test@example.com'},r);assert.equal(r.statusCode,200);assert.match(r.body.url,/paddle\.com/);
 // Simulate renewal (allowance resets to monthly grant).
 users[0].coins=20;
 const renewal=paid(id('txn',99),priceIds.starter,subId,period(end,end+30*86400000));
 await webhook(event(renewal));assert.equal(users[0].coins,100);assert.equal(users[0].planExpires,new Date(end+30*86400000).toISOString());
 await webhook(event(renewal));assert.equal(users[0].coins,100);
 await webhook(event({id:subId,status:'active',scheduled_change:{action:'cancel'}},'subscription.updated',Date.now()+10));assert.equal(users[0].plan,'starter');
 await webhook(event({id:subId,status:'past_due'},'subscription.past_due',Date.now()+20));assert.equal(users[0].planExpires,new Date(end+30*86400000).toISOString());
 await webhook(event({id:id('adj',1),transaction_id:renewal.id,status:'approved',action:'refund',type:'partial'},'adjustment.updated'));assert.equal(users[0].plan,'starter');
 await webhook(event({id:id('adj',2),transaction_id:renewal.id,status:'approved',action:'refund',type:'full'},'adjustment.updated'));assert.equal(users[0].plan,'free');assert.equal(users[0].coins,0);
 await webhook(event(renewal));assert.equal(users[0].coins,0);
 subs[subId].status='canceled';await webhook(event({id:subId,status:'canceled'},'subscription.canceled',Date.now()+100));assert.equal(users[0].plan,'free');
 const c2=await checkout('test@example.com','studio');assert.equal(c2.statusCode,200);
 const sub2=id('sub',2);subs[sub2]={id:sub2,status:'active',customer_id:customer,current_billing_period:period(start,end)};
 await webhook(event(paid(c2.body.transactionId,priceIds.studio,sub2)));assert.equal(users[0].plan,'studio');assert.equal(users[0].coins,450);
 await webhook(event({id:sub2,status:'canceled'},'subscription.canceled',Date.now()+110));assert.equal(users[0].plan,'free');
 const off=createBilling({...opt,env:{...env,PADDLE_ENABLED:'0'}});assert.equal(off.configured,false);
 const live=createBilling({...opt,env:{...env,PADDLE_ENV:'live',PADDLE_CLIENT_TOKEN:'live_mock'}});assert.equal(live.configured,false);
 priceRows[priceIds.pro].unit_price.amount='999';
 const bad=createBilling(opt);await assert.rejects(()=>bad.prices(),/PADDLE_PRICE/);
 console.log('PASS: exact sandbox prices and monthly interval, sandbox access restriction, spoofed client and bad/stale signatures rejected, only verified payment grants balance, transaction replay, renewal allowance, scheduled cancellation, past due, refund, cancellation, portal, price mismatch, live default off. Mock API calls:',calls);
})().catch(e=>{console.error(e);process.exitCode=1});
