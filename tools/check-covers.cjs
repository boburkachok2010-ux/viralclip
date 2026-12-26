'use strict';
// Run as a separate process. All accounts and provider replies live in this test only.
// No production files, API credentials or external HTTP connections are used.
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {randomUUID}=require('node:crypto'),{PNG}=require('pngjs');
{let saved=null;const readDeck=()=>{const window={};require("node:vm").runInNewContext(fs.readFileSync(path.join(__dirname,"../public/assets/cover-library.js"),"utf8"),{window,localStorage:{getItem:()=>saved,setItem:(_,s)=>saved=s}});return window.VCDeck};let deck=readDeck();assert(deck.count>100);for(let cycle=0;cycle<2;cycle++){const ids=[];while(ids.length<deck.count){ids.push(...deck.pick([0,1,2]));if(ids.length===36)deck=readDeck()}assert.equal(new Set(ids).size,deck.count)}for(let n=0;n<8;n++)assert(fs.statSync(path.join(__dirname,"../public/assets/plate70-"+n+".webp")).size>1000)}
const work=fs.mkdtempSync(path.join(os.tmpdir(),'vc-poster-'));
const userFile=path.join(work,'users.json'),appDir=path.resolve(__dirname,'..');
const secret=randomUUID()+randomUUID();
Object.assign(process.env,{DATA_DIR:work,TOKEN_SECRET:secret,AI_PAUSED:'0',REGISTRATION_PAUSED:'0',ADMIN_EMAILS:'oyisonn@gmail.com',
  OPENAI_API_KEY:'sk-local-offline-test-xxxxxxxxxx',OPENAI_VIDEO_MODEL:'mock-video',OPENAI_VISION_MODEL:'mock-alt',
  OPENAI_IMAGE_MODEL:'gpt-image-1',COVER_IMAGE_PROVIDER:'openai',PADDLE_ENABLED:'0',GOOGLE_CLIENT_ID:'local-only'});
const users=[['owner','free',0],['paid','studio',100],['poor','studio',19],['basic','pro',100]].map(([id,plan,coins])=>({
  email:id==='owner'?'oyisonn@gmail.com':id+'@example.test',id,name:id,coins,plan,planExpires:new Date(Date.now()+86400000).toISOString()
}));
fs.writeFileSync(userFile,JSON.stringify(users));
const wallet=id=>JSON.parse(fs.readFileSync(userFile,'utf8')).find(u=>u.name===id);
const jpeg='data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/4gHYSUNDX1BST0ZJTEUAAQEAAAHIAAAAAAQwAABtbnRyUkdCIFhZWiAH4AABAAEAAAAAAABhY3NwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQAA9tYAAQAAAADTLQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAlkZXNjAAAA8AAAACRyWFlaAAABFAAAABRnWFlaAAABKAAAABRiWFlaAAABPAAAABR3dHB0AAABUAAAABRyVFJDAAABZAAAAChnVFJDAAABZAAAAChiVFJDAAABZAAAAChjcHJ0AAABjAAAADxtbHVjAAAAAAAAAAEAAAAMZW5VUwAAAAgAAAAcAHMAUgBHAEJYWVogAAAAAAAAb6IAADj1AAADkFhZWiAAAAAAAABimQAAt4UAABjaWFlaIAAAAAAAACSgAAAPhAAAts9YWVogAAAAAAAA9tYAAQAAAADTLXBhcmEAAAAAAAQAAAACZmYAAPKnAAANWQAAE9AAAApbAAAAAAAAAABtbHVjAAAAAAAAAAEAAAAMZW5VUwAAACAAAAAcAEcAbwBvAGcAbABlACAASQBuAGMALgAgADIAMAAxADb/2wBDAAMCAgICAgMCAgIDAwMDBAYEBAQEBAgGBgUGCQgKCgkICQkKDA8MCgsOCwkJDRENDg8QEBEQCgwSExIQEw8QEBD/2wBDAQMDAwQDBAgEBAgQCwkLEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBD/wAARCAAMAAwDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAn/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFAEBAAAAAAAAAAAAAAAAAAAAAP/EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAMAwEAAhEDEQA/AJVAA//Z';
const pic=new PNG({width:512,height:896});
for(let i=0;i<pic.data.length;i+=4){pic.data[i]=(i/4)%256;pic.data[i+3]=255}
const png=PNG.sync.write(pic).toString('base64');
const input=()=>({mode:'image',artVersion:2,quotedCost:20,requestId:randomUUID(),language:'uz',topic:'Study skills',headline:'Test headline',
  look:'cinema',video:{duration:10,frames:[.05,4.9,9.95].map(t=>({t,dataUrl:jpeg})),
    motion:{diffs:[{start:.05,t:4.9,d:.3}]},transcript:{text:'Lesson excerpt',segments:[{start:1,end:2,text:'Lesson excerpt'}]}}});
const answer={headline:'Model headline',story:'First a notebook, then a lesson.',frame:'F2',focusX:.42,focusY:.31,
  motif:'study',floor:.48,cutaways:[{id:'F1',x:.45,y:.24,floor:.59},{id:'F3',x:.75,y:.25,floor:1}],reason:'Clear contrast',lighting:'Warm key',subject:'Blue notebook',set:'Oak desk',look:'press',align:'bottom',
  timeline:[{id:'F1',observation:'A desk'},{id:'F2',observation:'A notebook'},{id:'F3',observation:'The lesson'}]};
let mode='ok',analyses=0,draws=0,listener,release,pending;
const checks=[];
const director=require('../cover-director');
{
 const media=input();
 media.video={duration:2,photo:true,frames:[0,1,2].map(t=>({t,dataUrl:jpeg}))};
 assert.equal(director.parse(media).video.photo,true);
 media.video.frames[2].t=1;
 assert.throws(()=>director.parse(media));
 media.video={duration:600,frames:[0,300,599].map(t=>({t,dataUrl:jpeg}))};
 assert.equal(director.parse(media).video.duration,600);
 assert.throws(()=>require('../video-audit').prepare(media.video));
 media.video.duration=601;assert.throws(()=>director.parse(media));
}
class AI{
 constructor(){this.chat={completions:{create:async req=>{
   analyses++;
   const [sys,msg]=req.messages;
   if(sys.content.startsWith('Compare three poster'))return {choices:[{message:{content:JSON.stringify({distinct:mode!=='similar',grounded:mode!=='offtopic'&&msg.content.filter(c=>c.type==='image_url').length===6})}}]};
   if(sys.content===director.reviewSystem){
     checks.push(req.model==='mock-video'&&msg.content.filter(c=>c.type==='image_url').length===2);
     if(mode==='review_timeout')throw Error('Test busy');
     return {choices:[{message:{content:JSON.stringify({redesigned:mode!=='plain',clean:true,relevant:true,usable:true})}}]};
   }
   if(sys.content.startsWith(director.storySystem)){
     const designs=['Margin notes','Graphite horizon','Folded light'].map((name,i)=>({name,reference:'F'+(i+1),art:'Blue notebook '+name,reason:'Pencil gesture '+i,ink:'#FFFFFF',accent:'#FFCC00',titleY:.25+i*.24}));
     return {choices:[{message:{content:JSON.stringify({...answer,designs})}}]};
   }
   if(sys.content===director.system||sys.content.startsWith(director.system)){
     const obj=JSON.parse(msg.content[0].text);
     checks.push(req.model==='mock-video'&&obj.reportLanguage==='Uzbek Latin'&&obj.transcript==='Lesson excerpt'&&
       obj.evidence.some(x=>x.type==='speech')&&obj.evidence.some(x=>x.type==='visual_change')&&msg.content.filter(x=>x.type==='image_url').length===3);
     if(mode==='pause'){pending();await new Promise(done=>release=done)}
     return {choices:[{message:{content:JSON.stringify(mode==='bad'?{...answer,frame:'F999'}:answer)}}]};
   }
   return {choices:[{message:{content:'{}'}}]};
 }}}}
}
const http=global.fetch;
global.fetch=async(url,options)=>{
 if(url.startsWith('https://oauth2.googleapis.com/tokeninfo?')){
   const id=new URL(url).searchParams.get('id_token');
   return {ok:true,json:async()=>({email:id==='owner'?'oyisonn@gmail.com':id+'@example.test',email_verified:true,sub:id+'-sub',aud:'local-only',iss:'https://accounts.google.com',name:id,exp:Math.floor(Date.now()/1000)+300})};
 }
 draws++;
 const form=options.body;
 checks.push(url==='https://api.openai.com/v1/images/edits'&&!!form.get('image')&&form.get('prompt').includes('Blue notebook')&&(form.get('prompt').includes('amber tungsten')||form.get('prompt').includes('creativeDirection')));
 if(mode==='denied')return {ok:false,status:403,json:async()=>({error:{code:'model_not_found'}})};
 if(['advanced','similar'].includes(mode))pic.data[0]=draws;
 const b64=['advanced','similar'].includes(mode)?PNG.sync.write(pic).toString('base64'):mode==='corrupt'?png.slice(0,130)+'AAAA'+png.slice(134):png;
 return {ok:true,status:200,json:async()=>({data:[{b64_json:b64}]})};
};
const express=require('express'),listen=express.application.listen;
require('dotenv').config=()=>({});
require('openai');require.cache[require.resolve('openai')].exports=AI;
express.application.listen=function(){listener=listen.call(this,0,'127.0.0.1');return listener};
async function test(){
 const html=fs.readFileSync(path.join(appDir,'public/index.html'),'utf8');
 const modes=html.split('id="vcsCoverMode">')[1].split('</select>')[0];
 assert.deepEqual(Array.from(modes.matchAll(/value="([^"]+)"/g),m=>m[1]),['frames','image','advanced']);
 assert(modes.includes('20')&&modes.includes('40'));
 for(const name of ['cover-art.js','cover-studio.js','studio-workspace.js'])new Function(fs.readFileSync(path.join(appDir,'public/assets',name),'utf8'));
 const bad=input();bad.video.frames.pop();assert.throws(()=>director.parse(bad));
 assert.throws(()=>director.parse({...input(),quotedCost:40}));
 assert.throws(()=>director.verifyImage(jpeg));
 require('../server');
 await new Promise(done=>listener.listening?done():listener.once('listening',done));
 const base='http://127.0.0.1:'+listener.address().port+'/api/';
 const post=async(route,data,token)=>{
   const response=await http(base+route,{method:'POST',headers:{'Content-Type':'application/json','X-ViralClip':'1',Cookie:token||''},body:JSON.stringify(data)});
   return {status:response.status,data:await response.json(),cookie:response.headers.get('set-cookie')?.split(';')[0]};
 };
 const current=(await (await http(base+'billing/catalog')).json()).studioCosts;
 assert.equal(current.cover,20);assert.equal(current.coverDesign,0);
 const tokens={};
 for(const u of users){
   const r=await post('auth/google',{credential:u.id});
   assert.equal(r.status,200);tokens[u.name]=r.cookie;assert(r.cookie);assert(!r.data.token);
 }
 const charge=(id,data=input())=>post('smm-cover',data,tokens[id]);
 assert.equal((await charge('poor')).status,402);assert.equal((await charge('basic')).status,403);
 assert.throws(()=>director.parse({mode:'image',topic:'old price'}));
 assert.equal(analyses,0);assert.throws(()=>director.parse({...input(),artVersion:1}));assert.throws(()=>director.normalize({...answer,cutaways:[answer.cutaways[0],answer.cutaways[0]]},{frames:[{id:'F1',t:0},{id:'F2',t:1},{id:'F3',t:2}],segments:[]},{look:'auto'}));
 let r=await post('studio/frame-cover',{topic:'Study skills',frames:[{time:0,src:jpeg,score:.9}]},tokens.poor);
 assert.equal(r.status,200);assert.equal(r.data.options.length,3);assert.equal(r.data.charged,0);assert.equal(wallet('poor').coins,19);
 const original=input();
 mode='pause';
 const waiting=new Promise(done=>pending=done);
 const first=charge('paid',original);
 await Promise.race([waiting,first.then(()=>{throw Error('Unexpected early completion')})]);
 try{assert.equal((await charge('paid',original)).status,409)}finally{release()}
 r=await first;
 assert.equal(r.status,200,JSON.stringify(r.data).slice(0,140));assert.equal(r.data.charged,20);
 assert.equal(r.data.recipe.look,'cinema');assert.equal(r.data.recipe.headline,'Test headline');
 assert.equal(r.data.recipe.time,4.9);assert(r.data.recipe.speech);
 assert.equal(wallet('paid').coins,80);assert.equal(wallet('paid').coversUsed,1);
 assert.equal((await charge('paid',original)).status,409);assert.equal(draws,1);
 mode='denied';r=await charge('paid');assert.equal(r.status,200);assert.equal(r.data.charged,0);assert(r.data.preview);assert(!r.data.image);assert.deepEqual(r.data.recipe.cutaways.map(s=>s.time),[.05,9.95]);assert.equal(r.data.recipe.floor,.48);
 mode='corrupt';r=await charge('paid');assert.equal(r.status,502);assert.equal(r.data.code,'AI_BAD_RESPONSE');
 mode='ok';r=await charge('owner');assert.equal(r.status,200);assert.equal(r.data.charged,0);
 assert.equal(wallet('paid').coins,80);assert.equal(wallet('paid').coversUsed,1);
 for(const sample of ['plain','review_timeout']){
   mode=sample;const output=await director.create(new AI(),director.parse(input()),{OPENAI_VIDEO_MODEL:'mock-video'},global.fetch,'local');
   assert(output.preview&&!output.image);assert.equal(output.reason,sample==='plain'?'ART_REJECTED':'REVIEW_UNAVAILABLE');
 }
 const adv=()=>({...input(),mode:'advanced',quotedCost:40,artVersion:5});
 assert.equal(current.advancedCover,40);
 assert.throws(()=>director.parse({...adv(),artVersion:3}));
 assert(!director.storySystem.includes('amber tungsten'));
 assert.throws(()=>director.storyPlan({...answer,designs:[]},{frames:[]},{}));
 assert.throws(()=>director.parse({...adv(),quotedCost:20}));
 mode='ok';let out=await director.create(new AI(),director.parse(adv()),process.env,global.fetch,'local');
 assert(out.preview&&!out.images);
 mode='offtopic';out=await director.create(new AI(),director.parse(adv()),process.env,global.fetch,'local');
 assert(out.preview&&!out.images&&out.reason==='ART_REJECTED');
 mode='similar';out=await director.create(new AI(),director.parse(adv()),process.env,global.fetch,'local');
 assert(out.preview&&!out.images);
 mode='advanced';r=await charge('paid',adv());
 assert.equal(r.data.charged,40,JSON.stringify(r.data).slice(0,160));
 assert.equal(wallet('paid').coins,40);
 assert.deepEqual(r.data.recipe.designs.map(d=>d.ref.time),[.05,4.9,9.95]);
 assert(!r.data.recipe.edition);
 assert.equal(new Set(r.data.recipe.designs.map(d=>d.stage)).size,3);
 const initialDraws=draws;
 const offline=await director.create(new AI(),director.parse(adv()),{...process.env,COVER_MONTAGE_ONLY:'1'},global.fetch,'local');
 assert(offline.preview&&offline.reason==='MONTAGE_ONLY');assert.equal(draws,initialDraws);
 assert.equal(new Set(r.data.images).size,3);assert.equal(new Set(r.data.recipe.designs.map(d=>d.name)).size,3);
 mode='bad';const before=draws;
 await assert.rejects(director.create(new AI(),director.parse(input()),process.env,global.fetch,'local'),e=>e.code==='AI_OUTPUT');
 assert.equal(draws,before);
 assert(checks.length>=9&&checks.every(Boolean));
 console.log('PASS: three modes, 40 coins, video and speech, 3-layer poster recipe, 20 coins once, admin and free design, duplicate, access and corrupted PNG');
}
test().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>{
 if(release)release();if(listener){listener.close();listener.closeAllConnections?.()}
 fs.rmSync(work,{recursive:true,force:true});
});
