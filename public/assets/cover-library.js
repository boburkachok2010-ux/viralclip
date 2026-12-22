window.VCPlates=Array(8).fill(18);
// Each id has its own art plate. Persist only integers, no clip names or content.
(() => {
'use strict';
const groups=window.VCPlates, all=groups.flatMap((n,g)=>Array.from({length:n},(_,k)=>({g,k})));
const key='vc.plate.order.70', cache=new Map();
let memory=null;
const shape=id=>(all[id].g*5+all[id].k*7)%12;
const family=id=>[0,1,3,2,4,1,5,5][all[id].g];
function read(){
 try{
   const raw=JSON.parse(localStorage.getItem(key));
   if(Array.isArray(raw)&&raw.length<=all.length&&new Set(raw).size===raw.length&&raw.every(n=>Number.isInteger(n)&&n>=0&&n<all.length))return raw;
 }catch{}
 return memory||[];
}
function pick(styles,visible=[]){
 let used=read(), result=[],avoid=used.slice(-6);
 for(const style of styles){
   if(used.length===all.length){avoid=used.slice(-6);used=[]}
   const available=all.map((_,i)=>i).filter(i=>!used.includes(i));
   let best=-Infinity,id;
   for(const i of available){
     const recent=[...result,...visible];
     const score=Math.random()*3+(family(i)===style?2:0)-(recent.some(j=>all[j]?.g===all[i].g)?6:0)
      -(recent.some(j=>all[j]&&shape(j)===shape(i))?5:0)-(result.includes(i)?500:0)-(avoid.includes(i)?50:0)-(visible.includes(i)?100:0);
     if(score>best){id=i;best=score}
   }
   used.push(id);result.push(id);
 }
 memory=used;
 try{localStorage.setItem(key,JSON.stringify(used))}catch{}
 return result;
}
async function load(id,loader){
 const {g,k}=all[id];
 if(!cache.has(g)){
   const entry=loader('/assets/plate70-'+g+'.webp').catch(e=>{cache.delete(g);throw e});
   cache.set(g,entry);
   if(cache.size>4)cache.delete(cache.keys().next().value);
 }
 const im=await cache.get(g);
 const ink=['ff3029 fa7651 ff1948','39d6ff 68f5fa 84afff','ffcf14 ff7823 ffee50','ffbf49 fca96b ffd695','c82120 175779 6f3989','ad79ff fe69cf 77dfff','62edac bbea39 21d5ba','ffd693 ff4848 e3ecfa'][g].split(' ')[Math.floor(k/6)];
 return {im,id,g,k,ink:'#'+ink,shape:shape(id),cols:Math.ceil(Math.sqrt(groups[g]*2)),stage:family(id)};
}
window.VCDeck={pick,load,count:all.length,shape,family};
})();
