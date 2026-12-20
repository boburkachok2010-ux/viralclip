/* Offline training: npm install --no-save @napi-rs/canvas (only for retraining).
   No client footage, online telemetry or external training service. */
const {createCanvas,loadImage}=require('@napi-rs/canvas'),fs=require('node:fs'),path=require('node:path');
const {features,quality}=require('../public/assets/frame-ranker');
let seed=9701;function rnd(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
const integer=n=>Math.floor(rnd()*n);
const col=()=> 'hsl('+integer(360)+', '+(22+integer(48))+'%, '+(18+integer(65))+'%)';
async function main(){
 const dir=path.join(__dirname,'../public/assets'),photo=await loadImage(path.join(dir,'phone-demo-coffee.webp'));
 const data=[],hold=[];
 for(let scene=0;scene<320;scene++){
  const c=createCanvas(96,96),ctx=c.getContext('2d'),g=ctx.createLinearGradient(0,0,96,96);
  g.addColorStop(0,col());g.addColorStop(1,col());ctx.fillStyle=g;ctx.fillRect(0,0,96,96);
  if(scene%3===0&&scene<272)ctx.drawImage(photo,integer(200),integer(490),340,480,0,0,96,96);
  else{
   for(let j=0;j<16+integer(12);j++){ctx.fillStyle=col();ctx.beginPath();if(rnd()>.48)ctx.ellipse(integer(96),integer(96),3+integer(25),2+integer(25),rnd()*3,0,Math.PI*2);else ctx.rect(integer(96),integer(96),integer(40),integer(40));ctx.fill()}
   ctx.font='bold '+(11+integer(14))+'px sans-serif';ctx.fillStyle=rnd()>.5?'#eeeeef':'#161321';ctx.fillText(['24','OPEN','Fresh','idea','Toshkent','Studio'][integer(6)],3,20+integer(70));
  }
  const group=scene<272?data:hold;
  for(const kind of ['clean','blur','dark','blown']){
   const a=createCanvas(96,96).getContext('2d');if(kind==='blur')a.filter='blur('+(1.2+rnd()*3.2)+'px)';a.drawImage(c,0,0);
   let v=a.getImageData(0,0,96,96).data;
   let k=kind==='dark'?.09+rnd()*.27:kind==='blown'?1.8+rnd():1,b=kind==='blown'?integer(68):0;
   for(let i=0;i<v.length;i+=4)for(let j=i;j<i+3;j++)v[j]=v[j]*k+b;
   group.push([features(v).a,Number(kind==='clean')]);
  }
 }
 const ar=(n,f)=>Array.from({length:n},(_,i)=>f(i)),mean=f=>data.reduce((s,[x])=>s+f(x),0)/data.length;
 const mu=ar(8,j=>mean(x=>x[j])),std=ar(8,j=>Math.sqrt(mean(x=>(x[j]-mu[j])**2))||1);
 const weights=()=>rnd()*.6-.3,rows=ar(8,()=>ar(9,weights)),output=ar(9,weights),net={mu,std,rows,output};
 for(let epoch=0;epoch<52;epoch++)for(let j=0;j<data.length;j++){
   const [x,y]=data[integer(data.length)],z=x.map((n,i)=>Math.max(-5,Math.min(5,(n-mu[i])/std[i])));z.push(1);
   const h=rows.map(row=>Math.tanh(row.reduce((s,n,i)=>s+n*z[i],0)));h.push(1);
   const out=1/(1+Math.exp(-output.reduce((s,n,i)=>s+n*h[i],0))),delta=.021*(y-out)*(y?2:1);
   for(let r=0;r<8;r++){const d=delta*output[r]*(1-h[r]*h[r]);for(let i=0;i<9;i++)rows[r][i]+=d*z[i];}
   for(let i=0;i<9;i++)output[i]+=delta*h[i];
 }
 const val=hold.filter(([x,y])=>(quality(x,net)>.5)===!!y).length;
 console.log('training', data.length,'held out synthetic images',hold.length,'correct technical labels',val);
 if(val<hold.length*.8)throw Error('Quality checks failed');
 fs.writeFileSync(path.join(dir,'frame-weights.js'),'window.VCFrameWeights='+JSON.stringify(net,(k,v)=>typeof v==='number'?+v.toFixed(8):v)+';\n');
}
main().catch(e=>{console.error(e);process.exitCode=1});
