'use strict';
const assert=require('node:assert/strict');
const quality=require('../quality'),owner=require('../owner'),video=require('../video-audit');
const scenes=[
 ['Крупно два дня на доске','Thursday или Tuesday?'],
 ['Учитель читает приглашение','Thursday, sorry, Tuesday.'],
 ['Зачеркнуть Thursday','Sorry меняет ответ.'],
 ['Вписать Tuesday в бланк','Запиши последний день.']
].map(([shot,dialogue],i)=>({shot,dialogue,startSec:i*5,endSec:(i+1)*5}));
const script={openings:['Что запишешь в бланк?', 'Первый день здесь ловушка.'],payoff:'Tuesday',scenes};
assert.equal(quality.script(structuredClone(script),20).durationSec,20);
for(const mutate of [r=>r.openings.fill('Hi'),r=>r.scenes[2].startSec++,r=>r.scenes[0].dialogue='slow '.repeat(28),r=>r.scenes.pop()]){
 const copy=structuredClone(script);mutate(copy);assert.throws(()=>quality.script(copy,20));
}
const posts=[{index:1,caption:'Сложные карты IELTS'},{index:3,caption:'SAT Math'}];
const tips=['На карте покажи первую точку маршрута','Дай задачу SAT до показа решения','Укажи станцию метро рядом с центром'].map((detail,i)=>({detail,title:['Карта','Задача','Адрес'][i],screenshot_ref:['post:1','post:3','bio'][i],kpi:'Заявки за 7 дней'}));
assert.equal(quality.actions([...tips,tips[0]],posts).length,3);
assert.throws(()=>quality.actions([{...tips[0],screenshot_ref:'post:2'},...tips.slice(1)],posts));
assert.throws(()=>quality.actions(tips.map(a=>({...a,kpi:''})),posts));
const evidence=[0,10,19].map((start,i)=>({id:'F'+i,type:'frame',start,end:start}));
const cards=evidence.map((f,i)=>({title:'Кадр '+i,evidence_ids:[f.id],example:['Запиши дату','Зачеркни Thursday','Покажи Tuesday'][i],category:'visual',fix_steps:['Останови видео','Выдели ответ'],problem:'Мелкий текст',observation:'Бланк вдалеке',verification:'Проверь с телефона',confidence:'high'}));
const report=video.normalize({summary:'IELTS',scores:{hook:72,retention:65,readability:67,audio:95},cards:[...cards,{...cards[0],title:'Копия'},{...cards[1],evidence_ids:['X'],example:'missing',title:'X'}]},{evidence});
assert.deepEqual(report.cards.map(c=>c.t),[0,10,19]);assert.equal(report.scores.audio,null);
const u={coins:10,gift:{until:new Date(Date.now()+60000).toISOString(),left:100}};
owner.spend(u,20);assert.equal(u.coins,10);assert.equal(owner.balance(u),90);
u.gift.until='2001-01-01';assert.equal(owner.balance(u),10);assert.throws(()=>owner.spend(u,20));
u.paddle={live:{paid:{test:{plan:'studio',total:'2400',currency:'USD'}}},sandbox:{paid:{txn:{}},refunded:{txn:true}}};
const dto=owner.view({...u,hash:'private',sessions:[1]},()=> 'free',()=>false,'live');
assert.equal(dto.payments.length,2);assert(dto.payments.find(x=>x.env==='sandbox').refunded);assert(!('hash'in dto||'sessions'in dto));
console.log('PASS: script timing and openings, account evidence, video references and duplicates, gift expiry and payment view');
