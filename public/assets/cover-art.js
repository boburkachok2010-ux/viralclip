/* AI art uses a private video element. It never changes the audit page's selected clip. */
(function(){
'use strict';
const $=id=>document.getElementById(id),value=id=>$(id).value.trim();
const palettes={
 auto:['#8a62ac','#deaef2','#faeaff'],cinema:['#30211e','#fff5e0','#ffcf44'],signal:['#211e24','#ff443a','#fffbf1'],
 press:['#252324','#efebdb','#ff692f'],voltage:['#1d2127','#929da1','#d5fc3c'],cobalt:['#071f74','#66deff','#f7ffff'],
 atelier:['#28372d','#edc791','#fffaec'],collage:['#29272c','#ffde53','#f4efe4']
};
const stamp=t=>{const n=Math.round(t*10);return Math.floor(n/600)+':'+((n%600)/10).toFixed(1).padStart(4,'0')};
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
function colour(hex){
 const c=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
 const lit=c.map(v=>v/255).map(x=>x<=.04045?x/12.92:Math.pow((x+.055)/1.055,2.4));
 const light=lit[0]*.2126+lit[1]*.7152+lit[2]*.0722;
 return {ink:light>.24?'#100f15':'#fff',bright:light>.32?hex:'rgb('+c.map(x=>Math.round(x*.55+115)).join(',')+')'};
}
// Choose line breaks for the whole title. Keep short prepositions attached to their noun.
function balance(ctx,str,maxWidth){
 const words=str.trim().split(/\s+/).filter(Boolean);
 if(!words.length)return [];
 const costs=Array(words.length+1).fill(Infinity),next=[];costs[words.length]=0;
 for(let i=words.length-1;i>=0;i--){
   let line='';
   for(let j=i;j<words.length;j++){
     line+=(line?' ':'')+words[j];
     const width=ctx.measureText(line).width;
     if(width>maxWidth&&i!==j)break;
     const w=width/maxWidth;
     const lonely=j<words.length-1&&/^(и|от|в|за|как|на|с|к|по|из|а|to|the|a|of|in|on|va|yoki)$/i.test(words[j]);
     const cost=costs[j+1]+.18+Math.pow(1-w,2)+(lonely?.65:0)+(w>1?1:0);
     if(cost<costs[i]){costs[i]=cost;next[i]=j+1}
   }
 }
 const out=[];for(let i=0;i<words.length;i=next[i])out.push(words.slice(i,next[i]).join(' '));
 return out;
}
function render(canvas,im,recipe){
 const ctx=canvas.getContext('2d'),w=1080,h=1920;
 const look=recipe.look,brand=value('vcsCoverBrand'),accent=value('vcsCoverAccent'),{bright,ink}=colour(accent);
 const align=value('vcsCoverAlign'),raw=value('vcsCoverHeadline');
 const press=look==='press',studio=look==='signal',neon=look==='voltage',fine=look==='atelier',
   collage=look==='collage',cobalt=look==='cobalt',cinema=look==='cinema',centre=cinema||fine||studio;
 const title=fine?raw:raw.toUpperCase();
 const iw=im.naturalWidth,ih=im.naturalHeight,scale=Math.max(w/iw,h/ih);
 const x=clamp(w*.5-iw*scale*(recipe.preview?recipe.focusX:.5),w-iw*scale,0);
 const y=clamp(h*(align==='top'?.59:.39)-ih*scale*(recipe.preview?recipe.focusY:.5),h-ih*scale,0);
 ctx.save();ctx.clearRect(0,0,w,h);ctx.fillStyle='#121116';ctx.fillRect(0,0,w,h);
 ctx.imageSmoothingQuality='high';ctx.drawImage(im,x,y,iw*scale,ih*scale);
 if(!title&&!brand){ctx.restore();return}
 const width=neon?800:collage?792:press?834:studio?855:898;
 const widthLimit=width*.99;
 let size=+value('vcsCoverFont')*(fine?.92:neon||press?1:1.12),lines,step;
 const font=()=>{
   ctx.font=fine?'normal '+size+'px Georgia, "Times New Roman", serif':cobalt?'800 '+size+'px "Manrope VC",sans-serif':'700 '+size+'px "VC Poster","Manrope VC",sans-serif';
   ctx.letterSpacing=(cobalt?-.045*size:fine?-.03*size:-.021*size)+'px';
 };
 do{
   font();lines=balance(ctx,title,widthLimit);
   step=Math.round(size*(fine?1.08:studio?1.16:1.07));
   if(size<=42||(lines.length<=4&&lines.length*step<=478&&lines.every(s=>ctx.measureText(s).width<width*1.14)))break;
   size-=3;
 }while(size>36);
 const brandHeight=brand?64:0;
 const block=lines.length*step+brandHeight;
 const top=align==='top'?328:align==='center'?Math.round((h-block)/2):1540-block;
 const anchor=centre?540:collage?132:neon?143:press?114:86;
 // A feathered local scrim, positioned after typesetting, leaves the opposite half clear.
 const shade=ctx.createLinearGradient(0,top-305,0,top+block+320);
 const tint=cobalt?'3,14,65':fine?'18,20,14':cinema?'24,13,8':'9,9,15';
 for(const [offset,alpha] of [[0,0],[.16,.23],[.36,.70],[.68,.76],[.84,.43],[1,0]])shade.addColorStop(offset,'rgba('+tint+','+alpha+')');
 ctx.fillStyle=shade;ctx.fillRect(0,0,w,h);
 ctx.translate(anchor,top);
 if(press)ctx.rotate(-.032);
 if(collage)ctx.rotate(-.023);
 if(neon)ctx.transform(1,0,-.096,1,0,0);
 ctx.textAlign=centre?'center':'left';ctx.textBaseline='alphabetic';
 if(brand){
   ctx.save();ctx.font='800 30px "Manrope VC",sans-serif';ctx.letterSpacing='1.6px';
   const len=Math.min(768,ctx.measureText(brand).width);
   if(fine||cinema){
     ctx.fillStyle=bright;ctx.fillRect(-len/2-69,21,48,2);ctx.fillRect(len/2+21,21,48,2);
   }else if(press||cobalt){
     ctx.fillStyle=accent;ctx.fillRect(0,1,10,37);ctx.translate(25,0);
   }
   ctx.fillStyle='#fff';ctx.shadowColor='#000a';ctx.shadowBlur=8;ctx.fillText(brand,0,32,768);ctx.restore();
 }
 ctx.translate(0,brandHeight);
 if(collage&&lines.length){
   ctx.fillStyle=accent;ctx.fillRect(-36,-11,width+72,lines.length*step+26);
   ctx.save();ctx.translate(width-57,0);ctx.rotate(.19);ctx.fillStyle='#fffcdfa8';ctx.fillRect(-87,-33,174,54);ctx.restore();
 }
 if(cobalt){ctx.fillStyle=accent;ctx.fillRect(0,step*lines.length+16,128,9)}
 if(press&&lines.length){ctx.fillStyle='#fff2dc';ctx.fillRect(-26,-7,width+52,lines.length*step+12)}
 for(let i=0;i<lines.length;i++){
   const row=lines[i],len=Math.min(width,ctx.measureText(row).width);
   const last=i===lines.length-1;
   ctx.save();ctx.translate(0,step*i);
   const metrics=ctx.measureText(row),baseline=(step+metrics.actualBoundingBoxAscent-metrics.actualBoundingBoxDescent)/2;
   let fill=(last||cinema&&i===0&&lines.length>2)?bright:'#fffaf0';
   if(studio&&last){
     ctx.rotate(-.025);ctx.fillStyle=accent;
     ctx.fillRect(-len/2-24,1,len+48,step);fill=ink;
   }else if(neon&&last){
     ctx.fillStyle=accent;ctx.fillRect(-20,3,len+40,step);fill=ink;
   }else if(press){
     fill='#151414';
     if(last){ctx.fillStyle=accent;ctx.fillRect(-26,0,len+52,step+6);fill=ink}
   }else if(collage){fill=ink}
   else {
     ctx.shadowBlur=cinema?16:12;ctx.shadowColor='rgba(0,0,0,.58)';ctx.shadowOffsetY=5;
   }
   ctx.fillStyle=fill;ctx.fillText(row,0,baseline,width);ctx.restore();
 }
 ctx.restore();
}
function metadata(video,url,message){
 return new Promise((resolve,reject)=>{
   let timer;
   const done=ok=>{clearTimeout(timer);video.onloadeddata=video.onerror=null;ok?resolve():reject(Error(message))};
   timer=setTimeout(()=>done(false),15000);
   video.onloadeddata=()=>done(true);video.onerror=()=>done(false);
   video.src=url;video.load();
 });
}
async function analyse(file,tools,t,notify,valid,useSpeech){
 if(!file?.type.startsWith('video/')||file.size>150*1024*1024)throw Error(t('artInvalid'));
 const v=document.createElement('video'),url=URL.createObjectURL(file);
 v.muted=true;v.playsInline=true;v.preload='auto';
 try{
   await metadata(v,url,t('decodeFailure'));
   const d=v.duration;
   if(!Number.isFinite(d)||d<.1||d>60.5)throw Error(t('artInvalid'));
   const frames=await tools.captureFrames(tools.pickFrameTimes(d),v,d,(i,n)=>notify(t('frameScan')+' '+i+' / '+n),valid);
   if(!valid())throw Error(t('fileChanged'));
   const motion=tools.analyzeMotion(frames,d);
   const shots=tools.selectEvidenceFrames(frames,motion);
   if(shots.length<3||shots[0].t>d*.28||shots.at(-1).t<d*.72)throw Error(t('decodeFailure'));
   const out={duration:d,motion,frames:shots.map(f=>({t:f.t,dataUrl:f.url}))};
   if(useSpeech){
     notify(t('artSpeechWork'));
     try{
       const a=await tools.extractAudioMetrics(file);
       if(valid()&&a?.available){
         out.audio={available:true,meanRms:a.meanRms,hookRms:a.hookRms,silenceRatio:a.silenceRatio,clippingRatio:a.clippingRatio,quietSpans:a.quietSpans};
         out.transcript=await tools.speech(a);
       }
     }catch{/* A silent or unsupported track still permits a visual audit. */}
   }
   return out;
 }finally{v.pause();v.removeAttribute('src');v.load();URL.revokeObjectURL(url)}
}
// A preview uses the original local still at export resolution, never a synthetic substitute.
async function localStill(file,at,backup,load){
 const v=document.createElement('video'),url=URL.createObjectURL(file);
 v.muted=true;v.playsInline=true;v.preload='auto';
 try{
   await metadata(v,url,'decode');
   if(Math.abs(v.currentTime-at)>.005)await new Promise((resolve,reject)=>{
     const timeout=setTimeout(reject,4500);
     v.onseeked=()=>{clearTimeout(timeout);resolve()};v.onerror=()=>{clearTimeout(timeout);reject()};
     v.currentTime=at;
   });
   const w=v.videoWidth,h=v.videoHeight;
   if(!w||!h||v.readyState<2)throw Error('decode');
   const ratio=Math.min(1,2160/Math.max(w,h)),c=document.createElement('canvas');
   c.width=Math.round(w*ratio);c.height=Math.round(h*ratio);
   c.getContext('2d').drawImage(v,0,0,c.width,c.height);
   return await load(c.toDataURL('image/jpeg',.96));
 }catch{return load(backup)}
 finally{v.onseeked=v.onerror=null;v.pause();v.removeAttribute('src');v.load();URL.revokeObjectURL(url)}
}
window.VCCoverArt=function({state,t,api,loadImage,setStatus,B,price}){
 let generation=0,autoHeadline='',customColour=false;
 const result=$('vcArtResult'),head=$('vcsCoverHeadline'),accent=$('vcsCoverAccent');
 const notify=(msg,err=false)=>setStatus('vcsCoverStatus',msg,err);
 const look=$('vcLook'),canvas=$('vcsCoverCanvas');
 head.addEventListener('input',()=>autoHeadline='');
 accent.addEventListener('input',()=>customColour=true);
 function clear(){
  generation++;state.art=null;result.hidden=true;
  if(autoHeadline&&head.value===autoHeadline)head.value='';
  autoHeadline='';$('vcArtEvidence').replaceChildren();$('vcArtSummary').textContent=$('vcArtWhy').textContent=$('vcArtResultTitle').textContent='';
 }
 function sync(){
   const key=look.value,palette=palettes[key];
   $('vcLookNote').textContent=t('ink_'+key);
   document.querySelectorAll('.vc-ink i').forEach((n,i)=>n.style.background=palette[i]);
   const r=state.art;
   if(!r)return;
   $('vcArtResultTitle').textContent=t('look_'+r.look)+' · '+t('artFrame')+' '+stamp(r.time)+' · '+t(r.speech?'artAudio':'artSilent');
   if(r.preview)notify(t('artPreview')+' ['+r.previewReason+']');
 }
 look.addEventListener('change',sync);
 function draw(){if(state.art&&state.image)render(canvas,state.image,state.art)}
 async function generate(owner){
   const id=++generation,file=$('vcsCoverFile').files[0],token=B.token();
   const valid=()=>id===generation&&B.user()?.email===owner&&token===B.token()&&file===$('vcsCoverFile').files[0];
   const title=head.value.trim(),sendTitle=title===autoHeadline?'':title;
   const brief={mode:'image',artVersion:1,quotedCost:price,requestId:Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join(''),
     topic:value('vcsCoverTopic'),headline:sendTitle,brand:value('vcsCoverBrand'),purpose:value('vcPurpose'),audience:value('vcAudience'),
     language:B.lang(),look:look.value,accent:customColour?accent.value:null};
   const video=await analyse(file,B.footage,t,(s)=>{if(valid())notify(s)},valid,$('vcUseSpeech').checked);
   if(!valid())return;
   notify(t('artWork'));
   const data=await api('/api/smm-cover',{...brief,video},owner);
   if(!valid())return;
   const r=data.recipe;
   if(!r?.headline||!Object.hasOwn(palettes,r.look)||typeof data.image!=='string'||!(data.preview?/^data:image\/jpeg;base64,/:/^data:image\/png;base64,/).test(data.image))throw Error(t('incomplete'));
   const display=sendTitle||r.headline;
   const im=data.preview?await localStill(file,r.time,data.image,loadImage):await loadImage(data.image);
   if(document.fonts)await Promise.allSettled([document.fonts.load('700 128px "VC Poster"',display.toUpperCase()),document.fonts.load('800 48px "Manrope VC"',display+' '+brief.brand)]);
   if(!valid())return;
   state.image=im;state.art={...r,preview:data.preview,previewReason:data.reason};
   head.value=display;autoHeadline=sendTitle?'':display;
   accent.value=r.accent;
   $('vcsCoverAlign').value=r.align;
   $('vcsCoverFont').value=r.look==='atelier'?112:128;
   draw();
   $('vcsCoverEmpty').hidden=true;canvas.hidden=false;$('vcsCoverDownload').disabled=false;
   $('vcArtSummary').textContent=r.story;$('vcArtWhy').textContent=r.reason;
   const list=$('vcArtEvidence');list.replaceChildren();
   for(const item of r.timeline){
     const row=document.createElement('li'),tm=document.createElement('time');
     tm.textContent=stamp(item.t);row.append(tm,document.createTextNode(item.observation));list.append(row);
   }
   result.hidden=false;sync();
   if(!data.preview)notify(t('done')+' · '+t('charged')+' '+data.charged+' '+t('coins'));
   if(innerWidth<=900)canvas.scrollIntoView({block:'center',behavior:'smooth'});
 }
 return {draw,generate,sync,clear,reset(){customColour=false}};
};
})();
