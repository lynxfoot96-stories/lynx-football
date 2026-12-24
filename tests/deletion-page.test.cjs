const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const page=fs.readFileSync(path.join(__dirname,'../site-files/delete-account.html'),'utf8');
const script=[...page.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]).find(s=>s.includes('action=deletion-status'));
assert.ok(script);
const email='disposable@example.invalid',password='mock-password';
const tick=()=>new Promise(resolve=>setImmediate(resolve));
async function mount(status,{post={ok:true},postFailure=false}={}){
  const calls=[],removed=[],events={},emitted=[],ids=['status','signin','delete-form','delete-fields','confirm-email','confirm-password','password-field','show-password','confirm-subscriptions','delete-go','home-link','delete-back'];
  const elements=Object.fromEntries(ids.map(id=>[id,{hidden:['signin','home-link'].includes(id),disabled:false,value:'',checked:false,type:id==='confirm-password'?'password':'',dataset:{},setAttribute(){},addEventListener:(name,fn)=>events[id+':'+name]=fn}]));
  vm.runInNewContext(script,{
    document:{getElementById:id=>elements[id],dispatchEvent:e=>emitted.push(e.type)},CustomEvent:function(type){this.type=type},localStorage:{removeItem:key=>removed.push(key)},
    fetch:async(url,opts)=>{
      calls.push({url,opts});
      if(url.includes('deletion-status'))return {ok:true,json:async()=>status};
      if(postFailure)throw Error('offline');
      return {ok:post.ok===true,json:async()=>post};
    }
  });
  await tick();
  const submit=async({address=email,pw=password,checked=true}={})=>{
    elements['confirm-email'].value=address;elements['confirm-password'].value=pw;elements['confirm-subscriptions'].checked=checked;
    events['delete-form:submit']({preventDefault(){}});await tick();
  };
  return {elements,calls,removed,submit,emitted};
}
test('public deletion resource uses an email/password form and secondary email help, not a forced mail redirect',()=>{
  assert.match(page,/id="delete-fields"[^>]+disabled/);
  assert.match(page,/id="confirm-email" type="email"[^>]+required/);
  assert.match(page,/id="confirm-password" type="password"[^>]+required[^>]+autocomplete="current-password"/);
  assert.match(page,/id="confirm-subscriptions" type="checkbox" required/);
  assert.match(page,/href="login\.html\?next=delete-account\.html"/);
  assert.match(page,/href="mailto:football96editz0@gmail\.com\?subject=/);
  assert.doesNotMatch(page,/id="confirm-word"/);
});
test('disabled preview renders a non-submittable form and does not send any credentials',async()=>{
  const r=await mount({enabled:false});
  assert.equal(r.elements['delete-fields'].disabled,true);assert.match(r.elements.status.textContent,/not available/);await r.submit();assert.equal(r.calls.length,1);
});
test('password users directly submit email and password with explicit consent without a separate login',async()=>{
  for(const status of [{enabled:true,signedIn:false},{enabled:true,signedIn:true,recent:false,email},{enabled:true,signedIn:true,recent:true,email,oauthRecent:false}]){
    const r=await mount(status);assert.equal(r.elements['delete-fields'].disabled,false);
    for(const opts of [{pw:''},{checked:false}])await r.submit(opts);
    assert.equal(r.calls.length,1);await r.submit();assert.equal(r.calls.length,2);
    assert.deepEqual(JSON.parse(r.calls[1].opts.body),{email,password,confirmation:'DELETE',removeSubscriptions:true});
    assert.equal(r.elements['confirm-password'].value,'');assert.equal(r.elements['delete-form'].hidden,true);assert.equal(r.elements.status.dataset.tone,'success');assert.equal(r.elements['delete-back'].hidden,true);assert.deepEqual(r.emitted,['fs96:account-deleted']);
    assert.deepEqual(r.removed,['fs96_favs_account_'+encodeURIComponent(email),'fs96_favs_account_'+encodeURIComponent(email)+'_pending','fs96_user_hint']);
  }
});
test('recent OAuth users confirm without a password, and an account address mismatch is not submitted',async()=>{
  const r=await mount({enabled:true,signedIn:true,recent:true,oauthRecent:true,email});
  assert.equal(r.elements['password-field'].hidden,true);assert.equal(r.elements['confirm-email'].value,email);
  await r.submit({address:'someone@example.invalid'});assert.equal(r.calls.length,1);
  await r.submit();assert.deepEqual(JSON.parse(r.calls[1].opts.body),{email,confirmation:'DELETE',removeSubscriptions:true});
});
test('failed or unconfirmed deletion is never reported as success',async()=>{
  for(const opts of [{post:{ok:false,error:'invalid_credentials'}},{post:{ok:false,error:'email_cleanup_failed'}},{postFailure:true},{post:{ok:false,error:'account_cleanup_failed'}},{post:{ok:false,error:'recent_signin_required'}}]){
    const r=await mount({enabled:true,signedIn:true,email},opts);await r.submit();
    assert.notEqual(r.elements.status.dataset.tone,'success');assert.equal(r.elements['home-link'].hidden,true);assert.equal(r.removed.length,0);assert.equal(r.emitted.length,0);assert.equal(r.elements['delete-back'].hidden,false);assert.equal(r.elements['confirm-password'].value,'');
  }
});

test('account pages use clean gradient backgrounds and deletion has a dedicated secondary back button',()=>{
  assert.match(page,/class="delete-back" id="delete-back" href="account.html"/);
  assert.match(page,/\.delete-back\{[^}]*border-radius:12px/);
  for(const name of ['login.html','signup.html','reset-password.html','delete-account.html']){
    const html=fs.readFileSync(path.join(__dirname,'../site-files',name),'utf8');
    assert.doesNotMatch(html,/repeating-linear-gradient\(147deg/);
    assert.match(html,/radial-gradient\(ellipse at 18% 14%/);
  }
  const header=fs.readFileSync(path.join(__dirname,'../site-files/site-header.js'),'utf8');
  assert.match(header,/document\.addEventListener\('fs96:account-deleted', function \(\) \{[\s\S]*?accountDeleted = true;[\s\S]*?unrender\(\);/);
  assert.match(header,/if\(accountDeleted\|\|!j\|\|/);
});
