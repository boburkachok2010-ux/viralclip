/* Lightweight language selector for legal pages; English is the no-JS default. */
(function(){
'use strict';
const labels={"en": {"terms": "Terms of Service", "privacy": "Privacy Policy", "refunds": "Refund Policy", "home": "Back to ViralClip", "pricing": "Pricing", "contact": "Contact support", "updated": "Effective date: 18 December 2026", "en": "English", "ru": "Русский", "uz": "O‘zbekcha"}, "ru": {"terms": "Условия использования", "privacy": "Политика конфиденциальности", "refunds": "Политика возврата", "home": "Вернуться в ViralClip", "pricing": "Тарифы", "contact": "Связаться с поддержкой", "updated": "Дата вступления в силу: 18 декабря 2026 г.", "en": "English", "ru": "Русский", "uz": "O‘zbekcha"}, "uz": {"terms": "Foydalanish shartlari", "privacy": "Maxfiylik siyosati", "refunds": "Pulni qaytarish siyosati", "home": "ViralClip’ga qaytish", "pricing": "Tariflar", "contact": "Yordam xizmatiga yozish", "updated": "Kuchga kirish sanasi: 2026-yil 18-dekabr", "en": "English", "ru": "Русский", "uz": "O‘zbekcha"}};
const page=document.body.dataset.doc;
const articles=Array.from(document.querySelectorAll('[data-policy-lang]'));
const buttons=Array.from(document.querySelectorAll('[data-language]'));
const texts=Array.from(document.querySelectorAll('[data-label]'));
function select(lang){
 if(!Object.prototype.hasOwnProperty.call(labels,lang)) lang='en';
 document.documentElement.lang=lang;
 document.title=labels[lang][page]+' | ViralClip';
 articles.forEach(a=>{a.hidden=a.dataset.policyLang!==lang;});
 buttons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.language===lang)));
 texts.forEach(a=>{const str=labels[lang][a.dataset.label];if(str)a.textContent=str;});
 try{localStorage.setItem('viralclip_lang',lang);}catch(e){}
}
let lang='en';
try{lang=localStorage.getItem('viralclip_lang')||'en';}catch(e){}
buttons.forEach(b=>b.addEventListener('click',()=>select(b.dataset.language)));
select(lang);
})();
