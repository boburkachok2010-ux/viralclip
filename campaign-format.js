'use strict';
// One shape is shared by structured output, local diagnostics and bounded repair.
const text={type:'string'},number={type:'integer'},flag={type:'boolean'};
function obj(fields,extra={}){
 const properties={...Object.fromEntries(fields.split(' ').filter(Boolean).map(key=>[key,text])),...extra};
 return {type:'object',properties,required:Object.keys(properties),additionalProperties:false};
}
const many=(minItems,maxItems,items=text)=>({type:'array',items,minItems,maxItems});
const fixed=(n,items)=>many(n,n,items);
const fields='stage format topic objective hook execution cta kpi cover copy proof';
const schedule=n=>obj('',{calendar:fixed(n,obj(fields,{day:number,minutes:number,publish:flag}))});
const strategy=n=>obj('title',{
 positioning:obj('promise audience differentiator offer funnel'),
 profile:obj('display_name bio cta link avatar visual_direction type',{
   pinned:fixed(3),highlights:many(3,5),palette:fixed(3),grid:fixed(9,obj('label type visual',{tone:{type:'integer',enum:[0,1,2]}}))
 }),
 pillars:many(3,5,obj('name purpose formats share')),
 growth:obj('',{distribution:many(2,5),community:many(2,5),conversion:many(2,5),production:many(2,5),tests:many(2,4,obj('hypothesis metric decision'))}),
 measurement:many(3,6,obj('metric baseline target cadence action')),
 next_actions:many(3,6),assumptions:many(0,6),
 campaign:obj('priority validation',{
   segments:many(2,3,obj('name trigger barrier angle')),
   objections:many(2,4,obj('question proof response')),
   conversation:obj('first qualify next followup'),
   weeks:fixed(n,obj('focus asset decision'))
 })
});
function mismatch(value,schema,path='plan'){
 if(schema.type==='object'){
  if(!value||typeof value!=='object'||Array.isArray(value))return path;
  for(const [k,v] of Object.entries(schema.properties)){
   const bad=mismatch(value[k],v,path+'.'+k);if(bad)return bad;
  }
 }else if(schema.type==='array'){
   if(!Array.isArray(value)||value.length<schema.minItems||value.length>schema.maxItems)return path+' count '+schema.minItems+'..'+schema.maxItems;
   for(let i=0;i<value.length;i++){const bad=mismatch(value[i],schema.items,path+'['+i+']');if(bad)return bad}
 }else if(schema.type==='integer'?(!Number.isInteger(value)||(schema.enum&&!schema.enum.includes(value))):typeof value!==schema.type)return path;
 else if(schema.type==='string'&&!value.trim()&&!path.endsWith('.cover'))return path;
 return '';
}
function normal(value,schema){
 if(value==null)return value;
 if(schema.type==='object'&&typeof value==='object'&&!Array.isArray(value)){
   const result={};
   for(const [k,v] of Object.entries(schema.properties)){
     const camel=k.replace(/_(.)/g,(_,l)=>l.toUpperCase());
     result[k]=normal(value[k]??value[camel],v);
   }
   return result;
 }
 if(schema.type==='array'){
   if(typeof value==='string'&&schema.items===text)value=value.split(/\n|\s*;\s*/).map(v=>v.replace(/^[-•]\s*/, '').trim()).filter(Boolean);
   if(Array.isArray(value))return value.map(x=>normal(x,schema.items));
 }
 if(schema.type==='string'){
   if(typeof value==='number')return String(value);
   if(Array.isArray(value)&&value.every(x=>typeof x==='string'))return value.join(' · ');
 }
 if(schema.type==='integer'&&typeof value==='string'&&/^\s*\d+\s*(?:min(?:utes)?|мин(?:ут[ыа]?)?\.?|daq(?:iqa)?)?\s*$/i.test(value))return parseInt(value,10);
 if(schema.type==='boolean'&&/^(?:true|false|1|0|yes|no|да|нет|ha|yo‘q)$/i.test(String(value).trim()))return /^(?:true|1|yes|да|ha)$/i.test(String(value).trim());
 return value;
}
function canonical(raw,task,schema){
 if(task.step==='calendar'){
   const list=raw.calendar??raw.days??raw.week?.calendar??raw.plan?.calendar;
   const out=normal({calendar:list},schema),a=out.calendar;
   if(Array.isArray(a)&&a.length===task.numbers.length&&a.every(v=>v&&typeof v==='object')){
     // Some models restart at day 1 on each week, even with global day numbers.
     if(a.every((v,i)=>v.day===i+1)||a.every(v=>v.day==null))a.forEach((v,i)=>v.day=task.numbers[i]);
     else if(new Set(a.map(v=>v.day)).size===a.length&&a.every(v=>task.numbers.includes(v.day)))a.sort((u,v)=>u.day-v.day);
   }
   return out;
 }
 const core=raw.plan?.profile?raw.plan:raw.strategy?.profile?raw.strategy:raw;
 const out=normal({...core,campaign:core.campaign||raw.campaign},schema);
 if(out.profile&&typeof out.profile==='object'){
  const p=out.profile;
  if(Array.isArray(p.palette))p.palette=p.palette.map(v=>typeof v==='string'?v.trim().replace(/^#?([0-9a-f]{6})$/i,'#$1').replace(/^#?([0-9a-f])([0-9a-f])([0-9a-f])$/i,'#$1$1$2$2$3$3'):v);
 }
 return out;
}
module.exports={schedule,strategy,mismatch,canonical};
