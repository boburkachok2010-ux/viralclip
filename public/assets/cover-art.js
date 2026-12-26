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
const stageColours=['#ff3029','#39d6ff','#ffbf49','#ffcf14','#c82120','#ffd693'];
function storyCanvas(canvas,assets,d,s,r){
 const c=canvas.getContext('2d'),stage=d.stage,variant=d.mix||0;
 const plate=d.plate, layout=plate?.shape??-1;
 const palette=stageColours;
 const a=s.accent||plate?.ink||d.color||palette[stage],dark='#100e16',paper='#fff9ee',accent=colour(a);
 const print=stage===3||stage===4,film=stage===5,blue=stage===1;
 const top=r.placed?s.align==='top':!plate&&!d.paper?d.titleY<.5:!r.preview&&variant===0?d.titleY<.5:plate?layout%2===1:(stage===2||stage===3||variant===2);
 const middle=r.placed&&s.align==='center';
 const ty=middle?990:top?439:stage===4?1285:stage===1?1290:1340,cy=(middle?525:top?1060:731)+s.pan*730;
 const side=variant===1?-1:1, cx=plate?540+[0,0,-120,115,0,0,115,-94,0,0,0,0][layout]:540+side*([0,-48,35,66,0,-42][stage]+(variant?50:0));
 const withAt=(x,y,ang,paint)=>{c.save();c.translate(x,y);c.rotate(ang);paint();c.restore()};
 const box=(x,y,w,h,fill)=>{c.fillStyle=fill;c.fillRect(x,y,w,h)};
 const glow=(x,y,size,col)=>{const g=c.createRadialGradient(x,y,0,x,y,size);g.addColorStop(0,col);g.addColorStop(1,col.slice(0,7)+'00');box(x-size,y-size,size*2,size*2,g)};
 const shadow=(color,blur,off=0)=>{c.shadowColor=color;c.shadowBlur=blur;c.shadowOffsetY=off};
 const crop=(shot,w,h,z=1)=>{
   const im=shot.im,iw=im.width,ih=im.height,limit=ih*(shot.floor||1),scale=Math.max(w/iw,h/limit)*z;
   const sw=w/scale,sh=h/scale;
   c.drawImage(im,clamp(iw*shot.x-sw/2,0,Math.max(0,iw-sw)),clamp(ih*shot.y-sh/2,0,Math.max(0,limit-sh)),sw,sh,-w/2,-h/2,w,h);
 };
 const face=(n,f)=>f==='serif'?'italic 700 '+n+'px Georgia,serif':f==='sans'?'800 '+n+'px "Manrope VC",sans-serif':'700 '+n+'px "VC Poster","Manrope VC",sans-serif';
 const name=s.brand.trim(),str=(s.title.trim()||r.headline).toUpperCase();
 c.save();c.scale(canvas.width/1080,canvas.height/1920);c.clearRect(0,0,1080,1920);
 c.textAlign='center';c.textBaseline='middle';c.imageSmoothingQuality='high';
 // A cover starts from the customer's own frames. The stock gallery is opt-in.
 const contextual=!plate&&!d.paper;
 const source=assets.sources[r.designs.indexOf(d)];
 if(contextual){
   const photo=(shot,x,y,w,h,angle=0,zoom=1)=>withAt(x,y,angle,()=>{
     c.beginPath();c.rect(-w/2,-h/2,w,h);c.clip();crop(shot,w,h,zoom);
   });
   const hero={...source,y:clamp(source.y-s.pan*.45,0,1)};
   const art=r.preview||d.local?assets.details[0]:assets.main;
   const [first,last]=assets.details;
   const y=top?1200:698;
   const mode=variant%3;
   if(mode===0){
     // Full-bleed documentary portrait with a strip of real evidence.
     photo(hero,540,960,1080,1920,0,s.zoom);
     const edge=top?1740:174;
     withAt(540,edge,0,()=>{
       box(-540,-161,1080,322,dark);
       for(let i=0;i<25;i++)for(const k of [-1,1])box(-535+i*44,k*145-6,21,12,paper);
       [first,art,last].forEach((pic,i)=>photo(pic,(i-1)*361,0,352,251))
     });
   }else if(mode===1){
     // Warm paper, two supporting prints and one real cut-out.
     box(0,0,1080,1920,paper);
     box(0,top?0:1010,1080,910,a);
     withAt(540,y,-.055,()=>{shadow('#130e183f',42,15);box(-463,-580,926,1160,'#fff');shadow('transparent',0);
       photo(hero,0,0,886,1118,0,s.zoom)});
     [[first,148,-.13],[r.preview||d.local?last:art,933,.105]].forEach(([pic,x,angle])=>{
       withAt(x,top?1630:987,angle,()=>{shadow('#10092670',32,12);box(-163,-166,326,352,'#fff');shadow('transparent',0);photo(pic,0,-5,298,292)})
     });
   }else{
     // Split-screen: subject, detail, reveal.
     box(0,0,1080,1920,dark);
     photo(hero,365,y,722,1370,0,s.zoom);
     photo(r.preview||d.local?first:art,911,y-346,332,678);
     photo(last,911,y+347,332,675);
     box(0,top?0:1383,1080,537,a);
     box(0,top?524:1370,1080,13,paper);
   }
 }else{
 const set=assets.sets[stage<3?0:1],w=set?.width/3;
 if(!set)box(0,0,1080,1920,dark);else
 c.drawImage(set,(stage%3)*w+3,4,w-6,set.height-8,0,0,1080,1920);
 if(plate){
   const pw=plate.im.width/plate.cols,ph=plate.im.height/Math.ceil(window.VCPlates[plate.g]/plate.cols);
   c.drawImage(plate.im,(plate.k%plate.cols)*pw+1,Math.floor(plate.k/plate.cols)*ph+1,pw-2,ph-2,0,0,1080,1920);
 }
 if(d.paper)withAt(540,960,0,()=>crop({im:d.paper,x:.5,y:.5},1080,1920));
 const ai=!r.preview&&!d.local;
 if(ai){
   withAt(540,960,0,()=>{
     if(plate){
       shadow('#030307cf',42,24);c.beginPath();
       c.roundRect(-452,-764,904,1528,[40,365,70,428][layout%4]);c.fillStyle=paper;c.fill();
       shadow('transparent',0);c.lineWidth=9;c.strokeStyle=a;c.stroke();c.clip();
       crop(assets.main,904,1528,s.zoom)
     }else crop(assets.main,1080,1920,s.zoom)
   });
   const g=c.createLinearGradient(0,0,1080,0);
   for(const [p,opacity] of [[0,.56],[.26,0],[.74,0],[1,.56]])g.addColorStop(p,a+Math.round(opacity*255).toString(16).padStart(2,'0'));
   box(0,0,1080,1920,g);
 }else{
   glow(cx,cy,720,print?'#fff9d275':a+'88');
   const backWord=(name||str).replace(/^@/,'').split(' ')[0].toUpperCase();
   if(plate){
     const outline=(color,width)=>{c.strokeStyle=color;c.lineWidth=width;c.stroke()};
     const ring=(rad,color,width)=>{c.beginPath();c.arc(cx,cy,rad,0,Math.PI*2);outline(color,width)};
     if(layout===0||layout===9){ring(459,paper+'b0',5);ring(480,a,13)}
     if(layout===3||layout===6)withAt(cx,cy,-.12,()=>{box(-366,-451,735,941,a);box(-344,-430,691,899,dark+'d4')});
     if(layout===4||layout===11)for(let i=0;i<4;i++)withAt(540,cy+i*113-170,layout===4?.22:-.23,()=>box(-850,0,1700,78,i%2?a+'b0':'#ffffff6b'));
     if(layout===7||layout===10)withAt(540,cy,0,()=>{
       for(let i=0;i<22;i++){c.rotate(Math.PI/11);box(284,-5,270,10,i%2?paper:a)}
     });
     if(layout===1||layout===8){c.beginPath();c.arc(cx,cy,456,0,Math.PI*2);c.fillStyle=a+'b0';c.fill()}
   }
   if((plate?[2,5,8].includes(layout):![2,4,5].includes(stage)))withAt(540,cy-225,stage===3?-.115:0,()=>{
     c.font=face(410);c.globalAlpha=print?.55:.75;c.fillStyle=print?dark:paper;
     if(stage===1||film){c.strokeStyle=paper;c.lineWidth=5;c.strokeText(backWord,0,0,1020)}
     else c.fillText(backWord,0,0,1030)
   });
 }
 function evidence(shot,x,y,width,height,angle){
   withAt(x,y,angle,()=>{
     shadow('#070407ab',38,24);c.fillStyle=film?dark:blue?'#cbfaff':paper;
     c.beginPath();c.roundRect(-width/2-9,-height/2-9,width+18,height+(print?40:18),blue?31:7);c.fill();
     shadow('transparent',0);
     c.beginPath();c.roundRect(-width/2,-height/2,width,height,blue?23:3);c.clip();
     crop(shot,width,height,1.07)
   });
 }
 const details=variant===1?[...assets.details].reverse():assets.details;
 const sy=middle?1480:top?1500:stage===0?490:stage===1?858:stage===4?493:962;
 const sw=stage===2?386:stage===3?345:stage===0?265:315;
 const angles=[-.24,-.13,-.08,.11,.15,-.09];
 function shots(){
   if(plate&&!middle){
     if(layout===0||layout===7){evidence(details[0],209,top?1430:467,322,281,-.19);evidence(details[1],897,top?1515:538,285,221,.19);return}
     if(layout===2||layout===3||layout===6){
       const x=cx>540?178:902;[0,1].forEach(i=>evidence(details[i],x,top?1280+276*i:436+279*i,280,208,.08*(i?1:-1)));return
     }
     if(layout===4||layout===9||layout===11){
       const y=top?1535:1660;
       withAt(540,y,layout===4?-.06:.04,()=>{box(-690,-158,1380,316,dark);
         for(let j=0;j<24;j++)for(const t of [-1,1])box(-553+49*j,133*t-6,24,13,paper);
         for(let i=0;i<2;i++)withAt(-263+i*526,0,0,()=>crop(details[i],514,217))
       });return
     }
     if(layout===5||layout===8){
       for(let i=0;i<2;i++)withAt(i?866:214,top?1520:515,0,()=>{
         c.beginPath();c.arc(0,0,159,0,7);c.lineWidth=17;c.strokeStyle=a;c.stroke();c.clip();crop(details[i],322,322)
       });return
     }
   }
   if(stage===4||film){
     const y=middle?1430:top?1590:1640;
     withAt(540,y,film?-.065:.04,()=>{
       if(film){box(-620,-186,1240,372,dark);for(let j=0;j<23;j++)for(const t of [-1,1])box(-560+j*50,t*159-7,27,14,'#ccb991')}
       evidence(details[0],-246,0,437,223,film?0:-.075);
       evidence(details[1],246,0,437,223,film?0:.075);
     });return
   }
   evidence(details[0],190,sy-45,sw,sw*.73,angles[stage]*side);
   evidence(details[1],890,sy+52,sw,sw*.73,-angles[stage]*side);
 }
 if(!top&&!middle)shots();
 if(!ai){
   const source=assets.sources[r.designs.indexOf(d)],im=source.im;
   const outline=d.mask===false?null:d.outline;
   const pts=outline?.map(([x,y])=>[x*im.width,Math.min(y,source.floor||1)*im.height]);
   const xs=pts?.map(p=>p[0]),ys=pts?.map(p=>p[1]);
   const x0=pts&&Math.min(...xs),y0=pts&&Math.min(...ys);
   const bw=pts&&Math.max(...xs)-x0,bh=pts&&Math.max(...ys)-y0;
   withAt(cx,cy,stage===3?-.053:0,()=>{
     if(pts&&bw>im.width*.09&&bh>im.height*.09&&bw<im.width*1.01){
       const k=(plate?[.94,1.04,.83,.84,.94,.98,.81,.96,.99,.98,.94,.88][layout]:1)*Math.min([1450,1220,1380,1550,1170,1480][stage]/bw,1100/bh)*s.zoom;
       c.translate(0,top?14:75);c.scale(k,k);c.translate(-x0-bw/2,-y0-bh/2);
       c.beginPath();
       pts.forEach(([x,y],i)=>{
         const [xx,yy]=pts[(i+1)%pts.length];
         if(!i)c.moveTo((x+pts.at(-1)[0])/2,(y+pts.at(-1)[1])/2);
         c.quadraticCurveTo(x,y,(x+xx)/2,(y+yy)/2)
       });c.closePath();
       shadow('#0009',48,25);c.fillStyle=dark;c.fill();
       shadow(a,23);c.strokeStyle=stage===3?paper:a;c.lineWidth=(stage===3?20:6)/k;c.stroke();
       shadow('transparent',0);c.clip();c.filter=stage===3?'grayscale(1) contrast(1.13)':'contrast(1.07) brightness(1.09)';
       c.drawImage(im,0,0);
     }else{
       const radius=plate?[380,50,164,34,380,14,20,315,152,416,21,380][layout]:stage===3?12:blue?155:420;
       c.beginPath();c.roundRect(-380,-414,760,828,radius);
       shadow('#000a',55,29);c.fillStyle=dark;c.fill();shadow(a,30);
       c.lineWidth=18;c.strokeStyle=paper;c.stroke();c.clip();shadow('transparent',0);
       crop(source,760,828,s.zoom);
     }
   });
 }
 if(top||middle)shots();
 }
 const g=c.createLinearGradient(0,ty-500,0,ty+500);
 for(const [p,opacity] of [[0,0],[.44,.82],[.68,.78],[1,0]])g.addColorStop(p,'rgba(8,5,10,'+opacity+')');
 if(contextual||!print||plate)box(0,ty-500,1080,1000,g);
 // Topic artwork is drawn independently of the video and the title.
 const marks={
  book:'M0 -28 Q-30 -48 -65 -38 V39 Q-33 28 0 49 Q33 28 65 39 V-38 Q30 -48 0 -28 V49',
  play:'M-30 -44 L44 0 -30 44Z',graph:'M-58 42 L-13 -10 9 12 55 -44 M14 -44 H55 V-4',
  globe:'M0 -54 A54 54 0 1 0 1 -54 M0 -54 Q-51 0 0 54 Q51 0 0 -54 M-54 0 H54',
  spark:'M0 -65 Q3 -4 63 0 Q4 3 0 65 Q-3 4 -63 0 Q-4 -3 0 -65Z',
  message:'M-55 -40 H55 V30 H-10 L-39 55 V30 H-55Z M-30 -7 H28',
  camera:'M-60 -32 H-25 L-14 -47 H14 L25 -32 H60 V44 H-60Z M0 -18 A23 23 0 1 0 1 -18',
  sound:'M-50 -12 V12 M-25 -32 V32 M0 -56 V56 M25 -24 V24 M50 -13 V13'
 };
 if(!contextual&&(plate?[1,4,10].includes(layout):[0,1,3].includes(stage)))withAt(side===1?950:130,top?774:middle?365:stage===1?450:stage===5?365:897,side*.17,()=>{
   shadow('#08050988',30,14);c.fillStyle=a;c.beginPath();c.roundRect(-86,-86,172,172,42);c.fill();
   shadow('transparent',0);c.lineJoin='round';c.lineCap='round';c.lineWidth=11;c.strokeStyle=accent.ink;
   c.stroke(new Path2D(marks[d.prop]||marks.play))
 });
 const type=contextual?['condensed','serif','sans'][variant]:plate?['condensed','serif','sans','condensed','condensed','sans','serif','condensed','sans','condensed','serif','condensed'][layout]:stage===4?'serif':stage===1?'sans':stage===3?'condensed':d.font==='serif'&&film?'serif':'condensed';
 const angle=contextual?[0,-.045,0][variant]:plate?[0,-.04,0,-.094,.046,0,0,.065,-.05,0,.022,-.032][layout]:stage===3?-.092:blue?-.052:clamp(d.angle,-3,3)*Math.PI/180;
 withAt(540,ty,angle,()=>{
   let size=clamp(s.size/128*(type==='condensed'?212:148),58,248),lines;
   do{
     c.font=face(size,type);c.letterSpacing=(type==='sans'?-.045*size:0)+'px';
     lines=balance(c,str,910);
     if(lines.length*size<460&&lines.every(l=>c.measureText(l).width<927))break;
     size-=4;
   }while(size>37);
   const step=Math.min(460/lines.length,size*1.04),h=lines.length*step;
   if(name){
     c.font='800 41px "Manrope VC",sans-serif';c.letterSpacing='0px';
     const len=Math.min(770,c.measureText(name).width)+74;
     box(-len/2,-h/2-99,len,77,print?dark:a);c.fillStyle=print?paper:accent.ink;c.fillText(name,0,-h/2-60,len-43);
   }
   c.font=face(size,type);
   lines.forEach((l,j)=>{
     const m=c.measureText(l),len=Math.min(928,m.width)+52,y=step*(j-(lines.length-1)/2);
     withAt(0,y,0,()=>{
       if(contextual){
         if(variant===1){box(-len/2,-step*.515,len,step*1.04,paper);c.fillStyle=dark}
         else if(variant===2){box(-len/2,-step*.515,len,step*1.04,dark);c.fillStyle=j===lines.length-1?accent.bright:paper}
         else{shadow('#060411cc',26,9);c.fillStyle=j===0?paper:accent.bright}
         c.fillText(l,0,(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)/2,916);return;
       }
       if(plate&&[2,3,5,7,8,11].includes(layout)){
         const bg=layout===2||layout===7?paper:layout===3||layout===8?a:dark;
         box(-len/2,-step*.51,len,step*1.02,bg);
         c.fillStyle=bg===paper?dark:bg===dark?accent.bright:accent.ink;
         c.fillText(l,0,(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)/2,928);return
       }
       if(plate){shadow('#0c0412dd',22,9);c.fillStyle=j>0?accent.bright:'#fff';
         c.fillText(l,0,(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)/2,928);return}
       if(print||blue){box(-len/2,-step*.515,len,step*1.03,stage===4?paper:blue?a:dark)}
       else shadow('#040303e6',22,12);
       c.fillStyle=stage===4?'#99151c':stage===3?accent.bright:blue?accent.ink:j>0&&j===lines.length-1?accent.bright:'#fff';
       c.fillText(l,0,(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)/2,928);
     });
   });
   if(!print&&!blue){box(-87,h/2+24,174,8,a)}
 });
 c.globalAlpha=.045;c.fillStyle=c.createPattern(noise(),'repeat');c.fillRect(0,0,1080,1920);c.restore();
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
async function photoViews(file,load){
 const url=URL.createObjectURL(file);
 try{
   const im=await load(url),w=im.naturalWidth,h=im.naturalHeight;
   const frames=[1,.68,.57].map((scale,t)=>{
     const c=document.createElement('canvas'),sw=w*scale,sh=h*scale;
     const ratio=Math.min(1,768/Math.max(sw,sh));
     c.width=Math.max(1,Math.round(sw*ratio));c.height=Math.max(1,Math.round(sh*ratio));
     const ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);
     ctx.drawImage(im,(w-sw)/2,t===2?0:(h-sh)/2,sw,sh,0,0,c.width,c.height);
     let dataUrl=c.toDataURL('image/jpeg',.88);
     if(dataUrl.length>560000)dataUrl=c.toDataURL('image/jpeg',.68);
     return {t,dataUrl}
   });
   return {duration:2,photo:true,frames};
 }finally{URL.revokeObjectURL(url)}
}
async function analyse(file,tools,t,notify,valid,useSpeech,load){
 if(window.VCCoverMedia.check(file,t)==='photo')return photoViews(file,load);
 const v=document.createElement('video'),url=URL.createObjectURL(file);
 v.muted=true;v.playsInline=true;v.preload='auto';
 try{
   await metadata(v,url,t('decodeFailure'));
   const d=v.duration;
   if(!Number.isFinite(d)||d<.1||!v.videoWidth)throw Error(t('decodeFailure'));
   if(d>600)throw Error(t('mediaLength'));
   const frames=await tools.captureFrames(tools.pickFrameTimes(d),v,d,(i,n)=>notify(t('frameScan')+' '+i+' / '+n),valid);
   if(!valid())throw Error(t('fileChanged'));
   const motion=tools.analyzeMotion(frames,d);
   const shots=tools.selectEvidenceFrames(frames,motion);
   if(shots.length<3||shots[0].t>d*.28||shots.at(-1).t<d*.72)throw Error(t('decodeFailure'));
   const out={duration:d,motion,frames:shots.map(f=>({t:f.t,dataUrl:f.url}))};
   if(useSpeech&&d<=60.5){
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
async function localStill(file,at,backup,load,photo=false){
 if(photo){
   if(at!==0)return load(backup);
   const url=URL.createObjectURL(file);
   try{return await load(url)}catch{return load(backup)}finally{URL.revokeObjectURL(url)}
 }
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
  $('vcTrace').hidden=true;points=[];
  generation++;state.art=null;choices.replaceChildren();choices.hidden=true;$('vcCutShots').replaceChildren();result.hidden=true;
  if(autoHeadline&&head.value===autoHeadline)head.value='';
  autoHeadline='';$('vcArtEvidence').replaceChildren();$('vcArtSummary').textContent=$('vcArtWhy').textContent=$('vcArtResultTitle').textContent='';
 }
 const deck=window.VCDeck, picker=$('vcPlate');
 async function applyPlate(id){
   const r=state.art;if(!r?.designs)return;
   const i=r.active,d=r.designs[i],button=$('vcShuffle');
   if(button.disabled)return;
   button.disabled=picker.disabled=true;
   try{
     const next=id;
     const plate=await deck.load(next,loadImage);
     if(state.art!==r||r.active!==i)return;
     Object.assign(d,{plate,stage:plate.stage,mix:plate.k%3,paper:null});
     r.placed=false;choose(i);
   }catch{if(state.art===r){sync();notify(t('incomplete'),true)}}
   finally{button.disabled=picker.disabled=false}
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
   $('vcRemix').hidden=!design;
   $('vcLocalHero').parentElement.hidden=!design||r.preview;
   $('vcLocalHero').checked=!!design?.local;
   $('vcResetPaper').hidden=!design?.paper;
   $('vcTraceToggle').hidden=!design||(!design.paper&&!design.plate)||(!r.preview&&!design.local);
   if(design){
     const names=t('remixNames').split('|');
     const labels=t('plateFamilies').split('|');
     if(picker.dataset.labels!==labels.join('|')){
       let id=0;
       picker.replaceChildren(new Option(t('realMedia'),''),...window.VCPlates.flatMap((n,g)=>Array.from({length:n},()=>new Option(String(id+1).padStart(3,'0')+' · '+labels[g],String(id++)))));
       picker.dataset.labels=labels.join('|');
     }
     picker.value=design.paper?'':String(design.plate?.id??'');
     const select=$('vcStage');
     select.replaceChildren(...names.map((name,i)=>new Option(name,String(i))));
     select.value=String(design.stage);
     $('vcSilhouette').checked=design.mask!==false;
     $('vcSilhouette').parentElement.hidden=(!design.paper&&!design.plate)||(!r.preview&&!design.local)||!design.outline;
   }
   $('vcCut').parentElement.hidden=false;
   $('vcCutShots').hidden=false;

   $('vcArtResultTitle').textContent=r.photo?name(r.active)+' · '+t('photoViews').split('|')[design?.ref.time??r.time]:name(r.active)+' · '+t('artFrame')+' '+stamp(design?.ref.time??r.time)+' · '+t(r.speech?'artAudio':'artSilent');
   choices.querySelectorAll('span').forEach((node,i)=>node.textContent=name(i));
   const note=$('vcArtNotice');
   note.textContent=r.preview&&design?((r.previewReason==='MONTAGE_ONLY'?'':t(({ART_REJECTED:'artQuality',REVIEW_UNAVAILABLE:'artUnchecked',IMAGE_ERROR:'artFailed'})[r.previewReason]||'artDenied')+' ')+t('artMontage')):r.preview?t(r.previewReason==='ART_REJECTED'?'artReview':r.previewReason==='REVIEW_UNAVAILABLE'?'artCheck':'artPreview'):t('charged')+' '+r.charged+' '+t('coins');
   if(r.preview)notify(note.textContent);
   refreshShots();
 }
 look.addEventListener('change',()=>{
   if(state.art&&!state.art.designs){state.art.styles=directions[look.value==='auto'?state.art.look:look.value];choose(0)}
   sync()
 });
 $('vcLocalHero').onchange=e=>{
   const r=state.art,d=r.designs[r.active];d.local=e.target.checked;
   if(!d.local)d.paper=null;
   choose(r.active)
 };
 $('vcResetPaper').onclick=()=>{const r=state.art;r.designs[r.active].paper=null;choose(r.active)};
 $('vcWallpaper').onchange=async e=>{
   const file=e.target.files[0],r=state.art;
   e.target.value='';if(!file||!r?.designs)return;
   if(!['image/png','image/webp','image/jpeg'].includes(file.type)||file.size>10*1024*1024)return notify(t('invalidFile'),true);
   const d=r.designs[r.active],url=URL.createObjectURL(file);
   try{
     const im=await loadImage(url);if(state.art!==r)return;
     if(im.width*im.height>32000000)throw Error();
     const scale=Math.min(1,2100/Math.max(im.width,im.height)),target=document.createElement('canvas');
     target.width=Math.max(1,Math.round(im.width*scale));target.height=Math.max(1,Math.round(im.height*scale));
     target.getContext('2d').drawImage(im,0,0,target.width,target.height);
     d.paper=target;d.plate=null;d.local=true;choose(r.active)
   }catch{if(state.art===r)notify(t('invalidFile'),true)}
   finally{URL.revokeObjectURL(url)}
 };
 $('vcStage').onchange=()=>{
   const r=state.art;if(!r?.designs)return;
   const d=r.designs[r.active];d.stage=Number($('vcStage').value);d.color=stageColours[d.stage];d.mix=d.stage%3;
   choose(r.active);
 };
 $('vcSilhouette').onchange=()=>{
   const r=state.art;if(!r?.designs)return;
   r.designs[r.active].mask=$('vcSilhouette').checked;draw()
 };
 function original(next){
   const r=state.art;if(!r?.designs)return;
   const d=r.designs[r.active];d.plate=null;d.paper=null;d.stage=d.baseStage;
   d.mix=next?(d.mix+1)%3:r.active;r.placed=false;choose(r.active)
 }
 $('vcShuffle').onclick=()=>original(true);
 picker.onchange=()=>picker.value===''?original(false):applyPlate(Number(picker.value));
 const trace=$('vcTrace'),pad=$('vcTracePad');
 let points=[];
 function tracePaint(){
   const r=state.art,source=r.assets.sources[r.active].im;
   const scale=Math.min(840/source.width,1180/source.height);
   pad.width=Math.round(source.width*scale);pad.height=Math.round(source.height*scale);
   const ctx=pad.getContext('2d');ctx.drawImage(source,0,0,pad.width,pad.height);
   ctx.beginPath();points.forEach(([x,y])=>ctx.lineTo(x*pad.width,y*pad.height));
   ctx.strokeStyle='#81fff5';ctx.lineWidth=4;ctx.stroke();
   if(points.length>2){ctx.closePath();ctx.fillStyle='#68fff52b';ctx.fill()}
   for(const [x,y] of points){ctx.beginPath();ctx.arc(x*pad.width,y*pad.height,5,0,Math.PI*2);ctx.fillStyle='#fff';ctx.fill()}
   $('vcTraceUse').disabled=points.length<5;
 }
 $('vcTraceToggle').onclick=()=>{trace.hidden=!trace.hidden;points=[];if(!trace.hidden)tracePaint()};
 pad.onclick=e=>{
   if(points.length>=80)return;
   const b=pad.getBoundingClientRect();points.push([(e.clientX-b.left)/b.width,(e.clientY-b.top)/b.height]);tracePaint()
 };
 $('vcTraceUndo').onclick=()=>{points.pop();tracePaint()};
 $('vcTraceUse').onclick=()=>{
   if(points.length<5)return;
   const r=state.art,d=r.designs[r.active];d.outline=points;d.mask=true;
   r.assets.sources[r.active].floor=1;trace.hidden=true;draw();sync()
 };
 function choose(i){
   trace.hidden=true;points=[];
   const r=state.art;if(!r)return;
   r.active=i;
   if(!customColour)accent.value=r.designs?(r.designs[i].plate?.ink||stageColours[r.designs[i].stage]):families[r.styles[i]][2];
   choices.querySelectorAll('button').forEach((button,j)=>button.setAttribute('aria-pressed',String(i===j)));
   draw();sync()
 }
 function draw(){
   const r=state.art;if(!r||!state.image)return;
   const settings={zoom:+value('vcPunch')/100,pan:+value('vcEye')/100,title:head.value,brand:value('vcsCoverBrand'),align:value('vcsCoverAlign'),size:Number(value('vcsCoverFont')),accent:customColour?accent.value:null};
   if(r.designs){
     const paint=(node,i)=>storyCanvas(node,{...r.assets,main:r.assets.plates[i]},r.designs[i],settings,r);
     if(!r.placed)$('vcsCoverAlign').value=!r.designs[r.active].plate&&!r.designs[r.active].paper?(r.designs[r.active].titleY<.5?'top':'bottom'):!r.preview&&!r.designs[r.active].mix?(r.designs[r.active].titleY<.5?'top':'bottom'):r.designs[r.active].plate?(r.designs[r.active].plate.shape%2?'top':'bottom'):[2,3].includes(r.designs[r.active].stage)||r.designs[r.active].mix===2?'top':'bottom';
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
     im.src=frame.dataUrl;im.alt='';im.loading='lazy';label.textContent=video.photo?t("photoViews").split("|")[frame.t]:stamp(frame.t);
     b.append(im,label);panel.appendChild(b);
     b.onclick=async()=>{
       const i=+$('vcCut').value,seq=++serial[i];
       try{
         const image=await localStill(file,frame.t,frame.dataUrl,loadImage,video.photo);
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
   const brief={mode,previous:mode==='advanced'&&previousFile===file?previous:[],artVersion:mode==='advanced'?5:2,quotedCost:price,requestId:Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join(''),
     topic:value('vcsCoverTopic'),headline:sendTitle,brand:value('vcsCoverBrand'),purpose:value('vcPurpose'),audience:value('vcAudience'),
     language:B.lang(),look:mode==='advanced'?'auto':look.value,accent:customColour?accent.value:null};
   const video=await analyse(file,B.footage,t,(s)=>{if(valid())notify(s)},valid,$('vcUseSpeech').checked,loadImage);
   if(!valid())return;
   notify(t(video.photo?'photoWork':mode==='advanced'?'storyWorking':'artWork'));
   const sets=[];
   if(!valid())return;
   const data=await api('/api/smm-cover',{...brief,video},owner);
   if(!valid())return;
   const r=data.recipe;
   if(!r?.headline||r.cutaways?.length!==2||(mode==='advanced'?r.designs?.length!==3||(!data.preview&&data.images?.length!==3):!Object.hasOwn(directions,r.look)||(!data.preview&&!/^data:image\/png;base64,/.test(data.image))))throw Error(t('incomplete'));
   const display=sendTitle||r.headline;
   const still=async shot=>{
     const source=video.frames.find(x=>x.t===shot.time);
     if(!source)throw Error(t('incomplete'));
     return {time:shot.time,im:await localStill(file,shot.time,source.dataUrl,loadImage,video.photo),x:shot.x,y:shot.y,floor:shot.floor};
   };
   if(r.designs)r.designs.forEach((d,i)=>{d.mix=i;d.baseStage=d.stage});
   const sources=[];
   if(r.designs)for(const d of r.designs){
     if(!valid())return;
     sources.push(await still(d.ref));
   }
   const plates=r.designs?(data.preview?sources:await Promise.all(data.images.map(async url=>({im:await loadImage(url),x:.5,y:.5,floor:1})))):null;
   const main=plates?plates[0]:data.preview?await still({time:r.time,x:r.focusX,y:r.focusY,floor:r.floor}):{im:await loadImage(data.image),x:.5,y:.39,floor:1};
   const details=[];
   for(const shot of r.cutaways){if(!valid())return;details.push(await still(shot))}
   const im=main.im;
   if(document.fonts)await Promise.allSettled([document.fonts.load('700 128px "VC Poster"',display.toUpperCase()),document.fonts.load('800 48px "Manrope VC"',display+' '+brief.brand)]);
   if(!valid())return;
   state.image=im;state.art={...r,photo:video.photo,charged:data.charged,assets:{main,details,plates,sets,sources},active:0,styles:r.designs?.map(d=>d.name)||directions[r.look],preview:data.preview,previewReason:data.reason};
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
     tm.textContent=video.photo?t("photoViews").split("|")[item.t]:stamp(item.t);row.append(tm,document.createTextNode(item.observation));list.append(row);
   }
   result.hidden=false;sync();
   if(!data.preview)notify(({ru:'3 постера готовы',uz:'3 ta poster tayyor',en:'3 posters ready'}[B.lang()]||t('done'))+' · '+t('charged')+' '+data.charged+' '+t('coins'));
   if(innerWidth<=900)canvas.scrollIntoView({block:'center',behavior:'smooth'});
 }
 return {draw,generate,sync,clear,reset(){customColour=false;previousFile=null;previous=[]}};
};
})();
