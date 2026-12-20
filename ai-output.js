'use strict';
// Common model response boundary. Never surface provider payloads or API keys.
const wait=ms=>new Promise(done=>setTimeout(done,ms));
function fault(code,status=502){return Object.assign(new Error(code),{status,code,controlled:true})}
function decode(response){
 const msg=response?.choices?.[0];
 if(msg?.message?.refusal||msg?.finish_reason==='content_filter')throw fault('AI_BLOCKED');
 if(msg?.finish_reason==='length')throw fault('AI_LENGTH');
 let raw=msg?.message?.content;
 if(typeof raw!=='string')throw fault('AI_OUTPUT');
 raw=raw.trim().replace(/^\uFEFF/,'').replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,'');
 let value;
 try{value=JSON.parse(raw,(_,v)=>typeof v==='string'?v.replace(/\r\n?/g,'\n'):v)}catch{throw fault('AI_JSON')}
 if(!value||Array.isArray(value)||typeof value!=='object')throw fault('AI_OUTPUT');
 return value;
}
const labels={
 AI_KEY:['Server API credentials are unavailable.','Сервер не смог подключиться к API. Администратору нужно проверить ключ.','Server API kalitini tekshirish kerak.'],
 AI_QUOTA:['The AI provider budget is exhausted.','Исчерпан бюджет сервиса ИИ. Администратору нужно проверить баланс API.','AI xizmati limiti tugadi. Administrator API balansini tekshirishi kerak.'],
 AI_ACCESS:['The configured model is unavailable.','Проекту недоступна выбранная модель. Администратору нужно проверить модель и доступ.','Tanlangan modelga ruxsat yo‘q. Modelni va ruxsatni tekshiring.'],
 AI_RATE:['The AI provider is busy. Retry shortly.','Сервис ИИ ограничил частоту запросов. Повтори через минуту.','AI so‘rovlari cheklangan. Bir daqiqadan keyin urinib ko‘ring.'],
 AI_TIMEOUT:['AI timed out. Retry shortly.','Истекло время ожидания ответа ИИ. Повтори чуть позже.','AI javob berishga ulgurmadi. Keyinroq urinib ko‘ring.'],
 AI_DOWN:['The AI provider is temporarily unavailable.','Сервис ИИ временно недоступен. Попробуй позже.','AI xizmati vaqtincha mavjud emas. Keyinroq urinib ko‘ring.'],
 AI_CONFIG:['Check the configured AI model and its supported inputs.','Выбранная модель не приняла запрос. Проверь настройки модели.','Model so‘rovni qabul qilmadi. Sozlamalarni tekshiring.'],
 AI_OUTPUT:['The response lacked required information. Try again.','В ответе ИИ не хватило обязательных данных. Можно повторить запрос.','AI javobida kerakli ma’lumot yetishmadi. Qayta urinib ko‘ring.'],
 AI_JSON:['AI returned an unreadable response. Try again.','Не удалось прочитать ответ ИИ. Повтори запрос.','AI javobini o‘qib bo‘lmadi. Qayta urinib ko‘ring.'],
 AI_LENGTH:['The response was cut short. Try a shorter request.','Ответ ИИ прервался из-за объёма. Попробуй сократить запрос.','AI javobi hajm tufayli uzildi. So‘rovni qisqartiring.'],
 AI_BLOCKED:['The provider declined the content. Edit the brief.','Сервис отклонил содержание запроса. Проверь материалы и описание.','Xizmat so‘rovni rad etdi. Tavsifni tekshiring.'],
 INPUT:['Check the form fields or uploaded file.','Проверь заполнение полей и формат загруженного файла.','Maydonlar va yuklangan faylni tekshiring.'],
 IG_INPUT:['No public profile data. Add a bio or post descriptions.','Не удалось получить открытые данные. Вставь описание профиля или тексты постов вручную.','Ochiq profil olinmadi. Bio yoki post matnini qo‘lda kiriting.'],
 TASK:['The server could not complete the task.','Сервер не смог завершить задачу. Попробуй позже.','Server vazifani yakunlay olmadi. Keyinroq urinib ko‘ring.']
};
function classify(e){
 if(e?.controlled&&Object.hasOwn(labels,e.code))return e.code;
 const status=+e?.status,desc=String([e?.code,e?.error?.code,e?.message,e?.name].join(' ')).toLowerCase();
 if(/insufficient_quota|exceeded your current quota|billing_hard_limit|insufficient funds|billing_not_active/.test(desc))return 'AI_QUOTA';
 if(status===401||/invalid_api_key/.test(desc))return 'AI_KEY';
 if(/content_policy|moderation_blocked|safety_violation/.test(desc))return 'AI_BLOCKED';
 if(status===403||status===404||/model_not_found/.test(desc))return 'AI_ACCESS';
 if(status===429)return 'AI_RATE';
 if(status===408||/aborterror|timed? ?out|timeout/.test(desc))return 'AI_TIMEOUT';
 if(status===400||status===422)return e?.error||e?.request_id||e?.param||/unsupported|invalid_request_error/.test(desc)?'AI_CONFIG':'INPUT';
 if(e instanceof SyntaxError)return 'AI_JSON';
 if(/incomplete|bad response|invalid result|invalid.*audit|no valid/.test(desc))return 'AI_OUTPUT';
 if(status>=500||/apiConnection|fetch failed|econnreset|eai_again|connection error/i.test(desc))return 'AI_DOWN';
 return 'TASK';
}
function details(err,where){
 const code=classify(err),[en,ru,uz]=labels[code];
 const ref=require('node:crypto').randomBytes(4).toString('hex');
 console.warn('['+where+']',JSON.stringify({code,ref,http:Number(err?.status)||undefined}));
 const end=' ['+code+' · '+ref+']';
 return {code,ref,error:en+' No coins charged.'+end,error_ru:ru+' Монеты не списаны.'+end,error_uz:uz+' Tanga yechilmadi.'+end};
}
function respond(res,err,where){
 const d=details(err,where);
 const status=({INPUT:400,IG_INPUT:422,AI_RATE:429,AI_TIMEOUT:504,AI_KEY:503,AI_QUOTA:503,TASK:500})[d.code]||502;
 return res.status(status).json(d);
}
function modelName(s,def){return String(s||'').trim().replace(/^['"]|['"]$/g,'').trim()||def}
function optionsFor(model,body){
 const args={...body,model};
 if(/^(?:gpt-5|o[134](?:-|$))/.test(model)){
   delete args.temperature;
   if(args.max_tokens){args.max_completion_tokens=args.max_tokens+2000;delete args.max_tokens}
 }
 return args;
}
const repairable=e=>['AI_JSON','AI_LENGTH','AI_OUTPUT'].includes(classify(e));
async function json(client,body,validate,{timeout=65000,attempts=2}={}){
 for(let i=0;i<attempts;i++){
  const args=optionsFor(modelName(body.model,'gpt-4o-mini'),body);
  if(i)args.messages=[...args.messages,{role:'user',content:'Return a complete, compact JSON object matching the requested keys. Omit markdown. Do not repeat items.'}];
  try{
    const raw=decode(await client.chat.completions.create(args,{timeout,maxRetries:0}));
    return await validate(raw);
  }catch(e){
    if(i+1>=attempts)throw e;
    if(!repairable(e)){
      if(!['AI_DOWN','AI_TIMEOUT'].includes(classify(e)))throw e;
      await wait(350);
    }
  }
 }
}
module.exports={fault,decode,json,modelName,optionsFor,classify,details,respond,repairable};
