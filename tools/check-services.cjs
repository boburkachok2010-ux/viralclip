'use strict';
// Offline fault-injection tests. No external service or real user account is used.
const assert = require('node:assert/strict');
const service = require('../studio-service');
const profile = require('../public-profile');
const ai = require('../ai-output');
const sample = require('../examples/IELTS_7_days_RU.json').plan;
const form = {language:'ru', niche:'Учебный центр', products:'Курсы математики и английского языка',
 audience:'Абитуриенты и их родители', goals:'leads', channel:'Instagram и Telegram',
 vertical:'education', days:14, weeklyMinutes:180, startDate:'2026-12-20'};
const reply = (data,finish_reason='stop') => ({choices:[{message:{content:JSON.stringify(data)},finish_reason}]});
const client = create => ({chat:{completions:{create}}});
function standard(m) {
 if (!m.week) return {...sample,campaign:{...sample.campaign,weeks:Array.from({length:m.weekCount},(_,i)=>({
   ...sample.campaign.weeks[0],focus:'Этап '+(i+1)}))}};
 return {calendar:m.numbers.map((day,i)=>({...sample.calendar[i],day,topic:'Занятие '+day,minutes:23}))};
}
function check(plan,b=form) {
 assert.equal(plan.calendar.length,b.days);
 assert.deepEqual(plan.calendar.map(r=>r.day),Array.from({length:b.days},(_,i)=>i+1));
 for(let i=0;i<b.days;i+=7){
   const rows=plan.calendar.slice(i,i+7);
   assert(rows.every(x=>Number.isInteger(x.minutes)&&x.minutes>=1&&x.copy&&x.hook));
   assert(rows.reduce((sum,r)=>sum+r.minutes,0)<=b.weeklyMinutes);
 }
}
async function run(responder,b=form) {
 const calls=[];
 const stub=client(async(req,opts)=>{
   assert.equal(opts.maxRetries,0);
   const msg=JSON.parse(req.messages[1].content);
   calls.push(msg.week||0);
   const answer=responder(msg,standard(msg),req);
   return answer?.choices ? answer : reply(answer);
 });
 const plan=await service.buildStrategy(stub,service.parseBrief(b),'gpt-4o-mini');
 check(plan,b);
 return {plan,calls};
}
async function main() {
 let r=await run((m,out,req)=>{
   assert.equal(req.response_format.json_schema.strict,true);
   if(m.week===2)out.calendar.forEach((row,i)=>{row.day=i+1;row.minutes='22 мин';row.publish='да'});
   return out;
 });
 assert(!r.plan.draft);
 assert.deepEqual(r.calls,[0,1,2]);
 r=await run((m,out)=>{
   if(m.week===2&&!m.correction)out.calendar[0].topic='Занятие 1';
   else if(m.week===2)assert.match(m.correction,/repeated topics/);
   return out;
 });
 assert(!r.plan.draft);
 assert.deepEqual(r.calls,[0,1,2,2]);
 r=await run((m,out)=>{
   if(m.week===1)out.calendar.forEach(x=>x.minutes=28);
   return out;
 });
 assert.deepEqual(r.plan.timesAdjusted,[1]);assert(!r.plan.draft);
 r=await run((m,out)=>m.week===2?reply({},'length'):out);
 assert.deepEqual(r.calls,[0,1,2,2]);
 assert(r.plan.draft&&!r.plan.compact);assert.deepEqual(r.plan.draftWeeks,[2]);
 assert.equal(r.plan.issue.code,'AI_LENGTH');assert.equal(r.plan.calendar[0].topic,'Занятие 1');
 r=await run((m,out,req)=>{
   if(req.response_format.type==='json_schema')throw Object.assign(Error('Unsupported response_format'),{status:400});
   return out;
 });
 assert(!r.plan.draft);assert.deepEqual(r.calls,[0,0,1,2]);
 const warn=console.warn,logs=[];
 try{
   console.warn=(...args)=>logs.push(args.join(' '));
   for(const language of ['ru','en','uz'])for(const days of [7,14,30]){
     const b={...form,language,days,weeklyMinutes:30};
     r=await run(()=>({title:'DO-NOT-LOG'}),b);
     assert(r.plan.draft&&r.plan.compact);assert.equal(r.plan.issue.code,'AI_OUTPUT');
     assert.deepEqual(r.calls,[0,0]);
   }
   assert(logs.some(line=>line.includes('plan.positioning')));
   assert(!logs.join('').includes('DO-NOT-LOG'));
 }finally{console.warn=warn}
 await assert.rejects(run(()=>reply({},'content_filter')),e=>e.code==='AI_BLOCKED');
 let attempts=0;
 const repaired=await ai.json(client(async()=>++attempts===1?reply({},'length'):reply({ok:true})),
   {model:'gpt-4o-mini',messages:[]},x=>x);
 assert(repaired.ok&&attempts===2);
 assert.throws(()=>ai.decode({choices:[{message:{content:'{broken'}}]}),e=>e.code==='AI_JSON');
 const env={APIFY_TOKEN:'local-only'};
 const load=async data=>profile.fetchInstagramProfile('@demo',env,async(url,opts)=>{
   assert(!url.includes(env.APIFY_TOKEN));
   assert.deepEqual(JSON.parse(opts.body),{usernames:['demo']});
   return {ok:true,json:async()=>[data]};
 });
 const pub=await load({username:'demo',biography:'School',followersCount:12,latestPosts:[{caption:'New lessons'}]});
 assert.equal(pub.followers,12);assert.match(pub.postsText,/New lessons/);
 assert((await load({username:'demo',private:true})).error);
 assert((await load({username:'other'})).error);
 console.log('PASS: 14-day brief, corrected weeks, partial recovery, 9 draft cases, API errors and public profile checks');
}
main().catch(e=>{console.error(e);process.exitCode=1});
