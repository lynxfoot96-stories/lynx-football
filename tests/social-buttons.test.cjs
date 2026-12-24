const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = file => fs.readFileSync(path.join(__dirname,'../site-files',file),'utf8');
const script = read('auth-social.js');
const tick = () => new Promise(resolve=>setImmediate(resolve));

async function mount(page,providers) {
  const html = read(page+'.html');
  assert.ok(html.includes('data-page="'+page+'" hidden'));
  assert.ok(html.includes('src="auth-social.js"'));
  const buttons = Array.from(html.matchAll(/<button[^>]*data-provider="([^"]+)"[^>]*>/g), m=>({
    dataset:{provider:m[1]}, hidden:m[0].includes('hidden'), disabled:false,
    addEventListener(name,fn){this[name]=fn}
  }));
  assert.deepEqual(buttons.map(b=>b.dataset.provider),['google','azure']);
  assert.ok(buttons.every(b=>b.hidden));
  const social={dataset:{page},hidden:true,querySelectorAll:()=>buttons,setAttribute(){},removeAttribute(){}};
  const notice={hidden:true},submit={disabled:false},calls=[],events={},redirects=[];
  const elements={'social-auth':social,'social-note':notice,go:submit};
  vm.runInNewContext(script,{
    document:{getElementById:id=>elements[id]},URLSearchParams,
    location:{search:'?next=following.html',assign:url=>redirects.push(url)},
    window:{addEventListener:(name,fn)=>{events[name]=fn}},
    fetch:async(url,opts)=>{
      calls.push({url,opts});
      if(providers===null)throw Error('offline');
      return {ok:true,json:async()=>opts.method==='POST'?{url:'https://auth.example.invalid/authorize'}:{providers}};
    }
  });
  await tick();
  return {buttons,social,notice,submit,calls,events,redirects};
}
for(const page of ['login','signup']){
  test(page+' shows only Google when enabled and preserves the return page',async()=>{
    const {buttons,social,submit,calls,events,redirects}=await mount(page,['google']);
    assert.equal(social.hidden,false);
    assert.deepEqual(buttons.map(b=>b.hidden),[false,true]);
    assert.equal(calls[0].url,'/api/scores?action=oauth-providers');
    await Promise.all([buttons[0].click(),buttons[0].click()]);
    assert.equal(calls.length,2);
    assert.equal(calls[1].url,'/api/scores?action=oauth-start');
    assert.deepEqual(JSON.parse(calls[1].opts.body),{provider:'google',page,next:'following.html'});
    assert.deepEqual(redirects,['https://auth.example.invalid/authorize']);
    events.pageshow({persisted:true});
    assert.equal(submit.disabled,false);
    assert.ok(buttons.every(b=>!b.disabled));
  });
  test(page+' shows Microsoft when configured and starts the same signup/sign-in flow',async()=>{
    const {buttons,social,calls,redirects}=await mount(page,['google','azure']);
    assert.equal(social.hidden,false);
    assert.ok(buttons.every(b=>!b.hidden));
    await buttons[1].click();
    assert.deepEqual(JSON.parse(calls[1].opts.body),{provider:'azure',page,next:'following.html'});
    assert.deepEqual(redirects,['https://auth.example.invalid/authorize']);
  });
  test(page+' leaves email usable if providers are disabled or unavailable',async()=>{
    for(const providers of [[],null]){
      const {social,buttons,submit}=await mount(page,providers);
      assert.equal(social.hidden,true);
      assert.ok(buttons.every(b=>b.hidden));
      assert.equal(submit.disabled,false);
    }
  });
}
