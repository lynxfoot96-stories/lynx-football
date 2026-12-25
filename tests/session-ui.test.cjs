const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const read = name => fs.readFileSync(path.join(__dirname, '../site-files', name), 'utf8');
const header = read('site-header.js');
const start = header.indexOf('/* Shared session verification:');
const end = header.indexOf('/* ==========================================================\n   Logged-in state:', start);
assert.ok(start >= 0 && end > start);
const script = header.slice(start, end);
const user = { name:'Supporter', email:'member@example.test' };
const response = (data, status=200) => ({ status, ok:status>=200&&status<300, json:async()=>data });

function mount(fetch) {
  const events = {};
  const window = {};
  vm.runInNewContext(script, { window, fetch, document:{addEventListener:(name,fn)=>events[name]=fn} });
  return { session:window.FS96Session, events };
}

test('simultaneous header, favorites and account reads share one network-only session request', async () => {
  let calls = 0;
  let finish;
  const {session} = mount((url, options) => {
    calls++;
    assert.equal(url,'/api/scores?action=me');
    assert.equal(options.cache,'no-store');
    assert.equal(options.credentials,'same-origin');
    return new Promise(resolve=>finish=resolve);
  });
  const a=session.read(), b=session.read(), c=session.read();
  assert.equal(a,b);assert.equal(b,c);assert.equal(calls,1);
  finish(response({user}));
  assert.equal((await a).user.email,user.email);
  const next=session.read();
  assert.equal(calls,2);
  finish(response({user:null}));
  assert.equal((await next).user,null);
});

test('confirmed unauthorized session is distinct from a network, server or malformed response', async () => {
  const queue=[response({},401), response({},503), response({}), response({user:{}}), response({user})];
  const {session}=mount(async()=>queue.shift());
  assert.equal((await session.read()).user,null);
  await assert.rejects(session.read(),/Session unavailable/);
  await assert.rejects(session.read(),/Invalid session response/);
  await assert.rejects(session.read(),/Invalid session response/);
  assert.equal((await session.read()).user.email,user.email);
});

test('deletion invalidates an outstanding session read without affecting the next verified request',async()=>{
  const queue=[];
  const {session,events}=mount(()=>new Promise(resolve=>queue.push(resolve)));
  const old=session.read();
  events['fs96:account-deleted']();
  const next=session.read();
  assert.notEqual(old,next);
  queue[0](response({user}));
  await assert.rejects(old,/Session changed/);
  assert.equal(session.read(),next);
  queue[1](response({user:null}));
  assert.equal((await next).user,null);
});

test('header no longer renders or stores old profile hints and verifies on foreground return',()=>{
  assert.doesNotMatch(header,/render\(hint\)|localStorage\.setItem\(HINT/);
  assert.match(header,/localStorage\.removeItem\(HINT\)/);
  assert.match(header,/window\.addEventListener\('focus', function \(\) \{ init\(false\)/);
  assert.match(header,/if \(e\.persisted\) init\(true\)/);
  assert.match(header,/document\.visibilityState === 'visible'\) init\(false\)/);
  assert.match(header,/\.catch\(function \(\) \{ unrender\(\); \}\)/);
  const account=read('account.html');
  assert.doesNotMatch(account,/localStorage\.setItem\(HINT/);
  for(const name of ['account.html','favorites.js'])assert.match(read(name),/window\.FS96Session\.read\(\)/);
});
