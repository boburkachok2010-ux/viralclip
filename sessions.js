'use strict';
const crypto = require('node:crypto');
const {promisify} = require('node:util');
const scrypt = promisify(crypto.scrypt);
const security=require('./security');
const hour=3600000;
const secret=(process.env.TOKEN_SECRET||process.env.JWT_SECRET||'').trim();
const otherKeys=['OPENAI_API_KEY','PADDLE_API_KEY','PADDLE_WEBHOOK_SECRET','APIFY_TOKEN','APIFY_API_TOKEN','STABILITY_API_KEY','PADDLE_CLIENT_TOKEN'];
const persistent=secret.length>=32&&!otherKeys.some(k=>String(process.env[k]||'').trim().replace(/^['"]|['"]$/g,'')===secret);
const sessionKey=persistent ? secret : crypto.randomBytes(48);
const digest=val=>crypto.createHmac('sha256',sessionKey).update(val).digest('hex');
const cookieName=req=>security.secure(req)?'__Host-vc_session':'vc_local_session';
const attributes=req=>({path:'/',secure:security.secure(req),httpOnly:true,sameSite:'lax'});
function cookieDigest(req) {
  const prefix=cookieName(req)+'=';
  const items=(req.headers.cookie||'').split(';').map(x=>x.trim()).filter(x=>x.startsWith(prefix));
  if(items.length!==1)return '';
  const id=items[0].slice(prefix.length);
  return /^[a-f0-9]{64}$/.test(id)?digest(id):'';
}
function sessions({read,update,isAdmin,isReserved,publicUser}) {
  function resolve(req) {
    const hash=cookieDigest(req);
    if(!hash)return null;
    for(const user of read()){
      const session=user.sessions?.find(s=>s.hash===hash);
      if(!session)continue;
      if(user.blocked)return null;
      if(!user.id||session.uid!==user.id||session.email!==user.email||!Number.isFinite(session.expires)||session.expires<=Date.now())return null;
      if(session.provider!==user.provider||session.sub!==(user.googleSub||null))return null;
      if(isReserved(user.email)&&(!session.admin||!isAdmin(user)))return null;
      return user;
    }
    return null;
  }
  function issue(req,res,user) {
    if(user.blocked)return res.status(403).json({error:'Account blocked',error_ru:'Доступ приостановлен. Обратись в поддержку.'});
    const admin=isAdmin(user);
    if(isReserved(user.email)&&!admin)return res.status(403).json({code:'ADMIN_GOOGLE'});
    const id=crypto.randomBytes(32).toString('hex'), now=Date.now(), ttl=admin?8*hour:7*24*hour;
    const old=cookieDigest(req);
    const saved=update(user.email,u=>{
      if(u.id!==user.id||u.googleSub!==user.googleSub||u.provider!==user.provider)throw Error('Account changed');
      const keep=(u.sessions||[]).filter(s=>s.expires>now&&s.hash!==old&&s.uid===u.id);
      u.sessions=keep.slice(admin?-1:-4);
      u.sessions.push({uid:u.id,email:u.email,hash:digest(id),provider:u.provider,sub:u.googleSub||null,admin,expires:now+ttl});
      u.lastLoginAt=new Date(now).toISOString();
    });
    if(!saved)throw Error('Account unavailable');
    res.cookie(cookieName(req),id,{...attributes(req),maxAge:ttl});
    return res.json({ok:true,user:publicUser(saved)});
  }
  function logout(req,res) {
    const hash=cookieDigest(req),user=resolve(req);
    if(user)update(user.email,u=>{u.sessions=u.sessions.filter(s=>s.hash!==hash&&s.expires>Date.now());});
    res.clearCookie(cookieName(req),attributes(req));
    return res.json({ok:true});
  }
  return {issue,resolve,logout};
}

let hashing=0;
const dummySalt=crypto.randomBytes(16).toString('hex');
async function derive(password,salt=dummySalt){
  if(hashing>=2)throw Object.assign(new Error('Busy'),{code:'HASH_BUSY'});
  ++hashing;
  try{return await scrypt(password,salt,32);}
  finally{--hashing;}
}
async function createPassword(password){
  const salt=crypto.randomBytes(16).toString('hex');
  return {salt,hash:(await derive(password,salt)).toString('hex')};
}
async function verifyPassword(password,user){
  const derived=await derive(password,user?.salt || dummySalt);
  const expected=Buffer.from(user?.hash || '','hex');
  return expected.length===derived.length&&crypto.timingSafeEqual(derived,expected)&&!!user.salt&&user.provider==='password';
}
module.exports={sessions,persistent,createPassword,verifyPassword};
