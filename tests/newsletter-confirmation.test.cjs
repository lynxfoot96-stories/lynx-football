const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname,'../site-files/api/_lib/subscribe.js'),'utf8');
const host='site-files-100.vercel.app', origin='https://'+host;
const email='fan@example.invalid';
const env={BREVO_API_KEY:'fake',BREVO_LIST_ID:'9',BREVO_SENDER_EMAIL:'sender@example.invalid',
  UPSTASH_REDIS_REST_URL:'https://redis.example.invalid',UPSTASH_REDIS_REST_TOKEN:'fake-token',VERCEL_ENV:'preview'};
function setup({override={},failRedis=false,failSend=false,failContact=false}={}){
  const calls=[],records=new Map(),rates=new Map();
  const context={require,module:{exports:{}},process:{env:{...env,...override}},AbortSignal,console,
    fetch:async(url,opts)=>{
      const body=JSON.parse(opts.body);
      calls.push({url,body,opts});
      if(url===env.UPSTASH_REDIS_REST_URL){
        if(failRedis)return {ok:false,status:503};
        let result;
        if(body[0]==='EVAL'){
          const key=body[3];
          if(body[1].includes('pending.attempts')){
            const raw=records.get(key);
            result=null;
            if(raw){
              const data=JSON.parse(raw);
              if(data.hash===body[4]){records.delete(key);result=raw;}
              else if(++data.attempts>=body[5])records.delete(key);
              else records.set(key,JSON.stringify(data));
            }
          }else{
            const n=rates.get(key)||0;
            result=n>=body[4]?0:1;
            if(result)rates.set(key,n+1);
          }
        }else if(body[0]==='SET'){
          assert.equal(body[3],'EX');assert.equal(body[4],900);assert.equal(body[5],'NX');
          result=records.has(body[1])?null:'OK';if(result)records.set(body[1],body[2]);
        }else if(body[0]==='DEL'){result=records.delete(body[1])?1:0;}
        else throw Error('unexpected redis command');
        return {ok:true,status:200,json:async()=>({result})};
      }
      if(url.endsWith('/smtp/email'))return {ok:!failSend,status:failSend?500:201};
      if(url.endsWith('/contacts'))return {ok:!failContact,status:failContact?503:201};
      throw Error('unexpected URL');
    }};
  vm.runInNewContext(source,context);
  async function run(body, overrides={}){
    const out={headers:{}},res={setHeader(k,v){out.headers[k]=v},status(s){out.status=s;return this},json(d){out.body=JSON.parse(JSON.stringify(d));return this}};
    await context.module.exports.handleSubscribe({method:'POST',body,...overrides,
      headers:{host,origin,'content-type':'application/json','x-vercel-forwarded-for':'203.0.113.1',...overrides.headers}},res);
    return out;
  }
  const contacts=()=>calls.filter(c=>c.url.endsWith('/contacts'));
  const emails=()=>calls.filter(c=>c.url.endsWith('/smtp/email'));
  const code=()=>emails().at(-1).body.textContent.match(/\b\d{8}\b/)[0];
  return {run,calls,records,rates,contacts,emails,code};
}
const request={step:'request',email,consent:true,leagues:['la-liga'],clubs:['Arsenal'],alerts:true};
test('guest submit sends only verification email, then one confirmed contact update using stored values',async()=>{
  const t=setup(),r=await t.run(request);assert.equal(r.status,200);
  assert.equal(r.headers['Cache-Control'],'no-store');assert.equal(r.body.confirmationRequired,true);
  assert.equal(t.contacts().length,0);assert.equal(t.emails().length,1);
  assert.match(r.body.challenge,/^[a-f0-9]{48}$/);
  assert.equal(JSON.stringify(r.body).includes(t.code()),false);
  assert.equal(t.emails()[0].body.to[0].email,email);
  assert.equal(t.records.size,1);
  const c={step:'confirm',challenge:r.body.challenge,code:t.code(),email:'victim@example.invalid',clubs:['other']};
  const verified=await t.run(c);assert.equal(verified.status,200);assert.equal(verified.body.confirmed,true);
  assert.equal(t.contacts()[0].body.email,email);assert.equal(t.contacts()[0].body.attributes.FAVORITE_CLUBS,'|Arsenal|');
  assert.deepEqual(t.contacts()[0].body.listIds,[9]);assert.equal(t.contacts()[0].body.emailBlacklisted,undefined);
  assert.equal(t.records.size,0);
  assert.equal((await t.run(c)).status,400);assert.equal(t.contacts().length,1);
});
test('wrong code five times invalidates challenge; expired and unknown challenges never write',async()=>{
  const t=setup(),r=await t.run(request);
  const code=t.code()==='00000000'?'11111111':'00000000';
  for(let i=0;i<5;i++)assert.equal((await t.run({step:'confirm',challenge:r.body.challenge,code})).status,400);
  assert.equal(t.records.size,0);
  assert.equal((await t.run({step:'confirm',challenge:r.body.challenge,code:t.code()})).status,400);
  assert.equal(t.contacts().length,0);
});
test('request without consent, cross-origin, wrong method and invalid bodies do not reach providers',async()=>{
  const t=setup();
  assert.equal((await t.run({...request,consent:false})).status,400);
  assert.equal((await t.run({...request,email:'invalid'})).status,400);
  assert.equal((await t.run(request,{headers:{origin:'https://evil.invalid'}})).status,403);
  assert.equal((await t.run(request,{headers:{'sec-fetch-site':'cross-site'}})).status,403);
  assert.equal((await t.run(request,{method:'GET'})).status,405);
  assert.equal((await t.run(request,{headers:{'content-type':'text/plain'}})).status,415);
  assert.equal(t.calls.length,0);
});
test('honeypot gives generic result but never opens a challenge or sends email',async()=>{
  const t=setup(),r=await t.run({...request,company:'bot'});
  assert.equal(r.body.confirmationRequired,true);assert.equal(t.calls.length,0);
});
test('per-email and IP budget blocks excessive sends',async()=>{
  const t=setup();
  assert.equal((await t.run(request)).status,200);assert.equal((await t.run(request)).status,200);
  assert.equal((await t.run(request)).status,429);
  // Four requests consumed IP budget including blocked email attempt.
  for(let i=0;i<3;i++)assert.equal((await t.run({...request,email:'fan'+i+'@example.invalid'})).status,200);
  assert.equal((await t.run({...request,email:'another@example.invalid'})).status,429);
  assert.equal(t.emails().length,5);assert.equal(t.contacts().length,0);
});
test('unconfigured or unavailable Redis cannot silently subscribe or send',async()=>{
  for(const t of [setup({override:{UPSTASH_REDIS_REST_TOKEN:''}}),setup({failRedis:true})]){
    assert.equal((await t.run(request)).status,503);assert.equal(t.contacts().length,0);assert.equal(t.emails().length,0);
  }
});
test('failed send deletes pending state; failed contact update does not report success',async()=>{
  const t=setup({failSend:true});assert.equal((await t.run(request)).status,502);assert.equal(t.records.size,0);
  const f=setup({failContact:true}),r=await f.run(request);
  const confirm={step:'confirm',challenge:r.body.challenge,code:f.code()};
  assert.equal((await f.run(confirm)).body.error,'confirmation_failed');
  assert.equal(f.records.size,0);assert.equal((await f.run(confirm)).status,400);
});
test('two simultaneous confirmations only allow one provider mutation',async()=>{
  const t=setup(),r=await t.run(request);
  const c={step:'confirm',challenge:r.body.challenge,code:t.code()};
  const out=await Promise.all([t.run(c),t.run(c)]);
  assert.deepEqual(out.map(x=>x.status).sort(),[200,400]);assert.equal(t.contacts().length,1);
});
test('subscribe UI includes inbox-code confirmation and requires confirmed success',()=>{
  const html=fs.readFileSync(path.join(__dirname,'../site-files/subscribe.html'),'utf8');
  assert.match(html,/data-view="confirm" hidden/);
  assert.match(html,/autocomplete="one-time-code"/);
  assert.match(html,/if \(!d\.confirmed\)/);
  assert.match(html,/step:'confirm', challenge:challenge, code:code/);
  assert.match(html,/data-start-over/);
});
