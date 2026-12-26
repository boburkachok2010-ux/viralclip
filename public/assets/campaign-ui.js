(function(){
'use strict';
const dict={};
for(const line of `
load|Открыть сохранённый план|Open saved plan|Saqlangan rejani ochish
save|Сохранить проект|Save project|Loyihani saqlash
badFile|Выбери файл плана JSON, сохранённый в ViralClip.|Choose a plan JSON saved from ViralClip.|ViralClip’dan saqlangan JSON reja faylini tanlang.
overwrite|Открыть другой план? Несохранённые отметки и показатели текущего плана будут потеряны.|Open a different plan? Unsaved tasks and metrics in this one will be lost.|Boshqa rejani ochasizmi? Saqlanmagan belgilar va natijalar yo‘qoladi.
resume|Чтобы продолжить позже, сохрани проект с отметками и показателями в файл JSON. Открыть его снова можно над брифом.|Save the project as a JSON file to keep tasks and results. Reopen it above the brief.|Vazifalar va natijalarni saqlash uchun loyihani JSON fayliga yuklab oling. Uni brif tepasidan oching.
draft|Бесплатный черновик|Free draft|Bepul qoralama
fallback|ИИ не вернул полную стратегию. Ниже рабочий календарь по твоему брифу, составленный по шаблону.|AI did not return a full strategy. The calendar below uses your brief and an offline template.|AI to‘liq strategiyani qaytarmadi. Quyidagi taqvim brif va tayyor andoza asosida tuzildi.
partial|Готовые разделы сохранены. По шаблону составлены недели|Completed sections were kept. Weeks based on a template|Tayyor bo‘limlar saqlandi. Andoza asosida tuzilgan haftalar
localWeek|Неделя по шаблону|Template week|Andoza asosidagi hafta
adjusted|Для этой недели время задач распределено пропорционально лимиту. Если времени мало, сократи объём съёмки.|Task times were fitted to the weekly limit. Reduce filming scope if needed.|Vazifalar vaqti haftalik chegaraga moslandi. Zarur bo‘lsa, suratga olish hajmini kamaytiring.
retryHint|Бриф остался в форме. Можно сохранить черновик и позже повторить запрос.|Your brief is still in the form. Save the draft and try again later.|Brif shaklda saqlandi. Qoralamani yuklab olib keyinroq urinib ko‘ring.
industry|Сфера бизнеса|Industry|Biznes sohasi
auto|Определить из брифа|Infer from brief|Brifdan aniqlash
education|Образование|Education|Ta’lim
food|Кафе и рестораны|Food and cafés|Kafe va restoranlar
software|IT и SaaS|Software and SaaS|IT va SaaS
health|Медицина|Healthcare|Tibbiyot
beauty|Красота и уход|Beauty services|Go‘zallik xizmatlari
property|Недвижимость|Real estate|Ko‘chmas mulk
travel|Туризм и отели|Travel and hotels|Turizm va mehmonxonalar
ecommerce|Магазины и онлайн-торговля|Retail and e-commerce|Do‘konlar va onlayn savdo
fitness|Спорт и фитнес|Sports and fitness|Sport va fitnes
automotive|Автомобили и сервис|Automotive|Avto va servis
finance|Финансовые услуги|Financial services|Moliyaviy xizmatlar
b2b|B2B и производство|B2B and manufacturing|B2B va ishlab chiqarish
local|Локальные услуги|Local services|Mahalliy xizmatlar
creator|Авторы и творчество|Creators and arts|Ijodkorlar
general|Другая ниша|Other|Boshqa soha
capacity|Минут на контент в неделю|Minutes per week for content|Kontentga haftasiga necha daqiqa
timePh|Например, 180|For example, 180|Masalan, 180
buyer|Как клиент решает купить|How your customer decides|Mijoz qanday qaror qiladi
proof|Что можно показать в качестве доказательства?|What proof can you show?|Qanday dalil ko‘rsata olasiz?
proofPh|Пример работы, фрагмент урока, отзыв с разрешением|Work sample, lesson clip, approved review|Ish namunasi, darsdan parcha, ruxsatli fikr
objection|Почему откладывают покупку?|Why do buyers hesitate?|Nega xaridni kechiktirishadi?
objectionPh|Например, не уверены, что хватит времени|For example, limited time|Masalan, vaqt yetishmasligi
channel|Где принимаете заявки?|Where do enquiries go?|Murojaatlarni qayerda olasiz?
budget|Бюджет с валютой на весь период|Total budget with currency|Davr uchun byudjet va valyuta
exclusions|Чего нельзя обещать или показывать?|What must not be promised or shown?|Nimani va’da qilish yoki ko‘rsatish mumkin emas?
start|Первый день плана|Start date|Boshlanish sanasi
focus|Приоритет кампании|Campaign priority|Kampaniya ustuvorligi
validation|Что проверить у клиентов|What to validate with customers|Mijozlardan nimani aniqlash kerak
segments|Кто принимает решение|Who decides|Kim qaror qiladi
trigger|Момент выбора|Buying trigger|Tanlov vaqti
barrier|Сомнение|Barrier|Shubha
angle|Что показать|What to show|Nimani ko‘rsatish kerak
objections|Ответы на возражения|Objection handling|E’tirozlarga javoblar
proofLabel|Чем подтвердить|Proof needed|Dalil
response|Как ответить|Suggested reply|Tavsiya etilgan javob
conversation|Диалог после заявки|Inbound conversation|Murojaatdan keyingi suhbat
first|Первый ответ|First reply|Birinchi javob
qualify|Уточнить потребность|Clarifying question|Ehtiyojni aniqlash
next|Следующий шаг|Next step|Keyingi qadam
followup|Повторно, если клиент согласен|Follow up with permission|Rozilik bilan qayta bog‘lanish
copy|Копировать|Copy|Nusxalash
copied|Скопировано|Copied|Nusxalandi
copyManual|Выдели текст и скопируй|Select the text to copy|Matnni belgilang va nusxalang
weeks|План по неделям|Weekly plan|Haftalik reja
asset|Подготовить|Prepare|Tayyorlash
decision|Как принять решение|Decision rule|Qaror mezoni
minutes|мин|min|daq
publish|Публикация|Publish|Nashr
work|Работа за кадром|Production|Tayyorgarlik
copyReady|Текст публикации|Caption|Post matni
note|Рабочая заметка|Production note|Ishchi izoh
completed|Выполнено|Completed|Bajarildi
calendar|Календарь|Calendar|Taqvim
tracker|Фактические результаты|Actual results|Haqiqiy natijalar
reach|Охват|Reach|Qamrov
leads|Заявки|Enquiries|Murojaatlar
sales|Продажи|Sales|Sotuvlar
ratio1|Заявки / охват|Enquiries / reach|Murojaatlar / qamrov
ratio2|Продажи / заявки|Sales / enquiries|Sotuvlar / murojaatlar
visit|Вноси итоговые цифры за сопоставимые недели. Пустые поля не считаются нулями. Выгрузи результаты в CSV до закрытия страницы.|Enter comparable weekly totals. Blanks are not zeros. Export CSV before leaving the page.|Taqqoslanadigan haftalik natijalarni kiriting. Bo‘sh maydon nol emas. Yopishdan oldin CSV faylni yuklab oling.
carry|Перенести показатели в новый бриф|Use metrics in the next brief|Natijalarni keyingi brifga o‘tkazish
full|Поле в брифе заполнено. Сохрани результаты в CSV.|Brief field is full. Save results as CSV.|Brif maydoni to‘la. Natijalarni CSV shaklida saqlang.
tooBig|Заявок или продаж больше, чем на предыдущем этапе. Проверь период и способ подсчёта.|A later step exceeds the previous one. Check your period and attribution.|Keyingi bosqich soni oldingisidan katta. Davr va hisoblash usulini tekshiring.
out|Скачать календарь ICS|Download calendar ICS|ICS taqvimini yuklash
go|К задачам|View tasks|Vazifalar
exportStats|Результаты CSV|Results CSV|Natijalar CSV
download|Сохранить PDF|Save as PDF|PDF saqlash
fill|Заполни хотя бы один показатель|Enter at least one metric|Kamida bitta ko‘rsatkichni kiriting
`.trim().split('\n')){const [k,...a]=line.split('|');dict[k]=a}
const $=id=>document.getElementById(id);
const e=(tag,cls,value)=>{const x=document.createElement(tag);x.className=cls||'';if(value!==undefined)x.textContent=value;return x};
function action(label,fn){const n=e('button','btn-ghost',label);n.type='button';n.addEventListener('click',fn);return n}
const intl=(value)=>value.toISOString().slice(0,10);
const today=()=>{const d=new Date();return intl(new Date(d.getTime()-d.getTimezoneOffset()*60000))};
function dated(start,offset){const d=new Date(start+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+offset);return intl(d)}
const safe=s=>String(s||'').replace(/\\/g,'\\\\').replace(/\r?\n/g,'\\n').replace(/[,;]/g,a=>'\\'+a);
function fold(line){let total=0,out='';const bytes=new TextEncoder();for(const ch of line){const size=bytes.encode(ch).length;if(total+size>73){out+='\r\n ';total=1}out+=ch;total+=size}return out}
function ics(p){
 const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//ViralClip//Studio//EN','CALSCALE:GREGORIAN'];
 const stamp=new Date().toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'');
 for(const r of p.calendar){
   const d=i=>dated(p.start,i).replace(/-/g,'');
   lines.push('BEGIN:VEVENT','UID:'+p.uid+'-'+r.day+'@viralclip','DTSTAMP:'+stamp,'DTSTART;VALUE=DATE:'+d(r.day-1),'DTEND;VALUE=DATE:'+d(r.day),'SUMMARY:'+safe(r.topic),'DESCRIPTION:'+safe([r.format,r.hook,r.execution,r.copy,r.cta,r.kpi].join('\n')),'END:VEVENT');
 }
 return lines.concat('END:VCALENDAR','').map(fold).join('\r\n');
}
window.VCCampaign=function(B,download){
 const t=k=>dict[k][B.lang()==='uz'?2:B.lang()==='en'?1:0];
 const fmt=s=>new Intl.DateTimeFormat(({ru:'ru-RU',uz:'uz-UZ',en:'en-US'})[B.lang()],{timeZone:'UTC',day:'numeric',month:'short'}).format(new Date(s+'T00:00:00Z'));
 function translate(){
  document.querySelectorAll('[data-cmp]').forEach(x=>x.textContent=t(x.dataset.cmp));
  document.querySelectorAll('[data-cmp-ph]').forEach(x=>x.placeholder=t(x.dataset.cmpPh));
  if(!$('vcStart').value)$('vcStart').value=today();
 }
 function payload(){return Object.fromEntries(['vertical','weeklyMinutes','proof','objection','channel','budget','exclusions'].map(k=>[k,$('cmp-'+k).value.trim()]))}
 function setup(p,start){p.start=start||today();p.uid=window.crypto?.randomUUID?.()||String(Date.now());p.done=[];p.observed=(p.campaign?.weeks||[]).map(()=>({reach:'',leads:'',sales:''}))}
 function saved(p){
  const {fresh,...exported}=p;
  const pack=JSON.stringify({format:'ViralClip Studio 1',plan:exported});
  download(new Blob([pack],{type:'application/json'}),'ViralClip_'+p.start+'.json');
 }
 // Read a plan as local data. Never upload a project file or evaluate its contents.
 function checkProject(obj){
  const p=obj.plan;delete p.fresh;
  const yes=b=>{if(!b)throw Error('Invalid project')};
  const list=(a,min,max,fn)=>{yes(Array.isArray(a)&&a.length>=min&&a.length<=max);a.forEach(fn)};
  const str=v=>yes(typeof v==='string'&&v.length<=1200&&!v.includes('\r'));
  const fields=(v,keys)=>keys.split(' ').forEach(k=>str(v[k]));
  yes(obj.format==='ViralClip Studio 1'&&[7,14,30].includes(p.calendar.length));
  const days=p.calendar.length,n=Math.ceil(days/7);
  fields(p,'title uid start');if(p.brand!=null)str(p.brand);
  yes(/^[a-zA-Z0-9-]{1,70}$/.test(p.uid)&&/^(20\d\d|2100)-\d\d-\d\d$/.test(p.start)&&p.start===dated(p.start,0));
  if(p.draft){
   list(p.draftWeeks,1,n,x=>yes(Number.isInteger(x)&&x>0&&x<=n));
   fields(p.issue,'code error error_ru error_uz');
  }
  if(p.timesAdjusted)list(p.timesAdjusted,0,n,x=>yes(Number.isInteger(x)&&x>0&&x<=n));
  if(p.compact){yes(p.draft===true);str(p.positioning.audience)}
  list(p.profile.palette,3,3,c=>yes(typeof c==='string'&&/^#[0-9a-f]{6}$/i.test(c)));
  if(!p.compact){
  fields(p.positioning,'promise audience differentiator offer funnel');
  fields(p.profile,'display_name bio cta link avatar visual_direction type');
  list(p.profile.pinned,3,3,str);list(p.profile.highlights,3,5,str);
  list(p.profile.grid,9,9,r=>{fields(r,'label type visual');yes([0,1,2].includes(r.tone))});
  list(p.pillars,3,5,r=>fields(r,'name purpose formats share'));
  for(const k of ['distribution','community','conversion','production'])list(p.growth[k],2,5,str);
  list(p.growth.tests,2,4,r=>fields(r,'hypothesis metric decision'));
  list(p.measurement,3,6,r=>fields(r,'metric baseline target cadence action'));
  list(p.next_actions,3,6,str);list(p.assumptions,0,6,str);
  }
  const a=p.campaign;
  fields(a,'priority validation vertical');yes(Object.hasOwn(dict,a.vertical));
  yes(a.weeklyMinutes===null||(Number.isInteger(a.weeklyMinutes)&&a.weeklyMinutes>=30&&a.weeklyMinutes<=2400));
  if(!p.compact)fields(a.conversation,'first qualify next followup');
  list(a.weeks,n,n,w=>fields(w,'focus asset decision'));
  if(!p.compact)list(a.objections,2,4,r=>fields(r,'question proof response'));
  if(!p.compact)list(a.segments,2,3,r=>fields(r,'name trigger barrier angle'));
  list(p.calendar,days,days,(r,i)=>{
    yes(r.day===i+1&&Number.isInteger(r.minutes)&&r.minutes>0&&r.minutes<=1440&&typeof r.publish==='boolean');
    fields(r,'topic stage objective format execution hook cover cta kpi proof copy');
  });
  list(p.done,0,days,i=>yes(Number.isInteger(i)&&i>0&&i<=days));yes(new Set(p.done).size===p.done.length);
  list(p.observed,n,n,x=>{for(const k of ['reach','leads','sales']){str(x[k]);yes(/^\d{0,10}$/.test(x[k])&&Number(x[k])<=1e9)}});
  return p;
 }
 function projects(ready){
  const input=$('vcProjectFile'),button=$('vcProjectOpen'),message=$('vcProjectError');
  button.onclick=()=>input.click();
  input.onchange=async()=>{
    const f=input.files[0];input.value='';message.textContent='';
    if(!f)return;
    try{
      if(f.size>512000)throw Error('File size');
      const object=JSON.parse(await f.text());
      const p=checkProject(object);
      if(!$('smmResult').hidden&&!confirm(t('overwrite')))return;
      ready(p);
    }catch{message.textContent=t('badFile')}
  };
 }
 function buttonCopy(text){
  const n=action(t('copy'),async()=>{try{await navigator.clipboard.writeText(text);n.textContent=t('copied')}catch{n.textContent=t('copyManual')}setTimeout(()=>n.textContent=t('copy'),2000)});n.classList.add('vc-copy');return n;
 }
 function part(target,label,body,copy=false){
  const box=e('div','vc-copyline'),text=e('p','',body);box.append(e('strong','',t(label)),text);if(copy)box.append(buttonCopy(body));target.append(box);
 }
 function detail(title){const n=e('details','vcs-details vc-detail');n.append(e('summary','',t(title)));return n}
 function addStrategy(root,p,buttons){
  if(!p.campaign)return;
  const a=p.campaign;
  const jump=action(t('go'),()=>$('vcPlanCalendar').scrollIntoView({block:'start'}));
  buttons.prepend(jump,action(t('save'),()=>saved(p)));buttons.append(action(t('out'),()=>download(new Blob([ics(p)],{type:'text/calendar;charset=utf-8'}),'ViralClip.ics')),action(t('download'),()=>{
    const ds=[...root.querySelectorAll('details')].filter(n=>!n.open);
    const clean=()=>{document.body.classList.remove('vc-print');ds.forEach(n=>n.open=false)};
    ds.forEach(n=>n.open=true);document.body.classList.add('vc-print');window.addEventListener('afterprint',clean,{once:true});window.print();
  }));
  const box=e('section','vcs-panel vc-priority');
  if(p.draft){
    const alert=e('div','vc-draft');
    alert.append(e('strong','',t('draft')),e('p','',p.compact?t('fallback'):t('partial')+' '+p.draftWeeks.join(', ')),e('p','',B.error(p.issue)));
    if(p.fresh)alert.append(e('small','',t('retryHint')));
    box.append(alert);
  }
  const info=e('div','vc-campaign-info');info.append(e('span','',t(a.vertical)),e('span','',fmt(p.start)+' – '+fmt(dated(p.start,p.calendar.length-1))));
  box.append(info,e('h3','',t('focus')),e('p','vc-focus-text',a.priority));part(box,'validation',a.validation);
  const tr=(ru,en,uz)=>B.lang()==='ru'?ru:B.lang()==='uz'?uz:en;
  const next=e('section','vc-priority');next.id='vcNextDay';box.append(next);
  next.refresh=()=>{
    next.replaceChildren();
    const todo=p.calendar.filter(x=>!p.done.includes(x.day));
    const item=todo.find(x=>dated(p.start,x.day-1)===today())||todo[0];
    if(!item){next.append(e('h3','',tr('План выполнен','Plan complete','Reja bajarildi')));return}
    next.append(e('small','',tr('Следующая задача','Up next','Keyingi vazifa')+' · '+fmt(dated(p.start,item.day-1))+' · '+item.minutes+' '+t('minutes')),e('h3','',item.topic));
    for(const v of [item.hook,item.execution,item.cta,item.kpi])if(v)next.append(e('p','',v));
    next.append(buttonCopy([item.topic,item.hook,item.execution,item.copy,item.cta,item.kpi].filter(Boolean).join('\n\n')));
    next.append(action(tr('Выполнено','Done','Bajarildi'),()=>{
      const cb=document.querySelector('#vcDayCheck'+item.day);if(cb&&!cb.checked)cb.click();
    }));
    const reminder=e('div','vc-duration');
    reminder.style.cssText='display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:16px 0';
    const input=e('input');input.type='time';input.value='18:00';input.setAttribute('aria-label',tr('Местное время','Local time','Mahalliy vaqt'));
    reminder.append(input,action(tr('Напоминание в календарь','Add calendar reminder','Taqvimga eslatma'),()=>{
      if(!input.value)return input.focus();
      const dt=new Date(dated(p.start,item.day-1)+'T'+input.value);
      const iso=date=>date.toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'');
      const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//ViralClip//Studio//EN','BEGIN:VEVENT','UID:'+p.uid+'-'+item.day+'-reminder@viralclip','DTSTAMP:'+iso(new Date()),'DTSTART:'+iso(dt),'DTEND:'+iso(new Date(+dt+Math.max(1,item.minutes)*60000)),'SUMMARY:'+safe(item.topic),'DESCRIPTION:'+safe([item.hook,item.execution,item.copy,item.cta,item.kpi].join('\n')),'BEGIN:VALARM','TRIGGER:-PT10M','ACTION:DISPLAY','DESCRIPTION:ViralClip','END:VALARM','END:VEVENT','END:VCALENDAR',''];
      download(new Blob([lines.map(fold).join('\r\n')],{type:'text/calendar;charset=utf-8'}),'ViralClip-'+item.day+'.ics')
    }));
    next.append(reminder,e('small','',tr('Местное время. Публикуешь вручную.','Local time. Publish manually.','Mahalliy vaqt. Qo‘lda joylang.')));
  };
  next.refresh();
  const track=e('div','vc-track');track.id='vcDone';box.append(track);
  const bar=e('progress','vc-progress');bar.max=p.calendar.length;bar.id='vcDoneProgress';box.append(bar,e('p','vcs-note vc-resume',t('resume')));
  if(p.compact){root.append(box);progress(p);return}
  const audience=detail('segments'),objections=detail('objections'),messages=detail('conversation');
  for(const s of a.segments){audience.append(e('h4','',s.name));for(const k of ['trigger','barrier','angle'])part(audience,k,s[k])}
  for(const o of a.objections){objections.append(e('h4','',o.question));part(objections,'proofLabel',o.proof);part(objections,'response',o.response,true)}
  for(const k of ['first','qualify','next','followup'])part(messages,k,a.conversation[k],true);
  const cols=e('div','vc-insights');cols.append(audience,objections,messages);box.append(cols);root.append(box);progress(p);
 }
 function progress(p){$('vcNextDay')?.refresh?.();if(!$('vcDone'))return;$('vcDone').textContent=t('completed')+' '+p.done.length+' / '+p.calendar.length;$('vcDoneProgress').value=p.done.length}
 function addWeek(week,p,i){
  if(!p.campaign)return;
  const data=p.campaign.weeks[i],sum=p.calendar.slice(i*7,i*7+7).reduce((v,x)=>v+x.minutes,0);
  const head=e('div','vc-week-info');head.append(e('b','',data.focus),e('span','',sum+(p.campaign.weeklyMinutes?' / '+p.campaign.weeklyMinutes:'')+' '+t('minutes')));
  if(p.draft&&p.draftWeeks.includes(i+1))head.prepend(e('span','',t('localWeek')));
  week.append(head);
  if(p.timesAdjusted?.includes(i+1))week.append(e('p','vcs-note',t('adjusted')));
  part(week,'asset',data.asset);part(week,'decision',data.decision);
 }
 function daily(day,body,p,row){
  if(!p.campaign)return;
  const summary=day.querySelector('summary');summary.firstElementChild.textContent=fmt(dated(p.start,row.day-1));
  body.prepend(e('div','vc-duration',(row.publish?t('publish'):t('work'))+' · '+row.minutes+' '+t('minutes')));
  part(body,row.publish?'copyReady':'note',row.copy,true);part(body,'proofLabel',row.proof);
  const label=e('label','vc-task');const input=e('input');input.type='checkbox';input.id='vcDayCheck'+row.day;input.checked=p.done.includes(row.day);
  day.classList.toggle('vc-finished',input.checked);
  input.onchange=()=>{p.done=p.done.filter(x=>x!==row.day);if(input.checked)p.done.push(row.day);day.classList.toggle('vc-finished',input.checked);progress(p)};
  label.append(input,e('span','',t('completed')));body.append(label);
 }
 function tracker(root,p){
  if(!p.campaign)return;
  const box=e('div','vcs-panel');box.append(e('h3','',t('tracker')),e('p','vcs-note',t('visit')));
  const stats=['reach','leads','sales'];const pct=(a,b)=>a!==''&&b!==''&&+b>0&&+a<=+b?(100*+a/+b).toFixed(1)+'%':'—';
  const calc=x=>[pct(x.leads,x.reach),pct(x.sales,x.leads)];
  p.observed.forEach((x,i)=>{
    const row=e('div','vc-kpis'),out=e('output','vc-rates');
    const render=()=>{const nums=calc(x);out.textContent=stats.slice(1).some((k,j)=>x[k]!==''&&x[stats[j]]!==''&&+x[k]>+x[stats[j]])?t('tooBig'):t('ratio1')+' '+nums[0]+'   ·   '+t('ratio2')+' '+nums[1]};
    row.append(e('b','',fmt(dated(p.start,i*7))+' – '+fmt(dated(p.start,Math.min(i*7+6,p.calendar.length-1)))));
    for(const k of stats){const label=e('label','vcs-field',t(k)),input=e('input');input.type='number';input.min='0';input.max='1000000000';input.placeholder='—';input.value=x[k];input.oninput=()=>{x[k]=input.validity.valid&&input.value!==''?String(Number(input.value)):'';render()};label.append(input);row.append(label)}
    render();row.append(out);box.append(row)
  });
  const actions=e('div','vcs-actions');
  const data=()=>p.observed.map((x,i)=>[dated(p.start,i*7),...stats.map(k=>x[k]),...calc(x)]);
  actions.append(action(t('exportStats'),()=>download(new Blob(['\uFEFF'+[[t('start'),...stats.map(t),t('ratio1'),t('ratio2')],...data()].map(r=>r.join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}),'ViralClip_metrics.csv')),
   action(t('carry'),evt=>{
    if(!p.observed.some(x=>stats.some(k=>x[k]!==''))){evt.currentTarget.textContent=t('fill');return}
    const m=$('smmMetrics');m.closest('details').open=true;
    const text=data().map(row=>row[0]+' '+stats.map((k,i)=>t(k)+' '+(row[i+1]||'—')).join(', ')).join('\n');
    if(!m.value.includes(text)){
      const merged=(m.value+'\n'+text).trim();
      if(merged.length>m.maxLength){evt.currentTarget.textContent=t('full');return}
      m.value=merged;
    }
    evt.currentTarget.textContent=t('carry');
    m.focus();m.scrollIntoView({block:'center'});
   }));box.append(actions);root.append(box)
 }
 translate();return {translate,payload,setup,projects,addStrategy,addWeek,daily,tracker,buttonCopy};
};
})();
