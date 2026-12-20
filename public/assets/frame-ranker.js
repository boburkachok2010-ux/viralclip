/* Technical quality only. Visual subject and editorial judgement are separate. */
(function(root){
'use strict';
const WIDTH=96, HEIGHT=96;
function features(rgba){
 const y=new Float64Array(9216),thumbnail=new Float32Array(64);
 let mean=0,sq=0,black=0,white=0,grad=0,power=0,lap=0,near=0;
 for(let i=0;i<y.length;i++){
   const k=4*i,lum=(.2126*rgba[k]+.7152*rgba[k+1]+.0722*rgba[k+2])/255;
   y[i]=lum;mean+=lum;sq+=lum*lum;if(lum<.036)black++;if(lum>.964)white++;
   thumbnail[Math.floor((i%96)/12)+8*Math.floor(i/1152)]+=lum/144;
 }
 mean/=y.length;const contrast=Math.sqrt(Math.max(0,sq/y.length-mean**2));
 for(let r=1;r<95;r++)for(let x=1;x<95;x++){
   const i=r*96+x,delta=Math.abs(y[i+1]-y[i-1])+Math.abs(y[i+96]-y[i-96]);
   const dd=Math.abs(y[i]*4-y[i-96]-y[i+96]-y[i-1]-y[i+1]);
   grad+=delta;lap+=dd;power+=delta*delta;
   if(x>18&&x<78&&r>13&&r<82)near+=dd;
 }
 const a=[mean,contrast,black/y.length,white/y.length,grad/8836,Math.sqrt(power/8836),lap/(grad+1),near/4012];
 return {a,thumbnail};
}
function quality(x,net){
 const z=x.map((n,i)=>Math.max(-5,Math.min(5,(n-net.mu[i])/net.std[i])));
 const h=net.rows.map(row=>Math.tanh(z.reduce((s,n,i)=>s+row[i]*n,row[8])));
 return 1/(1+Math.exp(-h.reduce((sum,v,i)=>sum+v*net.output[i],net.output[h.length])));
}
function select(candidates,max=8){
 const picked=[],pool=candidates.slice(),duration=Math.max(.01,...pool.map(x=>x.time));
 const novelty=(x,y)=>x.thumbnail.reduce((s,v,i)=>s+Math.abs(v-y.thumbnail[i]),0)/64;
 while(pool.length&&picked.length<max){
   for(const f of pool){
     const dist=picked.length?Math.min(...picked.map(p=>novelty(p,f))):1;
     const space=picked.length?Math.min(...picked.map(p=>Math.abs(p.time-f.time)/duration)):1;
     f.rank=f.score*.58+.28*Math.min(1,dist/.15)+.14*Math.min(1,space*5);
   }
   pool.sort((a,b)=>b.rank-a.rank);picked.push(pool.shift());
 }
 return picked.sort((a,b)=>a.time-b.time);
}
const api={WIDTH,HEIGHT,features,quality,select};
if(typeof module!=='undefined')module.exports=api;else root.VCFrameRank=api;
})(typeof window==='undefined'?{}:window);
