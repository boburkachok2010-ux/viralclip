/* The original file stays in the browser. Only a bounded set of small stills is sent. */
(function(){
'use strict';
const $=id=>document.getElementById(id), val=id=>$(id).value.trim();
const el=(tag,cls)=>{let n=document.createElement(tag);n.className=cls||'';return n};
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const time=t=>Math.floor(t/60)+':'+(t%60).toFixed(1).padStart(4,'0');
const dimensions=o=>[o.videoWidth||o.naturalWidth||o.width,o.videoHeight||o.naturalHeight||o.height];
const jpg=(src,max,q)=>{
 const [w,h]=dimensions(src),k=Math.min(1,max/Math.max(w,h)),c=el('canvas');
 c.width=Math.max(1,Math.round(w*k));c.height=Math.max(1,Math.round(h*k));
 const ctx=c.getContext('2d');ctx.imageSmoothingQuality='high';ctx.drawImage(src,0,0,c.width,c.height);
 const encoded=c.toDataURL('image/jpeg',q);c.width=c.height=1;return encoded;
};
const wait=(obj,event,run,err)=>new Promise((resolve,reject)=>{
 let timer=setTimeout(fail,12000);
 function clear(){clearTimeout(timer);obj.removeEventListener(event,ok);obj.removeEventListener('error',fail)}
 function ok(){clear();resolve()}
 function fail(){clear();reject(new Error(err))}
 obj.addEventListener(event,ok);obj.addEventListener('error',fail);
 try{run()}catch{fail()}
});
async function seek(v,t,error){
 if(Math.abs(v.currentTime-t)<.004&&v.readyState>=2)return;
 await wait(v,'seeked',()=>v.currentTime=t,error);
}
function kind(file){
 if(!file)return '';
 const type=file.type.toLowerCase(),name=file.name.toLowerCase();
 if(/^image\/(jpeg|jpg|png|webp)$/.test(type))return 'photo';
 if(/^video\/(mp4|webm|quicktime|x-m4v)$/.test(type))return 'video';
 if(type==='image/svg+xml')return '';
 return /\.(jpe?g|png|webp)$/.test(name)?'photo':/\.(mp4|webm|mov|m4v)$/.test(name)?'video':'';
}
window.VCCoverMedia={check(file,t){
 if(!file||!file.size)throw Error(t('mediaEmpty'));
 if(file.size>300*1024*1024)throw Error(t('mediaSize'));
 if(!kind(file))throw Error(t('mediaType'));
 return kind(file);
}};
async function sample(file,notify,t,load,valid){
 const media=window.VCCoverMedia.check(file,t);
 const url=URL.createObjectURL(file);let v;
 try{
  if(media==='photo'){
    const img=await load(url);
    return [{time:0,score:1,src:jpg(img,512,.8),image:await load(jpg(img,2160,.96))}];
  }

  v=el('video');v.muted=true;v.preload='auto';v.playsInline=true;
  await wait(v,'loadeddata',()=>{v.src=url;v.load()},t('decodeFailure'));
  const d=v.duration;if(!Number.isFinite(d)||d<=0||!v.videoWidth)throw Error(t('decodeFailure'));if(d>600)throw Error(t('mediaLength'));
  const count=clamp(Math.ceil(d*1.5),6,32), pool=[];
  const c=el('canvas');c.width=96;c.height=96;const ctx=c.getContext('2d',{willReadFrequently:true});
  for(let i=0;i<count;i++){
   if(!valid())throw Error(t('fileChanged'));
   const stamp=d*(.22+i)/(count-.52);await seek(v,stamp,t('decodeFailure'));
   ctx.drawImage(v,0,0,96,96);
   const a=VCFrameRank.features(ctx.getImageData(0,0,96,96).data);
   pool.push({...a,time:stamp,score:VCFrameRank.quality(a.a,VCFrameWeights)});
   notify(t('frameScan')+' '+(i+1)+' / '+count);
  }
  const shots=VCFrameRank.select(pool,8);
  for(const f of shots){
   if(!valid())throw Error(t('fileChanged'));
   await seek(v,f.time,t('decodeFailure'));f.src=jpg(v,512,.8);
   f.high=jpg(v,2160,.94);
  }
  return shots;
 }finally{if(v){v.pause();v.removeAttribute('src');v.load()}URL.revokeObjectURL(url)}
}
// Estimate clutter within the actual portrait crop. Prefer a clean band for
// local layouts, or move a proposed headline if it would obscure the focal point.
function placeText(img,o){
 const [iw,ih]=dimensions(img),c=el('canvas');c.width=90;c.height=160;
 const ctx=c.getContext('2d',{willReadFrequently:true}),k=Math.max(90/iw,160/ih)*o.zoom;
 const x=clamp(45-iw*k*o.focusX,90-iw*k,0),y=clamp(72-ih*k*o.focusY,160-ih*k,0);
 ctx.drawImage(img,x,y,iw*k,ih*k);
 const rgb=ctx.getImageData(0,0,90,160).data,lum=new Float32Array(90*160);
 for(let i=0;i<lum.length;i++)lum[i]=(.2126*rgb[4*i]+.7152*rgb[4*i+1]+.0722*rgb[4*i+2])/255;
 const band=Math.min(43,16+Math.ceil(o.headline.length/16)*7+(o.brand?5:0));
 const choices=[['top',25],['center',78-band/2],['bottom',127-band]];
 const subject=y+ih*k*o.focusY;
 function cost([position,start]){
   let sum=0;
   for(let r=Math.floor(start);r<Math.floor(start)+band;r++)for(let col=8;col<82;col++){
     const a=r*90+col;sum+=Math.abs(lum[a]-lum[a-1])+Math.abs(lum[a]-lum[a-90])+.07*lum[a];
   }
   const distance=Math.abs(start+band/2-subject);
   return sum/(band*74)+(distance<band/2+7 ? .45 : 0)+(position===o.align?(o.local?-.02:-.18):0);
 }
 const ordered=choices.map(a=>[a[0],cost(a)]).sort((a,b)=>a[1]-b[1]);
 c.width=c.height=1;
 return ordered[0][0];
}
function render(canvas,img,option,wrap){
 const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
 const [iw,ih]=dimensions(img),zoom=clamp(+option.zoom||1,1,1.8);
 const ratio=Math.max(w/iw,h/ih)*zoom,dw=iw*ratio,dh=ih*ratio;
 const left=clamp(w*.5-dw*option.focusX,w-dw,0),top=clamp(h*.45-dh*option.focusY,h-dh,0);
 ctx.save();ctx.clearRect(0,0,w,h);ctx.imageSmoothingQuality='high';ctx.drawImage(img,left,top,dw,dh);
 const accent=option.accent||'#d9abff',style=option.layout,poster=style==='poster',simple=style==='quiet';
 const align=option.align||'bottom', brand=option.brand||'', headline=option.headline||'';
 const pad=poster?96:82, max=w-2*pad, weight=option.style==='minimal'?600:option.style==='bold'?800:simple?650:800;
 let lines=[],size=+option.font||100;
 const setFont=()=>{ctx.font=option.style==='cinematic'?'normal '+size+'px Georgia,serif':option.style==='bold'?'700 '+size+'px "VC Poster",sans-serif':weight+' '+size+'px "Manrope VC","VC Inter",sans-serif';ctx.letterSpacing=(-.032*size)+'px'};
 for(;size>36;size-=2){setFont();lines=wrap(ctx,headline,max-14);if(lines.length<=4&&lines.length*size*1.12<505)break}
 setFont();lines=wrap(ctx,headline,max-14);
 const lineH=size*1.11,brandH=brand?60:0,total=lines.length*lineH+brandH+32;
 const y=align==='top'?300:align==='center'?h*.49-total/2:1530-total;
 if(headline||brand){
  const grad=ctx.createLinearGradient(0,y-340,0,y+total+310);
  for(const [stop,alpha] of [[0,0],[.2,.26],[.38,.66],[.65,.72],[.82,.5],[1,align==='bottom'?.35:0]])grad.addColorStop(stop,'rgba(7,5,12,'+alpha+')');
  ctx.fillStyle=grad;ctx.fillRect(0,0,w,h);
  const kind=option.style;
  if(kind==='cinematic'){
    ctx.fillStyle='#080706';ctx.fillRect(0,0,w,142);ctx.fillRect(0,h-142,w,142);
    const flare=ctx.createRadialGradient(0,450,5,0,450,900);flare.addColorStop(0,'#fa932d88');flare.addColorStop(1,'#f8711000');
    ctx.fillStyle=flare;ctx.fillRect(0,142,w,h-284);
  }else if(kind==='minimal'){
    ctx.fillStyle='#111317e8';ctx.fillRect(55,y-42,w-110,total+96);
    ctx.strokeStyle='#fff9';ctx.lineWidth=3;ctx.strokeRect(43,50,w-86,h-100);
  }else if(kind==='bold'){
    ctx.save();ctx.translate(w/2,y+total/2);ctx.rotate(-.055);
    ctx.fillStyle=accent;ctx.fillRect(-630,-total/2-58,1260,total+116);
    ctx.fillStyle='#0c0b10';ctx.fillRect(-630,-total/2-34,1260,total+68);ctx.restore();
  }else if(kind==='product'){
    ctx.save();ctx.shadowBlur=44;ctx.shadowColor='#000b';ctx.fillStyle='#101117f5';
    ctx.beginPath();ctx.roundRect(40,y-65,w-80,total+138,65);ctx.fill();ctx.restore();
    ctx.strokeStyle=accent;ctx.lineWidth=9;ctx.beginPath();ctx.arc(w-142,y-50,64,0,7);ctx.stroke();
    ctx.save();ctx.clip();ctx.drawImage(img,Math.max(0,Math.min(iw-Math.min(iw,ih)*.36,iw*option.focusX-Math.min(iw,ih)*.18)),Math.max(0,Math.min(ih-Math.min(iw,ih)*.36,ih*option.focusY-Math.min(iw,ih)*.18)),Math.min(iw,ih)*.36,Math.min(iw,ih)*.36,w-206,y-114,128,128);ctx.restore();
  }
  ctx.textAlign=poster?'center':'left';ctx.textBaseline='alphabetic';let b=y;
  if(brand){
   ctx.font='650 32px "Manrope VC",sans-serif';ctx.letterSpacing='1.2px';ctx.fillStyle='#ffffff';ctx.fillText(brand,poster?w/2:pad,b+34,max);b+=brandH;
  }
  if(!simple){ctx.fillStyle=accent;ctx.fillRect(poster?w/2-51:pad,b+1,102,8)}
  b+=29;setFont();
  const rgb=[1,3,5].map(i=>parseInt(accent.slice(i,i+2),16));
  const light='rgb('+rgb.map(u=>Math.round(105+.588*u)).join(',')+')';
  ctx.shadowColor='rgba(0,0,0,.46)';ctx.shadowBlur=24;ctx.shadowOffsetY=4;
  for(let i=0;i<lines.length;i++){
   const str=lines[i];ctx.fillStyle=i===lines.length-1&&!simple&&lines.length>1?light:'#fff';
   ctx.fillText(str,poster?w/2:pad,b+size*.84+i*lineH,max);
  }
 }
 ctx.restore();
}
window.VCCoverKit=function({art,state,t,wrap,api,loadImage,drawCover,updateButtons,setStatus,B}){
 let version=0,shots=[],options=[],active=-1,serial=0,previewUrl='',lockedHeadline='',lastAuto='';
 const status=(s,err=false)=>setStatus('vcsCoverStatus',s,err);
 const file=$('vcsCoverFile'),mode=$('vcsCoverMode'),picker=$('vcChoice'),switches=$('vcFrames'),controls=$('vcFraming'),video=$('vcScrub');
 function clear(){
   art.clear();version++;serial++;active=-1;shots=[];options=[];state.image=null;state.reference=null;
   $('vcsCoverCanvas').hidden=true;$('vcsCoverEmpty').hidden=false;$('vcsCoverDownload').disabled=true;
   picker.hidden=true;controls.hidden=true;$('vcWhy').hidden=true;$('vcPickTime').hidden=true;
   picker.replaceChildren();switches.replaceChildren();status('');
   if(lastAuto&&val('vcsCoverHeadline')===lastAuto)$('vcsCoverHeadline').value='';
   lastAuto='';lockedHeadline='';
 }
 function unload(){
   video.pause();video.removeAttribute('src');video.load();if(previewUrl)URL.revokeObjectURL(previewUrl);previewUrl='';
   $('vcScrubWrap').hidden=true;
 }
 function resetAccount(){
  clear();unload();art.reset();file.value='';$('vcsCoverForm').reset();$('smmForm').reset();modeUI();
 }
 function modeUI(){
   const frame=mode.value==='frames';file.required=true;
   file.accept='image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp,video/mp4,video/webm,video/quicktime,video/x-m4v,.mp4,.webm,.mov,.m4v';
   $('vcFreeStyle').hidden=!frame;$('vcArtStyle').hidden=frame||mode.value==='advanced';
   $('vcDirection').hidden=frame||mode.value==='advanced';$('vcSpeechOption').hidden=frame||kind(file.files[0])==='photo'||video.duration>60.5;
   $('vcScrubWrap').hidden=!frame||!previewUrl;
   if(!frame)video.pause();
   $('vcFileNote').textContent=t(frame?'referenceNote':'artNote');
   $('vcFileLabel').textContent=t('reference');
   document.querySelector('#vcsCoverPanel [data-vcs="coverDesc"]').textContent=t(frame?'coverDesc':mode.value==='advanced'?'advancedDesc':'artDesc');
   if(!frame)art.sync();
   updateButtons();
 }
 video.addEventListener('loadedmetadata',modeUI);
 file.addEventListener('change',()=>{
  clear();unload();const f=file.files[0];
  if(kind(f)==='video'&&f.size<=300*1024*1024){previewUrl=URL.createObjectURL(f);video.src=previewUrl;video.load()}
  modeUI();
 });
 mode.addEventListener('change',()=>{
   clear();

   modeUI();
 });
 $('vcsCoverHeadline').addEventListener('input',()=>{lastAuto=''});
 function choiceLabel(i){return t(['layoutFeature','layoutPoster','layoutQuiet'][i])}
 function optionValues(){return {headline:val('vcsCoverHeadline'),brand:val('vcsCoverBrand'),align:val('vcsCoverAlign'),font:+val('vcsCoverFont'),accent:val('vcsCoverAccent'),focusX:+val('vcFocusX')/100,focusY:+val('vcFocusY')/100,zoom:+val('vcZoom')/100}}
 function draw(){
  if(active<0||!options[active]||!state.image)return false;
  const o=options[active];Object.assign(o,optionValues());render($('vcsCoverCanvas'),state.image,o,wrap);
  const mini=picker.children[active]?.querySelector('canvas');
  if(mini)mini.getContext('2d').drawImage($('vcsCoverCanvas'),0,0,mini.width,mini.height);
  return true;
 }
 $('vcsCoverStyle').addEventListener('change',()=>{
   const style=val('vcsCoverStyle');
   options.forEach((o,i)=>{
     o.style=style;
     const mini=picker.children[i]?.querySelector('canvas');
     if(mini&&shots[Number(o.frame.slice(1))-1]?.image){const c=el('canvas');c.width=1080;c.height=1920;render(c,shots[Number(o.frame.slice(1))-1].image,o,wrap);mini.getContext('2d').drawImage(c,0,0,mini.width,mini.height)}
   });
   draw();
 });
 function sync(){
   modeUI();
   [...picker.children].forEach((b,i)=>b.querySelector('span').textContent=choiceLabel(i));
   if(active>=0)$('vcWhy').textContent=options[active]?.why||t('localReason');
 }
 async function select(i,j,manual=false){
   const token=++serial,o=options[i],shot=shots[j];
   if(!o||!shot)return;
   try{
    const im=shot.image||await loadImage(shot.high);
    if(token!==serial)return;
    active=i;state.image=im;state.reference=null;
    if(manual){o.focusX=.5;o.focusY=.5;o.zoom=1;o.why=t('manualChoice')}
    o.frame='F'+(j+1);
    $('vcsCoverHeadline').value=o.headline;lastAuto=lockedHeadline?'':o.headline;
    $('vcsCoverAlign').value=o.align;$('vcsCoverFont').value=o.font;$('vcsCoverAccent').value=o.accent;
    $('vcFocusX').value=Math.round(o.focusX*100);$('vcFocusY').value=Math.round(o.focusY*100);$('vcZoom').value=Math.round(o.zoom*100);
    $('vcWhy').textContent=o.why||t('localReason');$('vcWhy').hidden=false;
    [...picker.children].forEach((b,k)=>b.setAttribute('aria-pressed',String(k===i)));
    [...switches.children].forEach((b,k)=>b.setAttribute('aria-pressed',String(k===j)));
    $('vcsCoverCanvas').hidden=false;$('vcsCoverEmpty').hidden=true;$('vcsCoverDownload').disabled=false;
    controls.hidden=picker.hidden=false;$('vcPickTime').hidden=!previewUrl;
    draw();
   }catch(e){status(t('decodeFailure'),true)}
 }
 function addThumb(shot,j){
  const b=el('button','vc-frame'),im=el('img'),label=el('span');b.type='button';im.src=shot.src;im.alt='';label.textContent=time(shot.time);b.append(im,label);
  b.onclick=()=>select(active,j,true);switches.appendChild(b);
 }
 $('vcPickTime').addEventListener('click',()=>{
  if(video.readyState<2||active<0)return;
  video.pause();
  const shot={time:video.currentTime,src:jpg(video,360,.76),high:jpg(video,2160,.95)};
  const used=new Set(options.map(o=>Number(o.frame.slice(1))-1));
  let idx=shots.findIndex((s,i)=>s.manual&&!used.has(i));
  if(idx<0)idx=shots.length;
  shot.manual=true;shots[idx]=shot;switches.replaceChildren();shots.forEach(addThumb);select(active,idx,true);
 });
 for(const id of ['vcFocusX','vcFocusY','vcZoom'])$(id).addEventListener('input',drawCover);
 async function generate(owner){
  const current=version,f=file.files[0],valid=()=>version===current&&owner===B.user()?.email;
  const input={topic:val('vcsCoverTopic'),headline:val('vcsCoverHeadline'),brand:val('vcsCoverBrand'),audience:val('vcAudience'),purpose:val('vcPurpose'),style:val('vcsCoverStyle'),language:B.lang()};
  if(input.headline===lastAuto)input.headline='';
  const samples=await sample(f,status,t,loadImage,valid);if(!valid())return;status(t('sceneCheck'));
  const data=await api('/api/studio/frame-cover',{...input,frames:samples.map(({time,score,src})=>({time,score,src}))},owner);
  if(!valid())return;
  if(data.options?.length!==3)throw new Error(t('incomplete'));
  if(document.fonts)await Promise.allSettled([document.fonts.load('800 98px "Manrope VC"'),document.fonts.load('650 98px "Manrope VC"')]);
  if(!valid())return;
  const drafts=[];
  for(const [i,opt] of data.options.entries()){
    const n=Number(opt.frame.slice(1))-1,shot=samples[n];if(!shot)throw new Error(t('incomplete'));
    if(!shot.image)shot.image=await loadImage(shot.high);
    const o={...opt,style:input.style,zoom:input.style==='product'&&i===0?1.08:1,brand:input.brand,font:input.style==='bold'?118:input.style==='minimal'?82:[104,98,88][i],accent:val('vcsCoverAccent')};
    o.align=placeText(shot.image,o);
    const c=el('canvas');c.width=1080;c.height=1920;render(c,shot.image,o,wrap);
    const btn=el('button','vc-candidate');btn.type='button';const preview=el('canvas');preview.width=144;preview.height=256;preview.getContext('2d').drawImage(c,0,0,144,256);c.width=c.height=1;const label=el('span');label.textContent=choiceLabel(i);btn.append(preview,label);btn.onclick=()=>select(i,Number(options[i].frame.slice(1))-1);drafts.push({o,btn});
  }
  if(!valid())return;shots=samples;options=drafts.map(d=>d.o);lockedHeadline=input.headline;
  switches.replaceChildren();shots.forEach(addThumb);picker.replaceChildren(...drafts.map(d=>d.btn));
  await select(0,Number(options[0].frame.slice(1))-1);
  if(!valid()||active<0)return;
  status(t(data.assisted?'frameReady':'localMode'));
  if(innerWidth<=900)$('vcsCoverCanvas').scrollIntoView({block:'center'});
 }
 modeUI();return {draw,generate,resetAccount,sync,clear,detach(){clear();unload();file.value=''}};
};
})();
