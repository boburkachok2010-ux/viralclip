'use strict';
// Fetch a single explicitly requested public profile. No cookies or credentials for Instagram.
const trim=(x,n=320)=>typeof x==='string'?x.trim().slice(0,n):'';
const number=x=>Number.isSafeInteger(x)&&x>=0?x:null;
function image(url){
 try{
  const u=new URL(url);
  if(u.protocol==='https:'&&!u.username&&!u.password&&/(^|\.)(cdninstagram\.com|fbcdn\.net|instagram\.com)$/i.test(u.hostname))return u.href;
 }catch{}
 return null;
}
function name(s){
 const raw=trim(s,140).toLowerCase();
 const h=raw.match(/^(?:https?:\/\/)?(?:www\.)?instagram\.com\/([\w.]{1,30})\/?(?:[?#].*)?$/i)?.[1]||raw.replace(/^@/,'');
 return /^[\w.]{1,30}$/.test(h)&&!h.includes('..')&&!h.startsWith('.')&&!h.endsWith('.')?h:'';
}
async function fetchInstagramProfile(handle,env=process.env,request=global.fetch){
 const token=String(env.APIFY_TOKEN||env.APIFY_API_TOKEN||'').trim().replace(/^['"]|['"]$/g,'');
 const username=name(handle);
 if(!username||!token)return {error:'not_configured'};
 try{
  const res=await request('https://api.apify.com/v2/acts/apify~instagram-profile-scraper/run-sync-get-dataset-items?limit=1&clean=true&timeout=45',{
   method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
   body:JSON.stringify({usernames:[username]}),signal:AbortSignal.timeout(50000),redirect:'error'
  });
  if(!res.ok)return {error:'unavailable'};
  const data=await res.json(),profile=Array.isArray(data)&&data.find(x=>name(x?.username)===username);
  if(!profile||profile.error||profile.private||profile.isPrivate)return {error:'no_public_data'};
  const items=Array.isArray(profile.latestPosts)?profile.latestPosts.slice(0,6):[];
  const postsMedia=items.map((p,i)=>({index:i+1,caption:trim(p?.caption),type:trim(p?.type,35),imageUrl:image(p?.displayUrl)}));
  const out={biography:trim(profile.biography,500),followers:number(profile.followersCount),following:number(profile.followsCount),postsCount:number(profile.postsCount),
    isVerified:!!profile.verified,isBusiness:!!profile.isBusinessAccount,isPrivate:false,externalUrl:trim(profile.externalUrl,180),profilePic:image(profile.profilePicUrl),
    postsMedia,postsText:postsMedia.filter(p=>p.caption).map(p=>'post:'+p.index+' '+p.caption).join('\n')};
  if(!out.postsText&&!out.biography&&out.followers==null&&out.postsCount==null)return {error:'empty'};
  return out;
 }catch{return {error:'unavailable'}}
}
module.exports={name,fetchInstagramProfile};
