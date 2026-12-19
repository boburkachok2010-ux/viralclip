/* Interactive original phone models: CSS 3D surfaces with a local demo loop. */
(function(){
 'use strict';
 if(typeof document==='undefined')return;
 const W=246,H=526,R=43,DEPTH=27;
 function ringPoints(w=W,h=H,r=R,steps=9){
   const points=[],centres=[[w-r,r,-90],[w-r,h-r,0],[r,h-r,90],[r,r,180]];
   for(const [cx,cy,start] of centres)for(let i=0;i<=steps;i++){
     const a=(start+i*90/steps)*Math.PI/180;
     points.push({x:cx+r*Math.cos(a),y:cy+r*Math.sin(a)});
   }
   return points;
 }
 function createSides(model){
   if(model.querySelector('.vc-phone-side'))return;
   const points=ringPoints();
   for(let i=0;i<points.length;i++){
      const a=points[i],b=points[(i+1)%points.length],dx=b.x-a.x,dy=b.y-a.y,length=Math.hypot(dx,dy);
      if(length<.01)continue;
      const side=document.createElement('span');
      side.className='vc-phone-side';side.setAttribute('aria-hidden','true');
      side.style.width=(length+1.1)+'px';side.style.height=DEPTH+'px';
      side.style.left=((a.x+b.x)/2)+'px';side.style.top=((a.y+b.y)/2)+'px';
      side.style.transform='translate(-50%,-50%) rotateZ('+Math.atan2(dy,dx)*180/Math.PI+'deg) rotateX(90deg)';
      const highlight=.76+.24*Math.abs(Math.sin(Math.atan2(dy,dx)));
      side.style.filter="brightness("+highlight+")";
      model.prepend(side);
   }
 }
 const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
 const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
 const initial={x:-6,y:0,z:0};
 const scores=[82,89,74,86],textPhases=['hook','readability','pacing','ready'];
 const copy={
  en:{hook:'Checking the opening',readability:'Checking on-screen text',pacing:'Checking visual changes',ready:'Analysis ready'},
  ru:{hook:'Проверяем начало',readability:'Проверяем текст',pacing:'Проверяем смену кадров',ready:'Разбор готов'},
  uz:{hook:'Boshlanish tahlili',readability:'Matn tahlili',pacing:'Kadrlar tahlili',ready:'Tahlil tayyor'}
 };
 function lang(){return copy[document.documentElement.lang]||copy.en}
 const accessibility={en:['Interactive 3D phone. Arrow keys rotate; Home resets.','Video scan demonstration','Audit report demonstration'],ru:['Интерактивный 3D-телефон. Стрелки — вращение, Home — сброс.','Демонстрация сканирования','Демонстрация отчёта'],uz:['Interaktiv 3D telefon. Strelkalar aylantiradi, Home tiklaydi.','Skanerlash namunasi','Tahlil hisoboti namunasi']};
 function setup(rail){
   const stage=rail.querySelector('.vc-phone-stage'),model=rail.querySelector('.vc-phone-model'),scale=rail.querySelector('.vc-phone-scale');
   if(!stage||!model||!scale)return;
   createSides(model);
   const right=rail.classList.contains('vc-phone-right');
   const base={...initial,y:right?-22:23,z:right?4:-4};
   let state={...base},drag=null,visible=false,clock=0,lastTick=null,timer=null;
   const reset=rail.querySelector('.vc-phone-reset');
   const setPose=()=>{model.style.transform='rotateX('+state.x+'deg) rotateY('+state.y+'deg) rotateZ('+state.z+'deg)';};
   const resetPose=()=>{state={...base};setPose();};
   const resize=()=>{
     const w=stage.clientWidth,h=stage.clientHeight;if(!w||!h)return;
     // Fit the complete phone in its own column at all viewports and rotations.
     scale.style.setProperty('--vc-phone-zoom',String(Math.min(w/286,h/585,1.1)));
   };
   const resizeObs=typeof ResizeObserver!=='undefined'?new ResizeObserver(resize):null;
   if(resizeObs)resizeObs.observe(stage);else window.addEventListener('resize',resize,{passive:true});
   resize();resetPose();
   stage.addEventListener('pointerdown',e=>{
     if(e.isPrimary===false||e.pointerType==='mouse'&&e.button!==0)return;
     drag={id:e.pointerId,startX:e.clientX,startY:e.clientY,x:state.x,y:state.y};
     stage.setAttribute('data-dragging','');try{stage.setPointerCapture(e.pointerId)}catch(_){}
   });
   stage.addEventListener('pointermove',e=>{
     if(!drag||e.pointerId!==drag.id)return;
     state.y=drag.y+(e.clientX-drag.startX)*1.2;
     state.x=clamp(drag.x-(e.clientY-drag.startY)*.35,-30,30);
     setPose();
   });
   const end=e=>{if(!drag||e.pointerId!==drag.id)return;drag=null;stage.removeAttribute('data-dragging');};
   stage.addEventListener('pointerup',end);stage.addEventListener('pointercancel',end);stage.addEventListener('lostpointercapture',end);
   stage.addEventListener('dblclick',resetPose);
   stage.addEventListener('keydown',e=>{
     if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','Escape'].includes(e.key))return;
     e.preventDefault();
     if(e.key==='Home'||e.key==='Escape'){resetPose();return;}
     if(e.key==='ArrowLeft')state.y-=22;
     if(e.key==='ArrowRight')state.y+=22;
     if(e.key==='ArrowUp')state.x=clamp(state.x+9,-30,30);
     if(e.key==='ArrowDown')state.x=clamp(state.x-9,-30,30);
     setPose();
   });
   if(reset)reset.addEventListener('click',resetPose);
   const scan=rail.querySelector('[data-vc-phone-phase]'),time=rail.querySelector('[data-vc-phone-time]'),prog=rail.querySelector('.vc-phone-progress'),film=[...rail.querySelectorAll('.vc-phone-filmstrip i')];
   const score=rail.querySelector('[data-vc-phone-score]'),ring=rail.querySelector('.vc-phone-score-ring'),meters=[...rail.querySelectorAll('.vc-phone-metric')];
   function paint(ms){
     const cycle=(ms%12000)/12000;
     const phase=Math.min(3,Math.floor(cycle*4)),progress=Math.round(cycle*100);
     if(scan){scan.textContent=lang()[textPhases[phase]];time.textContent='0:'+String(Math.floor(cycle*15)).padStart(2,'0');prog.style.setProperty('--progress',progress+'%');film.forEach((el,i)=>el.classList.toggle('is-current',i===phase));}
     if(score){const reveal=clamp(cycle*1.7,0,1),n=Math.round(56+26*reveal);score.textContent=String(n);ring.style.setProperty('--score',String(n));
       meters.forEach((m,i)=>{const v=Math.round(45+(scores[i]-45)*reveal);m.style.setProperty('--m',v+'%');m.querySelector('b').textContent=String(v);});
     }
   }
   function tick(){
      const now=performance.now();if(lastTick!==null)clock+=Math.min(300,now-lastTick);lastTick=now;paint(clock);
   }
   function sync(){
    const a=accessibility[document.documentElement.lang]||accessibility.en;stage.setAttribute('aria-label',a[0]);rail.setAttribute('aria-label',right?a[2]:a[1]);
    const on=visible&&!document.hidden&&!reduced.matches&&!document.body.classList.contains('tool-open');
    rail.classList.toggle('is-playing',on);
    if(on){paint(clock);if(timer===null){lastTick=null;tick();timer=setInterval(tick,180);}}else{
       if(timer!==null){clearInterval(timer);timer=null;}lastTick=null;
       if(reduced.matches)paint(8900);else paint(clock);
    }
   }
   if(typeof IntersectionObserver!=='undefined'){const observer=new IntersectionObserver(entries=>{visible=entries.some(x=>x.isIntersecting);sync();},{threshold:.05});observer.observe(rail);}
   else{visible=true;sync();}
   document.addEventListener('visibilitychange',sync);
   if(reduced.addEventListener)reduced.addEventListener('change',sync);
   const mutation=new MutationObserver(records=>{if(records.some(r=>r.target===document.body||r.attributeName==='lang'))sync();});
   mutation.observe(document.body,{attributes:true,attributeFilter:['class']});
   mutation.observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
   paint(reduced.matches?8900:clock);
 }
 function init(){document.querySelectorAll('.vc-phone-rail').forEach(setup)}
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
