/* ViralClip Prism Lab — a local, interactive glass knot.
   No WebGL libraries, external scripts, storage or API calls. */
(function(root){
  'use strict';
  const TAU=Math.PI*2;
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  const unit=v=>{let n=Math.hypot(v[0],v[1],v[2])||1; return [v[0]/n,v[1]/n,v[2]/n]};
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const SPEC_LIGHT=unit([-.28,-.34,.94]);
  function geometry(segments, sides){
    let centers=[];
    for(let i=0;i<segments;i++){
      const t=TAU*i/segments, radius=1.03+.40*Math.cos(3*t);
      centers.push([radius*Math.cos(2*t),radius*Math.sin(2*t),.40*Math.sin(3*t)]);
    }
    const shapes=[];
    for(let i=0;i<segments;i++){
      const t=TAU*i/segments,c=centers[i],prev=centers[(i-1+segments)%segments],next=centers[(i+1)%segments];
      const tangent=unit([next[0]-prev[0],next[1]-prev[1],next[2]-prev[2]]);
      const binormal=unit(cross(tangent,[Math.cos(2*t),Math.sin(2*t),0]));
      const normal=unit(cross(binormal,tangent));
      let row=[];
      for(let j=0;j<sides;j++){
        let u=TAU*j/sides;
        // Broad, subtly twisted cross section gives the ribbon a sculpted glass edge.
        const twist=u+.27*Math.sin(t*3);
        const a=Math.cos(twist),b=Math.sin(twist);
        const n=unit([normal[0]*a+binormal[0]*b,normal[1]*a+binormal[1]*b,normal[2]*a+binormal[2]*b]);
        const r=.245*(1+.075*Math.cos(2*u+3*t));
        row.push({c,n,r,t,u});
      }
      shapes.push(row);
    }
    return {segments,sides,shapes};
  }
  const meshes={};
  function getMesh(detail){
    if(!meshes[detail])meshes[detail]=detail==='low'?geometry(82,12):geometry(118,16);
    return meshes[detail];
  }
  const leftLight=unit([-.50,-.60,.86]), rightLight=unit([.78,.38,.35]), topLight=unit([.1,-.9,.25]);
  function draw(ctx,w,h,state,detail){
    if(w<=0||h<=0)return;
    ctx.clearRect(0,0,w,h);
    const size=Math.min(w,h);
    const r0=size*.51, cx=w*.50, cy=h*.51;
    // A suspended lavender light pool, intentionally restrained.
    const bloom=ctx.createRadialGradient(cx,cy,0,cx,cy,r0);
    bloom.addColorStop(0,'rgba(155,76,228,.16)');
    bloom.addColorStop(.52,'rgba(141,55,196,.085)');
    bloom.addColorStop(1,'rgba(50,19,76,0)');
    ctx.fillStyle=bloom;ctx.fillRect(0,0,w,h);

    const yaw=state.yaw||0,pitch=state.pitch||0,time=state.time||0;
    const cosY=Math.cos(yaw),sinY=Math.sin(yaw),cosX=Math.cos(pitch),sinX=Math.sin(pitch);
    const rot=(x,y,z)=>{
      const a=x*cosY+z*sinY,c=-x*sinY+z*cosY;
      return [a,y*cosX-c*sinX,y*sinX+c*cosX];
    };
    const mesh=getMesh(detail||'high'), verts=[];
    const zoom=size*.267;
    const camera=4.8;
    const pulse=state.pulse||null;
    const age=pulse?Math.max(0,time-pulse.start):999;
    const pulseActive=age<2.2;
    const pulsePos=pulseActive?(age*TAU*.80+pulse.offset):0;
    function pulseAt(t){
      if(!pulseActive)return 0;
      const d=Math.atan2(Math.sin(t-pulsePos),Math.cos(t-pulsePos));
      return Math.exp(-d*d/.09)*Math.max(0,1-age/2.2);
    }
    for(let i=0;i<mesh.segments;i++){
      const row=[];
      for(let j=0;j<mesh.sides;j++){
        const v=mesh.shapes[i][j],strength=pulseAt(v.t);
        const radius=v.r*(1+.16*strength);
        const p=rot(v.c[0]+v.n[0]*radius,v.c[1]+v.n[1]*radius,v.c[2]+v.n[2]*radius);
        const n=rot(v.n[0],v.n[1],v.n[2]);
        const perspective=camera/(camera-p[2]);
        row.push({x:cx+p[0]*zoom*perspective,y:cy+p[1]*zoom*perspective,z:p[2],n,t:v.t,u:v.u,strength});
      }
      verts.push(row);
    }
    const polys=[];
    for(let i=0;i<mesh.segments;i++){
      const next=(i+1)%mesh.segments;
      for(let j=0;j<mesh.sides;j++){
        const k=(j+1)%mesh.sides,a=verts[i][j],b=verts[next][j],c=verts[next][k],d=verts[i][k];
        const n=unit([a.n[0]+b.n[0]+c.n[0]+d.n[0],a.n[1]+b.n[1]+c.n[1]+d.n[1],a.n[2]+b.n[2]+c.n[2]+d.n[2]]);
        // Back-face culling also avoids painter artifacts at crossing loops.
        if(n[2]<-.12)continue;
        const lit=Math.max(0,dot(n,leftLight)), side=Math.max(0,dot(n,rightLight)), top=Math.max(0,dot(n,topLight));
        const facing=clamp(n[2],0,1);
        const rim=Math.pow(1-facing,2.7);
        const spec=Math.pow(Math.max(0,dot(n,SPEC_LIGHT)),18);
        const caustic=Math.pow(Math.max(0,Math.cos(a.u*2+a.t*3.0-.5)),9)*Math.max(.15,lit)*.38;
        const signal=(a.strength+b.strength+c.strength+d.strength)/4;
        const glint=spec*.95+caustic*.75+signal*1.05;
        const wave=.5+.5*Math.sin(a.t*3.0+a.u*.7+.8);
        const color=[
          Math.round(clamp(30+84*lit+52*side+44*rim+25*wave+109*glint,0,255)),
          Math.round(clamp(13+30*lit+16*side+33*top+20*rim+142*glint,0,255)),
          Math.round(clamp(53+112*lit+77*side+70*rim+40*wave+84*glint,0,255))
        ];
        polys.push({a,b,c,d,z:(a.z+b.z+c.z+d.z)*.25,fill:'rgb('+color.join(',')+')'});
      }
    }
    polys.sort((a,b)=>a.z-b.z);
    ctx.lineJoin='round';ctx.lineWidth=.8;
    for(const q of polys){
      ctx.beginPath();ctx.moveTo(q.a.x,q.a.y);ctx.lineTo(q.b.x,q.b.y);ctx.lineTo(q.c.x,q.c.y);ctx.lineTo(q.d.x,q.d.y);ctx.closePath();
      ctx.fillStyle=q.fill;ctx.strokeStyle=q.fill;ctx.fill();ctx.stroke();
    }
    return {faces:polys.length,pulseActive};
  }

  function mount(){
    const canvas=document.getElementById('vc-prism-canvas');
    const pulseButton=document.getElementById('vc-prism-pulse');
    if(!canvas||!pulseButton)return;
    const ctx=canvas.getContext('2d',{alpha:true});
    if(!ctx){canvas.hidden=true;pulseButton.hidden=true;return}
    const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
    let visible=true,raf=0,last=0,lastDraw=0,w=0,h=0,dpr=1,drag=null,vx=0,vy=0,pulse=null;
    let state={yaw:-.42,pitch:.50,time:0,pulse:null};
    const detail=window.matchMedia('(max-width:660px)').matches?'low':'high';
    function updateSize(){
      const rect=canvas.getBoundingClientRect();
      if(rect.width<1||rect.height<1)return;
      w=rect.width;h=rect.height;
      dpr=Math.min(1.5,window.devicePixelRatio||1);
      canvas.width=Math.max(1,Math.round(w*dpr));canvas.height=Math.max(1,Math.round(h*dpr));
      ctx.setTransform(dpr,0,0,dpr,0,0);
      render(performance.now());
    }
    function render(now){
      if(!w||!h)return;
      state.time=now/1000;state.pulse=pulse;
      draw(ctx,w,h,state,detail);
    }
    function active(){return visible&&!document.hidden&&canvas.isConnected&&canvas.getClientRects().length>0}
    function requestFrame(){if(!raf&&active())raf=requestAnimationFrame(frame)}
    function frame(now){
      raf=0;if(!active()){last=0;return}
      const dt=last?Math.min(.05,(now-last)/1000):.016;last=now;
      if(!drag&&!reduced.matches){
        // Momentum eases into a gentle resting turn rather than snapping.
        state.yaw+=vx*dt+.12*dt;state.pitch=clamp(state.pitch+vy*dt,-1.26,1.26);
        vx*=Math.exp(-dt*3.8);vy*=Math.exp(-dt*4.2);
      }
      if(pulse&&now/1000-pulse.start>=2.2)pulse=null;
      const interval=detail==='low'?1000/29:1000/42;
      if(now-lastDraw>=interval-2||drag){render(now);lastDraw=now}
      if(!reduced.matches||drag||pulse)requestFrame();
    }
    function firePulse(){
      const now=performance.now();
      if(reduced.matches){state.yaw+=.13;render(now);return}
      pulse={start:now/1000,offset:state.yaw%TAU};
      render(now);requestFrame();
    }
    canvas.addEventListener('pointerdown',e=>{
      if(e.button!==0&&e.pointerType==='mouse')return;
      if(drag)return;
      drag={id:e.pointerId,x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,t:performance.now(),distance:0};vx=0;vy=0;
      try{canvas.setPointerCapture(e.pointerId)}catch(_){}
      canvas.classList.add('is-dragging');
      requestFrame();
    });
    canvas.addEventListener('pointermove',e=>{
      if(!drag||e.pointerId!==drag.id)return;
      const now=performance.now(),dt=Math.max(.012,(now-drag.t)/1000),dx=e.clientX-drag.x,dy=e.clientY-drag.y;
      drag.distance+=Math.hypot(dx,dy);
      const ax=dx*.010,ay=dy*.010;
      state.yaw+=ax;state.pitch=clamp(state.pitch+ay,-1.26,1.26);
      vx=clamp(vx*.42+(ax/dt)*.58,-5,5);vy=clamp(vy*.42+(ay/dt)*.58,-3,3);
      drag.x=e.clientX;drag.y=e.clientY;drag.t=now;
      if(reduced.matches){vx=0;vy=0;render(now)}else requestFrame();
    });
    function finish(e,cancelled){
      if(!drag||e.pointerId!==drag.id)return;
      const still=drag.distance<9;drag=null;canvas.classList.remove('is-dragging');
      try{if(canvas.hasPointerCapture(e.pointerId))canvas.releasePointerCapture(e.pointerId)}catch(_){}
      if(cancelled===true){vx=0;vy=0}else if(still)firePulse();
      requestFrame();
    }
    canvas.addEventListener('pointerup',e=>finish(e,false));
    canvas.addEventListener('pointercancel',e=>finish(e,true));
    canvas.addEventListener('lostpointercapture',e=>finish(e,true));
    canvas.addEventListener('keydown',e=>{
      if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown',' ','Enter'].includes(e.key))return;
      e.preventDefault();
      if(e.key==='ArrowLeft')state.yaw-=.21;
      if(e.key==='ArrowRight')state.yaw+=.21;
      if(e.key==='ArrowUp')state.pitch=clamp(state.pitch-.16,-1.26,1.26);
      if(e.key==='ArrowDown')state.pitch=clamp(state.pitch+.16,-1.26,1.26);
      if(e.key===' '||e.key==='Enter')firePulse();else render(performance.now());
      requestFrame();
    });
    pulseButton.addEventListener('click',firePulse);
    function resume(){last=0;updateSize();requestFrame()}
    if('ResizeObserver' in window)new ResizeObserver(resume).observe(canvas);
    else window.addEventListener('resize',resume,{passive:true});
    if('IntersectionObserver' in window){
      new IntersectionObserver(entries=>{
        visible=entries.some(e=>e.isIntersecting);
        if(visible)resume(); else{if(raf)cancelAnimationFrame(raf);raf=0;last=0;vx=0;vy=0}
      },{threshold:.01}).observe(canvas);
    }
    document.addEventListener('visibilitychange',()=>{
      if(document.hidden){if(raf)cancelAnimationFrame(raf);raf=0;last=0}else resume();
    });
    if(reduced.addEventListener)reduced.addEventListener('change',resume);
    updateSize();requestFrame();
  }
  if(typeof module!=='undefined'&&module.exports){module.exports={draw,geometry};}
  if(typeof window!=='undefined'&&typeof document!=='undefined'){
    if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
  }
})(typeof globalThis!=='undefined'?globalThis:this);
