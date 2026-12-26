'use strict';
const gift=u=>u?.gift && Date.parse(u.gift.until)>Date.now()?u.gift:null;
function balance(u){return (Number(u.coins)||0)+(Number(gift(u)?.left)||0)}
function spend(u,cost){
 if(u.blocked||balance(u)<cost)throw Error('Account changed');
 const bonus=Math.min(gift(u)?.left||0,cost);
 if(bonus)u.gift.left-=bonus;
 u.coins=(Number(u.coins)||0)-(cost-bonus);
}
function log(u,action,value){
 u.ownerEvents=[{action,value,at:new Date().toISOString()},...(u.ownerEvents||[])].slice(0,50);
}
function view(u,plan,admin,mode){
 const payments=[];
 for(const env of ['sandbox','live']){
   const s=u.paddle?.[env];
   for(const [id,p] of Object.entries(s?.paid||{})){
     payments.push({id,env,plan:p.plan,start:p.start,end:p.end,refunded:!!s.refunded?.[id],amount:p.total??null,currency:p.currency||null});
   }
 }
 const s=u.paddle?.[mode],sub=s?.subs?.[s.activeSub];
 return {email:u.email,name:u.name||'',createdAt:u.createdAt,lastLoginAt:u.lastLoginAt,provider:u.provider,
   plan:plan(u),until:gift(u)?.until||u.planExpires,gift:gift(u),coins:balance(u),regular:u.coins||0,isAdmin:admin(u),blocked:!!u.blocked,
   analysesUsed:u.analysesUsed||0,account:u.accountAuditsUsed||0,scripts:u.scriptsUsed||0,ideas:u.ideaRuns||0,plans:u.smmPlansUsed||0,covers:u.coversUsed||0,
   events:u.ownerEvents||[],payments:payments.sort((a,b)=>b.start-a.start),mode,
   subscription:sub?{id:s.activeSub,status:sub.status,stop:sub.stop||null}:null};
}
function install(app,{requireAdmin,read,update,plan,admin,reserved,products,locks,paddle,limit}){
 app.get('/api/admin/users',(req,res)=>{
   if(!requireAdmin(req,res))return;
   const users=read().map(u=>view(u,plan,admin,paddle.mode)).sort((a,b)=>String(b.lastLoginAt||b.createdAt).localeCompare(String(a.lastLoginAt||a.createdAt)));
   res.set('Cache-Control','private, no-store').json({ok:true,total:users.length,users});
 });
 app.post('/api/admin/manage',limit,async(req,res)=>{
   if(!requireAdmin(req,res))return;
   const {action,days,tier,confirmSub}=req.body||{},email=String(req.body?.email||'').trim().toLowerCase();
   const fail=(code,error)=>res.status(code).json({error});
   if(reserved(email))return fail(403,'Нельзя менять аккаунт владельца');
   const u=read().find(x=>x.email===email);
   if(!u)return fail(404,'Аккаунт не найден');
   if(locks.has(email))return fail(409,'Аккаунт занят. Повтори позже.');
   if(!['ban','unban','gift','revoke','cancel'].includes(action))return fail(400,'Неизвестная команда');
   if(action==='gift'&&(![7,14,30,90].includes(days)||typeof tier!=='string'||!Object.hasOwn(products,tier)||plan(u)!=='free'||u.blocked||paddle.current(u)?.subscriptionId||paddle.current(u)?.pending))return fail(409,'Для подарка нужен свободный аккаунт без платежа в обработке');
   locks.add(email);
   try{
     let value='';
     if(action==='cancel'){
       if(!confirmSub||confirmSub!==paddle.current(u)?.subscriptionId)return fail(409,'Обнови данные о подписке');
       value=await paddle.stopRenewal(u,confirmSub);
     }
     update(email,x=>{
       if(action==='gift'){
         x.gift={plan:tier,until:new Date(Date.now()+days*86400000).toISOString(),left:products[tier].coins};
         value=tier+' · '+days+' дн.';
       }
       if(action==='revoke')delete x.gift;
       if(action==='ban'||action==='unban'){x.blocked=action==='ban';x.sessions=[]}
       if(action==='cancel'){
         const sub=x.paddle?.[paddle.mode]?.subs?.[confirmSub];
         if(sub)sub.stop=value;
       }
       log(x,action,value);
     });
     res.json({ok:true});
   }catch{fail(502,'Изменение не подтверждено. Проверь статус в Paddle и обнови данные.')}
   finally{locks.delete(email)}
 });
}
module.exports={install,balance,gift,spend,log,view};
