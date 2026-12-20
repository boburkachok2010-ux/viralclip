/* ViralClip Studio V6.2 — local UI, server-authorized generation, exportable art. */
(function(){
'use strict';
const B=window.VCStudioBridge;
if(!B||!document.getElementById('page-smm'))return;
const D={
pageTitle:['Студия продвижения','Growth Studio','Rivojlanish studiyasi'],
pageDesc:['От стратегии и внешнего вида профиля до календаря, метрик и готовых обложек Reels.','From a growth strategy and profile design to a calendar, KPIs and Reels covers.','Strategiya va profil dizaynidan taqvim, KPI va Reels muqovalarigacha.'],
balance:['Баланс Studio','Studio balance','Studio balansi'],
strategyTab:['Стратегия продвижения','Growth strategy','Rivojlantirish strategiyasi'],
strategyTabDesc:['7 / 14 / 30 дней','7 / 14 / 30 days','7 / 14 / 30 kun'],
coverTab:['Генератор обложек','Cover generator','Muqova generatori'],
coverTabDesc:['Дизайн бесплатно · PNG 9:16','Free design · 9:16 PNG','Bepul dizayn · PNG 9:16'],
briefTitle:['Бриф бренда','Brand brief','Brend haqida ma’lumot'],
briefDesc:['Чем конкретнее исходные данные, тем полезнее стратегия.','Specific inputs make a strategy more useful.','Aniq ma’lumot strategiyani foydaliroq qiladi.'],
niche:['Ниша *','Niche *','Soha *'],
nichePh:['Учебный центр, кофейня…','Learning center, café…','O‘quv markazi, qahvaxona…'],
product:['Продукт / услуга *','Product / service *','Mahsulot / xizmat *'],
productPh:['Что продаёте','What do you sell?','Nima sotasiz?'],
audience:['Целевая аудитория *','Target audience *','Maqsadli auditoriya *'],
audiencePh:['Кто клиент, что ему важно, город','Who is your customer, their needs, city','Mijoz kim, uning ehtiyoji va shahri'],
goal:['Главная цель','Main goal','Asosiy maqsad'],
leads:['Заявки / лиды','Leads','Murojaatlar'],
reach:['Охват и подписчики','Reach and followers','Qamrov va obunachilar'],
sales:['Продажи','Sales','Sotuvlar'],
trust:['Доверие и экспертность','Trust and authority','Ishonch va ekspertlik'],
period:['Период','Period','Davr'],
days7:['7 дней · 20 монет','7 days · 20 coins','7 kun · 20 tanga'],
days14:['14 дней · 35 монет','14 days · 35 coins','14 kun · 35 tanga'],
days30:['30 дней · 50 монет','30 days · 50 coins','30 kun · 50 tanga'],
advanced:['Профиль, предложение и ресурсы','Profile, offer and resources','Profil, taklif va resurslar'],
brand:['Название бренда','Brand name','Brend nomi'],
ig:['Instagram','Instagram','Instagram'],
geo:['География','Location','Hudud'],
usp:['Отличие от конкурентов','What makes you different','Raqobatchilardan farqingiz'],
competitors:['Конкуренты','Competitors','Raqobatchilar'],
tone:['Тон бренда','Brand voice','Brend ohangi'],
offer:['Текущий оффер и путь покупки','Current offer and buying journey','Joriy taklif va xarid yo‘li'],
currentProfile:['Что сейчас в профиле?','What is on your profile now?','Profilingizda hozir nima bor?'],
profilePh:['Bio, закрепы, тип публикаций, оформление','Bio, pinned posts, formats, visual style','Profil tavsifi, mahkamlangan postlar, formatlar, dizayn'],
metrics:['Текущие показатели (если известны)','Current metrics (if known)','Joriy ko‘rsatkichlar (ma’lum bo‘lsa)'],
metricsPh:['Охват, подписчики, заявки, конверсия','Reach, followers, leads, conversion','Qamrov, obunachilar, murojaatlar, konversiya'],
resources:['Команда, бюджет, время на съёмку','Team, budget, filming time','Jamoa, budjet, suratga olish vaqti'],
extra:['Ограничения и важные детали','Constraints and other details','Cheklovlar va tafsilotlar'],
chargeNote:['Списание только после готового результата','Coins are charged only after a successful result','Tanga faqat natija tayyor bo‘lgach yechiladi'],
outputTitle:['Что получишь','Your deliverables','Nimalarga ega bo‘lasiz'],
out1:['Позиционирование и воронка','Positioning & funnel','Pozitsiyalash va savdo yo‘li'],
out1d:['На кого целиться, чем выделяться и как превращать просмотры в заявки.','Who to target, how to stand out, and how to turn views into leads.','Kimga murojaat qilish, qanday ajralib turish va ko‘rishlarni murojaatlarga aylantirish.'],
out2:['Дизайн профиля','Profile design','Profil dizayni'],
out2d:['Bio, закрепы, highlights, палитра и пример сетки из 9 публикаций.','Bio, pins, highlights, palette and a 9-post grid concept.','Profil tavsifi, mahkamlangan postlar, saqlangan hikoyalar, ranglar va 9 postli namuna.'],
out3:['Календарь и распространение','Calendar & distribution','Taqvim va tarqatish'],
out3d:['Не только Reels: Stories, карусели, общение, производство и тесты.','Beyond Reels: Stories, carousels, community, production and tests.','Reelsdan tashqari: Stories, karusellar, muloqot, kontent tayyorlash va sinovlar.'],
out4:['KPI и оптимизация','KPIs & optimization','KPI va optimallashtirish'],
out4d:['Что измерять и как менять стратегию по результатам.','What to measure and how to adjust your strategy.','Nimani o‘lchash va natijaga ko‘ra strategiyani qanday o‘zgartirish.'],
briefBased:['Рекомендации строятся на твоём брифе; неизвестные метрики отмечаются явно.','Recommendations use your brief; unknown metrics are marked explicitly.','Tavsiyalar brifga asoslanadi; noma’lum ko‘rsatkichlar ochiq belgilanadi.'],
coverTitle:['Создай обложку Reels','Create a Reels cover','Reels muqovasini yarating'],
coverDesc:['AI-дизайн создаёт графическую композицию с заголовком и твоим фото без доступа к модели изображений. Режим AI-рисования требует подключённого сервиса изображений.','AI design builds a graphic composition with your headline and photo without an image model. AI illustration requires a connected image provider.','AI dizayn sarlavha va rasmingiz bilan grafik kompozitsiya yaratadi. AI tasvir yaratish rejimi rasm xizmatiga ruxsat talab qiladi.'],
freeDesign:['Бесплатно','Free','Bepul'],
coverMode:['Режим создания','Creation mode','Yaratish rejimi'],
coverDesignMode:['AI-дизайн · бесплатно','AI design · free','AI dizayn · bepul'],
coverImageMode:['AI-рисование · 20 монет','AI illustration · 20 coins','AI tasvir · 20 tanga'],
designWorking:['AI подбирает композицию, палитру и заголовок…','AI is designing the layout, palette and headline…','AI kompozitsiya, ranglar va sarlavhani tanlamoqda…'],
coverTopic:['Тема видео *','Video topic *','Video mavzusi *'],
coverTopicPh:['Что зритель должен понять или почувствовать?','What should your viewer understand or feel?','Tomoshabin nimani tushunishi yoki his qilishi kerak?'],
coverHeadline:['Текст на обложке','Cover headline','Muqova sarlavhasi'],
coverHeadlinePh:['Короткий цепляющий заголовок','A short, compelling headline','Qisqa, diqqat tortuvchi sarlavha'],
coverStyle:['Стиль изображения','Image style','Tasvir uslubi'],
editorial:['Editorial','Editorial','Editorial'],cinematic:['Cinematic','Cinematic','Cinematic'],
minimal:['Минимализм','Minimal','Minimalizm'],bold:['Контрастный','Bold','Kontrastli'],productStyle:['Продуктовый','Product','Mahsulot'],
accent:['Цвет акцента','Accent color','Ajratib ko‘rsatish rangi'],
reference:['Фото или кадр из видео (необязательно)','Photo or video frame (optional)','Rasm yoki video kadri (ixtiyoriy)'],
referenceNote:['Из видео берётся один кадр. Файл должен принадлежать тебе или использоваться с разрешения.','One frame is taken from video. Use only content you own or have permission to use.','Videodan bitta kadr olinadi. Faqat o‘zingizga tegishli yoki ruxsatli materialdan foydalaning.'],
placement:['Положение текста','Text placement','Matn joylashuvi'],bottom:['Внизу','Bottom','Pastda'],center:['По центру','Center','Markazda'],top:['Вверху','Top','Yuqorida'],
fontSize:['Размер текста','Text size','Matn o‘lchami'],generateCover:['Создать обложку · 20 монет','Generate cover · 20 coins','Muqova yaratish · 20 tanga'],
previewTitle:['Предпросмотр 9:16','9:16 preview','9:16 ko‘rinish'],coverEmpty:['Здесь появится твоя обложка','Your cover will appear here','Muqovangiz shu yerda ko‘rinadi'],downloadPng:['Скачать PNG','Download PNG','PNG yuklab olish'],
pricingKicker:['Подписки','Subscriptions','Obunalar'],pricingTitle:['Выбери свой тариф','Choose your plan','Tarifni tanlang'],
pricingDesc:['Монеты уже входят в ежемесячную подписку. Отдельных покупок монет нет.','Monthly subscriptions include coins. No separate coin purchases.','Oylik obunaga tangalar kiradi. Alohida tanga xaridi yo‘q.'],
monthly:['/ мес','/ mo','/ oy'],coinsMonth:['монет / месяц','coins / month','tanga / oy'],
starter1:['До 10 анализов видео по 10 монет','Up to 10 video audits at 10 coins','10 tangadan 10 tagacha video tahlili'],starter2:['AI-разбор по кадрам и таймкодам','AI frame and timestamp feedback','AI kadr va taymkod tahlili'],lang3:['RU / EN / UZ','RU / EN / UZ','RU / EN / UZ'],
popular:['Выгодный выбор','Most popular','Ommabop'],pro1:['До 25 запросов по 10 монет','Up to 25 requests at 10 coins','10 tangadan 25 tagacha so‘rov'],pro2:['Анализ видео и генерация сценариев','Video analysis and script generation','Video tahlili va ssenariy yaratish'],pro3:['На 36% дешевле за монету, чем Starter','36% lower cost per coin than Starter','Starterga nisbatan tanga 36% arzon'],
studio1:['Анализ видео и сценарии','Video analysis and scripts','Video tahlili va ssenariylar'],studio2:['Instagram-аудит · 10 монет','Instagram audit · 10 coins','Instagram tahlili · 10 tanga'],studio3:['SMM-стратегия · 20–50 монет','SMM strategy · 20–50 coins','SMM strategiya · 20–50 tanga'],studio4:['AI-дизайн бесплатно · AI-картинки 20 монет','Free AI design · AI images 20 coins','AI dizayn bepul · AI tasvir 20 tanga'],studio5:['На 47% дешевле за монету, чем Starter','47% lower cost per coin than Starter','Starterga nisbatan tanga 47% arzon'],
chooseStarter:['Выбрать Starter','Choose Starter','Starter tanlash'],choosePro:['Выбрать Pro','Choose Pro','Pro tanlash'],chooseStudio:['Выбрать Studio','Choose Studio','Studio tanlash'],
paymentNote:['Оплата подписок пока оформляется вручную. Автосписание будет доступно после подключения Paddle.','Subscriptions are currently handled manually. Automatic billing requires Paddle activation.','Obunalar hozircha qo‘lda rasmiylashtiriladi. Avtomatik to‘lov uchun Paddle ulanishi kerak.'],
loginGate:['Войди, чтобы создавать стратегии и обложки.','Log in to create strategies and covers.','Strategiya va muqova yaratish uchun kiring.'],studioGate:['Генерация доступна только с активной подпиской Studio.','Generation requires an active Studio subscription.','Yaratish uchun faol Studio obunasi kerak.'],login:['Войти','Log in','Kirish'],plans:['Тарифы','Plans','Tariflar'],
adminFree:['Бесплатно · админ','Free · admin','Bepul · admin'],
adminChargeNote:['Админ: монеты не списываются','Admin: no coins are charged','Admin: tanga yechilmaydi'],
adminGenerateCover:['Создать обложку','Generate cover','Muqova yaratish'],
adminCoverTabDesc:['Бесплатно · PNG 9:16','Free · 9:16 PNG','Bepul · PNG 9:16'],
adminDay7:['7 дней','7 days','7 kun'],adminDay14:['14 дней','14 days','14 kun'],adminDay30:['30 дней','30 days','30 kun'],
coins:['монет','coins','tanga'],createStrategy:['Создать стратегию','Create strategy','Strategiya yaratish'],admin:['Безлимит','Unlimited','Cheksiz'],
working:['Собираем стратегию… Это может занять несколько минут.','Building your strategy… This may take a few minutes.','Strategiya tayyorlanmoqda… Bir necha daqiqa ketishi mumkin.'],
imageWorking:['Генерируем изображение… Это может занять несколько минут.','Generating artwork… This can take a few minutes.','Tasvir yaratilmoqda… Bir necha daqiqa ketishi mumkin.'],
processingFile:['Подготавливаем кадр…','Preparing the reference frame…','Kadr tayyorlanmoqda…'],
done:['Готово','Done','Tayyor'],charged:['Списано','Charged','Yechildi'],network:['Не удалось получить результат. Проверь подключение и попробуй снова.','Could not retrieve the result. Check connectivity and try again.','Natija olinmadi. Internet aloqasini tekshirib, qayta urinib ko‘ring.'],
incomplete:['Получен неполный результат.','The result is incomplete.','Natija to‘liq emas.'],
notEnough:['Недостаточно монет.','Not enough coins.','Tangalar yetarli emas.'],busy:['Дождись предыдущей задачи.','Wait for the previous task.','Avvalgi vazifani kuting.'],
strategyResult:['Стратегия бренда','Brand strategy','Brend strategiyasi'],exportPlan:['Скачать стратегию TXT','Download strategy TXT','Strategiya TXT yuklash'],exportCalendar:['Скачать календарь CSV','Download calendar CSV','Taqvim CSV yuklash'],
promise:['Обещание бренда','Brand promise','Brend va’dasi'],difference:['Отличие','Differentiation','Farqlanish'],funnel:['Воронка','Funnel','Savdo yo‘li'],conversion:['Конверсия','Conversion','Konversiya'],
profileDesign:['Оформление профиля','Profile design','Profil dizayni'],profileMock:['Концепт оформления · не скриншот аккаунта','Design concept · not an account screenshot','Dizayn konsepti · profil skrinshoti emas'],
avatar:['Аватар','Avatar','Avatar'],bio:['Bio','Bio','Bio'],pinned:['Закреплённые публикации','Pinned posts','Mahkamlangan postlar'],highlights:['Highlights','Highlights','Highlights'],visual:['Визуальное направление','Visual direction','Vizual yo‘nalish'],palette:['Палитра','Palette','Palitra'],typography:['Типографика','Typography','Tipografika'],
pillars:['Контент-рубрики','Content pillars','Kontent yo‘nalishlari'],distribution:['Распространение','Distribution','Tarqatish'],community:['Работа с аудиторией','Community','Auditoriya bilan ishlash'],production:['Производство','Production','Kontent tayyorlash'],tests:['Эксперименты','Experiments','Tajribalar'],hypothesis:['Гипотеза','Hypothesis','Gipoteza'],measurement:['Измерение результата','Measuring impact','Natijani o‘lchash'],metric:['Метрика','Metric','Metrika'],baseline:['База','Baseline','Boshlang‘ich'],target:['Цель / критерий теста','Target / test criterion','Maqsad / test mezoni'],cadence:['Когда проверять','Review cadence','Tekshirish vaqti'],action:['Решение','Action','Qaror'],
calendar:['Календарь действий','Action calendar','Harakatlar taqvimi'],week:['Неделя','Week','Hafta'],day:['День','Day','Kun'],stage:['Этап','Stage','Bosqich'],format:['Формат','Format','Format'],objective:['Задача','Objective','Vazifa'],hook:['Хук / действие','Hook / task','Boshlanish / harakat'],execution:['Как выполнить','Execution','Qanday bajarish'],cta:['Призыв к действию','CTA','Harakatga chaqiriq'],makeCover:['Создать обложку','Create cover','Muqova yaratish'],next:['Первые шаги','Next actions','Keyingi qadamlar'],assumptions:['Что нужно уточнить','Assumptions & unknowns','Aniqlash kerak bo‘lganlar'],gridGuide:['Композиции для сетки','Grid composition guide','Profil to‘ri uchun kompozitsiyalar'],
invalidFile:['Не удалось открыть файл. Используй изображение JPEG/PNG/WEBP или поддерживаемое видео до 40 МБ.','Could not open the file. Use JPEG/PNG/WEBP or supported video up to 40 MB.','Fayl ochilmadi. JPEG/PNG/WEBP yoki 40 MB gacha video ishlating.']
};
Object.assign(D,{
 "frameMode": [
  "Из видео или фото · 0 монет",
  "From video or photo · 0 coins",
  "Video yoki rasmdan · 0 tanga"
 ],
 "coverDesc": [
  "Выбери видео и опиши идею. Сравни три обложки из настоящих кадров и доработай понравившуюся.",
  "Upload a clip and describe the idea. Compare three covers made from your own frames and refine your pick.",
  "Videoni yuklang va g‘oyani yozing. O‘z kadrlaringizdan uch muqovani solishtiring va tanlaganingizni tahrirlang."
 ],
 "coverAudience": [
  "Кто посмотрит ролик?",
  "Who is watching?",
  "Kim tomosha qiladi?"
 ],
 "coverAudiencePh": [
  "Например, будущие студенты",
  "For example, future students",
  "Masalan, abituriyentlar"
 ],
 "coverPurpose": [
  "Что узнает зритель?",
  "What will viewers learn?",
  "Tomoshabin nimani bilib oladi?"
 ],
 "coverPurposePh": [
  "Как выбрать курс",
  "How to choose a course",
  "Kursni qanday tanlash kerak"
 ],
 "reference": [
  "Видео или фото *",
  "Video or photo *",
  "Video yoki rasm *"
 ],
 "optionalReference": [
  "Фото или видео (необязательно)",
  "Photo or video (optional)",
  "Rasm yoki video (ixtiyoriy)"
 ],
 "referenceNote": [
  "До 10 минут и 300 МБ. В OpenAI отправляются только бриф и до 8 уменьшенных кадров, без звука. Используй материалы с разрешением.",
  "Up to 10 min and 300 MB. Only the brief and up to 8 small stills are sent to OpenAI, without audio. Use authorized content.",
  "10 daqiqa va 300 MB gacha. OpenAI’ga faqat brif va 8 tagacha kichik kadr yuboriladi, ovozsiz. Ruxsat berilgan materialni tanlang."
 ],
 "referenceLegacy": [
  "До 40 МБ. Для этих режимов из ролика берётся один кадр. Используй только разрешённый материал.",
  "Up to 40 MB. These modes use one video still. Use authorized material only.",
  "40 MB gacha. Bu rejimlar bitta videokadrdan foydalanadi. Faqat ruxsat berilgan materialni tanlang."
 ],
 "manualFrame": [
  "Использовать кадр на паузе",
  "Use the current frame",
  "Shu kadrni olish"
 ],
 "manualChoice": [
  "Кадр выбран вручную. Проверь, что текст не закрывает главное.",
  "Manually selected frame. Check that the subject is clear.",
  "Kadr qo‘lda tanlandi. Matn asosiy obyektni yopmasin."
 ],
 "chooseFrame": [
  "Заменить кадр",
  "Change frame",
  "Kadrni almashtirish"
 ],
 "framing": [
  "Кадрирование",
  "Crop and focus",
  "Kadrni moslash"
 ],
 "focusX": [
  "По горизонтали",
  "Horizontal",
  "Gorizontal"
 ],
 "focusY": [
  "По вертикали",
  "Vertical",
  "Vertikal"
 ],
 "zoom": [
  "Масштаб",
  "Zoom",
  "Masshtab"
 ],
 "frameScan": [
  "Отбираю кадры",
  "Selecting frames",
  "Kadrlar tanlanmoqda"
 ],
 "sceneCheck": [
  "Сопоставляю кадры с темой и аудиторией…",
  "Matching your footage to your brief…",
  "Kadrlar mavzu va auditoriya bilan solishtirilmoqda…"
 ],
 "chooseFootage": [
  "Выбери видео до 10 минут или фото. Максимум 300 МБ.",
  "Choose a video up to 10 min or a photo. Maximum 300 MB.",
  "10 daqiqagacha video yoki rasm tanlang. Eng ko‘pi 300 MB."
 ],
 "fileChanged": [
  "Файл изменён. Запусти создание ещё раз.",
  "File changed. Generate again.",
  "Fayl o‘zgardi. Qayta yarating."
 ],
 "decodeFailure": [
  "Браузер не открыл видео. Попробуй MP4 с кодеком H.264 или WebM.",
  "The browser could not decode this clip. Try H.264 MP4 or WebM.",
  "Brauzer videoni ocha olmadi. H.264 MP4 yoki WebM formatini sinab ko‘ring."
 ],
 "layoutFeature": [
  "Журнал",
  "Editorial",
  "Jurnal"
 ],
 "layoutPoster": [
  "Постер",
  "Poster",
  "Poster"
 ],
 "layoutQuiet": [
  "Минимализм",
  "Minimal",
  "Sodda"
 ],
 "frameReady": [
  "Готовы три обложки. Списано 0 монет.",
  "Three covers ready. 0 coins charged.",
  "Uchta muqova tayyor. 0 tanga yechildi."
 ],
 "localReason": [
  "Кадр подобран по техническому качеству. Заголовок взят из брифа.",
  "Selected by technical quality. Title taken from your brief.",
  "Kadr texnik sifat bo‘yicha tanlandi. Sarlavha brifdan olindi."
 ],
 "localMode": [
  "Анализ сюжета недоступен. Три макета собраны по качеству кадров и твоему тексту. Списано 0 монет.",
  "Scene analysis unavailable. Three layouts use frame quality and your text. No coins charged.",
  "Mazmun tahlili mavjud emas. Uchta maket kadr sifati va matningiz asosida tuzildi. Tanga yechilmadi."
 ]
});
const $=id=>document.getElementById(id);
const t=key=>{const a=D[key]||[key,key,key];return a[B.lang()==='ru'?0:B.lang()==='uz'?2:1]};
const val=id=>($(id)?.value||'').trim();
const costs={7:20,14:35,30:50};
Object.assign(D,{
draftLabel:['Бесплатный черновик','Free draft','Bepul qoralama'],
targetPeople:['Кому адресован контент','Target audience','Maqsadli auditoriya'],
out3d:['Тексты, съёмки и задачи с датами и затратами времени. Экспорт в CSV и календарь.','Captions, shots and tasks with dates and time estimates. CSV and calendar export.','Matnlar, suratga olish rejasi va sanali vazifalar. CSV va taqvimga eksport.'],
out4d:['Проверка гипотез, диалоги с покупателями и расчёт конверсии по неделям.','Experiment criteria, customer replies and weekly conversions.','Gipotezalar sinovi, mijoz bilan suhbat va haftalik konversiya.'],
studio4:['Обложки из видео бесплатно · AI-изображение 20 монет','Free covers from video · AI image 20 coins','Videodan muqova bepul · AI rasm 20 tanga']
});
const campaign=window.VCCampaign(B,fileDownload);
const state={busy:'',email:null,plan:null,image:null,reference:null,palette:[],tab:'strategy',statuses:{}};
const node=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=String(txt);return n};
const append=(parent,...children)=>{children.forEach(ch=>{if(ch)parent.appendChild(ch)});return parent};
const btn=(label,fn)=>{const b=node('button','btn-ghost',label);b.type='button';b.addEventListener('click',fn);return b};
const title=(parent,key)=>append(parent,node('h3','',t(key)));
const block=(p,key,value)=>append(p,append(node('div','vcs-block'),node('h4','',t(key)),node('p','',value)));
const list=(p,key,items)=>{const ul=node('ul','vcs-list');items.forEach(item=>append(ul,node('li','',item)));return append(p,append(node('div','vcs-block'),key?node('h4','',t(key)):null,ul))};
const panel=()=>node('div','vcs-panel');
function setStatus(id,txt,err=false){const n=$(id);n.textContent=txt||'';n.classList.toggle('is-error',!!err)}
function setTab(which,focus=false){
  state.tab=which;
  for(const [name,b,p] of [['strategy','vcsStrategyTab','vcsStrategyPanel'],['cover','vcsCoverTab','vcsCoverPanel']]){const on=which===name;$(b).setAttribute('aria-selected',String(on));$(b).tabIndex=on?0:-1;$(p).hidden=!on;}
  if(focus)$(which==='strategy'?'vcsStrategyTab':'vcsCoverTab').focus();
}
function syncAccount(){
  const u=B.user();const email=u&&u.email||null;
  if(state.email!==email){
    if(state.email!==null){kit.resetAccount();campaign.translate();state.plan=null;state.image=null;state.reference=null;state.palette=[];$('smmResult').replaceChildren();$('smmResult').hidden=true;$('vcsCoverCanvas').hidden=true;$('vcsCoverEmpty').hidden=false;$('vcsCoverDownload').disabled=true;setStatus('smmStatus','');setStatus('vcsCoverStatus','');}
    state.email=email;
  }
  $('vcsBalance').textContent=u?(u.isAdmin?t('admin'):Math.max(0,Number(u.coins)||0)+' '+t('coins')):'—';
  const allowed=u&&(u.isAdmin||u.plan==='studio');
  $('smmStudioGate').hidden=!!allowed;
  $('vcsGateText').textContent=t(u?'studioGate':'loginGate');
  $('vcsGateAction').textContent=t(u?'plans':'login');
  updateButtons();
}
function translate(){
  document.querySelectorAll('[data-vcs]').forEach(n=>n.textContent=t(n.dataset.vcs));
  document.querySelectorAll('[data-vcs-ph]').forEach(n=>n.placeholder=t(n.dataset.vcsPh));
  updateButtons();syncAccount();kit.sync();campaign.translate();if(state.plan)renderPlan(state.plan,false);
}
function updateButtons(){
  const cost=costs[Number(val('smmDays'))]||35;
  const admin=B.user()?.isAdmin===true;
  $('smmRunBtn').textContent=state.busy==='strategy'?'…':t('createStrategy')+' · '+(admin?t('adminFree'):cost+' '+t('coins'));
  $('vcsCoverGenerate').textContent=state.busy==='cover'?'…':t('adminGenerateCover')+' · '+(admin?t('adminFree'):(val('vcsCoverMode')!=='image'?t('freeDesign'):'20 '+t('coins')));
  const overrides={coverTabDesc:'adminCoverTabDesc',chargeNote:'adminChargeNote',days7:'adminDay7',days14:'adminDay14',days30:'adminDay30'};
  document.querySelectorAll('[data-vcs]').forEach(n=>{if(overrides[n.dataset.vcs])n.textContent=t(admin?overrides[n.dataset.vcs]:n.dataset.vcs);});
  $('vcsCoverMode').disabled=$('vcsCoverFile').disabled=!!state.busy;
  $('vcProjectOpen').disabled=!!state.busy;
  $('vcsCoverGenerate').disabled=!!state.busy;$('smmRunBtn').disabled=!!state.busy;
}
async function preflight(cost){
  if(state.busy)throw new Error(t('busy'));
  if(!B.token()||!B.user()){B.login();return false;}
  const token=B.token();
  // Refresh authoritative account entitlements before evaluating local UI gates.
  await B.refresh();
  if(token!==B.token())return false;
  const u=B.user();
  if(!u){B.login();return false;}
  if(!u.isAdmin&&u.plan!=='studio'){syncAccount();$('smmStudioGate').scrollIntoView({block:'nearest'});return false;}
  if(!u.isAdmin&&Number(u.coins)<cost){throw new Error(t('notEnough')+' '+cost+' '+t('coins'));}
  if(state.busy)throw new Error(t('busy'));
  return true;
}
async function api(path,body,owner){
  let res;
  try{res=await fetch(B.api()+path,{method:'POST',headers:B.headers(),body:JSON.stringify(body)})}catch{throw new Error(t('network'))}
  const json=await res.json().catch(()=>null);
  if(!json||typeof json!=='object')throw new Error(t('network')+' (HTTP '+res.status+')');
  if(!res.ok||!json.ok){
    if(res.status===402)throw new Error(t('notEnough'));
    if(res.status===403)throw new Error(t('studioGate'));
    if(res.status===409)throw new Error(t('busy'));
    if(res.status===401)throw new Error(t('loginGate'));
    throw new Error((B.error?B.error(json):(B.lang()==='ru'?json.error_ru:json.error))||t('network'));
  }
  if(B.user()?.email!==owner)throw new Error(t('network'));
  if(json.user)B.update(json.user);
  return json;
}
function safeColor(c){return /^#[0-9a-f]{6}$/i.test(c)?c:'#2d1d40'}
function inkFor(c){
  const x=safeColor(c);const rgb=[1,3,5].map(i=>parseInt(x.slice(i,i+2),16)/255);
  const lin=rgb.map(v=>v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4));
  return .2126*lin[0]+.7152*lin[1]+.0722*lin[2]>.40?'#0c0810':'#fff';
}
function fileDownload(blob,name){
  const href=URL.createObjectURL(blob);const link=node('a');link.href=href;link.download=name;document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(href),1500);
}
function strategyText(p){
  const serialize=(value,depth=0)=>{
    if(Array.isArray(value))return value.map(x=>serialize(x,depth+1)).join('\n');
    if(value&&typeof value==='object')return Object.entries(value).map(([k,v])=>' '.repeat(depth*2)+k.replace(/_/g,' ')+': '+(typeof v==='object'?'\n':'')+serialize(v,depth+1)).join('\n');
    return String(value??'');
  };
  const {title,uid,fresh,...details}=p;return title+'\n\n'+serialize(details);
}
function calendarCsv(p){
  const keys=['source','date','day','stage','format','topic','objective','hook','execution','cta','kpi','cover','minutes','publish','copy','proof','completed'];
  const cell=v=>{let s=String(v??'');if(/^[\s]*[=+\-@]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';};
  return '\uFEFF'+[keys.join(','),...p.calendar.map((r,i)=>{const out={...r,source:p.draft&&p.draftWeeks.includes(Math.floor(i/7)+1)?'template':'plan',date:new Date(Date.parse(p.start+'T00:00:00Z')+86400000*i).toISOString().slice(0,10),completed:p.done.includes(r.day)};return keys.map(k=>cell(out[k])).join(',')})].join('\r\n');
}
function transferCover(row,p){
  kit.detach();$('vcsCoverMode').value='frames';kit.sync();
  $('vcAudience').value=(p.positioning.audience||val('smmAudience')).slice(0,240);$('vcPurpose').value=(row.objective||'').slice(0,220);
  $('vcsCoverTopic').value=(row.topic+'. '+row.execution).slice(0,450);
  $('vcsCoverHeadline').value=(row.cover||row.topic).slice(0,80);
  $('vcsCoverBrand').value=(p.brand||'').slice(0,100);state.palette=p.profile.palette.map(safeColor);
  $('vcsCoverAccent').value=state.palette[1];setTab('cover',true);drawCover();$('vcsCoverPanel').scrollIntoView({block:'start',behavior:'smooth'});
}
function renderPlan(p,scroll=true){
  const root=$('smmResult');root.replaceChildren();root.hidden=false;
  const intro=panel();intro.classList.add('vcs-result-head');
  const introText=append(node('div'),node('h3','',p.title),node('p','',(p.draft?t('draftLabel'):t('strategyResult'))+' · '+p.calendar.length+' '+({ru:'дней',uz:'kun',en:'days'}[B.lang()]||'days')));
  const actions=append(node('div','vcs-actions'),btn(t('exportPlan'),()=>fileDownload(new Blob([strategyText(p)],{type:'text/plain;charset=utf-8'}),'ViralClip_strategy.txt')),btn(t('exportCalendar'),()=>fileDownload(new Blob([calendarCsv(p)],{type:'text/csv;charset=utf-8'}),'ViralClip_calendar.csv')));
  append(root,append(intro,introText,actions));campaign.addStrategy(root,p,actions);
  if(!p.compact){
  const pair=node('div','vcs-result-grid');
  const pos=panel();title(pos,'strategyResult');block(pos,'promise',p.positioning.promise);block(pos,'targetPeople',p.positioning.audience);block(pos,'difference',p.positioning.differentiator);block(pos,'offer',p.positioning.offer);block(pos,'funnel',p.positioning.funnel);
  const actionPanel=panel();title(actionPanel,'next');list(actionPanel,'',p.next_actions);if(p.assumptions.length)list(actionPanel,'assumptions',p.assumptions);append(root,append(pair,pos,actionPanel));
  const prof=panel();title(prof,'profileDesign');const layout=node('div','vcs-profile-layout'),pf=p.profile;
  const left=node('div');block(left,'avatar',pf.avatar);block(left,'visual',pf.visual_direction);block(left,'typography',pf.type);list(left,'pinned',pf.pinned);list(left,'highlights',pf.highlights);
  const palette=node('div','vcs-palette');pf.palette.forEach(color=>{const sw=node('div','vcs-swatch');const i=node('i');i.style.backgroundColor=safeColor(color);append(sw,i,node('span','',color));append(palette,sw)});append(left,node('h4','',t('palette')),palette);
  const mock=node('div','vcs-profile-preview');append(mock,node('p','vcs-note',t('profileMock')));
  const avatar=node('div','vcs-profile-avatar',pf.display_name.charAt(0).toUpperCase());avatar.style.backgroundColor=safeColor(pf.palette[0]);avatar.style.color=inkFor(pf.palette[0]);append(mock,append(node('div','vcs-profile-header'),avatar,node('b','',pf.display_name)),node('p','vcs-bio',pf.bio),node('p','vcs-profile-link',pf.cta+' · '+pf.link));
  const highlights=node('div','vcs-profile-highlights');pf.highlights.forEach(h=>append(highlights,node('span','',h)));append(mock,highlights);
  const feed=node('div','vcs-grid-preview');pf.grid.forEach(g=>{const tile=node('div','vcs-grid-tile');const c=safeColor(pf.palette[g.tone]);tile.style.backgroundColor=c;tile.style.color=inkFor(c);tile.title=g.visual;append(tile,node('small','',g.type),node('b','',g.label));append(feed,tile)});append(mock,feed);
  const guide=node('details','vcs-details');append(guide,node('summary','',t('gridGuide')));const gul=node('ul','vcs-list');pf.grid.forEach(g=>append(gul,node('li','',g.label+' — '+g.visual)));append(guide,gul);append(left,guide);
  append(root,append(prof,append(layout,left,mock)));
  const pillars=panel();title(pillars,'pillars');const pg=node('div','vcs-pillars');p.pillars.forEach(pillar=>append(pg,append(node('div','vcs-pillar'),node('span','',pillar.share),node('h4','',pillar.name),node('p','',pillar.purpose),node('p','',pillar.formats))));append(root,append(pillars,pg));
  const growthGrid=node('div','vcs-result-grid');const growth=panel();title(growth,'distribution');list(growth,'distribution',p.growth.distribution);list(growth,'community',p.growth.community);list(growth,'conversion',p.growth.conversion);list(growth,'production',p.growth.production);
  const experiments=panel();title(experiments,'tests');p.growth.tests.forEach(x=>append(experiments,append(node('div','vcs-block'),node('h4','',x.hypothesis),node('p','',t('metric')+': '+x.metric),node('p','',t('action')+': '+x.decision))));append(root,append(growthGrid,growth,experiments));
  const m=panel();title(m,'measurement');const table=node('table','vcs-metrics'),tr=node('tr');['metric','baseline','target','cadence','action'].forEach(k=>append(tr,node('th','',t(k))));append(table,append(node('thead'),tr));const tbody=node('tbody');p.measurement.forEach(row=>{const r=node('tr');['metric','baseline','target','cadence','action'].forEach(k=>append(r,node('td','',row[k])));append(tbody,r)});append(table,tbody);append(root,append(m,append(node('div','vcs-metrics-scroll'),table)));
  }
  const calendar=panel();calendar.id='vcPlanCalendar';title(calendar,'calendar');
  for(let start=0;start<p.calendar.length;start+=7){
    const week=node('div','vcs-week');append(week,node('h4','',t('week')+' '+(Math.floor(start/7)+1)));
    campaign.addWeek(week,p,start/7);
    p.calendar.slice(start,start+7).forEach((row,i)=>{
      const day=node('details','vcs-day');if(start===0&&i===0)day.open=true;
      append(day,append(node('summary'),node('span','',t('day')+' '+row.day),node('strong','',row.topic)));
      const body=node('div','vcs-day-content');
      for(const k of ['stage','format','objective','hook','execution','cta','kpi']){const line=node('p');append(line,node('b','',t(k==='kpi'?'metric':k)+': '),document.createTextNode(row[k]||''));append(body,line)}
      campaign.daily(day,body,p,row);
      if(row.cover)append(body,btn(t('makeCover')+' · '+(B.user()?.isAdmin?t('adminFree'):t('frameMode')),()=>transferCover(row,p)));
      append(day,body);append(week,day);
    });append(calendar,week);
  }
  append(root,calendar);campaign.tracker(root,p);
  if(scroll)root.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
}
campaign.projects(plan=>{
  if(state.busy)return;
  state.plan=plan;state.palette=plan.profile.palette.map(safeColor);
  setStatus('smmStatus','');renderPlan(plan);
});
$('smmForm').addEventListener('submit',async e=>{
  e.preventDefault();const days=Number(val('smmDays'));const cost=costs[days];let owner;
  try{
    if(!await preflight(cost))return;owner=B.user().email;state.busy='strategy';updateButtons();window.VCLiquid?.start('strategy');setStatus('smmStatus',t('working'));
    const body={...campaign.payload(),days,language:B.lang(),niche:val('smmNiche'),products:val('smmProducts'),audience:val('smmAudience'),goals:val('smmGoals'),business_name:val('smmBiz'),geo:val('smmGeo'),usp:val('smmUsp'),competitors:val('smmComp'),tone:val('smmTone'),ig_username:val('smmIg'),offer:val('smmOffer'),current_profile:val('smmProfile'),baseline:val('smmMetrics'),resources:val('smmResources'),extra:val('smmExtra')};
    const start=$('vcStart').value;body.startDate=start;const json=await api('/api/smm-plan',body,owner);
    if(!json.plan||!Array.isArray(json.plan.calendar))throw new Error(t('incomplete'));
    state.plan=json.plan;state.plan.fresh=true;state.plan.brand=body.business_name;campaign.setup(state.plan,start);state.palette=json.plan.profile.palette.map(safeColor);renderPlan(state.plan);
    setStatus('smmStatus',json.plan.draft?B.error(json.plan.issue):t('done')+' · '+t('charged')+': '+json.charged+' '+t('coins'));
  }catch(err){setStatus('smmStatus',err.message||t('network'),true)}finally{if(owner){window.VCLiquid?.finish('strategy');state.busy='';updateButtons()}}
});
function loadImage(src){
  return new Promise((resolve,reject)=>{const im=new Image(),timer=setTimeout(()=>reject(new Error(t('invalidFile'))),20000);im.onload=()=>{clearTimeout(timer);resolve(im)};im.onerror=()=>{clearTimeout(timer);reject(new Error(t('invalidFile')))};im.src=src});
}
async function prepReference(file){
  if(!file)return '';
  if(file.size>40*1024*1024)throw new Error(t('invalidFile'));
  const url=URL.createObjectURL(file);let v;
  try{
    let source;
    if(file.type.startsWith('video/')){
      v=document.createElement('video');v.muted=true;v.playsInline=true;v.preload='auto';
      await new Promise((resolve,reject)=>{
        let finished=false;const done=()=>{if(finished)return;finished=true;clearTimeout(timer);resolve()},fail=()=>{if(finished)return;finished=true;clearTimeout(timer);reject(new Error(t('invalidFile')))},timer=setTimeout(fail,18000);
        v.onerror=fail;v.onloadeddata=()=>{if(v.duration&&Number.isFinite(v.duration)&&v.duration>.3){v.onseeked=done;try{v.currentTime=Math.min(1.2,v.duration*.3)}catch(e){done()}}else done()};v.src=url;v.load();
      });source=v;
    }else source=await loadImage(url);
    const w=source.videoWidth||source.naturalWidth,h=source.videoHeight||source.naturalHeight;
    if(!w||!h)throw new Error(t('invalidFile'));
    const scale=Math.min(1,1024/Math.max(w,h)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(w*scale));c.height=Math.max(1,Math.round(h*scale));
    c.getContext('2d').drawImage(source,0,0,c.width,c.height);return c.toDataURL('image/jpeg',.84);
  }finally{if(v){v.pause();v.removeAttribute('src');v.load()}URL.revokeObjectURL(url)}
}
function wrap(ctx,text,maxWidth){
  const words=text.trim().split(/\s+/),lines=[];let line='';
  for(const word of words){const candidate=line?line+' '+word:word;
    if(ctx.measureText(candidate).width<=maxWidth){line=candidate;continue}
    if(line){lines.push(line);line=''}
    let part='';for(const char of word){if(part&&ctx.measureText(part+char).width>maxWidth){lines.push(part);part=char}else part+=char}line=part;
  }if(line)lines.push(line);return lines;
}
function drawCover(){
  if(kit.draw())return;
  if(!state.image)return;
  const c=$('vcsCoverCanvas'),ctx=c.getContext('2d');if(!ctx)return;
  const im=state.image,w=c.width,h=c.height,scale=Math.max(w/im.naturalWidth,h/im.naturalHeight);
  const iw=im.naturalWidth*scale,ih=im.naturalHeight*scale;ctx.clearRect(0,0,w,h);ctx.drawImage(im,(w-iw)/2,(h-ih)/2,iw,ih);
  if(state.reference){
    const ref=state.reference,align=val('vcsCoverAlign'),rw=w*.82,rh=h*.46,x=(w-rw)/2,y=align==='top'?h*.46:h*.10;
    const k=Math.max(rw/ref.naturalWidth,rh/ref.naturalHeight),sw=ref.naturalWidth*k,sh=ref.naturalHeight*k;
    ctx.save();ctx.beginPath();ctx.roundRect(x,y,rw,rh,46);ctx.clip();ctx.drawImage(ref,x+(rw-sw)/2,y+(rh-sh)/2,sw,sh);ctx.restore();
    ctx.strokeStyle='rgba(255,255,255,.42)';ctx.lineWidth=3;ctx.beginPath();ctx.roundRect(x,y,rw,rh,46);ctx.stroke();
  }
  const headline=val('vcsCoverHeadline'),brand=val('vcsCoverBrand');
  if(headline||brand){
    const align=val('vcsCoverAlign'),accent=safeColor(val('vcsCoverAccent')),margin=96;
    let size=Math.max(68,Math.min(118,Number(val('vcsCoverFont'))||94)),lines=[];
    for(;size>=44;size-=3){ctx.font='700 '+size+'px "VC Inter", Inter, sans-serif';lines=wrap(ctx,headline,w-margin*2);if(lines.length<=5)break}
    const lh=size*1.15,brandH=brand?80:0,total=lines.length*lh+brandH+40;
    let y=align==='top'?320:align==='center'?h/2-total/2:Math.min(1500-total,h-260-total);
    y=Math.max(220,y);
    const grad=ctx.createLinearGradient(0,y-260,0,Math.min(h,y+total+260));grad.addColorStop(0,'rgba(4,2,8,0)');grad.addColorStop(.25,'rgba(4,2,8,.68)');grad.addColorStop(.8,'rgba(4,2,8,.78)');grad.addColorStop(1,'rgba(4,2,8,0)');ctx.fillStyle=grad;ctx.fillRect(0,Math.max(0,y-260),w,Math.min(h,y+total+260)-Math.max(0,y-260));
    ctx.textBaseline='top';ctx.fillStyle=accent;ctx.fillRect(margin,y,100,10);y+=34;
    if(brand){ctx.font='600 33px "VC Inter", Inter, sans-serif';ctx.fillStyle='#fff';ctx.fillText(brand.slice(0,45),margin,y,w-margin*2);y+=brandH;}
    ctx.font='700 '+size+'px "VC Inter", Inter, sans-serif';ctx.fillStyle='#fff';lines.forEach((line,i)=>ctx.fillText(line,margin,y+i*lh,w-margin*2));
  }
}
const kit=window.VCCoverKit({state,t,wrap,api,loadImage,drawCover,updateButtons,setStatus,B});
$('vcsCoverForm').addEventListener('submit',async e=>{
  e.preventDefault();let owner;
  try{
    const mode=val('vcsCoverMode');
    if(!await preflight(mode==='image'?20:0))return;owner=B.user().email;state.busy='cover';updateButtons();window.VCLiquid?.start('cover');
    if(mode==='frames'){await kit.generate(owner);return;}
    setStatus('vcsCoverStatus',t('processingFile'));const reference=await prepReference($('vcsCoverFile').files[0]);
    setStatus('vcsCoverStatus',t(mode==='design'?'designWorking':'imageWorking'));
    const palette=[safeColor(val('vcsCoverAccent')),...state.palette.filter(x=>x!==val('vcsCoverAccent'))].slice(0,3);
    const json=await api('/api/smm-cover',{topic:val('vcsCoverTopic'),headline:val('vcsCoverHeadline'),brand:val('vcsCoverBrand'),style:val('vcsCoverStyle'),palette,mode,language:B.lang(),hasReference:!!reference,reference:mode==='image'?reference:''},owner);
    if(typeof json.image!=='string'||!/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(json.image))throw new Error(t('incomplete'));
    const generatedImage=await loadImage(json.image),localReference=mode==='design'&&reference?await loadImage(reference):null;
    if(B.user()?.email!==owner)throw new Error(t('network'));
    state.image=generatedImage;state.reference=localReference;
    if(json.design){if(!val('vcsCoverHeadline'))$('vcsCoverHeadline').value=json.design.headline||'';$('vcsCoverAlign').value=localReference&&json.design.align==='center'?'bottom':json.design.align;$('vcsCoverAccent').value=safeColor(json.design.palette[1]);}
    if(B.user()?.email!==owner){state.image=null;throw new Error(t('network'))}
    $('vcsCoverEmpty').hidden=true;$('vcsCoverCanvas').hidden=false;$('vcsCoverDownload').disabled=false;drawCover();if(document.fonts)document.fonts.ready.then(drawCover);
    setStatus('vcsCoverStatus',t('done')+' · '+t('charged')+': '+json.charged+' '+t('coins'));
  }catch(err){setStatus('vcsCoverStatus',err.message||t('network'),true)}finally{if(owner){window.VCLiquid?.finish('cover');state.busy='';updateButtons()}}
});
$('vcsCoverMode').addEventListener('change',updateButtons);
$('vcsCoverDownload').addEventListener('click',()=>{if(state.image){drawCover();$('vcsCoverCanvas').toBlob(blob=>{if(blob)fileDownload(blob,'ViralClip_Reels_Cover.png')},'image/png')}});
for(const id of ['vcsCoverHeadline','vcsCoverBrand','vcsCoverAccent','vcsCoverAlign','vcsCoverFont'])$(id).addEventListener('input',drawCover);
$('smmDays').addEventListener('change',updateButtons);
$('vcsGateAction').addEventListener('click',async()=>{if(!B.user()){B.login();return;}await B.refresh();syncAccount();const u=B.user();if(!u){B.login();return;}if(!u.isAdmin&&u.plan!=='studio')location.hash='pricing';});
for(const [id,tab] of [['vcsStrategyTab','strategy'],['vcsCoverTab','cover']]){
  $(id).addEventListener('click',()=>setTab(tab));
  $(id).addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){e.preventDefault();setTab(e.key==='Home'?'strategy':e.key==='End'?'cover':tab==='strategy'?'cover':'strategy',true)}});
}
document.querySelectorAll('.lang-btn').forEach(b=>b.addEventListener('click',()=>translate()));
document.addEventListener('vcs-account-change',syncAccount);
window.addEventListener('hashchange',()=>{if(location.hash==='#smm')B.refresh()});
translate();setTab('strategy');
})();
