const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');

const authPath = path.join(__dirname, '../site-files/api/_lib/auth.js');
const source = fs.readFileSync(authPath, 'utf8');
const authRequire = require('node:module').createRequire(authPath);
const host = 'site-files-100.vercel.app';
const origin = 'https://' + host;
const base = 'https://auth.example.invalid';
function setup(responses = [], overrides = {}) {
  const calls = [];
  const ctx = {
    require: name => name === './club-results' ? {} : authRequire(name),
    module: { exports: {} },
    process: { env: { SUPABASE_URL: base, SUPABASE_ANON_KEY: 'test-key', FS_OAUTH_GOOGLE_ENABLED: 'true', FS_OAUTH_MICROSOFT_ENABLED: 'true', ...overrides } },
    URL, URLSearchParams, AbortSignal, console,
    fetch: async (url, opts) => {
      calls.push({url, opts});
      if (!responses.length) throw Error('unexpected network request');
      const [status, payload] = responses.shift();
      return { status, ok: status >= 200 && status < 300, text: async () => JSON.stringify(payload) };
    }
  };
  vm.runInNewContext(source, ctx);
  async function run(action, req = {}) {
    const result = { headers: {} };
    const res = {
      setHeader(k,v){ result.headers[k] = v; },
      status(s){ result.status = s; return this; },
      json(d){ result.body = JSON.parse(JSON.stringify(d)); return this; },
      end(){ return this; }
    };
    await ctx.module.exports.handleAuth({ method: 'GET', query: {}, ...req, headers: {host, ...req.headers} }, res, action);
    return result;
  }
  return { calls, run };
}
const settings = [200, { external: { google:true, azure:true, github:true } }];
const session = [200, {access_token:'access', refresh_token:'refresh', expires_in:3600, user:{id:'id',email:'fan@example.invalid'}}];
const post = (body, headers = {origin}) => ({ method:'POST', body, headers });
const attempt = (r) => r.headers['Set-Cookie'].split(';')[0];
const pending = (r) => JSON.parse(decodeURIComponent(attempt(r).slice('fs_oauth='.length)));

test('provider discovery exposes only Google and Microsoft, never caching', async () => {
  const {run} = setup([settings]);
  const r = await run('oauth-providers');
  assert.equal(r.status, 200);
  assert.deepEqual(r.body.providers, ['google','azure']);
  assert.equal(r.headers['Cache-Control'], 'no-store');
});
test('disabled and unavailable providers fail closed', async () => {
  const {run} = setup([[200,{external:{google:false,azure:true}}], [503,{}]]);
  const r = await run('oauth-start', post({provider:'google'}));
  assert.equal(r.body.error, 'provider_disabled');
  assert.equal(r.headers['Set-Cookie'], undefined);
  const a = await run('oauth-providers');
  assert.equal(a.status,503);
});
test('invalid provider and cross-origin starts never call Supabase', async () => {
  const {run,calls} = setup();
  assert.equal((await run('oauth-start',post({provider:'github'}))).status,400);
  assert.equal((await run('oauth-start',post({provider:'google'},{origin:'https://other.invalid'}))).status,403);
  assert.equal((await run('oauth-start',post({provider:'google'},{}))).status,403);
  assert.equal((await run('oauth-start',post({provider:'google'},{origin,'sec-fetch-site':'cross-site'}))).status,403);
  assert.equal(calls.length,0);
});
test('Google uses S256 PKCE, a short-lived HttpOnly cookie and a fixed callback', async () => {
  const {run} = setup([settings]);
  const r = await run('oauth-start',post({provider:'google',next:'following.html?tab=clubs'}));
  assert.equal(r.status,200);
  const url = new URL(r.body.url), cookie = r.headers['Set-Cookie'], p=pending(r);
  assert.equal(url.origin,base);
  assert.equal(url.pathname,'/auth/v1/authorize');
  assert.equal(url.searchParams.get('provider'),'google');
  assert.equal(url.searchParams.get('redirect_to'),origin+'/api/scores?action=oauth-callback');
  assert.equal(url.searchParams.get('code_challenge_method'),'s256');
  assert.equal(url.searchParams.get('code_challenge'),crypto.createHash('sha256').update(p.verifier).digest('base64url'));
  assert.equal(p.next,'following.html?tab=clubs');
  assert.match(cookie,/HttpOnly; SameSite=Lax; Max-Age=600; Secure/);
  assert.ok(!r.body.url.includes(p.verifier));
});
test('Microsoft requests email and rejects external redirect targets', async () => {
  const {run} = setup([settings]);
  const r=await run('oauth-start',post({provider:'azure',next:'//attacker.invalid',page:'signup'}));
  const url=new URL(r.body.url);
  assert.equal(url.searchParams.get('provider'),'azure');
  assert.equal(url.searchParams.get('scopes'),'email');
  assert.deepEqual(pending(r).next,'index.html');
  assert.equal(pending(r).page,'signup.html');
});
test('fresh verifier per attempt', async () => {
  const {run}=setup([settings,settings]);
  const a=await run('oauth-start',post({provider:'google'}));
  const b=await run('oauth-start',post({provider:'google'}));
  assert.notEqual(pending(a).verifier,pending(b).verifier);
});
test('callback exchanges code on server and creates existing session cookies only', async () => {
  const {run,calls}=setup([settings,session]);
  const start=await run('oauth-start',post({provider:'google',next:'account.html'}));
  const r=await run('oauth-callback',{query:{code:'single-use-code'},headers:{cookie:attempt(start)}});
  assert.equal(r.status,303);
  assert.equal(r.headers.Location,'/account.html');
  assert.equal(r.headers['Referrer-Policy'],'no-referrer');
  assert.equal(calls[1].url,base+'/auth/v1/token?grant_type=pkce');
  assert.deepEqual(JSON.parse(calls[1].opts.body),{auth_code:'single-use-code',code_verifier:pending(start).verifier});
  assert.deepEqual(Array.from(r.headers['Set-Cookie'].map(v=>v.split(';')[0])),['fs_at=access','fs_rt=refresh','fs_oauth=']);
  assert.match(r.headers['Set-Cookie'][0],/HttpOnly; SameSite=Lax; Max-Age=3600; Secure/);
  assert.equal(calls.length,2,'no Brevo/football API request');
});
test('unsolicited callback does not exchange a code or alter existing session', async () => {
  const {run,calls}=setup();
  const r=await run('oauth-callback',{query:{code:'attacker-code'}});
  assert.equal(r.status,303);
  assert.equal(r.headers.Location,'/login.html?oauth_error=restart');
  assert.match(r.headers['Set-Cookie'],/^fs_oauth=;/);
  assert.equal(calls.length,0);
});
test('denial goes back to originating page with safe message; no token exchange', async () => {
  const {run,calls}=setup([settings]);
  const a=await run('oauth-start',post({provider:'azure',page:'signup',next:'account.html'}));
  const r=await run('oauth-callback',{query:{error:'access_denied',error_description:'private details'},headers:{cookie:attempt(a)}});
  assert.equal(r.headers.Location,'/signup.html?oauth_error=cancelled&next=account.html');
  assert.equal(calls.length,1);
});
test('invalid code never creates session cookies or exposes provider error', async () => {
  const {run}=setup([settings,[400,{message:'private details'}]]);
  const a=await run('oauth-start',post({provider:'google'}));
  const r=await run('oauth-callback',{query:{code:'bad-code'},headers:{cookie:attempt(a)}});
  assert.equal(r.headers.Location,'/login.html?oauth_error=restart');
  assert.match(r.headers['Set-Cookie'],/^fs_oauth=;/);
});
test('incomplete token response fails safely', async () => {
  const {run}=setup([settings,[200,{access_token:'partial'}]]);
  const a=await run('oauth-start',post({provider:'google'}));
  const r=await run('oauth-callback',{query:{code:'bad-code'},headers:{cookie:attempt(a)}});
  assert.equal(r.headers.Location,'/login.html?oauth_error=restart');
  assert.match(r.headers['Set-Cookie'],/^fs_oauth=;/);
});
test('existing email login still uses the original cookies and public profile', async () => {
  const {run,calls}=setup([session]);
  const r=await run('login',post({email:'fan@example.invalid',password:'some-password'}));
  assert.equal(r.status,200);
  assert.equal(r.body.user.email,'fan@example.invalid');
  assert.equal(calls[0].url,base+'/auth/v1/token?grant_type=password');
  assert.deepEqual(Array.from(r.headers['Set-Cookie'].map(v=>v.split(';')[0])),['fs_at=access','fs_rt=refresh']);
});
test('OAuth action routes are dispatched by the existing function', () => {
  const scores = fs.readFileSync(path.join(__dirname,'../site-files/api/scores.js'),'utf8');
  for(const a of ['oauth-providers','oauth-start','oauth-callback']) assert.match(scores,new RegExp("new Set\\(\\[[^\\n]*'"+a+"'"));
});

test('release gate defaults to no provider without contacting Supabase', async () => {
  const {run,calls} = setup([], { FS_OAUTH_GOOGLE_ENABLED:'', FS_OAUTH_MICROSOFT_ENABLED:'' });
  assert.deepEqual((await run('oauth-providers')).body.providers, []);
  assert.equal((await run('oauth-start',post({provider:'azure'}))).body.error,'provider_disabled');
  assert.equal(calls.length,0);
});

const signupForm = {name:'Test Fan',email:'fan@example.invalid',password:'some-password',marketing:true};
const requiredEmailSettings = [200,{mailer_autoconfirm:false}];
const brevoEnv = { BREVO_API_KEY:'fake-brevo-key', BREVO_LIST_ID:'42' };
function newPasswordSession({confirmed=true,marketing=true,pending=true}={}) {
  return {...session[1],user:{...session[1].user,email_confirmed_at:confirmed?'2026-01-01T00:00:00Z':null,
    user_metadata:{name:'Test Fan',marketing,fs_brevo_signup_pending:pending}}};
}
test('signup without a verified session never writes a Brevo contact; opt-in is deferred', async()=>{
  const {run,calls}=setup([requiredEmailSettings,[200,{id:'fake-or-unconfirmed',email:signupForm.email}]],brevoEnv);
  assert.deepEqual((await run('signup',post(signupForm))).body,{ok:true,needsConfirm:true});
  assert.equal(calls.length,2);
  assert.equal(calls[1].url,base+'/auth/v1/signup');
  assert.deepEqual(JSON.parse(calls[1].opts.body).data,{name:'Test Fan',marketing:true,fs_brevo_signup_pending:true});
});
test('a verified password login consumes the deferred signup consent and syncs the verified address',async()=>{
  for(const marketing of [true,false]){
    const {run,calls}=setup([[200,newPasswordSession({marketing})],requiredEmailSettings,[200,{}],[201,{}]],brevoEnv);
    const r=await run('login',post({email:signupForm.email,password:signupForm.password}));
    assert.equal(r.status,200);
    assert.deepEqual(JSON.parse(calls[2].opts.body),{data:{fs_brevo_signup_pending:false}});
    assert.equal(calls[2].opts.headers.authorization,'Bearer access');
    assert.equal(calls[3].url,'https://api.brevo.com/v3/contacts');
    const payload=JSON.parse(calls[3].opts.body);
    assert.equal(payload.email,signupForm.email);
    assert.deepEqual(payload.listIds,marketing?[42]:undefined);
    assert.equal(calls.length,4);
  }
});
test('unverified or already-synced password sessions do not write to Brevo',async()=>{
  for(const u of [newPasswordSession({confirmed:false}),newPasswordSession({pending:false})]){
    const {run,calls}=setup([[200,u]],brevoEnv);
    assert.equal((await run('login',post(signupForm))).status,200);
    assert.equal(calls.length,1);
  }
});
test('signup fails closed if email confirmation is off or settings are unavailable',async()=>{
  for(const settings of [[200,{mailer_autoconfirm:true}],[200,{}],[503,{}]]){
    const t=setup([settings],brevoEnv);
    const r=await t.run('signup',post(signupForm));
    assert.equal(r.status,503);
    assert.equal(r.body.error,'signup_unavailable');
    assert.equal(r.headers['Set-Cookie'],undefined);
    assert.equal(t.calls.length,1);
    const follow=setup([[200,newPasswordSession()],settings],brevoEnv);
    assert.equal((await follow.run('login',post(signupForm))).status,200);
    assert.equal(follow.calls.length,2,'existing login stays available');
  }
});
test('unexpected signup session is revoked rather than issued to the browser',async()=>{
  const t=setup([requiredEmailSettings,[200,newPasswordSession()],[204,{}]],brevoEnv);
  const r=await t.run('signup',post(signupForm));
  assert.equal(r.status,503);
  assert.equal(r.headers['Set-Cookie'],undefined);
  assert.equal(t.calls[2].url,base+'/auth/v1/logout?scope=local');
  assert.equal(t.calls[2].opts.headers.authorization,'Bearer access');
  assert.equal(t.calls.length,3);
});
test('disposable email signup rejected before calling Supabase or Brevo',async()=>{
  for(const email of [' Fan@MAILINATOR.COM ', 'fan@sub.yopmail.com','fan@10minutemail.com','fan@guerrillamail.net','fan@maildrop.cc']){
    const t=setup([],brevoEnv);
    const r=await t.run('signup',post({...signupForm,email}));
    assert.equal(r.status,400,email);
    assert.equal(r.body.error,'temporary_email');
    assert.equal(t.calls.length,0);
    assert.equal(r.headers['Set-Cookie'],undefined);
  }
});
test('normal, custom and tagged mailboxes remain eligible for confirmed signup',async()=>{
  for(const email of ['Fan+football@gmail.com','fan@outlook.com','fan@hotmail.com','fan@icloud.com','fan@proton.me','fan@school.example.org','fan@mailinator.example.org','fan@privaterelay.appleid.com']){
    const t=setup([requiredEmailSettings,[200,{}]],brevoEnv);
    assert.equal((await t.run('signup',post({...signupForm,email}))).body.needsConfirm,true,email);
    assert.equal(JSON.parse(t.calls[1].opts.body).email,email.toLowerCase());
  }
});
test('malformed domains are rejected before the provider',async()=>{
  for(const email of ['fan@-test.example','fan@test..example','fan@test.example.','fan@not_an_email.example','fan@@example.com',42]){
    const t=setup([]);
    const r=await t.run('signup',post({...signupForm,email}));
    assert.equal(r.body.error,'invalid_email',String(email));
    assert.equal(t.calls.length,0);
  }
});
test('existing disposable mailbox login is not subject to new-account policy',async()=>{
  const {run,calls}=setup([session]);
  assert.equal((await run('login',post({...signupForm,email:'oldfan@yopmail.com'}))).status,200);
  assert.equal(calls.length,1);
});
test('provider-level block is mapped to a friendly signup error',async()=>{
  const {TEMPORARY_EMAIL_MESSAGE}=authRequire('./registration-email');
  const {run,calls}=setup([requiredEmailSettings,[400,{error_code:'hook_error',msg:TEMPORARY_EMAIL_MESSAGE}]],brevoEnv);
  assert.deepEqual((await run('signup',post(signupForm))).body,{error:'temporary_email'});
  assert.equal(calls.length,2);
});
test('failed intent update never writes to Brevo and preserves sign-in',async()=>{
  const {run,calls}=setup([[200,newPasswordSession()],requiredEmailSettings,[503,{}]],brevoEnv);
  assert.equal((await run('login',post(signupForm))).status,200);
  assert.equal(calls.length,3);
});
test('partial password token response never establishes a session',async()=>{
  const {run,calls}=setup([[200,{access_token:'partial'}]],brevoEnv);
  const r=await run('login',post(signupForm));
  assert.equal(r.status,502);
  assert.equal(r.headers['Set-Cookie'],undefined);
  assert.equal(calls.length,1);
});

test('state-changing auth posts require the exact site origin and reject cross-site contexts',async()=>{
  for(const headers of [{},{origin:'null'},{origin:'http://'+host},{origin:'https://other.invalid'},
      {origin,'sec-fetch-site':'cross-site'}]){
    const {run,calls}=setup();
    for(const action of ['signup','login','reset','logout','setfavorites','setmarketing']){
      assert.equal((await run(action,post(signupForm,headers))).status,403);
    }
    assert.equal(calls.length,0);
  }
});
test('password recovery uses the current site callback and does not reveal account existence',async()=>{
  for(const response of [[200,{}],[404,{message:'user not found'}]]){
    const {run,calls}=setup([response]);
    const r=await run('reset',post({email:signupForm.email}));
    assert.deepEqual(r.body,{ok:true});
    const url=new URL(calls[0].url);
    assert.equal(url.pathname,'/auth/v1/recover');
    assert.equal(url.searchParams.get('redirect_to'),origin+'/reset-password.html');
    assert.deepEqual(JSON.parse(calls[0].opts.body),{email:signupForm.email});
  }
});
test('password recovery reports provider outage and rate limits without leaking details',async()=>{
  for(const [status,expected,error] of [[503,503,'provider_unreachable'],[429,429,'rate_limited'],[401,502,'provider_error']]){
    const {run,calls}=setup([[status,{message:'private error details'}]]);
    const r=await run('reset',post({email:signupForm.email}));
    assert.equal(r.status,expected);
    assert.deepEqual(r.body,{error});
    assert.equal(calls.length,1);
  }
});
test('logout revokes the existing provider session and clears both local cookies', async()=>{
  const {run,calls}=setup([[204,{}]]);
  const r=await run('logout',post({},{origin,cookie:'fs_at=access; fs_rt=refresh'}));
  assert.deepEqual(r.body,{ok:true});
  assert.equal(calls[0].url,base+'/auth/v1/logout?scope=local');
  assert.equal(calls[0].opts.headers.authorization,'Bearer access');
  assert.ok(r.headers['Set-Cookie'].every(c=>/Max-Age=0/.test(c)));
});
test('expired access token exchanges the refresh token and renews both session cookies',async()=>{
  const {run,calls}=setup([[401,{}],session]);
  const r=await run('me',{headers:{cookie:'fs_at=expired; fs_rt=old-refresh'}});
  assert.equal(r.status,200);
  assert.equal(r.body.user.email,signupForm.email);
  assert.equal(calls[1].url,base+'/auth/v1/token?grant_type=refresh_token');
  assert.deepEqual(JSON.parse(calls[1].opts.body),{refresh_token:'old-refresh'});
  assert.deepEqual(Array.from(r.headers['Set-Cookie'].map(v=>v.split(';')[0])),['fs_at=access','fs_rt=refresh']);
});
test('provider outage is distinguishable from a signed-out session',async()=>{
  const {run}=setup([[503,{}]]);
  const r=await run('me',{headers:{cookie:'fs_at=access'}});
  assert.equal(r.status,503);
  assert.deepEqual(r.body,{error:'provider_unreachable'});
});
test('Following reads and saves favorites of the server-verified account',async()=>{
  const user={...session[1].user,user_metadata:{fs_favorites:[{id:'529',type:'club',name:'Barcelona'}]}};
  const t=setup([[200,user],[200,user],[200,{}]]);
  const h={origin,cookie:'fs_at=access'};
  assert.deepEqual((await t.run('getfavorites',post({},h))).body,{ok:true,favorites:user.user_metadata.fs_favorites});
  const result=await t.run('setfavorites',post({account:user.email,favorites:[
    {id:'529',type:'club',name:'Barcelona',url:'team.html?id=529'},
    {id:'529',type:'club',name:'Duplicates are removed'},
    {id:'bad',type:'invalid',name:'Invalid type'}
  ]},h));
  assert.deepEqual(result.body,{ok:true,count:1});
  assert.equal(t.calls[2].opts.headers.authorization,'Bearer access');
  const saved=JSON.parse(t.calls[2].opts.body).data.fs_favorites;
  assert.equal(saved[0].name,'Barcelona');
  assert.equal(saved.length,1);
});
test('Following rejects a stale account identifier without writing data',async()=>{
  const t=setup([[200,session[1].user]]);
  const r=await t.run('setfavorites',post({account:'other@example.invalid',favorites:[]},{origin,cookie:'fs_at=access'}));
  assert.equal(r.status,409);
  assert.equal(t.calls.length,1);
});

const recoveryForm = {email:'fan@example.invalid',code:'123456',password:'a-new-test-pass'};
const recoveryProof = [200,{access_token:'recovery-access',refresh_token:'recovery-refresh',
  user:{id:'id',email:recoveryForm.email,email_confirmed_at:'2026-01-01T00:00:00Z'}}];
test('recovery OTP proves the email through Supabase before changing password, then revokes sessions',async()=>{
  const {run,calls}=setup([recoveryProof,[200,{}],[204,{}]]);
  const r=await run('recover-code',post({...recoveryForm,type:'signup',access_token:'untrusted',user_id:'other'}));
  assert.equal(r.status,200);assert.deepEqual(r.body,{ok:true,sessionsRevoked:true});
  assert.equal(calls[0].url,base+'/auth/v1/verify');
  assert.deepEqual(JSON.parse(calls[0].opts.body),{email:recoveryForm.email,token:recoveryForm.code,type:'recovery'});
  assert.equal(calls[1].url,base+'/auth/v1/user');assert.equal(calls[1].opts.method,'PUT');
  assert.equal(calls[1].opts.headers.authorization,'Bearer recovery-access');
  assert.deepEqual(JSON.parse(calls[1].opts.body),{password:recoveryForm.password});
  assert.equal(calls[2].url,base+'/auth/v1/logout?scope=global');
  assert.ok(r.headers['Set-Cookie'].every(c=>c.includes('Max-Age=0')));
  assert.equal(JSON.stringify(r).includes('recovery-access'),false);
});
test('recovery validates origin, code, email and password before contacting the provider',async()=>{
  const {run,calls}=setup();
  assert.equal((await run('recover-code',post(recoveryForm,{origin:'https://other.invalid'}))).status,403);
  assert.equal((await run('recover-code',post({...recoveryForm,email:'garbage'}))).body.error,'invalid_email');
  assert.equal((await run('recover-code',post({...recoveryForm,code:'1'}))).body.error,'invalid_code');
  assert.equal((await run('recover-code',post({...recoveryForm,password:'short'}))).body.error,'weak_password');
  assert.equal(calls.length,0);
});
test('invalid, expired, reused and throttled recovery codes never change a password',async()=>{
  for (const [status,error] of [[400,'invalid_code'],[401,'invalid_code'],[403,'invalid_code'],[429,'rate_limited'],[500,'provider_unreachable']]){
    const {run,calls}=setup([[status,{message:'private error'}]]);
    const r=await run('recover-code',post(recoveryForm));assert.equal(r.body.error,error);assert.equal(calls.length,1);
  }
});
test('mismatched or unconfirmed recovery identity cannot change a password and temporary session is revoked',async()=>{
  for(const user of [{id:'wrong',email:'other@example.invalid',email_confirmed_at:'2026-01-01'}, {id:'id',email:recoveryForm.email}]){
    const {run,calls}=setup([[200,{access_token:'recovery-access',user}],[204,{}]]);
    const r=await run('recover-code',post(recoveryForm));assert.equal(r.body.error,'invalid_code');
    assert.equal(calls.length,2);assert.equal(calls[1].url,base+'/auth/v1/logout?scope=local');
  }
});
test('failed password update revokes temporary proof without granting login',async()=>{
  const {run,calls}=setup([recoveryProof,[400,{message:'Password reuse'}],[204,{}]]);
  const r=await run('recover-code',post(recoveryForm));
  assert.equal(r.body.error,'recovery_update_failed');assert.equal(calls[2].url,base+'/auth/v1/logout?scope=local');
  assert.equal(r.headers['Set-Cookie'],undefined);
});
test('password updated but logout failure reported accurately',async()=>{
  const {run,calls}=setup([recoveryProof,[200,{}],[503,{}]]);
  const r=await run('recover-code',post(recoveryForm));assert.deepEqual(r.body,{ok:true,sessionsRevoked:false});
  assert.equal(calls.length,3);
});
test('legacy reset-link remains compatible and clears session after saving password',async()=>{
  const {run,calls}=setup([[200,{}],[204,{}]]);
  const r=await run('newpassword',post({access_token:'existing-link-token',password:recoveryForm.password}));
  assert.deepEqual(r.body,{ok:true,sessionsRevoked:true});assert.equal(calls[0].opts.headers.authorization,'Bearer existing-link-token');
  assert.equal(calls[1].url,base+'/auth/v1/logout?scope=global');
});
test('dedicated recovery UI navigates directly and removes risky visual layers only on account artwork',()=>{
  const read=f=>fs.readFileSync(path.join(__dirname,'../site-files',f),'utf8');
  assert.match(read('login.html'),/href="reset-password.html" id="forgot"/);
  const html=read('reset-password.html');
  assert.match(html,/id="request-form"/);assert.match(html,/Send code/);assert.match(html,/autocomplete="one-time-code"/);
  assert.match(html,/post\('recover-code',\{email:email,code:code,password:password\}\)/);
  assert.match(html,/post\('newpassword'/);assert.match(html,/history\.replaceState/);
  for(const f of ['login.html','signup.html','reset-password.html']){
    const s=read(f);assert.doesNotMatch(s,/\.auth-side:before|\.auth-side:after|backdrop-filter:blur\(10px\)/);
    assert.match(s,/Never miss<br>the story/);
  }
});
