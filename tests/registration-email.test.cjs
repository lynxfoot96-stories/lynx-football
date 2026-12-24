'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const domains=require('../site-files/api/_lib/disposable-email-domains.json');
const {registrationEmail,TEMPORARY_EMAIL_MESSAGE}=require('../site-files/api/_lib/registration-email');
const sql=require('../scripts/generate-registration-hook.cjs');
test('vendored blocklist has unique validated domains and SQL hook uses identical snapshot',()=>{
  assert.equal(domains.length,12717);
  assert.equal(new Set(domains).size,domains.length);
  for(const d of domains) {
    assert.match(d,/^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/);
    assert.equal(registrationEmail('fan@'+d).error,'temporary_email',d);
  }
  assert.deepEqual(sql.match(/\$domains\$([\s\S]*?)\$domains\$/)[1].split('\n'),domains);
  assert.match(sql,/security invoker\s+set search_path = ''/i);
  assert.match(sql,/revoke all .* from public, anon, authenticated, service_role;/i);
  assert.match(sql,/grant execute .* to supabase_auth_admin;/i);
  assert.ok(sql.includes(TEMPORARY_EMAIL_MESSAGE));
});
test('IDN emails normalized and ordinary long-lived providers/aliases allowed',()=>{
  assert.deepEqual(registrationEmail(' FAN+test@BÜCHER.DE '),{email:'fan+test@xn--bcher-kva.de'});
  for(const d of ['gmail.com','outlook.com','hotmail.com','yahoo.com','icloud.com','proton.me','school.example.org','simplelogin.com','duck.com','privaterelay.appleid.com','mailinator.com.example.org']){
    assert.deepEqual(registrationEmail('fan@'+d),{email:'fan@'+d});
  }
});
test('website signup has actionable error messages and no automatic signup login',()=>{
  const html=fs.readFileSync(path.join(__dirname,'../site-files/signup.html'),'utf8');
  assert.ok(html.includes(TEMPORARY_EMAIL_MESSAGE));
  assert.match(html,/signup_unavailable:'Email verification is temporarily unavailable/);
  assert.doesNotMatch(html,/j\.loggedIn/);
});
