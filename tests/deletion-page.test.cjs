const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const page=fs.readFileSync(path.join(__dirname,'../site-files/delete-account.html'),'utf8');
const script=[...page.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]).find(s=>s.includes('action=deletion-status'));
assert.ok(script);
const email='disposable@example.invalid';
const tick=()=>new Promise(resolve=>setImmediate(resolve));

async function mount(status,{post={ok:true},postFailure=false}={}){
  const calls=[],removed=[],events={},ids=['status','signin','delete-form','account-email','confirm-email','confirm-word','confirm-subscriptions','delete-go','home-link'];
  const elements=Object.fromEntries(ids.map(id=>[id,{hidden:['signin','delete-form','home-link'].includes(id),disabled:false,value:'',checked:false,dataset:{},addEventListener:(name,fn)=>events[id+':'+name]=fn}]));
  vm.runInNewContext(script,{
    document:{getElementById:id=>elements[id]},localStorage:{removeItem:key=>removed.push(key)},
    fetch:async(url,opts)=>{
      calls.push({url,opts});
      if(url.includes('deletion-status'))return {ok:true,json:async()=>status};
      if(postFailure)throw Error('offline');
      return {ok:post.ok===true,json:async()=>post};
    }
  });
  await tick();
  const submit=async({address=email,word='DELETE',checked=true}={})=>{
    elements['confirm-email'].value=address;elements['confirm-word'].value=word;elements['confirm-subscriptions'].checked=checked;
    events['delete-form:submit']({preventDefault(){}});await tick();
  };
  return {elements,calls,removed,submit};
}

test('designed deletion page remains a public, explicit account resource, with the original required fields and mail fallback',()=>{
  assert.match(page,/id="delete-form" hidden/);
  assert.match(page,/id="confirm-email" type="email"[^>]+required/);
  assert.match(page,/id="confirm-word" type="text"[^>]+required[^>]+pattern="DELETE"/);
  assert.match(page,/id="confirm-subscriptions" type="checkbox" required/);
  assert.match(page,/href="login\.html\?next=delete-account\.html"/);
  assert.match(page,/href="mailto:football96editz0@gmail\.com\?subject=/);
  assert.match(page,/grid-template-areas:"intro" "impact" "actions"/);
  assert.ok(page.indexOf('id="impact-title"')<page.indexOf('id="delete-form"'));
});

test('public visitors receive only the email or sign-in option, with no automatic deletion request',async()=>{
  const gated=await mount({enabled:false});
  assert.equal(gated.elements['delete-form'].hidden,true);assert.match(gated.elements.status.textContent,/email request/);assert.equal(gated.calls.length,1);
  for(const status of [{enabled:true,signedIn:false},{enabled:true,signedIn:true,recent:false}]){
    const r=await mount(status);assert.equal(r.elements.signin.hidden,false);assert.equal(r.elements['delete-form'].hidden,true);assert.equal(r.calls.length,1);
  }
});

test('a verified recent session still requires exact email, DELETE and subscription consent',async()=>{
  const r=await mount({enabled:true,signedIn:true,recent:true,email});
  assert.equal(r.elements['delete-form'].hidden,false);assert.equal(r.elements['account-email'].textContent,email);
  for(const opts of [{address:'someone@example.invalid'},{word:'delete'},{checked:false}])await r.submit(opts);
  assert.equal(r.calls.length,1);assert.equal(r.removed.length,0);
  await r.submit();
  assert.equal(r.calls.length,2);assert.equal(r.calls[1].url,'/api/scores?action=deleteaccount');
  assert.deepEqual(JSON.parse(r.calls[1].opts.body),{email,confirmation:'DELETE',removeSubscriptions:true});
  assert.equal(r.calls[1].opts.credentials,'same-origin');assert.equal(r.elements['delete-form'].hidden,true);assert.equal(r.elements['home-link'].hidden,false);
  assert.equal(r.elements.status.dataset.tone,'success');assert.match(r.elements.status.textContent,/have been deleted/);
  assert.deepEqual(r.removed,['fs96_favs_account_'+encodeURIComponent(email),'fs96_favs_account_'+encodeURIComponent(email)+'_pending','fs96_user_hint']);
});

test('failed or unconfirmed deletion is never styled or described as success',async()=>{
  for(const opts of [{post:{ok:false,error:'email_cleanup_failed'}},{postFailure:true},{post:{ok:false,error:'account_cleanup_failed'}},{post:{ok:false,error:'recent_signin_required'}}]){
    const r=await mount({enabled:true,signedIn:true,recent:true,email},opts);await r.submit();
    assert.notEqual(r.elements.status.dataset.tone,'success');assert.equal(r.elements['home-link'].hidden,true);assert.equal(r.removed.length,0);assert.equal(r.elements['delete-go'].disabled,false);
  }
});
