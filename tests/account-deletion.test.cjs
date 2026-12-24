const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const authPath = path.join(__dirname, '../site-files/api/_lib/auth.js');
const source = fs.readFileSync(authPath, 'utf8');
const authRequire = require('node:module').createRequire(authPath);
const uuid = '11111111-2222-4333-8444-555555555555';
const email = 'fan@example.invalid';
const account = {id:uuid,email,email_confirmed_at:'2026-01-01T00:00:00Z'};
const host = 'site-files-100.vercel.app', origin = 'https://'+host;
const base = 'https://supabase.example.invalid';
const contactURL = 'https://api.brevo.com/v3/contacts/fan%40example.invalid?identifierType=email_id';
function jwt({age=0,method='password',sub=uuid}={}) {
  return 'mock.'+Buffer.from(JSON.stringify({sub,amr:[{method,timestamp:Math.floor(Date.now()/1000)-age}]})).toString('base64url')+'.mock';
}
function setup(responses=[], overrides={}) {
  const calls=[];
  const ctx={
    require: n=>n==='./club-results'?{}:authRequire(n), module:{exports:{}},
    process:{env:{SUPABASE_URL:base,SUPABASE_ANON_KEY:'anon',SUPABASE_SERVICE_ROLE_KEY:'server-key',BREVO_API_KEY:'email-key',
      VERCEL_ENV:'preview',FS_DELETION_TEST_USER_ID:uuid,FS_DELETION_TEST_EMAIL:email,
      FS_ACCOUNT_DELETION_ENABLED:'true',FS_BREVO_DEDICATED:'true',...overrides}},
    Buffer,URL,URLSearchParams,AbortSignal,console,
    fetch:async(url,opts)=>{
      calls.push({url,opts});
      if(!responses.length)throw Error('unexpected network request');
      const [status,data]=responses.shift();
      if(status==='throw')throw Error('connection lost');
      return {status,ok:status>=200&&status<300,text:async()=>JSON.stringify(data)};
    }
  };
  vm.runInNewContext(source,ctx);
  async function run(action,req={}){
    const out={headers:{}},res={setHeader(k,v){out.headers[k]=v},status(s){out.status=s;return this},
      json(d){out.body=JSON.parse(JSON.stringify(d));return this},end(){return this}};
    await ctx.module.exports.handleAuth({method:'GET',query:{},...req,headers:{host,...req.headers}},res,action);
    return out;
  }
  return {run,calls};
}
const confirmation={email,confirmation:'DELETE',removeSubscriptions:true};
const post=(body=confirmation, token=jwt(), headers={})=>({method:'POST',body,headers:{origin,cookie:'fs_at='+token,...headers}});
test('deletion defaults to disabled and requires a dedicated Brevo workspace and both service keys',async()=>{
  for(const key of ['FS_ACCOUNT_DELETION_ENABLED','FS_BREVO_DEDICATED','BREVO_API_KEY','SUPABASE_SERVICE_ROLE_KEY']){
    const {run,calls}=setup([],{[key]:''});
    assert.deepEqual((await run('deletion-status')).body,{enabled:false});
    assert.equal((await run('deleteaccount',post())).status,503);
    assert.equal(calls.length,0);
  }
});
test('read-only status is no-store and recognizes logged-out users',async()=>{
  const {run,calls}=setup();
  const r=await run('deletion-status');
  assert.equal(r.headers['Cache-Control'],'no-store');
  assert.deepEqual(r.body,{enabled:true,signedIn:false});
  assert.equal(calls.length,0);
});
test('blocks GET, missing/cross-site origin and incomplete confirmation before network',async()=>{
  const {run,calls}=setup();
  assert.equal((await run('deleteaccount')).status,405);
  assert.equal((await run('deleteaccount',post(confirmation,jwt(),{origin:undefined}))).status,403);
  assert.equal((await run('deleteaccount',post(confirmation,jwt(),{origin:'https://other.invalid'}))).status,403);
  assert.equal((await run('deleteaccount',post(confirmation,jwt(),{'sec-fetch-site':'cross-site'}))).status,403);
  assert.equal((await run('deleteaccount',post({...confirmation,confirmation:'delete'}))).status,400);
  assert.equal((await run('deleteaccount',post({...confirmation,removeSubscriptions:false}))).status,400);
  assert.equal(calls.length,0);
});
test('requires a current authenticated account',async()=>{
  const {run,calls}=setup();
  const r=await run('deleteaccount',{method:'POST',headers:{origin},body:confirmation});
  assert.equal(r.status,401); assert.equal(calls.length,0);
});
test('stale, invalid, wrong-subject or refresh-only authentication gets no deletion requests',async()=>{
  for(const token of [jwt({age:601}),jwt({sub:'other'}),jwt({method:'token_refresh'}),'malformed']){
    const {run,calls}=setup([[200,account]]);
    const r=await run('deleteaccount',post(confirmation,token));
    assert.equal(r.body.error,'recent_signin_required'); assert.equal(calls.length,1);
  }
});
test('cannot delete another account or account lacking verified email',async()=>{
  let t=setup([[200,account]]);
  assert.equal((await t.run('deleteaccount',post({...confirmation,email:'other@example.invalid'}))).body.error,'account_changed');
  assert.equal(t.calls.length,1);
  t=setup([[200,{...account,email_confirmed_at:null}]]);
  assert.equal((await t.run('deleteaccount',post())).body.error,'identity_unverified');
  assert.equal(t.calls.length,1);
});
test('failed email cleanup stops before admin account deletion',async()=>{
  const {run,calls}=setup([[200,account],[503,{}]]);
  const r=await run('deleteaccount',post());
  assert.equal(r.body.error,'email_cleanup_failed'); assert.equal(calls.length,2);
});
test('deletion accepts a recent password or OAuth session, targets only verified user, clears cookies',async()=>{
  for(const method of ['password','oauth']){
    const {run,calls}=setup([[200,account],[204,{}],[200,{}]]);
    const r=await run('deleteaccount',post({...confirmation,user_id:'attacker-supplied'},jwt({method})));
    assert.equal(r.status,200);assert.deepEqual(r.body,{ok:true});
    assert.equal(calls[0].url,base+'/auth/v1/user');
    assert.equal(calls[0].opts.headers.apikey,'anon');
    assert.equal(calls[1].url,contactURL);assert.equal(calls[1].opts.method,'DELETE');
    assert.equal(calls[2].url,base+'/auth/v1/admin/users/'+uuid);
    assert.equal(calls[2].opts.headers.authorization,'Bearer server-key');
    assert.deepEqual(JSON.parse(calls[2].opts.body),{should_soft_delete:false});
    assert.ok(r.headers['Set-Cookie'].every(c=>/Max-Age=0/.test(c)));
    assert.equal(calls.length,3);
  }
});
test('absent Brevo contact permits retry; a Supabase failure is not reported as deletion success',async()=>{
  const {run,calls}=setup([[200,account],[404,{}],[500,{}]]);
  const r=await run('deleteaccount',post());
  assert.equal(r.status,502);assert.equal(r.body.error,'account_cleanup_failed');
  assert.equal(r.headers['Set-Cookie'],undefined);assert.equal(calls.length,3);
});
test('timeout result remains unconfirmed, never reports completion',async()=>{
  const {run}=setup([[200,account],[204,{}],['throw',{}]]);
  assert.equal((await run('deleteaccount',post())).body.error,'deletion_unconfirmed');
});
test('expired access token followed by refresh does not count as recent authentication',async()=>{
  const {run,calls}=setup([[401,{}],[200,{access_token:jwt({age:1000}),refresh_token:'new-refresh',user:account}]]);
  const r=await run('deleteaccount',post(confirmation,jwt(),{cookie:'fs_at=expired; fs_rt=old-refresh'}));
  assert.equal(r.body.error,'recent_signin_required');assert.equal(calls.length,2);
});
test('the existing scores function routes both deletion actions',()=>{
  const scores=fs.readFileSync(path.join(__dirname,'../site-files/api/scores.js'),'utf8');
  assert.match(scores,/new Set\(\[[^\n]*'deletion-status'[^\n]*'deleteaccount'/);
});
test('preview requires both valid test identifiers and a known deployment environment',async()=>{
  for(const env of [{VERCEL_ENV:''},{VERCEL_ENV:'development'},{FS_DELETION_TEST_EMAIL:''},
      {FS_DELETION_TEST_EMAIL:'*'},{FS_DELETION_TEST_USER_ID:''},{FS_DELETION_TEST_USER_ID:'*'},
      {VERCEL_ENV:'production'}]){
    const t=setup([],env);
    assert.deepEqual((await t.run('deletion-status')).body,{enabled:false});
    assert.equal((await t.run('deleteaccount',post())).status,503);
    assert.equal(t.calls.length,0);
  }
});
test('preview hides and denies deletion for mismatched identity or changed mailbox',async()=>{
  for(const env of [{FS_DELETION_TEST_USER_ID:'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee'},
                    {FS_DELETION_TEST_EMAIL:'different@example.invalid'}]){
    const t=setup([[200,account],[200,account]],env);
    assert.deepEqual((await t.run('deletion-status',{headers:post().headers})).body,{enabled:false});
    const result=await t.run('deleteaccount',post({...confirmation,...env}));
    assert.equal(result.status,403);
    assert.deepEqual(t.calls.map(c=>c.opts.method),['GET','GET']);
  }
});
test('preview checks the refreshed identity again before any removal',async()=>{
  const changed={...account,email:'changed@example.invalid'};
  const t=setup([[401,{}],[200,{access_token:jwt(),refresh_token:'new',user:changed}]]);
  const r=await t.run('deleteaccount',post({...confirmation,email:changed.email},jwt(),{cookie:'fs_at=expired; fs_rt=old'}));
  assert.equal(r.status,403);
  assert.equal(t.calls.length,2);
});
test('explicit production rollout still requires confirmation and recent authentication',async()=>{
  const t=setup([[200,account],[200,account],[204,{}],[200,{}]],
    {VERCEL_ENV:'production',FS_DELETION_TEST_EMAIL:'',FS_DELETION_TEST_USER_ID:''});
  assert.equal((await t.run('deleteaccount',post({}))).status,400);
  assert.equal((await t.run('deleteaccount',post(confirmation,jwt({age:720})))).status,403);
  assert.equal((await t.run('deleteaccount',post())).status,200);
  assert.equal(t.calls.length,4);
});

const password='fake-password-for-mock';
const direct=(b={},headers={})=>({method:'POST',headers:{origin,...headers},body:{...confirmation,password,...b}});
const grant=(user=account,token=jwt())=>({access_token:token,refresh_token:'proof-refresh',user});
test('direct email and password form validates credentials and identity then deletes only the verified account, without returning tokens',async()=>{
  const {run,calls}=setup([[200,grant()],[200,account],[204,{}],[200,{}]]);
  const r=await run('deleteaccount',direct({user_id:'untrusted'}));
  assert.deepEqual(r.body,{ok:true});assert.equal(r.status,200);
  assert.deepEqual(calls.map(c=>c.url),[base+'/auth/v1/token?grant_type=password',base+'/auth/v1/user',contactURL,base+'/auth/v1/admin/users/'+uuid]);
  assert.deepEqual(JSON.parse(calls[0].opts.body),{email,password});
  assert.ok(r.headers['Set-Cookie'].every(c=>/Max-Age=0/.test(c)));
});
test('incorrect password, non-test address, missing confirmation and rate limit cannot delete or send mail',async()=>{
  for(const [status,error] of [[400,'invalid_credentials'],[429,'rate_limited'],[500,'provider_unreachable']]){
    const t=setup([[status,{}]]);assert.equal((await t.run('deleteaccount',direct())).body.error,error);assert.equal(t.calls.length,1);
  }
  const t=setup();assert.equal((await t.run('deleteaccount',direct({email:'other@example.invalid'}))).body.error,'deletion_unavailable');assert.equal((await t.run('deleteaccount',direct({password:''}))).body.error,'invalid_credentials');assert.equal((await t.run('deleteaccount',direct({removeSubscriptions:false}))).status,400);assert.equal(t.calls.length,0);
});
test('a password cannot be used to delete a different signed-in identity',async()=>{
  const t=setup([[200,{...account,email:'other@example.invalid'}]]);assert.equal((await t.run('deleteaccount',direct({}, {cookie:'fs_at='+jwt()}))).body.error,'account_changed');assert.equal(t.calls.length,1);
});
test('a mismatched, unverified or stale password proof is rejected and its temporary session is revoked',async()=>{
  for(const [g,u,err] of [[grant(),{...account,id:'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee'},'identity_unverified'],[grant(),{...account,email_confirmed_at:null},'identity_unverified'],[grant(account,jwt({age:601})),account,'recent_signin_required']]){
    const t=setup([[200,g],[200,u],[204,{}]]);assert.equal((await t.run('deleteaccount',direct())).body.error,err);assert.equal(t.calls.length,3);assert.equal(t.calls[2].url,base+'/auth/v1/logout?scope=local');
  }
});
test('password proof session is revoked if contact cleanup fails, and never written to browser cookies',async()=>{
  const t=setup([[200,grant()],[200,account],[503,{}],[204,{}]]);const r=await t.run('deleteaccount',direct());assert.equal(r.body.error,'email_cleanup_failed');assert.equal(r.headers['Set-Cookie'],undefined);assert.equal(t.calls[3].url,base+'/auth/v1/logout?scope=local');
});
test('status distinguishes recent social authentication from a password session',async()=>{
  for(const method of ['password','oauth']){const t=setup([[200,account]]);const r=await t.run('deletion-status',{headers:{cookie:'fs_at='+jwt({method})}});assert.equal(r.body.oauthRecent,method==='oauth');}
});
