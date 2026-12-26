'use strict';
const crypto = require('node:crypto');
const fs = require('node:fs');
const ipaddr = require('ipaddr.js');
const express = require('express');
const minute = 60_000;
const render = process.env.RENDER === 'true' || !!process.env.RENDER_EXTERNAL_URL;
const deployed = render || process.env.NODE_ENV === 'production';
const maxJobs = Math.min(8, Math.max(1, parseInt(process.env.MAX_ACTIVE_AI,10)||3));

function clientIp(req) {
  try {
    const ip = ipaddr.process(req.ip || req.socket.remoteAddress);
    // Group the usual IPv6 privacy addresses into one /64 for rate limits.
    return ip.kind()==='ipv6' ? ip.parts.slice(0,4).join(':')+'::/64' : ip.toString();
  } catch { return 'unknown'; }
}
function limiter(cap = 18000) {
  const entries = new Map();
  let nextCleanup = 0;
  return (key, limit, windowMs, identity=clientIp) => (req,res,next) => {
    const now = Date.now(), id=key+'|'+identity(req);
    if (now >= nextCleanup) {
      for (const [k,v] of entries) if (v.until<=now) entries.delete(k);
      nextCleanup=now+minute;
    }
    let b=entries.get(id);
    if (!b || b.until<=now) {
      if (!b && entries.size>=cap) return busy(res,60);
      b={until:now+windowMs,hits:0};
      entries.set(id,b);
    }
    ++b.hits;
    res.set('X-RateLimit-Limit', String(limit));
    res.set('X-RateLimit-Remaining', String(Math.max(0,limit-b.hits)));
    if (b.hits>limit || !Number.isFinite(limit)) return busy(res,Math.ceil((b.until-now)/1000));
    return next();
  };
}
const rateLimit = limiter();
function paused(res) {
  return res.status(503).json({code:'PAUSED',error:'This feature is temporarily paused. No charge.',
    error_ru:'Функция временно приостановлена. Списаний нет.',error_uz:"Bu funksiya vaqtincha to‘xtatilgan. Tanga yechilmadi."});
}
function busy(res, seconds) {
  res.set('Retry-After',String(seconds));
  return res.status(429).json({code:'RATE_LIMIT',retryAfterSec:seconds,error:'Too many requests. Try again later.',error_ru:'Слишком много запросов. Попробуйте позже.',error_uz:"Birozdan keyin qayta urinib ko‘ring."});
}
function policy(indexFile) {
  const html=fs.readFileSync(indexFile,'utf8').replace(/\r\n?/g,'\n');
  const hashes=[];
  for (const [,attrs,source] of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    if (!/\bsrc\s*=/i.test(attrs) && source.trim())
      hashes.push("'sha256-"+crypto.createHash('sha256').update(source).digest('base64')+"'");
  }
  return [
    "default-src 'self'",
    "script-src 'self' https://accounts.google.com https://cdn.paddle.com "+hashes.join(' '),
    "script-src-attr 'none'",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://accounts.google.com",
    "img-src 'self' data: blob: https://*.cdninstagram.com https://*.fbcdn.net https://*.instagram.com https://*.googleusercontent.com https://accounts.google.com https://*.paddle.com https://*.paddle.net",
    "media-src 'self' blob: data:",
    "connect-src 'self' https://accounts.google.com https://*.paddle.com https://*.paddle.net",
    "frame-src 'self' https://accounts.google.com https://*.paddle.com https://*.paddle.net",
    "font-src 'self' data: https://fonts.gstatic.com",
    "worker-src 'self' blob:", "manifest-src 'self'", "object-src 'none'",
    "base-uri 'none'", "form-action 'self' https://*.paddle.com", "frame-ancestors 'none'"
  ].join('; ');
}
const uploadPath='/transcribe';
const large = new Map([['/advise',12],['/studio/frame-cover',4],['/smm-cover',12]]);
const ai=new Set([...large.keys(),uploadPath,'/script-generate','/account-audit','/smm-plan']);
const publicWrites=new Set(['/auth/google','/auth/register','/auth/login','/auth/logout','/waitlist']);
const extraWrites=new Set(['/admin/manage','/admin/grant-coins','/billing/portal','/billing/checkout']);
const json=limit=>express.json({limit,inflate:false,strict:true});
const small=json(16*1024), normal=json(64*1024);
const parsers=new Map([...large].map(([url,mb])=>[url,json(mb*1024*1024)]));
const active=new Set();
const releaseKey=Symbol('release');
function hold(req,res,id) {
  if(active.has(id)) {
    res.status(409).json({code:'BUSY',error:'Another task is running',error_ru:'Дождитесь завершения предыдущей задачи'});
    return false;
  }
  if(active.size>=maxJobs){busy(res,8);return false;}
  active.add(id);
  // During parsing, release on disconnect. A running job takes ownership
  // of release until its upstream operation has actually settled.
  const cleanup=()=>{if(req[releaseKey]){req[releaseKey]=null;active.delete(id);}};
  req[releaseKey]=()=>active.delete(id);
  res.once('close',cleanup);
  res.once('finish',cleanup);
  return true;
}
function ownJob(req) {
  const release=req[releaseKey];
  req[releaseKey]=null;
  return release || (()=>{});
}
function secure(req) {return deployed || req.secure;}
function install(app,indexFile,authUser,entitled,paddleWebhook) {
  const csp=policy(indexFile);
  app.disable('x-powered-by');
  app.set('trust proxy', render || process.env.TRUST_PROXY_HOPS==='1' ? 1 : false);
  app.set('query parser','simple');
  app.set('json escape',true);
  app.use((req,res,next)=>{
    res.set({
      'X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY',
      'Referrer-Policy':'strict-origin-when-cross-origin',
      'Permissions-Policy':'camera=(), microphone=(), geolocation=(), usb=()',
      'X-DNS-Prefetch-Control':'off',
      'Cross-Origin-Opener-Policy':'same-origin-allow-popups',
      'Cross-Origin-Resource-Policy':'same-origin',
      'Content-Security-Policy':csp
    });
    if(secure(req)) res.set('Strict-Transport-Security','max-age=31536000');
    return next();
  });
  app.use('/api',(req,res,next)=>{res.set('Cache-Control','private, no-store');next();});
  // Only signed server-to-server notifications bypass the browser policy.
  app.post('/api/billing/paddle/webhook',limiter(1000)('notify',240,minute),
    express.raw({type:'application/json',inflate:false,limit:'1mb'}),paddleWebhook);
  const apiBudget=rateLimit('api',180,minute);
  const accountBudget=rateLimit('jobs',45,60*minute,req=>req.jobAccount);
  app.use('/api',(req,res,next)=>{
    if(req.path==='/health'&&req.method==='GET')return next();
    return apiBudget(req,res,next);
  },(req,res,next)=>{
    // UI and API are hosted on the same origin. Never reflect Origin or
    // trust X-Forwarded-Host. The browser cannot add the write header
    // cross-origin without a successful CORS preflight.
    const origin=req.get('origin');
    const self=(secure(req)?'https':'http')+'://'+req.get('host');
    if((origin && origin!==self) || req.get('sec-fetch-site')==='cross-site')
      return res.status(403).json({code:'ORIGIN',error:'Same-origin requests only'});
    if(req.method==='GET'||req.method==='HEAD')return next();
    if(req.method!=='POST')return res.sendStatus(405);
    const url=req.path.toLowerCase().replace(/\/$/,'');
    if(!publicWrites.has(url)&&!extraWrites.has(url)&&!ai.has(url))return res.status(404).json({error:'Not found'});
    if(req.get('x-viralclip')!=='1')return res.status(403).json({code:'REFRESH',error:'Reload the site',error_ru:'Обновите страницу сайта'});
    if((ai.has(url)&&process.env.AI_PAUSED==='1')||
       (['/waitlist','/auth/register'].includes(url)&&process.env.REGISTRATION_PAUSED==='1'))return paused(res);
    if(!publicWrites.has(url)){
      const user=authUser(req);
      if(!user)return res.status(401).json({code:'AUTH',error:'Login required',error_ru:'Войдите в аккаунт'});
      if(!entitled(url,user,res))return;
      req.jobAccount=user.id;
    }
    if(!req.is(url===uploadPath?'multipart/form-data':'application/json'))
      return res.status(415).json({code:'FORMAT',error:'Unsupported content type'});
    if(!ai.has(url))return small(req,res,next);
    return accountBudget(req,res,()=>{
      if(!hold(req,res,req.jobAccount))return;
      if(url===uploadPath){
        if(Number(req.headers['content-length'])>26*1024*1024)return res.status(413).json({code:'SIZE',error:'Upload too large'});
        return next();
      }
      return (parsers.get(url)||normal)(req,res,next);
    });
  });
}
function handleError(err,req,res,next) {
  if(res.headersSent)return next(err);
  const size=err.type==='entity.too.large'||err.code==='LIMIT_FILE_SIZE';
  const input=err.name==='MulterError'||[400,413,415].includes(err.status)||err instanceof URIError;
  const status=size?413:input?(err.status===415?415:400):500;
  if(status===500)console.error('[server] Request failed');
  return res.status(status).json({code:size?'SIZE':input?'BAD_INPUT':'SERVER',
    error:size?'Upload too large':input?'Check request format':'Service unavailable',
    error_ru:size?'Слишком большой файл':input?'Проверьте формат данных':'Сервис временно недоступен'});
}
function mediaType(buf){
  if(!Buffer.isBuffer(buf)||buf.length<12)return '';
  const tag=(i,n)=>buf.toString('latin1',i,i+n);
  if(buf.length>=44&&tag(0,4)==='RIFF'&&tag(8,4)==='WAVE'&&tag(12,4)==='fmt ')return 'wav';
  if(tag(4,4)==='ftyp')return 'mp4';
  if(buf.readUInt32BE(0)===0x1a45dfa3)return 'webm';
  if(tag(0,4)==='OggS')return 'ogg';
  if(tag(0,4)==='fLaC')return 'flac';
  if(tag(0,3)==='ID3'||(buf[0]===255&&(buf[1]&224)===224&&(buf[1]&6)!==0))return 'mp3';
  return '';
}

module.exports={install,paused,handleError,ownJob,secure,rateLimit,limiter,mediaType};
