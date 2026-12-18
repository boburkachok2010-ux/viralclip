/* Liquid Glass / Pause Lab — local-only, lightweight and accessible. */
(function(){
 'use strict';
 const $=id=>document.getElementById(id);
 const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
 const getLang=()=>['en','ru','uz'].includes(document.documentElement.lang)?document.documentElement.lang:'en';
 const words={
  en:{title:'Pause Lab',idle:'A little space to reset',busy:'Your request is running',pulse:'Light pulse',modes:['Liquid','Orbit','Crystal'],tips:['Drag or tap the glass to make waves','Drag to rotate the luminous rings','Tap the crystals to release light'],canvas:'Interactive light sculpture. Arrow keys move; Enter sends a pulse.',elapsed:'Elapsed time',expand:'Open Pause Lab'},
  ru:{title:'Лаборатория света',idle:'Небольшая пауза для себя',busy:'Идёт обработка запроса',pulse:'Импульс',modes:['Жидкое стекло','Орбиты','Кристаллы'],tips:['Води пальцем или мышью по стеклу','Вращай светящиеся кольца','Касайся кристаллов — запускай волну'],canvas:'Интерактивная световая скульптура. Стрелки перемещают, Enter запускает импульс.',elapsed:'Время ожидания',expand:'Открыть лабораторию света'},
  uz:{title:'Nur laboratoriyasi',idle:'Bir oz hordiq chiqaring',busy:'So‘rovingiz bajarilmoqda',pulse:'Nur to‘lqini',modes:['Suyuq shisha','Orbitalar','Kristallar'],tips:['Shisha ustida barmoq yoki sichqonchani yurgizing','Yorqin halqalarni aylantiring','Kristallarga tegib, nur to‘lqinini tarqating'],canvas:'Interaktiv nur shakli. Strelkalar harakatlantiradi, Enter to‘lqin chiqaradi.',elapsed:'Kutish vaqti',expand:'Nur laboratoriyasini ochish'}
 };
 const dict=()=>words[getLang()];
 const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));const TAU=Math.PI*2;
 const control='button,a.btn-primary,a.btn-ghost,a.nav-cta,.nav-links>a,.mobile-drawer-panel>a,.mobile-tabs>a,.vc-prism-launch,[role=button],summary,select,input[type=color]';
 let pending=null,moveFrame=0,prev=null;
 document.addEventListener('pointermove',e=>{
  if(reduced.matches||e.pointerType==='touch')return;
  const node=e.target instanceof Element?e.target.closest(control):null;
  pending=node?{node,x:e.clientX,y:e.clientY}:null;
  if(!moveFrame)moveFrame=requestAnimationFrame(()=>{
   moveFrame=0;
   if(prev&&prev!==pending?.node){prev.style.removeProperty('--lg-x');prev.style.removeProperty('--lg-y')}
   if(pending?.node?.isConnected){const {node,x,y}=pending,r=node.getBoundingClientRect();if(r.width&&r.height){node.style.setProperty('--lg-x',clamp((x-r.left)/r.width*100,0,100)+'%');node.style.setProperty('--lg-y',clamp((y-r.top)/r.height*100,0,100)+'%');prev=node}}
   else prev=null;
  });
 },{passive:true});
 document.addEventListener('pointerdown',e=>{
  if(reduced.matches)return;
  const node=e.target instanceof Element?e.target.closest(control):null;
  if(node){const r=node.getBoundingClientRect();if(r.width&&r.height){node.style.setProperty('--lg-x',clamp((e.clientX-r.left)/r.width*100,0,100)+'%');node.style.setProperty('--lg-y',clamp((e.clientY-r.top)/r.height*100,0,100)+'%')}}
 },{passive:true});
 const specs={video:['analyzeProg',0],account:['accHint',1],scripts:['scriptOut',2],strategy:['smmStatus',1],cover:['vcsCoverStatus',0]};
 const panels=new Map();
 function ellipse(ctx,x,y,rx,ry,rotation=0){ctx.beginPath();ctx.ellipse(x,y,rx,ry,rotation,0,TAU)}
 function rounded(ctx,x,y,w,h,r){ctx.beginPath();if(ctx.roundRect)ctx.roundRect(x,y,w,h,r);else{ctx.rect(x,y,w,h)}}
 function pool(ctx,x,y,r,color){const g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,color);g.addColorStop(1,'rgba(150,75,220,0)');ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2)}
 function createSculpture(canvas,mode,shown){
  const ctx=canvas.getContext('2d');if(!ctx)return null;
  let w=0,h=0,dpr=1,raf=0,last=0,lastPaint=0,activeUntil=0,modeIndex=mode,phase=0,visible=false,drag=null;
  let point={x:.5,y:.50},aim={x:.5,y:.50},spin=0,spinTarget=0,bursts=[],tiles=new Array(9).fill(0);
  const refresh=()=>{const r=canvas.getBoundingClientRect();if(r.width<1||r.height<1)return false;const scale=Math.min(window.devicePixelRatio||1,1.5);if(w!==r.width||h!==r.height||dpr!==scale){w=r.width;h=r.height;dpr=scale;canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);ctx.setTransform(dpr,0,0,dpr,0,0)}return true};
  const playable=()=>visible&&!document.hidden&&shown()&&canvas.isConnected;
  function draw(now){
   if(!refresh())return;
   ctx.clearRect(0,0,w,h);const time=reduced.matches?0:phase,dx=(point.x-.5)*w,dy=(point.y-.5)*h;const size=Math.min(w,h);
   pool(ctx,w*.50+dx*.22,h*.51+dy*.22,size*.86,'rgba(161,83,237,.20)');
   // Faint star points and optical grid, deliberately subtle.
   for(let i=0;i<30;i++){let x=((i*139+29)%997)/997*w,y=((i*227+71)%991)/991*h;ctx.fillStyle='rgba(230,199,255,'+(i%4===0?.32:.11)+')';ctx.fillRect(x,y,i%4===0?1.4:1,i%4===0?1.4:1)}
   if(modeIndex===0){
    const cx=w*.5+dx*.28,cy=h*.51+dy*.28,r=size*.34;
    // Reflected concentric bands under a springy optical sphere.
    for(let j=0;j<3;j++){ellipse(ctx,w*.5,h*.77+j*4,r*1.45+j*8,r*.18+j*1.6,-.03);ctx.strokeStyle='rgba(216,168,249,'+(.15-j*.035)+')';ctx.lineWidth=1;ctx.stroke()}
    ctx.save();
    ctx.beginPath();
    for(let i=0;i<=96;i++){const a=i/96*TAU,rr=r*(1+.050*Math.cos(3*a+time*.8+spin)+.040*Math.sin(5*a-time*.6)+.05*(dx/w*Math.cos(a)+dy/h*Math.sin(a))*4),x=cx+Math.cos(a)*rr*1.08,y=cy+Math.sin(a)*rr*.94;if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y)}ctx.closePath();
    const glass=ctx.createRadialGradient(cx-r*.48,cy-r*.66,1,cx,cy,r*1.35);glass.addColorStop(0,'#fff3ff');glass.addColorStop(.12,'#d0a1f4');glass.addColorStop(.29,'#8055b3');glass.addColorStop(.52,'#342044');glass.addColorStop(.73,'#8d54ae');glass.addColorStop(.89,'#eebef0');glass.addColorStop(1,'#512c6e');
    ctx.shadowBlur=22;ctx.shadowColor='#a965e45e';ctx.fillStyle=glass;ctx.fill();ctx.shadowBlur=0;ctx.clip();
    for(let j=0;j<6;j++){ctx.beginPath();for(let i=0;i<=64;i++){let t=i/64,xx=cx-r*1.2+t*r*2.4,yy=cy-r*.8+j*r*.32+Math.sin(t*TAU*1.1+time*.65+j*.72+spin)*r*.23+dx*.018;if(i===0)ctx.moveTo(xx,yy);else ctx.lineTo(xx,yy)}ctx.strokeStyle=j%2?'#f6cfff67':'#11081f68';ctx.lineWidth=j%2?size*.023:size*.053;ctx.stroke()}
    const highlight=ctx.createLinearGradient(cx-r*.6,cy-r,cx+r*.5,cy);highlight.addColorStop(0,'#ffffffe8');highlight.addColorStop(.5,'#f8e2ff5a');highlight.addColorStop(1,'#ffffff00');
    ctx.beginPath();ctx.ellipse(cx-r*.17,cy-r*.37,r*.68,r*.43,-.48,Math.PI*1.08,Math.PI*1.78);ctx.strokeStyle=highlight;ctx.lineWidth=Math.max(2,size*.018);ctx.stroke();
    ctx.restore();
    for(const b of bursts){let f=clamp((now-b.at)/1250,0,1);ellipse(ctx,b.x*w,b.y*h,Math.max(2,f*size*.85),Math.max(2,f*size*.60));ctx.strokeStyle='rgba(244,205,255,'+((1-f)*.55)+')';ctx.lineWidth=1.6;ctx.stroke()}
   }else if(modeIndex===1){
    const cx=w*.5+dx*.17,cy=h*.5+dy*.17,R=size*.40;
    pool(ctx,cx,cy,R,'rgba(206,149,255,.26)');
    for(let i=0;i<5;i++){
     let angle=spin+time*.14+i*TAU/5,rx=R*(1-i*.028),ry=R*(.26+.09*Math.sin(angle*1.1));
     ctx.save();ctx.translate(cx,cy);ctx.rotate(angle);
     ellipse(ctx,0,0,rx,ry);ctx.strokeStyle='#d39dfd22';ctx.lineWidth=8;ctx.stroke();
     const g=ctx.createLinearGradient(-rx,-ry,rx,ry);g.addColorStop(0,'#68448b');g.addColorStop(.30,'#e4bbff');g.addColorStop(.52,'#482b62');g.addColorStop(.76,'#f9d8fb');g.addColorStop(1,'#8f53c9');ctx.strokeStyle=g;ctx.lineWidth=3.2;ctx.stroke();
     const a=time*(.63+i*.03)+i*1.8,px=Math.cos(a)*rx,py=Math.sin(a)*ry;pool(ctx,px,py,13,'#fbc7ffc0');ellipse(ctx,px,py,3.5,3.5);ctx.fillStyle='#fff1ff';ctx.fill();ctx.restore();
    }
    const core=ctx.createRadialGradient(cx-4,cy-6,1,cx,cy,size*.12);core.addColorStop(0,'#fff9ff');core.addColorStop(.33,'#dba9f9');core.addColorStop(.68,'#734291');core.addColorStop(1,'#a566d7');ellipse(ctx,cx,cy,size*.12,size*.12);ctx.fillStyle=core;ctx.fill();
    for(const b of bursts){let f=clamp((now-b.at)/1250,0,1);ellipse(ctx,cx,cy,4+f*R*1.45,4+f*R*1.45);ctx.lineWidth=1.4;ctx.strokeStyle='rgba(240,194,255,'+(.65*(1-f))+')';ctx.stroke()}
   }else{
    const cell=Math.min((w-24)/3,(h-18)/3),side=cell*.81,ox=w*.5-cell*1.5,oy=h*.5-cell*1.5;
    for(let i=0;i<9;i++){const col=i%3,row=Math.floor(i/3),x=ox+col*cell+(cell-side)/2,y=oy+row*cell+(cell-side)/2;
     const age=now-tiles[i],energy=tiles[i]&&age>=0?Math.exp(-age/550):0;
     const px=x+side*.5,py=y+side*.5;
     if(energy>.05)pool(ctx,px,py,side*1.05,'rgba(226,167,255,'+(.45*energy)+')');
     rounded(ctx,x,y,side,side,Math.min(12,side*.22));const g=ctx.createLinearGradient(x,y,x+side,y+side);
     g.addColorStop(0,energy>.25?'#efbfff':'#9867c1');g.addColorStop(.18,'#382247');g.addColorStop(.53,energy>.25?'#7b4b9c':'#1d142b');g.addColorStop(.89,'#875bab');g.addColorStop(1,'#e8b8f6');ctx.fillStyle=g;ctx.fill();ctx.strokeStyle='rgba(255,225,255,'+(.22+energy*.5)+')';ctx.lineWidth=1;ctx.stroke();
     ctx.beginPath();ctx.moveTo(x+side*.21,y+side*.34);ctx.lineTo(x+side*.32,y+side*.19);ctx.lineTo(x+side*.68,y+side*.18);ctx.strokeStyle='#f4caff86';ctx.lineWidth=1.5;ctx.stroke();
     ellipse(ctx,px,py,side*.11,side*.11);ctx.fillStyle='rgba(247,211,255,'+(.14+energy*.8)+')';ctx.fill();
    }
   }
  }
  function tick(now){raf=0;if(!playable())return;const dt=last?Math.min(.05,(now-last)/1000):.016;last=now;
   if(!reduced.matches){phase+=dt;point.x+=(aim.x-point.x)*.12;point.y+=(aim.y-point.y)*.12;spin+=(spinTarget-spin)*.12}else{point={...aim};spin=spinTarget}
   bursts=bursts.filter(x=>now-x.at<1250);
   if(now-lastPaint>=30||reduced.matches){draw(now);lastPaint=now}
   if(!reduced.matches&&(drag||now<activeUntil||bursts.length))raf=requestAnimationFrame(tick);
  }
  function wake(ms=1000){activeUntil=Math.max(activeUntil,performance.now()+ms);if(playable()&&!raf){last=0;raf=requestAnimationFrame(tick)}}
  function pulse(x=aim.x,y=aim.y){const now=performance.now();aim={x,y};spinTarget+=.35;bursts.push({x,y,at:now});bursts=bursts.slice(-8);
   if(modeIndex===2){const cell=Math.min((w-24)/3,(h-18)/3),col=clamp(Math.floor((x*w-(w-cell*3)/2)/cell),0,2),row=clamp(Math.floor((y*h-(h-cell*3)/2)/cell),0,2);for(let i=0;i<9;i++)tiles[i]=now-(Math.abs(i%3-col)+Math.abs(Math.floor(i/3)-row))*170}
   wake(1550);if(reduced.matches&&playable())draw(now);
  }
  const pos=e=>{const r=canvas.getBoundingClientRect();return{x:clamp((e.clientX-r.left)/Math.max(1,r.width),0,1),y:clamp((e.clientY-r.top)/Math.max(1,r.height),0,1)}};
  canvas.addEventListener('pointerdown',e=>{if(!e.isPrimary||e.button!==0&&e.pointerType==='mouse')return;const p=pos(e);drag={id:e.pointerId,x:p.x,y:p.y};try{canvas.setPointerCapture(e.pointerId)}catch(_){}pulse(p.x,p.y)});
  canvas.addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId)return;const p=pos(e);spinTarget+=(p.x-drag.x)*5+(p.y-drag.y)*2;drag.x=p.x;drag.y=p.y;aim=p;if(modeIndex===2&&Math.hypot(point.x-p.x,point.y-p.y)>.13)pulse(p.x,p.y);wake(700)});
  function end(e){if(drag?.id===e.pointerId){drag=null;wake(500)}}
  canvas.addEventListener('pointerup',end);canvas.addEventListener('pointercancel',end);canvas.addEventListener('lostpointercapture',end);
  canvas.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Enter',' '].includes(e.key))return;e.preventDefault();let p={...aim};if(e.key==='ArrowLeft')p.x-=.15;if(e.key==='ArrowRight')p.x+=.15;if(e.key==='ArrowUp')p.y-=.15;if(e.key==='ArrowDown')p.y+=.15;pulse(clamp(p.x,0,1),clamp(p.y,0,1))});
  const observer=new IntersectionObserver(entries=>{visible=entries.some(e=>e.isIntersecting);if(visible)wake(900);else if(raf){cancelAnimationFrame(raf);raf=0}},{threshold:.01});observer.observe(canvas);
  if('ResizeObserver'in window)new ResizeObserver(()=>{if(playable())wake(100)}).observe(canvas);
  document.addEventListener('visibilitychange',()=>{if(document.hidden){if(raf)cancelAnimationFrame(raf);raf=0}else wake(300)});
  return {wake,pulse,setMode(n){modeIndex=n;spinTarget=0;aim=point={x:.5,y:.5};bursts=[];tiles.fill(0);wake(500)}};
 }
 function mount(key,anchor,initial){
  if(!anchor)return;
  const el=document.createElement('aside');el.className='vc-pause vcs-wide';el.dataset.vcPause=key;
  el.innerHTML='<button type="button" class="vc-pause-head" aria-expanded="false" aria-controls="vc-pause-'+key+'"><span class="vc-pause-head-main"><span class="vc-pause-glyph" aria-hidden="true"></span><span><span class="vc-pause-title"></span><span class="vc-pause-hint"></span></span></span><span class="vc-pause-side"><span class="vc-pause-clock" hidden><i aria-hidden="true"></i><span>00:00</span></span><span class="vc-pause-arrow" aria-hidden="true">⌄</span></span></button><div class="vc-pause-content" id="vc-pause-'+key+'" hidden><div class="vc-pause-modes"><button type="button"></button><button type="button"></button><button type="button"></button></div><div class="vc-pause-stage"><canvas tabindex="0"></canvas></div><div class="vc-pause-footer"><span class="vc-pause-instruction"></span><button type="button" class="vc-pause-pulse"></button></div></div>';
  if(key==='scripts')anchor.before(el);else anchor.after(el);
  const head=el.querySelector('.vc-pause-head'),content=el.querySelector('.vc-pause-content'),hint=el.querySelector('.vc-pause-hint'),clock=el.querySelector('.vc-pause-clock'),clockText=clock.querySelector('span'),canvas=el.querySelector('canvas'),buttons=[...el.querySelectorAll('.vc-pause-modes button')],pulseBtn=el.querySelector('.vc-pause-pulse');
  let current=initial,busy=false,startAt=0,restore=false,interval=0,sculpture=null;
  const expanded=()=>!content.hidden;
  function translate(){const t=dict();el.querySelector('.vc-pause-title').textContent=t.title;hint.textContent=busy?t.busy:t.idle;clock.setAttribute('aria-label',t.elapsed);canvas.setAttribute('aria-label',t.canvas);buttons.forEach((button,i)=>{button.textContent=t.modes[i];button.setAttribute('aria-pressed',String(i===current))});el.querySelector('.vc-pause-instruction').textContent=t.tips[current];pulseBtn.textContent=t.pulse}
  function open(on){head.setAttribute('aria-expanded',String(on));content.hidden=!on;if(on){if(!sculpture)sculpture=createSculpture(canvas,current,expanded);sculpture?.wake(1000)}}
  function updateClock(){const sec=Math.max(0,Math.floor((Date.now()-startAt)/1000));clockText.textContent=String(Math.floor(sec/60)).padStart(2,'0')+':'+String(sec%60).padStart(2,'0')}
  head.addEventListener('click',()=>{open(!expanded());if(busy)restore=expanded()});
  buttons.forEach((btn,i)=>btn.addEventListener('click',()=>{current=i;translate();sculpture?.setMode(i)}));
  pulseBtn.addEventListener('click',()=>sculpture?.pulse());
  panels.set(key,{translate,start(){if(busy)return;restore=expanded();busy=true;startAt=Date.now();clock.hidden=false;updateClock();translate();open(true);interval=setInterval(updateClock,1000)},finish(){if(!busy)return;busy=false;clearInterval(interval);interval=0;clock.hidden=true;translate();open(restore)}});
  translate();
 }
 function init(){
  for(const [key,[id,mode]] of Object.entries(specs)){const anchor=$(id)|| (key==='account'?$('accAnalyzeBtn'):null);mount(key,anchor,mode)}
  new MutationObserver(()=>{for(const p of panels.values())p.translate()}).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
 }
 window.VCLiquid={start:key=>panels.get(key)?.start(),finish:key=>panels.get(key)?.finish()};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
