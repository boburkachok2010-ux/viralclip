'use strict';
// Exercise the real validators with local responses. No network access or keys required.
const assert=require('node:assert/strict');
const studio=require('../studio-service'),engine=require('../campaign-engine');
const director=require('../frame-director'), fs=require('node:fs'),path=require('node:path');
const example=require('../examples/IELTS_7_days_RU.json').plan;
const b={days:30,startDate:'2026-12-20',niche:'Toshkent o‘quv markazi',products:'IELTS',audience:'Ota-onalar',weeklyMinutes:180,language:'uz'};
function validateSample(){
  assert.equal(example.calendar.length,7);
  engine.direction(example,1);engine.weekRows(example,[1,2,3,4,5,6,7],180);
  studio.normalizeStrategy(example,7);
  assert.throws(()=>studio.parseBrief({...b,startDate:'2026-02-30'}));
  assert.throws(()=>studio.parseBrief({...b,weeklyMinutes:12}));
  for(const vertical of Object.keys(engine.verticals))assert.equal(studio.parseBrief({...b,vertical}).brief.vertical,vertical);
  const html=fs.readFileSync(path.join(__dirname,'../public/index.html'),'utf8');
  for(const [,p] of html.matchAll(/(?:src|href)="\/(assets\/[\w.-]+)(?:\?|")/g))assert(fs.existsSync(path.join(__dirname,'../public',p)),p);
  for(const asset of ['manrope-vc.woff2','prism-pocket.webp','prism-ultra.webp'])assert(fs.statSync(path.join(__dirname,'../public/assets',asset)).size>5120);
  assert.throws(()=>director.parse({topic:'Test',frames:[{time:0,src:'bad'}]}));
  const frames=[{id:'F1',score:.95},{id:'F2',score:.4}];
  const input={brief:{topic:'Test cover',headline:'My headline'},frames};
  const out=director.compose(input,{options:[{frame:'F1',headline:'Generated',align:'top',why:'Unobstructed'},{frame:'F9',headline:'Wrong',align:'bottom',why:'Invented'}]});
  assert(out.assisted&&out.options.length===3);
  assert(out.options.every(o=>o.frame!=='F9'&&o.headline===input.brief.headline));
  assert.equal(director.compose(input).assisted,false);
}
let repairs=0,duplicateRepaired=false;
const mock={chat:{completions:{create:async req=>{
 const m=JSON.parse(req.messages[1].content);
 assert.equal(m.focus,'education');assert.match(m.language,/Uzbek/);
 if(m.week===1){assert.equal(m.dates[0].weekday,'Sun');assert.equal(m.dates[0].date,'2026-12-20')}
 if(m.week===5){assert.equal(m.dates[1].date,'2027-01-18');assert.equal(m.dates.length,2)}
 const body=m.step==='calendar'?{calendar:m.numbers.map((day,i)=>({...example.calendar[i],day,topic:'Topic '+day}))}:
   {...example,campaign:{...example.campaign,weeks:Array.from({length:5},(_,i)=>({...example.campaign.weeks[0],focus:'Week '+i}))}};
 if(m.week===3&&++repairs===1)body.calendar[0].minutes=181;
 if(m.week===2){if(!m.avoidTopics.length)body.calendar[0].topic='Topic 1';else duplicateRepaired=true}
 return {choices:[{message:{content:JSON.stringify(body)}}]};
}}}};
(async()=>{
 validateSample();
 const r=await studio.buildStrategy(mock,studio.parseBrief(b),'local');
 assert.equal(repairs,2);assert(duplicateRepaired);
 assert.equal(r.calendar.length,30);assert.equal(new Set(r.calendar.map(n=>n.topic)).size,30);
 console.log('PASS: Studio, cover selection, sample, dates, workload, duplicate topics and public assets');
})().catch(err=>{console.error(err);process.exitCode=1});
