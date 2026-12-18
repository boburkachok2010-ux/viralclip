/* Paddle checkout: server-created transaction + webhook-based plan refresh. */
(function(){
'use strict';
const B=window.VCStudioBridge;
if(!B)return;
const $=id=>document.getElementById(id);
const copy={
loading:['Проверяем настройки оплаты…','Checking payment configuration…','To‘lov sozlamalari tekshirilmoqda…'],
network:['Не удалось получить настройки оплаты. Проверьте подключение и повторите.','Could not retrieve payment configuration. Try again.','To‘lov sozlamalarini olib bo‘lmadi. Qayta urinib ko‘ring.'],
apiAuth:['Paddle отклонил API-ключ. Проверьте режим и разрешения ключа в Render.','Paddle rejected the API key. Check its environment and permissions in Render.','Paddle API kalitini rad etdi. Render’da kalit rejimi va ruxsatlarini tekshiring.'],
diagnostic:['Проверить в Render → Environment:','Check in Render → Environment:','Render → Environment bo‘limida tekshiring:'],
ready:['Настройки оплаты получены. Выберите тариф.','Payment configuration received. Choose a plan.','To‘lov sozlamalari olindi. Tarifni tanlang.'],
disabled:['Оплата пока не настроена.','Payments are not configured yet.','To‘lov tizimi hali sozlanmagan.'],
sandbox:['Тестовый режим Paddle — настоящих списаний нет. Оплата доступна только тестовым аккаунтам.','Paddle test mode — no real charges. Checkout is available only to test accounts.','Paddle sinov rejimi — haqiqiy pul yechilmaydi. To‘lov faqat sinov hisoblari uchun.'],
live:['Безопасная оплата через Paddle. Подписка продлевается ежемесячно; отменить её можно в личном кабинете.','Secure Paddle checkout. Subscriptions renew monthly; cancel in the billing portal.','Paddle orqali xavfsiz to‘lov. Obuna har oy yangilanadi; uni to‘lov kabinetida bekor qilish mumkin.'],
login:['Войдите в аккаунт, чтобы оформить подписку.','Sign in to subscribe.','Obuna olish uchun tizimga kiring.'],
opening:['Открываем окно оплаты…','Opening checkout…','To‘lov oynasi ochilmoqda…'],
pending:['Платёж обрабатывается. Подписка появится после подтверждения Paddle.','Payment is processing. Access is enabled after Paddle confirms it.','To‘lov tekshirilmoqda. Paddle tasdiqlagach obuna faollashadi.'],
done:['Подписка активирована.','Subscription active.','Obuna faollashtirildi.'],
closed:['Окно оплаты закрыто.','Checkout closed.','To‘lov oynasi yopildi.'],
error:['Не удалось начать оплату. Попробуйте позже.','Unable to start checkout. Try again later.','To‘lovni boshlab bo‘lmadi. Keyinroq urinib ko‘ring.'],
price:['Тариф в Paddle не совпадает с ценой сайта. Обратитесь в поддержку.','Paddle price does not match the website. Contact support.','Paddle tarifi sayt narxiga mos emas. Yordam xizmatiga murojaat qiling.'],
manage:['У вас уже есть подписка. Управляйте ей в платёжном кабинете.','You already have a subscription. Manage it in the billing portal.','Sizda obuna mavjud. Uni to‘lov kabinetida boshqaring.'],
manageButton:['Управлять подпиской','Manage subscription','Obunani boshqarish'],
refresh:['Проверить статус','Check status','Holatni tekshirish'],
uzCheckout:['','', 'Paddle to‘lov oynasi ingliz tilida ochiladi.'],
busy:['Подождите завершения предыдущего запроса.','Wait for the previous request.','Avvalgi so‘rov tugashini kuting.']
};
const t=k=>copy[k][B.lang()==='ru'?0:B.lang()==='uz'?2:1];
let cfg=null,busy=false,initialized=false,requestSeq=0,checkoutToken='',pollTimer=null,statusKey='',loadState='loading';
function status(k){statusKey=k;const el=$('vcPayStatus');if(el)el.textContent=k?t(k):'';}
function render(){
  const note=$('vcPaymentNote');if(note){
    note.textContent=t(cfg?.configured?(cfg.environment==='sandbox'?'sandbox':'live'):loadState==='loading'?'loading':loadState==='error'?'network':'disabled')+(cfg?.enabled&&B.lang()==='uz'?' '+t('uzCheckout'):'');
    if(!cfg?.configured&&B.user()?.isAdmin&&cfg?.configurationIssues?.length)note.textContent+=' '+t('diagnostic')+' '+cfg.configurationIssues.join('; ');
  }
  const manage=$('vcPayManage');if(manage){manage.hidden=!B.user()?.paddleSubscription?.hasCustomer;manage.textContent=t('manageButton');}
  const refresh=$('vcPayRefresh');if(refresh){refresh.textContent=t('refresh');refresh.hidden=false;}
  if(statusKey)status(statusKey);
}
async function load(){
  const seq=++requestSeq, token=B.token();
  let result=null, state='error';
  try{
    const r=await fetch(B.api()+'/api/billing/catalog',{headers:B.headers(),cache:'no-store'});
    if(!r.ok)throw new Error('network');
    const j=await r.json();if(!j.paddle)throw new Error('network');
    result=j.paddle;state='ready';
  }catch{}
  if(seq===requestSeq&&token===B.token()){cfg=result;loadState=state;render();}
  // A simultaneous language change may fetch again; do not discard this caller's result.
  return token===B.token()?result:null;
}
function errorKey(j){return {PADDLE_API_AUTH:'apiAuth',PADDLE_PRICE:'price',PADDLE_MANAGE:'manage',PADDLE_NOT_READY:'disabled',PADDLE_SANDBOX_ONLY:'sandbox',PADDLE_PENDING:'pending',PADDLE_BUSY:'busy',AUTH:'login'}[j.code||j.error]||'error'}
async function post(path,body){
  const r=await fetch(B.api()+path,{method:'POST',headers:B.headers(),body:JSON.stringify(body||{})});const j=await r.json().catch(()=>({}));if(!r.ok)throw new Error(errorKey(j));return j;
}
function poll(){
  clearInterval(pollTimer);const token=B.token();let n=0;
  status('pending');pollTimer=setInterval(async()=>{
    if(token!==B.token()||++n>20){clearInterval(pollTimer);return;}
    const u=await B.refresh();
    if(token===B.token()&&u?.paddleSubscription?.subscriptionId&&u.plan!=='free'){status('done');clearInterval(pollTimer);}
  },3000);
}
function loadScript(){
  if(window.Paddle)return Promise.resolve();
  return new Promise((resolve,reject)=>{const script=document.createElement('script');script.src='https://cdn.paddle.com/paddle/v2/paddle.js';script.async=true;script.onload=()=>window.Paddle?resolve():reject(new Error('error'));script.onerror=()=>{script.remove();reject(new Error('error'));};document.head.appendChild(script);});
}
async function start(plan){
  if(busy)return;
  if(!B.token()){status('login');B.login();return;}
  if(B.user()?.paddleSubscription?.subscriptionId){status('manage');return;}
  busy=true;status('opening');
  const token=B.token();
  try{
    const c=await load();
    if(!c)throw new Error('network');
    if(!c.enabled||!c.clientToken)throw new Error(c.configured&&c.environment==='sandbox'?'sandbox':'disabled');
    await loadScript();
    if(!initialized){
      if(c.environment==='sandbox')window.Paddle.Environment.set('sandbox');
      window.Paddle.Initialize({token:c.clientToken,eventCallback:function(e){
        if(checkoutToken!==B.token())return;
        if(e.name==='checkout.completed')poll();
        else if(e.name==='checkout.closed'&&statusKey!=='pending'&&statusKey!=='done')status('closed');
        else if(e.name==='checkout.error')status('error');
      }});initialized=true;
    }
    const j=await post('/api/billing/checkout',{productId:plan});
    if(token!==B.token())return;
    checkoutToken=token;
    window.Paddle.Checkout.open({transactionId:j.transactionId,settings:{displayMode:'overlay',theme:'dark',locale:B.lang()==='ru'?'ru':'en',showAddDiscounts:false,allowLogout:false}});
  }catch(e){status(copy[e.message]?e.message:'error');}
  finally{busy=false;}
}
document.querySelectorAll('[data-buy]').forEach(el=>el.addEventListener('click',()=>start(el.dataset.buy)));
$('vcPayManage')?.addEventListener('click',async()=>{try{const j=await post('/api/billing/portal');location.assign(j.url);}catch(e){status(copy[e.message]?e.message:'error')}});
$('vcPayRefresh')?.addEventListener('click',async()=>{const c=await load();if(!c){status('network');return;}if(!c.configured){status('disabled');return;}if(!B.user()){status('login');return;}const u=await B.refresh();if(u?.paddleSubscription?.subscriptionId&&u.plan!=='free')status('done');else if(c.subscription?.pending)status('pending');else status(c.enabled?'ready':'sandbox');});
document.addEventListener('vcs-account-change',()=>{render();load();});
document.querySelectorAll('.lang-btn').forEach(el=>el.addEventListener('click',()=>{render();load();}));
load();
})();
