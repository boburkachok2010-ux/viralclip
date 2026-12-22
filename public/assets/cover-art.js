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
// Each design is drawn from the original pixels. No screenshot of the editor,
// no remote fonts or stock imagery. Geometry uses the final 1080x1920 grid.
const families={
 signal:['#dc2323','#ffe4d8','#ffd951'],press:['#fc6935','#f4ebd7','#ff5622'],
 cinema:['#432317','#fff0d6','#ffc849'],collage:['#ffce25','#fff4da','#ffdb33'],
 voltage:['#c8f936','#f9ffe0','#cefe2d'],cobalt:['#134ae7','#edf6ff','#6cefff'],atelier:['#364a3c','#f8eddb','#eac393']
};
const directions={
 cinema:['cinema','press','signal'],signal:['signal','collage','cinema'],press:['press','cobalt','cinema'],
 voltage:['voltage','collage','cinema'],cobalt:['cobalt','press','cinema'],atelier:['atelier','signal','collage'],collage:['collage','signal','cinema']
};
let grain;
function noise(){
 if(grain)return grain;
 grain=document.createElement('canvas');grain.width=grain.height=192;
 const ctx=grain.getContext('2d'),buf=ctx.createImageData(192,192);
 let seed=751;
 for(let i=0;i<buf.data.length;i+=4){
   seed=(Math.imul(1664525,seed)+1013904223)>>>0;
   const b=seed>>>24;buf.data[i]=buf.data[i+1]=buf.data[i+2]=b;buf.data[i+3]=255;
 }
 ctx.putImageData(buf,0,0);return grain;
}
function storyCanvas(canvas,assets,d,settings,recipe){
 const c=canvas.getContext('2d');
 c.save();c.scale(canvas.width/1080,canvas.height/1920);c.imageSmoothingQuality='high';
 const crop=(shot,w,h,z,pan)=>{
   const im=shot.im,iw=im.naturalWidth||im.width,ih=im.naturalHeight||im.height,limit=ih*(shot.floor||1);
   const scale=Math.max(w/iw,h/limit)*z,sw=w/scale,sh=h/scale;
   c.drawImage(im,clamp(iw*shot.x-sw/2,0,Math.max(0,iw-sw)),clamp(ih*(shot.y+pan)-sh/2,0,Math.max(0,limit-sh)),sw,sh,0,0,w,h);
 };
 crop(assets.main,1080,1920,settings.zoom,settings.pan);
 const accent=settings.accent||d.accent;
 if(d.inset){
   const {slot,x,y,w,h,angle}=d.inset;
   c.save();c.translate(x*1080,y*1920);c.rotate(angle*Math.PI/180);c.translate(-540*w,-960*h);
   c.shadowColor='#0009';c.shadowBlur=30;c.shadowOffsetY=14;c.fillStyle=accent;c.fillRect(-6,-6,w*1080+12,h*1920+12);
   c.shadowColor='transparent';crop(assets.details[slot],1080*w,1920*h,1,0);c.restore();
 }
 const text=(settings.title||recipe.headline).trim(),title=d.caps?text.toUpperCase():text;
 const y=recipe.placed?({top:.225,center:.5,bottom:.755}[settings.align]||d.titleY):d.titleY;
 const width=1080*d.width;
 const face=d.font==='serif'?'Georgia,serif':d.font==='condensed'?'"VC Poster","Manrope VC",sans-serif':'"Manrope VC",sans-serif';
 let size=clamp(d.size*settings.size/128,48,224),lines;
 for(;;){
   c.font=(d.italic?'italic ':'')+(d.font==='serif'?600:700)+' '+size+'px '+face;
   c.letterSpacing=d.tracking*size/140+'px';lines=balance(c,title,width);
   if(size<=30||lines.length*size*1.07<=480&&lines.every(l=>c.measureText(l).width<=width))break;
   size-=3;
 }
 const step=Math.min(480/Math.max(1,lines.length),size*1.07),bh=step*lines.length;
 const x=d.justify==='left'?-width/2:d.justify==='right'?width/2:0;
 c.translate(d.titleX*1080,y*1920);c.rotate(d.angle*Math.PI/180);
 const dark=colour(d.ink).ink==='#fff';
 const fade=c.createLinearGradient(0,-bh/2-210,0,bh/2+155);
 for(const [stop,alpha] of [[0,0],[.28,.77],[.78,.77],[1,0]])fade.addColorStop(stop,'rgba('+(dark?'255,255,255':'5,5,9')+','+alpha+')');
 c.fillStyle=fade;c.fillRect(-1350,-bh/2-210,2700,bh+365);
 c.textAlign=d.justify;c.textBaseline='middle';c.shadowBlur=12;c.shadowColor=dark?'#fff6':'#0009';
 lines.forEach((line,i)=>{
   c.fillStyle=i===lines.length-1&&lines.length>1?(dark?(colour(accent).ink==='#fff'?accent:d.ink):colour(accent).bright):d.ink;
   c.fillText(line,x,(i-(lines.length-1)/2)*step,width);
 });
 if(settings.brand){
   c.font='700 34px "Manrope VC", sans-serif';c.letterSpacing='1px';c.fillStyle=d.ink;
   c.fillText(settings.brand,x,-bh/2-42,width);
 }
 c.restore();
}

function render(canvas,assets,recipe,style,settings){
 const ctx=canvas.getContext('2d'),{main,details}=assets;
 const [field,paper,defaultAccent]=families[style],dark='#111012';
 const press=style==='press',zine=press||style==='collage',fine=style==='atelier',film=fine||style==='cinema';
 const neon=style==='voltage',blue=style==='cobalt';
 const a=settings.accent||defaultAccent, {ink,bright}=colour(a);
 const title=(settings.title||recipe.headline).trim().toUpperCase(),brand=settings.brand;
 const top=settings.align==='top',middle=settings.align==='center';
 const titleY=top?479:middle?955:1304, heroY=top?1085:middle?497:626;
 const S=(x,y,angle,fn)=>{ctx.save();ctx.translate(x,y);ctx.rotate(angle);fn();ctx.restore()};
 const box=(x,y,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(x,y,w,h)};
 const path=(points,c,width=0)=>{
  ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
  if(width){ctx.lineWidth=width;ctx.strokeStyle=c;ctx.lineJoin='round';ctx.lineCap='round';ctx.stroke()}
  else{ctx.closePath();ctx.fillStyle=c;ctx.fill()}
 };
 const disk=(x,y,r,c)=>{ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=c;ctx.fill()};
 const font=size=>fine?'normal '+size+'px Georgia,serif':'700 '+size+'px "VC Poster","Manrope VC",sans-serif';
 const glow=(x,y,r,color)=>{const g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00');box(x-r,y-r,2*r,2*r,g)};
 const fade=(y,h,c1,c2)=>{const g=ctx.createLinearGradient(0,y,0,y+h);g.addColorStop(0,c1);g.addColorStop(1,c2);box(0,y,1080,h,g)};
 function photo(shot,x,y,w,h,zoom=1,mono=false){
   const {im}=shot,iw=im.naturalWidth||im.width,ih=im.naturalHeight||im.height;
   const usable=ih*clamp(shot.floor??1,.08,1);
   const scale=Math.max(w/iw,h/usable)*zoom*(shot===main?(settings.zoom||1):1),sw=w/scale,sh=h/scale;
   const sx=clamp(iw*shot.x-sw*.5,0,Math.max(0,iw-sw)),sy=clamp(ih*shot.y-sh*.435,0,Math.max(0,usable-sh));
   ctx.save();
   if(mono)ctx.filter='grayscale(100%) contrast(113%)';
   ctx.drawImage(im,sx,sy,sw,sh,x,y,w,h);ctx.restore();
 }
 function print(shot,x,y,w,h,angle,mono,tape=true){
   S(x,y,angle,()=>{
    ctx.shadowBlur=38;ctx.shadowColor='#0009';ctx.shadowOffsetY=19;
    box(-w/2-13,-h/2-13,w+26,h+42,'#fffaed');ctx.shadowColor='transparent';
    photo(shot,-w/2,-h/2,w,h,1.045,mono);
    if(tape)S(0,-h/2-6,-.075,()=>{box(-w*.25,-22,w*.5,44,press?'#ff6329df':'#efdcacdb');box(-w*.25,16,w*.5,2,'#fff6')});
   });
 }
 function torn(y,col,down){
  const p=[[0,down?1920:0]];
  for(let x=0;x<1100;x+=5)p.push([x,y+32*Math.sin(x/168)+8*Math.sin(x/14)+6*Math.sin(x*91)]);
  p.push([1100,down?1920:0]);path(p,col)
 }
 function rays(x,y,c){
   S(x,y,.21,()=>{for(let i=0;i<12;i++){ctx.rotate(Math.PI/6);box(-5,0,10,67,c)}});
 }
 function motif(x,y,col){
  S(x,y,-.23,()=>{
   const line=p=>path(p,col,7);
   if(recipe.motif==='study'){
    path([[-99,-57],[94,-26],[-53,64],[-49,10]],col);
    path([[-49,10],[94,-26],[-39,26]],dark);
    line([[-72,54],[-86,71]]);line([[-107,91],[-119,99]]);
   }else if(recipe.motif==='sound'){
    for(let k=-6;k<=6;k++){const h=17+49*Math.cos(k*.76)**4;box(k*14,-h,7,h*2,col)}
   }else if(recipe.motif==='speed'){
    path([[11,-95],[-57,16],[-8,12],[-27,96],[67,-23],[7,-11]],col)
   }else if(recipe.motif==='tech'){
    path([[-54,-73],[72,0],[15,9],[49,64],[21,81],[-12,25],[-48,65]],col);
   }else if(recipe.motif==='place'){
    disk(0,-15,50,col);path([[-45,6],[45,6],[0,86]],col);disk(0,-15,22,dark);
   }else if(recipe.motif==='craft'){
    for(let k=0;k<8;k++){ctx.rotate(Math.PI*.25);disk(0,-43,23,col)}disk(0,0,17,dark);
   }else rays(0,0,col);
  })
 }
 ctx.save();ctx.scale(canvas.width/1080,canvas.height/1920);ctx.imageSmoothingQuality='high';
 ctx.textAlign='center';ctx.textBaseline='middle';box(0,0,1080,1920,film?dark:field);
 if(zine){
   // Rough ink stock, ripped photographic edge and two different contact prints.
   box(0,0,1080,1920,press?paper:dark);
   S(480,heroY,-.12,()=>{box(-670,-420,1400,920,field)});
   const hx=press?615:449;
   S(hx,heroY,press?.068:-.06,()=>{
    box(-405,-485,810,997,'#fffaf0');photo(main,-389,-469,778,937,1.04,press);
   });
   const side=press?178:902;
   print(details[0],side,heroY-156,284,346,press?-.17:.165,false);
   print(details[1],side+(press?47:-42),heroY+188,306,297,press?.084:-.092,true);
   const edge=top?730:middle?705:1055;
   torn(edge+(top?17:-17),'#fff9e9',!top);
   torn(edge,press?paper:field,!top);
   if(top||middle)torn(1530,press?paper:field,true);
   const bottomY=top||middle?1620:1666;
   S(540,bottomY,-.085,()=>{
    ctx.strokeStyle=press?'#1916173a':'#1a160c36';ctx.lineWidth=3;
    for(let i=0;i<6;i++){ctx.beginPath();ctx.ellipse(30,75+i*14,573,105,.02,0,Math.PI*2);ctx.stroke()}
   });
   if(middle){print(details[1],539,1482,689,343,-.088,false,false)}
   motif(press?851:186,top?1493:middle?1283:951,press?field:paper);
 }else if(film){
   // A still from the opening reel with a separate, analogue contact strip.
   const iy=heroY-650;
   photo(main,0,iy,1080,1490,1.01);
   fade(iy,337,dark,dark+'00');fade(iy+823,667,dark+'00',dark);
   if(top)fade(0,940,dark,dark+'00');
   if(middle)fade(558,441,dark+'00',dark);
   if(middle)box(0,999,1080,921,dark);
   ctx.globalCompositeOperation='screen';glow(1060,heroY-308,778,fine?'#d5a16577':'#ff722276');
   glow(31,heroY+272,546,fine?'#4d806977':'#e544243e');ctx.globalCompositeOperation='source-over';
   const stripY=top?1638:middle?1440:1664;
   S(540,stripY,fine?0:-.064,()=>{
    box(-649,-161,1298,322,'#0d0c0d');
    for(let k=-622;k<648;k+=46){box(k,-147,26,14,paper+'ab');box(k,133,26,14,paper+'ab')}
    photo(details[0],-575,-115,560,230,1.01,fine);
    photo(details[1],-1,-115,576,230,1.01,fine);
    box(-575,-115,1150,230,field+'35');
   });
   if(fine){ctx.strokeStyle=paper+'a0';ctx.lineWidth=2;ctx.strokeRect(43,60,994,1800)}
 }else{
   // Oversized type as architecture, die-cut portrait and coloured depth planes.
   const ground=neon?dark:field;
   box(0,0,1080,1920,ground);
   glow(474,heroY,910,neon?'#607210bb':blue?'#68cbffbe':'#ffb152bf');
   const word=title.split(/\s+/).sort((l,r)=>r.length-l.length)[0]||'';
   S(540,heroY-370,neon?-.15:0,()=>{
    ctx.font=font(386);ctx.fillStyle=paper+'78';ctx.fillText(word,0,0,1200);
    ctx.strokeStyle=paper+'4c';ctx.lineWidth=3;ctx.strokeText(word,0,346,1200)
   });
   if(blue)for(let i=-4;i<7;i++)path([[i*180,0],[i*180+580,1920]],'#fff3',2);
   if(neon)for(let i=0;i<7;i++)path([[0,heroY+138+i*40],[1080,heroY-269+i*40]],a,13);
   const cx=neon?588:530,cy=heroY+39;
   S(cx,cy,blue?-.09:0,()=>{
    if(blue){box(-402,-437,862,940,paper);ctx.beginPath();ctx.rect(-388,-423,834,912)}
    else{disk(0,21,457,dark);disk(0,0,456,paper);ctx.beginPath();ctx.arc(0,0,443,0,Math.PI*2)}
    ctx.clip();photo(main,-446,-446,896,953,1.02,neon);
   });
   const foot=top?1593:middle?1483:1643;
   S(530,foot,-.073,()=>{box(-718,-88,1436,500,neon?a:dark)});
   print(details[0],283,foot,394,236,-.12,false,false);
   print(details[1],774,foot-20,412,245,.09,false,false);
   motif(888,heroY-226,neon?a:paper);rays(139,heroY+180,neon?paper:a);
 }
 // Headlines are fitted using real glyph bounds. No AI-rendered lettering.
 const tilt=zine?(press?-.062:-.029):neon?-.11:blue?-.04:film?0:-.035;
 S(528,titleY,tilt,()=>{
   const size=clamp(settings.size,58,136);
   ctx.font=font(140);
   let lines=balance(ctx,title,841);
   if(lines.length===1&&title.includes(' ')){
    const words=title.split(/\s+/),n=Math.max(1,Math.floor(words.length/2));
    lines=[words.slice(0,n).join(' '),words.slice(n).join(' ')];
   }
   if(lines.length>4){const w=title.split(/\s+/);lines=[];for(let i=0;i<4;i++)lines.push(w.slice(Math.floor(i*w.length/4),Math.floor((i+1)*w.length/4)).join(' '))}
   const step=Math.min(size*1.29,449/Math.max(1,lines.length));
   const block=step*lines.length;
   if(film){
    const g=ctx.createLinearGradient(0,-block/2-230,0,block/2+148);
    for(const [p,c] of [[0,0],[.34,.76],[.8,.87],[1,0]])g.addColorStop(p,'rgba(9,8,9,'+c+')');
    box(-544,-block/2-230,1100,block+378,g)
   }
   if(brand){
    ctx.font='800 32px "Manrope VC",sans-serif';
    const label=brand, w=Math.min(626,ctx.measureText(label).width+69);
    box(-w/2,-block/2-92,w,65,zine||neon?dark:paper);
    ctx.fillStyle=zine||neon?paper:dark;ctx.fillText(label,0,-block/2-58,w-46)
   }
   lines.forEach((str,i)=>{
    const last=i===lines.length-1,offset=(i-(lines.length-1)/2)*step;
    const f=step*(fine?.96:.908);
    ctx.font=font(f);
    let measure=ctx.measureText(str);
    const width=Math.min(879,measure.width);
    const hand=press&&last;
    S(zine?(i%2?23:-19):0,offset,hand?.016:0,()=>{
      const bg=last?a:dark;
      if(!film){
        const blockColor=zine?(last&&press?a:last?dark:paper):bg;
        box(-width/2-30,-step*.497,width+60,step*1.008,blockColor);
        ctx.fillStyle=zine?(last&&press?ink:last?paper:dark):last?ink:paper;
      }else{
        ctx.fillStyle=last?bright:paper;ctx.shadowColor='#000c';ctx.shadowBlur=22;ctx.shadowOffsetY=6;
      }
      const y=(measure.actualBoundingBoxAscent-measure.actualBoundingBoxDescent)/2;
      ctx.fillText(str,0,Number.isFinite(y)?y:0,879);
    });
   });
   if(film){box(-89,block/2+20,178,5,bright)}
   else if(zine){
    ctx.strokeStyle=dark;ctx.lineWidth=8;ctx.beginPath();
    ctx.moveTo(-291,block/2+52);ctx.quadraticCurveTo(0,block/2+7,258,block/2+29);ctx.stroke()
   }
 });
 ctx.globalAlpha=.062;ctx.fillStyle=ctx.createPattern(noise(),'repeat');ctx.fillRect(0,0,1080,1920);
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
 let previousFile=null,previous=[];
 let generation=0,autoHeadline='',customColour=false;
 const choices=$('vcArtChoices'),result=$('vcArtResult'),head=$('vcsCoverHeadline'),accent=$('vcsCoverAccent');
 const notify=(msg,err=false)=>setStatus('vcsCoverStatus',msg,err);
 const look=$('vcLook'),canvas=$('vcsCoverCanvas');
 head.addEventListener('input',()=>autoHeadline='');
 accent.addEventListener('input',()=>customColour=true);
 function clear(){
  generation++;state.art=null;choices.replaceChildren();choices.hidden=true;$('vcCutShots').replaceChildren();result.hidden=true;
  if(autoHeadline&&head.value===autoHeadline)head.value='';
  autoHeadline='';$('vcArtEvidence').replaceChildren();$('vcArtSummary').textContent=$('vcArtWhy').textContent=$('vcArtResultTitle').textContent='';
 }
 function sync(){
   const key=look.value,palette=palettes[key];
   $('vcLookNote').textContent=t('ink_'+key);
   document.querySelectorAll('.vc-ink i').forEach((n,i)=>n.style.background=palette[i]);
   const r=state.art;
   if(!r)return;
   const design=r.designs?.[r.active];
   const name=i=>r.designs?r.designs[i].name:t('look_'+r.styles[i]);
   if(design)$('vcArtWhy').textContent=design.reason;
   $('vcCut').parentElement.hidden=!!design;
   $('vcCutShots').hidden=!!design&&!design.inset;
   if(design?.inset)$('vcCut').value=design.inset.slot;
   $('vcArtResultTitle').textContent=name(r.active)+' · '+t('artFrame')+' '+stamp(design?.ref.time??r.time)+' · '+t(r.speech?'artAudio':'artSilent');
   choices.querySelectorAll('span').forEach((node,i)=>node.textContent=name(i));
   const note=$('vcArtNotice');
   note.textContent=r.preview&&design?t('storySample'):r.preview?t(r.previewReason==='ART_REJECTED'?'artReview':r.previewReason==='REVIEW_UNAVAILABLE'?'artCheck':'artPreview'):t('charged')+' '+r.charged+' '+t('coins');
   if(r.preview)notify(note.textContent);
   refreshShots();
 }
 look.addEventListener('change',()=>{
   if(state.art&&!state.art.designs){state.art.styles=directions[look.value==='auto'?state.art.look:look.value];choose(0)}
   sync()
 });
 function choose(i){
   const r=state.art;if(!r)return;
   r.active=i;
   if(!customColour)accent.value=r.designs?r.designs[i].accent:families[r.styles[i]][2];
   choices.querySelectorAll('button').forEach((button,j)=>button.setAttribute('aria-pressed',String(i===j)));
   draw();sync()
 }
 function draw(){
   const r=state.art;if(!r||!state.image)return;
   const settings={zoom:+value('vcPunch')/100,pan:+value('vcEye')/100,title:head.value,brand:value('vcsCoverBrand'),align:value('vcsCoverAlign'),size:Number(value('vcsCoverFont')),accent:customColour?accent.value:null};
   if(r.designs){
     const paint=(node,i)=>storyCanvas(node,{...r.assets,main:r.assets.plates[i]},r.designs[i],settings,r);
     if(!r.placed)$('vcsCoverAlign').value=r.designs[r.active].titleY<.5?'top':'bottom';
     paint(canvas,r.active);choices.querySelectorAll('canvas').forEach(paint);
     return;
   }
   const placement=style=>r.placed?settings.align:style==='press'||style==='collage'?'top':style==='cinema'||style==='atelier'?'bottom':r.align;
   $('vcsCoverAlign').value=placement(r.styles[r.active]);
   const assets=i=>({...r.assets,main:r.assets.plates?.[i]||r.assets.main});
   render(canvas,assets(r.active),r,r.styles[r.active],{...settings,align:placement(r.styles[r.active])});
   choices.querySelectorAll('canvas').forEach((node,i)=>render(node,assets(i),r,r.styles[i],{...settings,align:placement(r.styles[i])}));
 }
 $('vcsCoverAlign').addEventListener('input',()=>{if(state.art)state.art.placed=true});
 for(const field of ['vcPunch','vcEye'])$(field).addEventListener('input',draw);
 function refreshShots(){
  const r=state.art;if(!r)return;
  const index=+$('vcCut').value;
  for(const button of $('vcCutShots').children){
   const at=Number(button.dataset.at);
   button.setAttribute('aria-pressed',String(r.assets.details[index].time===at));
   button.disabled=at===r.assets.details[1-index].time;
  }
 }
 $('vcCut').onchange=refreshShots;
 function buildShots(video,file){
   const r=state.art,panel=$('vcCutShots'),serial=[0,0];panel.replaceChildren();
   for(const frame of video.frames){
     if(frame.t===r.time)continue;
     const b=document.createElement('button'),im=document.createElement('img'),label=document.createElement('span');
     b.type='button';b.className='vc-frame';b.dataset.at=frame.t;
     im.src=frame.dataUrl;im.alt='';im.loading='lazy';label.textContent=stamp(frame.t);
     b.append(im,label);panel.appendChild(b);
     b.onclick=async()=>{
       const i=+$('vcCut').value,seq=++serial[i];
       try{
         const image=await localStill(file,frame.t,frame.dataUrl,loadImage);
         if(r!==state.art||seq!==serial[i]||frame.t===r.assets.details[1-i].time)return;
         const target=r.cutaways.find(c=>c.time===frame.t)||{x:.5,y:.38,floor:1};
         r.assets.details[i]={...target,time:frame.t,im:image};draw();refreshShots();
       }catch{if(r===state.art)notify(t('decodeFailure'),true)}
     };
   }
   refreshShots();
 }
 function variants(){
   choices.replaceChildren();
   for(let i=0;i<3;i++){
     const btn=document.createElement('button'),thumb=document.createElement('canvas'),name=document.createElement('span');
     thumb.width=216;thumb.height=384;btn.type='button';btn.className='vc-candidate';
     btn.append(thumb,name);btn.onclick=()=>choose(i);choices.append(btn);
   }
   choices.hidden=false;choose(0);
 }
 async function generate(owner,mode='image',price=20){
   const id=++generation,file=$('vcsCoverFile').files[0],token=B.token();
   const valid=()=>id===generation&&B.user()?.email===owner&&token===B.token()&&file===$('vcsCoverFile').files[0];
   const title=head.value.trim(),sendTitle=title===autoHeadline?'':title;
   const brief={mode,previous:mode==='advanced'&&previousFile===file?previous:[],artVersion:mode==='advanced'?4:2,quotedCost:price,requestId:Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join(''),
     topic:value('vcsCoverTopic'),headline:sendTitle,brand:value('vcsCoverBrand'),purpose:value('vcPurpose'),audience:value('vcAudience'),
     language:B.lang(),look:mode==='advanced'?'auto':look.value,accent:customColour?accent.value:null};
   const video=await analyse(file,B.footage,t,(s)=>{if(valid())notify(s)},valid,$('vcUseSpeech').checked);
   if(!valid())return;
   notify(t(mode==='advanced'?'storyWorking':'artWork'));
   const data=await api('/api/smm-cover',{...brief,video},owner);
   if(!valid())return;
   const r=data.recipe;
   if(!r?.headline||r.cutaways?.length!==2||(mode==='advanced'?r.designs?.length!==3||(!data.preview&&data.images?.length!==3):!Object.hasOwn(directions,r.look)||(!data.preview&&!/^data:image\/png;base64,/.test(data.image))))throw Error(t('incomplete'));
   const display=sendTitle||r.headline;
   const still=async shot=>{
     const source=video.frames.find(x=>x.t===shot.time);
     if(!source)throw Error(t('incomplete'));
     return {time:shot.time,im:await localStill(file,shot.time,source.dataUrl,loadImage),x:shot.x,y:shot.y,floor:shot.floor};
   };
   const plates=r.designs?await Promise.all(r.designs.map(async(d,i)=>data.preview?still(d.ref):{im:await loadImage(data.images[i]),x:.5,y:.5,floor:1})):null;
   const main=plates?plates[0]:data.preview?await still({time:r.time,x:r.focusX,y:r.focusY,floor:r.floor}):{im:await loadImage(data.image),x:.5,y:.39,floor:1};
   const details=[];
   for(const shot of r.cutaways){if(!valid())return;details.push(await still(shot))}
   const im=main.im;
   if(document.fonts)await Promise.allSettled([document.fonts.load('700 128px "VC Poster"',display.toUpperCase()),document.fonts.load('800 48px "Manrope VC"',display+' '+brief.brand)]);
   if(!valid())return;
   state.image=im;state.art={...r,charged:data.charged,assets:{main,details,plates},active:0,styles:r.designs?.map(d=>d.name)||directions[r.look],preview:data.preview,previewReason:data.reason};
   head.value=display;autoHeadline=sendTitle?'':display;
   accent.value=r.accent;
   if(r.designs){previousFile=file;previous=r.designs.map(d=>d.name+' '+d.reason)}
   $('vcsCoverAlign').value=r.align;
   $('vcsCoverFont').value=r.look==='atelier'?112:128;
   $('vcPunch').value='100';$('vcEye').value='0';$('vcCut').value='0';
   buildShots(video,file);variants();
   $('vcsCoverEmpty').hidden=true;canvas.hidden=false;$('vcsCoverDownload').disabled=false;
   $('vcArtSummary').textContent=r.story;$('vcArtWhy').textContent=r.reason;
   const list=$('vcArtEvidence');list.replaceChildren();
   for(const item of r.timeline){
     const row=document.createElement('li'),tm=document.createElement('time');
     tm.textContent=stamp(item.t);row.append(tm,document.createTextNode(item.observation));list.append(row);
   }
   result.hidden=false;sync();
   if(!data.preview)notify(({ru:'3 постера готовы',uz:'3 ta poster tayyor',en:'3 posters ready'}[B.lang()]||t('done'))+' · '+t('charged')+' '+data.charged+' '+t('coins'));
   if(innerWidth<=900)canvas.scrollIntoView({block:'center',behavior:'smooth'});
 }
 return {draw,generate,sync,clear,reset(){customColour=false;previousFile=null;previous=[]}};
};
})();
