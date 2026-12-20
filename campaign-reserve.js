'use strict';
// A clearly identified, unbilled worksheet. It never impersonates a paid model response.
const locale=(language)=>(ru,en,uz)=>({ru,en,uz}[language]||ru);
function themes({language}){
 const t=locale(language);
 return [
 t('Сомнения перед выбором','Hesitations before buying','Tanlov oldidagi ikkilanish'),
 t('Как проходит первый шаг','What the first step looks like','Birinchi qadam qanday o‘tadi'),
 t('Как проверить качество','How to evaluate quality','Sifatni qanday tekshirish mumkin'),
 t('От вопроса к заявке','From question to enquiry','Savoldan murojaatgacha'),
 t('Разбор результатов','Review the results','Natijalarni tekshirish')
 ];
}
function week(input,i,focus){
 const {brief:b,days,language}=input,t=locale(language);
 const item=b.products.slice(0,105),channel=b.channel||'Direct',limit=b.weeklyMinutes||150;
 const proof=b.proof||t('Подготовь собственный пример без чужих личных данных.','Use a sample of your own without personal data.','Shaxsiy ma’lumotsiz o‘z misolingizni tayyorlang.');
 const replies=t('Уникальные ответы за сутки','Unique replies in 24 hours','24 soatdagi noyob javoblar');
 const step=t('Подготовка','Preparation','Tayyorgarlik');
 const count=Math.min(7,days-7*i);
 const jobs=[
  [step,t('Собрать вопросы','List questions','Savollarni yig‘ing'),b.objection||t('Что мешает принять решение?','What makes the decision difficult?','Qaror qabul qilishga nima xalaqit beradi?'),t('Выпиши один частый вопрос из обращений. Удали имена и контакты.','Pick one recurring enquiry. Remove names and contacts.','Murojaatlardan bitta savol tanlang. Ism va kontaktlarni olib tashlang.')],
  ['Reels',t('Показать один пример','Show one example','Bitta misol ko‘rsating'),t('Что видно на практике?','What does this look like in practice?','Bu amalda qanday ko‘rinadi?'),t('Сними исходную ситуацию и покажи одно действие крупным планом.','Film the starting point and one close-up of the process.','Dastlabki holatni va bitta amalni yaqin planda oling.')],
  ['Stories',t('Опрос','Poll','So‘rov'),t('Что важнее при выборе?','What matters most to you?','Tanlashda nima muhim?'),t('Предложи выбрать между двумя критериями. Добавь поле для своего ответа.','Offer two criteria and a free response box.','Ikkita mezon taklif qiling va javob maydonini qo‘shing.')],
  [step,t('Проверка материала','Check your proof','Dalilni tekshiring'),t('Чем подтвердить ответ?','What backs up your answer?','Javobni qanday asoslash mumkin?'),proof],
  [t('Карусель','Carousel','Karusel'),t('Критерии выбора','Selection criteria','Tanlov mezonlari'),t('Какие вопросы задать до покупки?','What should you ask before buying?','Xariddan oldin nimalarni so‘rash kerak?'),t('Собери три слайда. Вопрос, пример ответа, способ проверить его.','Make three slides with a question, a sample answer and a check.','Uchta slayd tayyorlang. Savol, javob va tekshirish usuli.')],
  [channel,t('Разобрать заявки','Review enquiries','Murojaatlarni ko‘ring'),t('Что вы хотите уточнить?','What would you like to clarify?','Nimani aniqlashtirmoqchisiz?'),t('Ответь на входящие сообщения. Спроси разрешение перед отправкой предложения.','Reply to inbound messages. Ask before sending an offer.','Kelgan xabarlarga javob bering. Taklif yuborishdan oldin ruxsat so‘rang.')],
  [t('Метрики','Metrics','Ko‘rsatkichlar'),t('Подвести итоги','Review outcomes','Natijalarni ko‘ring'),t('Откуда пришли заявки?','Which post led to enquiries?','Qaysi postdan murojaat keldi?'),t('Сопоставь обращения и охват за равные периоды. При малой выборке повтори тест.','Compare enquiries and reach over matching periods. Repeat if data is sparse.','Teng davrlarning murojaat va qamrovini solishtiring. Ma’lumot kam bo‘lsa sinovni takrorlang.')]
 ];
 return Array.from({length:count},(_,j)=>{
  const day=i*7+j+1,k=count===2?[5,6][j]:j;
  const [format,name,hook,execution]=jobs[k],publish=[1,2,4].includes(k)&&limit>=105;
  const cta=publish?t('Напиши свой вопрос','Send a question','Savolingizni yozing')+' · '+channel:t('Отметь результат в плане.','Record the result in the plan.','Natijani rejada belgilang.');
  return {day,minutes:Math.floor(limit/7)+(j<limit%7?1:0),topic:name+' · '+focus,stage:focus,objective:b.audience.slice(0,165)+' · '+focus,format,hook,execution,publish,proof,cta,cover:publish?hook:'',copy:publish?item+' — '+hook+' '+cta:item+' · '+execution,kpi:publish?replies:t('Выполнено к концу дня','Done by end of day','Kun oxirida tayyor')};
 });
}
function compact(input,vertical,issue){
 const t=locale(input.language),b=input.brief;
 const weeks=themes(input).slice(0,Math.ceil(input.days/7)).map(focus=>({focus,asset:b.proof||b.products,decision:t('Сравни долю заявок при сопоставимом охвате.','Compare enquiry rates at similar reach.','O‘xshash qamrovda murojaat ulushini solishtiring.')}));
 return {compact:true,draft:true,issue,draftWeeks:weeks.map((_,i)=>i+1),
  title:t('Рабочий календарь','Working calendar','Ish taqvimi')+' · '+(b.business_name||b.niche),
  positioning:{audience:b.audience},profile:{palette:['#281730','#DFACF2','#FFFFFF']},
  campaign:{vertical,weeks,weeklyMinutes:b.weeklyMinutes??null,priority:b.products,validation:b.objection||t('Что клиент хочет увидеть до покупки?','What does the customer want to see before purchasing?','Xaridor nimani oldindan ko‘rishni xohlaydi?')},
  calendar:weeks.flatMap((w,i)=>week(input,i,w.focus))};
}
module.exports={week,compact};
