const assert=require('node:assert/strict'),{createBilling}=require('../paddle-billing');
const env={PADDLE_ENABLED:'1',PADDLE_ENV:'sandbox',PADDLE_CLIENT_TOKEN:'test_fake_client',PADDLE_API_KEY:'fake-api-secret',PADDLE_WEBHOOK_SECRET:'fake-wh-secret',PADDLE_TEST_EMAILS:'account@example.test'};
const opt={products:{starter:{amountUsd:10},pro:{amountUsd:16},studio:{amountUsd:24}},readUsers:()=>[],writeUsers:()=>{},authUser:()=>null,publicUser:u=>u,isAdmin:u=>!!u?.isAdmin,featureLocks:new Set(),fetcher:async()=>{throw new Error('Unexpected API call')}};
const conf=(e,u)=>createBilling({...opt,env:e}).config(u);
assert.equal(conf(env).configured,true);
assert.deepEqual(conf(env).configurationIssues,[]);
assert.equal(conf(env).clientToken,null);assert.equal(conf(env).enabled,false);
assert.equal(conf(env,{email:'account@example.test'}).enabled,true);
assert.equal(conf(env,{email:'different@example.test'}).enabled,false);
assert.equal(conf(env,{email:'admin@example.test',isAdmin:true}).enabled,true);
assert.equal(conf({...env,PADDLE_ENABLED:'  "1"  ',PADDLE_ENV:" 'Sandbox' ",PADDLE_CLIENT_TOKEN:' "test_fake_client" ',PADDLE_API_KEY:' "fake-api-secret" ',PADDLE_WEBHOOK_SECRET:" 'fake-wh-secret' "}).configured,true);
for(const name of ['PADDLE_API_KEY','PADDLE_WEBHOOK_SECRET','PADDLE_CLIENT_TOKEN','PADDLE_ENABLED']){
 const bad=conf({...env,[name]:''});
 assert(!bad.configured);
 assert(bad.configurationIssues.some(x=>x.startsWith(name+':')));
 assert(!JSON.stringify(bad).includes(env.PADDLE_API_KEY));
 assert(!JSON.stringify(bad).includes(env.PADDLE_WEBHOOK_SECRET));
 assert(!JSON.stringify(bad).includes(env.PADDLE_CLIENT_TOKEN));
}
assert(!conf({...env,PADDLE_ENABLED:'0'}).configured);
assert(!conf({...env,PADDLE_ENV:'production'}).configured);
assert(!conf({...env,PADDLE_CLIENT_TOKEN:'live_fake'}).configured);
assert(!conf({...env,PADDLE_ENV:'live',PADDLE_CLIENT_TOKEN:'live_fake'}).configured);
assert(conf({...env,PADDLE_CLIENT_TOKEN:'',PADDLE_CLIENT_SIDE_TOKEN:'test_fake'}).configured);
console.log('PASS: configuration diagnostics, whitespace/quotes, environment, public-token type, sandbox restrictions, explicit disable, blocked live; zero leaked secret values.');
