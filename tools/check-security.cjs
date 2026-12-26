'use strict';
// Local integration tests. No live services, credentials or customer records.
const assert=require('node:assert/strict');
const fs=require('node:fs'), path=require('node:path'),os=require('node:os');
const crypto=require('node:crypto');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'viralclip-security-'));
const express=require('express'),listen=express.application.listen;
const localFetch=global.fetch;
const secret=()=>crypto.randomBytes(40).toString('hex');
const key=secret();
Object.assign(process.env,{DATA_DIR:dir,OPENAI_API_KEY:'',NODE_ENV:'production',RENDER:'true',
  RENDER_EXTERNAL_URL:'https://example.test',TOKEN_SECRET:secret(),GOOGLE_CLIENT_ID:'local-only',
  ADMIN_EMAILS:'oyisonn@gmail.com',PADDLE_WEBHOOK_SECRET:key,PADDLE_ENV:'sandbox',
  PADDLE_API_KEY:'mock',PADDLE_ENABLED:'1',PADDLE_CLIENT_TOKEN:'test_local',
  REGISTRATION_PAUSED:'0',AI_PAUSED:'0',MAX_ACTIVE_AI:'2',LIMIT_TRANSCRIBE_PER_HOUR:'20',LIMIT_ANALYZE_PER_HOUR:'20',LIMIT_ANALYZE_PER_DAY:'60'});
require('dotenv').config=()=>({});
let server;
express.application.listen=function(){server=listen.call(this,0,'127.0.0.1');return server;};
global.fetch=async (url,opts)=>{
  assert.equal(new URL(url).origin,'https://oauth2.googleapis.com');
  assert.equal(opts.redirect,'error');
  return {ok:true,json:async()=>({aud:'local-only',iss:'https://accounts.google.com',exp:Math.floor(Date.now()/1000)+300,
    sub:'local-sub',email_verified:!url.includes('not-verified'),email:url.includes('wrong-user')?'another@example.test':'Oyisonn@gmail.com',name:'bobur'})};
};
async function run(){
  require('../server');
  if(!server.listening)await new Promise(ok=>server.once('listening',ok));
  const base='http://127.0.0.1:'+server.address().port;
  const origin=base.replace('http:','https:');
  const get=(url,cookie='')=>localFetch(base+url,{headers:{cookie}});
  const post=(url,body={},cookie='',headers={})=>localFetch(base+'/api/'+url,{
    method:'POST',headers:{origin,'X-ViralClip':'1',cookie,...(body instanceof FormData?{}:{'content-type':'application/json'}),...headers},
    body:body instanceof FormData||typeof body==='string'?body:JSON.stringify(body)});
  const html=await get('/'),csp=html.headers.get('content-security-policy');
  assert.equal(html.status,200);
  assert(csp.includes("frame-ancestors 'none'")&&csp.includes("script-src-attr 'none'"));
  assert(!csp.match(/script-src [^;]*(?:unsafe-inline|unsafe-eval)/));
  const source=await html.text();
  for(const [,attrs,script] of source.replace(/\r\n?/g,'\n').matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)){
    if(!attrs.includes('src=')&&script.trim()){
      assert(csp.includes('sha256-'+crypto.createHash('sha256').update(script).digest('base64')));
      new Function(script);
    }
  }
  for(const name of fs.readdirSync(path.join(__dirname,'../public/assets'))){
    const response=await get('/assets/'+name);
    assert.equal(response.status,200,name);
    await response.arrayBuffer();
  }
  const health=await get('/api/health');
  assert.equal((await health.json()).version,'7.1.1');
  assert(health.headers.get('cache-control').includes('no-store'));
  assert(health.headers.get('strict-transport-security'));
  assert.equal(health.headers.get('x-powered-by'),null);
  assert.equal((await post('waitlist',{},'',{origin:'https://other.example.test'})).status,403);
  assert.equal((await post('waitlist',{},'',{'x-viralclip':''})).status,403);
  assert.equal((await post('waitlist',{email:'a'.repeat(17000)})).status,413);
  assert.equal((await post('waitlist','{')).status,400);
  for(const feature of ['transcribe','advise','account-audit','script-generate','smm-plan','smm-cover','studio/frame-cover','billing/checkout','billing/portal']){
    assert.equal((await post(feature)).status,401,feature);
  }
  const account={email:'person@example.test',password:secret()};
  process.env.REGISTRATION_PAUSED='1';
  assert.equal((await post('auth/register',account)).status,503);
  process.env.REGISTRATION_PAUSED='0';
  const reg=await post('auth/register',account);
  assert.equal(reg.status,200);
  const sc=reg.headers.get('set-cookie');
  assert.match(sc,/^__Host-vc_session=/);assert.match(sc,/HttpOnly/);assert.match(sc,/Secure/);assert.match(sc,/SameSite=Lax/);assert(!/Domain=/i.test(sc));
  const c=sc.split(';')[0],result=await reg.json();
  assert(!result.token&&!result.user.sessions&&!result.user.hash);
  const file=path.join(dir,'users.json'),disk=fs.readFileSync(file,'utf8');
  assert(!disk.includes(account.password)&&!disk.includes(c.split('=')[1]));
  if(process.platform!=='win32')assert.equal(fs.statSync(file).mode&0o077,0);
  assert.equal((await get('/api/auth/me',c)).status,200);
  assert.equal((await get('/api/admin/users',c)).status,403);
  for(const name of ['smm-plan','smm-cover','studio/frame-cover','account-audit','script-generate','admin/grant-coins']){
    assert.equal((await post(name,{},c)).status,403,name);
  }
  // Test media handling with an in-memory PCM WAV header. Provider is disabled.
  const wav=Buffer.alloc(50);
  wav.write('RIFF');wav.write('WAVE',8);wav.write('fmt ',12);
  const form=bytes=>{const data=new FormData();data.append('file',new Blob([bytes],{type:'audio/wav'}),'clip.wav');data.append('language','auto');return data;};
  assert.equal((await post('transcribe',form(Buffer.alloc(50)),c)).status,400);
  const good=await post('transcribe',form(wav),c);
  assert.equal(good.status,503);assert.equal((await good.json()).code,'AI_KEY');
  process.env.AI_PAUSED='1';
  const paused=await post('advise',{},c);assert.equal(paused.status,503);assert.equal((await paused.json()).code,'PAUSED');
  process.env.AI_PAUSED='0';
  assert.equal((await post('auth/logout',{},c)).status,200);
  assert.equal((await get('/api/auth/me',c)).status,401);
  const login=await post('auth/login',account);
  assert.equal(login.status,200);
  const current=login.headers.get('set-cookie').split(';')[0];
  assert.notEqual(current,c);
  const records=JSON.parse(fs.readFileSync(file,'utf8'));
  records[0].sessions[0].expires=Date.now()-1;
  fs.writeFileSync(file,JSON.stringify(records));
  assert.equal((await get('/api/auth/me',current)).status,401);
  assert.equal((await post('auth/google',{credential:'wrong-user',ownerLogin:true})).status,403);
  assert.equal((await post('auth/google',{credential:'not-verified',ownerLogin:true})).status,401);
  assert(!JSON.parse(fs.readFileSync(file)).some(u=>u.email==='another@example.test'));
  const admin=await post('auth/google',{credential:'local-only',ownerLogin:true});
  assert.equal(admin.status,200);assert.equal((await admin.json()).user.isAdmin,true);
  const actor=admin.headers.get('set-cookie').split(';')[0];
  const restored=(await (await get('/api/auth/me',actor)).json()).user;
  assert.equal(restored.email,'oyisonn@gmail.com');assert.equal(restored.isAdmin,true);
  assert.equal((await get('/api/admin/users',actor)).status,200);
  assert.equal((await post('admin/grant-coins',{email:account.email,coins:1},actor)).status,200);
  const manage=(action,extra={})=>post('admin/manage',{email:account.email,action,...extra},actor);
  assert.equal((await manage('ban',{email:'oyisonn@gmail.com'})).status,403);
  const sign=await post('auth/login',account);
  assert.equal(sign.status,200);
  const session=sign.headers.get('set-cookie').split(';')[0];
  assert.equal((await post('admin/manage',{email:account.email,action:'ban'},session)).status,403);
  assert.equal((await manage('gift',{tier:'studio',days:14})).status,200);
  assert.equal((await (await get('/api/auth/me',session)).json()).user.plan,'studio');
  assert.equal((await manage('revoke')).status,200);
  assert.equal((await manage('ban')).status,200);
  assert.equal((await get('/api/auth/me',session)).status,401);
  assert.equal((await post('auth/login',account)).status,403);
  assert.equal((await manage('unban')).status,200);
  assert.equal((await get('/api/auth/me',session)).status,401);
  assert.equal((await post('auth/login',account)).status,200);
  assert.equal((await post('auth/logout',{},actor)).status,200);
  assert.equal((await get('/api/admin/users',actor)).status,403);
  const raw=JSON.stringify({event_type:'test',data:{}},null,2);
  const ts=Math.floor(Date.now()/1000),mac=crypto.createHmac('sha256',key).update(ts+':'+raw).digest('hex');
  const hook=sig=>localFetch(base+'/api/billing/paddle/webhook',{method:'POST',
    headers:{'Content-Type':'application/json','Paddle-Signature':sig},body:raw});
  assert.equal((await hook('')).status,401);
  assert.equal((await hook('ts='+ts+';h1='+mac)).status,200);
  const take=require('../security').limiter(2)('unit',1,60000,req=>req.id);
  const res={set(){return this},status(n){this.n=n;return this},json(){return this.n}};
  const consume=id=>take({id},res,()=>200);
  assert.equal(consume('A'),200);assert.equal(consume('A'),429);assert.equal(consume('B'),200);assert.equal(consume('C'),429);
  console.log('PASS: 7.1 security, sessions, admin, request limits, media, permissions and Paddle');
}
run().catch(err=>{console.error(err);process.exitCode=1;}).finally(()=>{
  global.fetch=localFetch;express.application.listen=listen;
  server?.close();server?.closeAllConnections();
  fs.rmSync(dir,{recursive:true,force:true});
});
