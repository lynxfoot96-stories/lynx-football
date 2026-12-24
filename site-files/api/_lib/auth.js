'use strict';
// Account system (sign up / log in / log out / who am I / password reset).
// Lives in _lib so it does NOT count as an extra Vercel function (Hobby limit: 12).
// It is called from api/scores.js:  /api/scores?action=signup | login | logout | me | reset | newpassword
//
// Passwords are handled by Supabase Auth (they are never stored or seen by this code).
// New members who tick the marketing box are also added to Brevo.
//
// Env vars (Vercel -> Settings -> Environment Variables):
//   SUPABASE_URL                 already set (same one the news system uses)
//   SUPABASE_SERVICE_ROLE_KEY    already set
//   BREVO_API_KEY                already set (newsletter)
//   BREVO_LIST_ID                already set (newsletter list). Members go here too...
//   BREVO_MEMBERS_LIST_ID        OPTIONAL: numeric id of a separate "Members" list in Brevo

const { randomBytes, createHash } = require('node:crypto');
const { registrationEmail, TEMPORARY_EMAIL_MESSAGE } = require('./registration-email');
const OAUTH_COOKIE = 'fs_oauth';
const AT = 'fs_at'; // access cookie
const RT = 'fs_rt'; // refresh cookie

/* ---------- small helpers ---------- */
function sbCfg() {
  var url = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
  var key = process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return { url: url, key: key };
}

async function gotrue(path, opts) {
  opts = opts || {};
  var c = sbCfg();
  if (!c) throw new Error('supabase_not_configured');
  var headers = { apikey: c.key, 'content-type': 'application/json' };
  headers.authorization = 'Bearer ' + (opts.token || c.key);
  var r = await fetch(c.url + '/auth/v1' + path, {
    method: opts.method || 'POST',
    headers: headers,
    body: opts.body ? JSON.stringify(opts.body) : undefined,
    signal: AbortSignal.timeout(10000)
  });
  var data = null;
  var text = await r.text().catch(function () { return ''; });
  try { data = text ? JSON.parse(text) : null; } catch (e) { data = null; }
  return { status: r.status, ok: r.ok, data: data || {} };
}

function parseCookies(req) {
  var out = Object.create(null);
  String(req.headers.cookie || '').split(';').forEach(function (p) {
    var i = p.indexOf('=');
    if (i > 0) { try { out[p.slice(0, i).trim()] = decodeURIComponent(p.slice(i + 1).trim()); } catch (_) { /* ignore malformed cookie */ } }
  });
  return out;
}

function cookie(req, name, value, maxAge) {
  var host = String(req.headers.host || '');
  var secure = /^localhost|^127\./.test(host) ? '' : '; Secure';
  return name + '=' + encodeURIComponent(value) + '; Path=/; HttpOnly; SameSite=Lax; Max-Age=' + maxAge + secure;
}

function setSession(req, res, s, extraCookies) {
  res.setHeader('Set-Cookie', [
    cookie(req, AT, s.access_token, Math.max(60, Number(s.expires_in) || 3600)),
    cookie(req, RT, s.refresh_token, 60 * 60 * 24 * 30)
  ].concat(extraCookies || []));
}

function clearSession(req, res) {
  res.setHeader('Set-Cookie', [cookie(req, AT, '', 0), cookie(req, RT, '', 0)]);
}

function body(req) {
  var b = req.body;
  if (typeof b === 'string') { try { b = JSON.parse(b); } catch (e) { b = {}; } }
  return b || {};
}

function publicUser(u) {
  var m = (u && u.user_metadata) || {};
  var email = (u && u.email) || '';
  var av = String(m.avatar_url || m.picture || '');
  if (!/^https:\/\//i.test(av)) av = '';
  return {
    name: String(m.name || m.full_name || '').slice(0, 60) || email.split('@')[0],
    email: email,
    avatar: av.slice(0, 500),
    marketing: m.marketing === true,
    clubResultsEmail: m.club_results_email === true,
    color: /^#[0-9a-f]{6}$/i.test(String(m.avatar_color || '')) ? String(m.avatar_color).toLowerCase() : ''
  };
}

function validEmail(e) { return e.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e); }

// The website's state-changing fetch requests must originate from the same
// scheme and host. Reject cross-site form submissions and opaque origins.
function sameOrigin(req) {
  try {
    const origin = oauthOrigin(req);
    return !!origin && req.headers.origin === origin &&
      req.headers['sec-fetch-site'] !== 'cross-site';
  } catch (_) { return false; }
}

/* ---------- OAuth: server-side PKCE, using the existing HttpOnly session ---------- */
const OAUTH_PROVIDERS = ['google', 'azure'];
const OAUTH_FLAGS = { google: 'FS_OAUTH_GOOGLE_ENABLED', azure: 'FS_OAUTH_MICROSOFT_ENABLED' };
function safeNext(value) {
  // Only allow navigation to a local HTML page (optionally with search/hash).
  if (typeof value !== 'string' || value.length > 500 || !/^[a-z0-9-]+\.html(?:[?#][^\r\n]*)?$/i.test(value)) return 'index.html';
  return value;
}
function oauthOrigin(req) {
  const host = String(req.headers.host || '');
  if (!/^[a-z0-9.-]+(?::[0-9]{1,5})?$/i.test(host)) return '';
  const local = /^(localhost|127\.0\.0\.1)(?::[0-9]+)?$/i.test(host);
  return new URL((local ? 'http://' : 'https://') + host).origin;
}
async function oauthProviders() {
  const enabled = OAUTH_PROVIDERS.filter(provider => process.env[OAUTH_FLAGS[provider]] === 'true');
  if (!enabled.length) return [];
  const settings = await gotrue('/settings', { method: 'GET' });
  if (!settings.ok || !settings.data.external) throw Error('oauth_settings_unavailable');
  return enabled.filter(provider => settings.data.external[provider] === true);
}
function oauthRedirect(res, page, reason, next) {
  const query = new URLSearchParams({ oauth_error: reason });
  if (next && next !== 'index.html') query.set('next', safeNext(next));
  res.setHeader('Location', '/' + page + '?' + query.toString());
  return res.status(303).end();
}
async function handleOAuth(req, res, action) {
  res.setHeader('Referrer-Policy', 'no-referrer');
  if (action === 'oauth-providers') {
    if (req.method !== 'GET') return res.status(405).json({ error: 'method_not_allowed' });
    try { return res.status(200).json({ providers: await oauthProviders() }); }
    catch (_) { return res.status(503).json({ error: 'provider_unavailable' }); }
  }
  if (action === 'oauth-start') {
    if (req.method !== 'POST') return res.status(405).json({ error: 'method_not_allowed' });
    const origin = oauthOrigin(req);
    // Browser POSTs must originate from exactly this origin.
    if (!origin || req.headers.origin !== origin || req.headers['sec-fetch-site'] === 'cross-site')
      return res.status(403).json({ error: 'forbidden' });
    const b = body(req);
    if (!OAUTH_PROVIDERS.includes(b.provider)) return res.status(400).json({ error: 'invalid_provider' });
    try {
      if (!(await oauthProviders()).includes(b.provider)) return res.status(503).json({ error: 'provider_disabled' });
      const verifier = randomBytes(32).toString('base64url');
      const challenge = createHash('sha256').update(verifier).digest('base64url');
      const pending = { verifier, next: safeNext(b.next), page: b.page === 'signup' ? 'signup.html' : 'login.html' };
      const target = new URL(sbCfg().url + '/auth/v1/authorize');
      target.searchParams.set('provider', b.provider);
      target.searchParams.set('redirect_to', origin + '/api/scores?action=oauth-callback');
      target.searchParams.set('code_challenge', challenge);
      target.searchParams.set('code_challenge_method', 's256');
      if (b.provider === 'azure') target.searchParams.set('scopes', 'email');
      res.setHeader('Set-Cookie', cookie(req, OAUTH_COOKIE, JSON.stringify(pending), 600));
      return res.status(200).json({ url: target.toString() });
    } catch (_) { return res.status(503).json({ error: 'provider_unavailable' }); }
  }

  if (req.method !== 'GET') return res.status(405).json({ error: 'method_not_allowed' });
  let pending = {};
  try { pending = JSON.parse(parseCookies(req)[OAUTH_COOKIE] || '{}'); } catch (_) {}
  if (!pending || typeof pending !== 'object') pending = {};
  const page = pending.page === 'signup.html' ? 'signup.html' : 'login.html';
  const next = safeNext(pending.next);
  const clear = cookie(req, OAUTH_COOKIE, '', 0);
  res.setHeader('Set-Cookie', clear);
  const q = req.query || {};
  if (q.error || !/^[A-Za-z0-9_-]{43}$/.test(pending.verifier || '') || typeof q.code !== 'string' || !q.code || q.code.length > 1024)
    return oauthRedirect(res, page, q.error === 'access_denied' ? 'cancelled' : 'restart', next);
  try {
    const result = await gotrue('/token?grant_type=pkce', { body: { auth_code: q.code, code_verifier: pending.verifier } });
    const session = result.data;
    if (!result.ok || !session.access_token || !session.refresh_token || !session.user || !session.user.id)
      return oauthRedirect(res, page, 'restart', next);
    // Do not subscribe OAuth users to email marketing. Existing preferences are untouched.
    setSession(req, res, session, [clear]);
    res.setHeader('Location', '/' + next);
    return res.status(303).end();
  } catch (_) { return oauthRedirect(res, page, 'unavailable', next); }
}

/* ---------- Brevo: save verified new password members as contacts ----------
   A new email/password account is stored in Brevo after email verification.
   Only people who ticked the marketing box are put on the mailing list, so only they
   receive newsletters and promotions. The others are stored as plain contacts with
   SIGNUP_SOURCE = "account-no-marketing" (you can filter on that in Brevo). */
async function addToBrevo(email, name, marketing) {
  var key = process.env.BREVO_API_KEY;
  var listId = Number(process.env.BREVO_LIST_ID);
  if (!key) { console.error('Brevo not configured, member not saved'); return false; }
  var payload = {
    email: email,
    updateEnabled: true,
    // FIRSTNAME exists in every Brevo account; SIGNUP_SOURCE is the one your newsletter already uses.
    attributes: { FIRSTNAME: name, SIGNUP_SOURCE: marketing ? 'account' : 'account-no-marketing' }
  };
  if (marketing && listId) payload.listIds = [listId];
  try {
    var r = await fetch('https://api.brevo.com/v3/contacts', {
      method: 'POST',
      headers: { 'api-key': key, 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(8000)
    });
    if (r.status === 201 || r.status === 204) return true;
    console.error('Brevo error', r.status);
  } catch (e) { console.error('Brevo request failed', e && e.message); }
  return false;
}

async function signupEmailConfirmationRequired() {
  try {
    const settings = await gotrue('/settings', {method:'GET'});
    return settings.ok && settings.data.mailer_autoconfirm === false;
  } catch (_) { return false; }
}

/* Finish the one-time signup contact sync only after proof of email ownership.
   A successful /signup response without a verified session can also be a fake
   response for an existing account. It must never write to Brevo. */
async function completeSignupContact(session) {
  const u = session && session.user;
  const m = u && u.user_metadata;
  if (!session || !session.access_token || !session.refresh_token || !u ||
      !u.id || !u.email_confirmed_at || !validEmail(String(u.email || '')) ||
      !m || m.fs_brevo_signup_pending !== true) return;
  try {
    // A provider timestamp alone is insufficient if email auto-confirmation is on.
    if (!(await signupEmailConfirmationRequired())) return;
    // Consume the signup intent before writing. Ordinary later logins will not
    // reapply the initial subscription choice after the user unsubscribes.
    const taken = await gotrue('/user', { method:'PUT', token:session.access_token,
      body:{data:{fs_brevo_signup_pending:false}} });
    if (!taken.ok) return;
    const pub = publicUser(u);
    await addToBrevo(pub.email.trim().toLowerCase(), pub.name, pub.marketing);
  } catch (_) { console.error('Verified signup contact sync failed'); }
}

/* Take a member off the mailing list (they stay in Brevo as a contact). */
async function removeFromBrevo(email) {
  var key = process.env.BREVO_API_KEY;
  var listId = Number(process.env.BREVO_LIST_ID);
  if (!key || !listId) return false;
  try {
    var r = await fetch('https://api.brevo.com/v3/contacts/lists/' + listId + '/contacts/remove', {
      method: 'POST',
      headers: { 'api-key': key, 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ emails: [email] }),
      signal: AbortSignal.timeout(8000)
    });
    if (r.status === 201 || r.status === 204 || r.status === 200) return true;
    console.error('Brevo remove error', r.status);
  } catch (e) { console.error('Brevo remove failed', e && e.message); }
  return false;
}

/* Independent mailing lists. BREVO_LIST_ID remains news-only; club results
   requires a different list ID to prevent cross-subscription. */
function clubListId() {
  var id = Number(process.env.BREVO_CLUB_RESULTS_LIST_ID);
  var news = Number(process.env.BREVO_LIST_ID);
  return Number.isSafeInteger(id) && id > 0 && id !== news ? id : 0;
}
async function brevoMembership(email) {
  if(!process.env.BREVO_API_KEY)throw Error('brevo_not_configured');
  var r=await fetch('https://api.brevo.com/v3/contacts/'+encodeURIComponent(email),{
    headers:{'api-key':process.env.BREVO_API_KEY,accept:'application/json'},
    signal:AbortSignal.timeout(8000)
  });
  if(r.status===404)return [];
  if(!r.ok)throw Error('brevo_contact_lookup_'+r.status);
  var data=await r.json();
  return Array.isArray(data.listIds)?data.listIds.map(Number):[];
}
async function setClubBrevo(email,name,enabled) {
  var id=clubListId(), key=process.env.BREVO_API_KEY;
  if(!id||!key)throw Error('club_list_not_configured');
  var url=enabled?'https://api.brevo.com/v3/contacts':'https://api.brevo.com/v3/contacts/lists/'+id+'/contacts/remove';
  var data=enabled?{email:email,updateEnabled:true,listIds:[id]}:{emails:[email]};
  var response=await fetch(url,{method:'POST',headers:{'api-key':key,'content-type':'application/json',accept:'application/json'},
    body:JSON.stringify(data),signal:AbortSignal.timeout(8000)});
  if(![200,201,204].includes(response.status))throw Error('brevo_club_list_update_'+response.status);
}

/* ---------- who is logged in? (refreshes an expired session automatically) ---------- */
async function getSession(req, res) {
  var ck = parseCookies(req);
  var unavailable = false;
  function temporary(response) { return !response || response.status === 429 || response.status >= 500; }
  if (ck[AT]) {
    var u = await gotrue('/user', { method: 'GET', token: ck[AT] }).catch(function () { return null; });
    if (u && u.ok && u.data && u.data.id) return { user: u.data, token: ck[AT] };
    unavailable = temporary(u) || !!(u && u.ok);
  }
  if (ck[RT]) {
    var r = await gotrue('/token?grant_type=refresh_token', { body: { refresh_token: ck[RT] } }).catch(function () { return null; });
    if (r && r.ok && r.data.access_token && r.data.user && r.data.refresh_token) {
      setSession(req, res, r.data);
      return { user: r.data.user, token: r.data.access_token };
    }
    unavailable = unavailable || temporary(r) || !!(r && r.ok);
  }
  if (unavailable) throw new Error('session_provider_unavailable');
  return null;
}
async function currentUser(req, res) {
  var s = await getSession(req, res);
  return s && s.user ? s.user : null;
}

const clubResults = require('./club-results');


/* ---------- irreversible account deletion (explicit release gate) ---------- */
const ACCOUNT_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function deletionEnabled() {
  // Preview may share real provider data. Pin both the auth user and the Brevo address.
  const env = process.env;
  if (env.VERCEL_ENV === 'production') {
    if (env.FS_DELETION_TEST_USER_ID || env.FS_DELETION_TEST_EMAIL) return false;
  } else if (env.VERCEL_ENV !== 'preview' ||
             !ACCOUNT_UUID.test(env.FS_DELETION_TEST_USER_ID || '') ||
             !validEmail(env.FS_DELETION_TEST_EMAIL || '')) return false;
  // Enable only after confirming dedicated Brevo and the complete account-storage inventory.
  return process.env.FS_ACCOUNT_DELETION_ENABLED === 'true' &&
    process.env.FS_BREVO_DEDICATED === 'true' &&
    !!process.env.SUPABASE_SERVICE_ROLE_KEY && !!process.env.BREVO_API_KEY;
}
function deletionAllowedFor(user) {
  const env = process.env;
  return env.VERCEL_ENV === 'production' ||
    (env.VERCEL_ENV === 'preview' && user.id === env.FS_DELETION_TEST_USER_ID &&
     String(user.email || '').trim().toLowerCase() === env.FS_DELETION_TEST_EMAIL.toLowerCase());
}
function recentlyAuthenticated(session, methods) {
  // getSession verified this token with Supabase; refresh can change iat, so check amr.
  try {
    var claims = JSON.parse(Buffer.from(session.token.split('.')[1], 'base64url').toString('utf8'));
    if (claims.sub !== session.user.id || !Array.isArray(claims.amr)) return false;
    var now = Math.floor(Date.now()/1000);
    return claims.amr.some(function(a) {
      return a && (methods || ['password','oauth','otp','magiclink']).includes(a.method) &&
        Number.isSafeInteger(a.timestamp) && a.timestamp <= now && now-a.timestamp <= 600;
    });
  } catch (_) { return false; }
}
async function handleDeletion(req, res, action) {
  if (action === 'deletion-status') {
    if (req.method !== 'GET') return res.status(405).json({error:'method_not_allowed'});
    if (!deletionEnabled()) return res.status(200).json({enabled:false});
    try {
      var session = await getSession(req,res);
      if (!session) return res.status(200).json({enabled:true,signedIn:false});
      if (!deletionAllowedFor(session.user)) return res.status(200).json({enabled:false});
      return res.status(200).json({enabled:true,signedIn:true,email:session.user.email||'',recent:recentlyAuthenticated(session),oauthRecent:recentlyAuthenticated(session,['oauth'])});
    } catch (_) { return res.status(503).json({error:'provider_unreachable'}); }
  }
  if (req.method !== 'POST') return res.status(405).json({error:'method_not_allowed'});
  if (!oauthOrigin(req) || req.headers.origin !== oauthOrigin(req) ||
      req.headers['sec-fetch-site'] === 'cross-site')
    return res.status(403).json({error:'forbidden'});
  if (!deletionEnabled()) return res.status(503).json({error:'deletion_unavailable'});
  var b=body(req);
  if (b.confirmation !== 'DELETE' || b.removeSubscriptions !== true ||
      typeof b.email !== 'string' || !validEmail(b.email.trim()))
    return res.status(400).json({error:'confirmation_required'});
  var proofToken = null, completed = false;
  try {
    var ss=await getSession(req,res);
    // A password submitted directly on the deletion page is verified by Auth.
    // Do not create a browser session or call the signup/contact sync for this proof.
    if (Object.prototype.hasOwnProperty.call(b,'password')) {
      var requestedEmail=b.email.trim().toLowerCase();
      if (typeof b.password !== 'string' || !b.password || b.password.length > 512)
        return res.status(400).json({error:'invalid_credentials'});
      if (process.env.VERCEL_ENV === 'preview' && requestedEmail !== process.env.FS_DELETION_TEST_EMAIL.toLowerCase())
        return res.status(403).json({error:'deletion_unavailable'});
      if (ss && (String(ss.user.email||'').trim().toLowerCase() !== requestedEmail || !deletionAllowedFor(ss.user)))
        return res.status(409).json({error:'account_changed'});
      var proof=await gotrue('/token?grant_type=password',{body:{email:requestedEmail,password:b.password}});
      if (!proof.ok) return res.status(proof.status===429?429:proof.status>=500?503:401).json({error:proof.status===429?'rate_limited':proof.status>=500?'provider_unreachable':'invalid_credentials'});
      proofToken=proof.data.access_token || null;
      if (!proofToken || !proof.data.user || !proof.data.user.id)
        return res.status(502).json({error:'deletion_unconfirmed'});
      var verified=await gotrue('/user',{method:'GET',token:proofToken});
      if (!verified.ok || !verified.data.id || verified.data.id!==proof.data.user.id || (ss && ss.user.id!==verified.data.id))
        return res.status(403).json({error:'identity_unverified'});
      ss={user:verified.data,token:proofToken};
      if (!recentlyAuthenticated(ss,['password'])) return res.status(403).json({error:'recent_signin_required'});
    }
    if (!ss || !ss.user) return res.status(401).json({error:'not_logged_in'});
    if (!deletionAllowedFor(ss.user)) return res.status(403).json({error:'deletion_unavailable'});
    var email=String(ss.user.email||'').trim().toLowerCase();
    // Never use an id or email supplied by the browser as a deletion target.
    if (!validEmail(email) || !ss.user.email_confirmed_at ||
        !ACCOUNT_UUID.test(ss.user.id))
      return res.status(403).json({error:'identity_unverified'});
    if (b.email.trim().toLowerCase() !== email)
      return res.status(409).json({error:'account_changed'});
    if (!recentlyAuthenticated(ss)) return res.status(403).json({error:'recent_signin_required'});
    // Remove the dedicated email contact first; leave the account intact on failure.
    var contact=await fetch('https://api.brevo.com/v3/contacts/'+encodeURIComponent(email)+'?identifierType=email_id',{
      method:'DELETE',headers:{'api-key':process.env.BREVO_API_KEY,accept:'application/json'},signal:AbortSignal.timeout(8000)
    });
    if (contact.status !== 204 && contact.status !== 404)
      return res.status(502).json({error:'email_cleanup_failed'});
    // Hard-delete the verified auth user and metadata; service role stays server-side.
    // If account cleanup fails, the already-absent email contact is safe to retry.
    var key=process.env.SUPABASE_SERVICE_ROLE_KEY;
    var gone=await fetch(sbCfg().url+'/auth/v1/admin/users/'+encodeURIComponent(ss.user.id),{
      method:'DELETE',headers:{apikey:key,authorization:'Bearer '+key,'content-type':'application/json'},
      body:JSON.stringify({should_soft_delete:false}),signal:AbortSignal.timeout(10000)
    });
    if (!gone.ok) return res.status(502).json({error:'account_cleanup_failed'});
    completed=true;
    res.setHeader('Set-Cookie',[cookie(req,AT,'',0),cookie(req,RT,'',0),cookie(req,OAUTH_COOKIE,'',0)]);
    return res.status(200).json({ok:true});
  } catch (_) { return res.status(502).json({error:'deletion_unconfirmed'}); }
  finally {
    // A failed attempt must not leave the password-proof session active.
    if (proofToken && !completed) await gotrue('/logout?scope=local',{token:proofToken}).catch(function(){});
  }
}

/* ---------- main entry ---------- */
async function handleAuth(req, res, action) {
  res.setHeader('Cache-Control', 'no-store');

  if (!sbCfg()) return res.status(500).json({ error: 'not_configured' });

  if (action === 'deletion-status' || action === 'deleteaccount') return handleDeletion(req, res, action);

  if (action === 'oauth-providers' || action === 'oauth-start' || action === 'oauth-callback')
    return handleOAuth(req, res, action);

  if (action === 'me') {
    if (req.method !== 'GET' && req.method !== 'POST') return res.status(405).json({ error: 'method_not_allowed' });
    try {
      var u = await currentUser(req, res);
      return res.status(200).json({ user: u ? publicUser(u) : null });
    } catch (err) {
      return res.status(503).json({ error: 'provider_unreachable' });
    }
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'method_not_allowed' });
  }
  if (!sameOrigin(req)) return res.status(403).json({ error: 'forbidden' });

  var b = body(req);

  try {
    /* ----- SIGN UP ----- */
    if (action === 'signup') {
      if (b.company) return res.status(200).json({ ok: true, needsConfirm: true }); // honeypot
      var name = String(b.name || '').replace(/[\r\n<>]/g, ' ').trim().slice(0, 60);
      var checkedEmail = registrationEmail(b.email);
      var email = checkedEmail.email;
      var pw = String(b.password || '');
      if (!name) return res.status(400).json({ error: 'name_required' });
      if (checkedEmail.error) return res.status(400).json({ error: checkedEmail.error });
      if (pw.length < 8 || pw.length > 72) return res.status(400).json({ error: 'weak_password' });

      if (!(await signupEmailConfirmationRequired()))
        return res.status(503).json({ error: 'signup_unavailable' });
      var r = await gotrue('/signup', { body: { email: email, password: pw, data: { name: name, marketing: b.marketing === true, fs_brevo_signup_pending: true } } });
      if (!r.ok) {
        var code = String(r.data.error_code || r.data.msg || '');
        if ([r.data.msg, r.data.message, r.data.error_description].some(m => m === TEMPORARY_EMAIL_MESSAGE))
          return res.status(400).json({ error: 'temporary_email' });
        if (/already|exists/i.test(code)) return res.status(409).json({ error: 'exists' });
        if (/weak|password/i.test(code)) return res.status(400).json({ error: 'weak_password' });
        if (r.status === 429 || /rate/i.test(code)) return res.status(429).json({ error: 'rate_limited' });
        console.error('signup failed', r.status);
        return res.status(502).json({ error: 'provider_error' });
      }

      if (r.data.access_token || r.data.refresh_token) {
        // Fail closed if provider configuration changes between the settings check and signup.
        // Revoke any immediate session rather than treating an unverified signup as logged in.
        if (r.data.access_token) await gotrue('/logout?scope=local', { token: r.data.access_token }).catch(() => {});
        return res.status(503).json({ error: 'signup_unavailable' });
      }
      return res.status(200).json({ ok: true, needsConfirm: true });
    }

    /* ----- LOG IN ----- */
    if (action === 'login') {
      var em = String(b.email || '').trim().toLowerCase();
      var pwd = String(b.password || '');
      if (!validEmail(em) || !pwd) return res.status(400).json({ error: 'invalid_credentials' });
      var l = await gotrue('/token?grant_type=password', { body: { email: em, password: pwd } });
      if (!l.ok) {
        var lc = String(l.data.error_code || '');
        if (lc === 'email_not_confirmed') return res.status(403).json({ error: 'email_not_confirmed' });
        if (l.status === 429) return res.status(429).json({ error: 'rate_limited' });
        if (l.status === 400 || l.status === 401 || lc === 'invalid_credentials') return res.status(401).json({ error: 'invalid_credentials' });
        console.error('login failed', l.status);
        return res.status(502).json({ error: 'provider_error' });
      }
      if (!l.data.access_token || !l.data.refresh_token || !l.data.user || !l.data.user.id)
        return res.status(502).json({ error: 'provider_error' });
      await completeSignupContact(l.data);
      setSession(req, res, l.data);
      return res.status(200).json({ ok: true, user: publicUser(l.data.user) });
    }

    /* ----- LOG OUT ----- */
    if (action === 'logout') {
      var ck = parseCookies(req);
      if (ck[AT]) await gotrue('/logout?scope=local', { token: ck[AT] }).catch(function () {});
      clearSession(req, res);
      return res.status(200).json({ ok: true });
    }

    /* ----- FORGOT PASSWORD: do not reveal whether the address is registered ----- */
    if (action === 'reset') {
      var re = String(b.email || '').trim().toLowerCase();
      if (!validEmail(re)) return res.status(400).json({ error: 'invalid_email' });
      var redirect = encodeURIComponent(oauthOrigin(req) + '/reset-password.html');
      var rr = await gotrue('/recover?redirect_to=' + redirect, { body: { email: re } });
      if (rr.status === 429) return res.status(429).json({ error: 'rate_limited' });
      // Report service failures without exposing provider details or address existence.
      if (rr.status >= 500) return res.status(503).json({ error: 'provider_unreachable' });
      if (!rr.ok && rr.status !== 400 && rr.status !== 404 && rr.status !== 422)
        return res.status(502).json({ error: 'provider_error' });
      return res.status(200).json({ ok: true });
    }

    /* ----- INBOX CODE RECOVERY (verified by Supabase, never in the browser's session) ----- */
    if (action === 'recover-code') {
      var recoveryEmail = typeof b.email === 'string' ? b.email.trim().toLowerCase() : '';
      var recoveryCode = typeof b.code === 'string' ? b.code.trim() : '';
      var newPassword = typeof b.password === 'string' ? b.password : '';
      if (!validEmail(recoveryEmail)) return res.status(400).json({ error: 'invalid_email' });
      if (!/^\d{6,10}$/.test(recoveryCode)) return res.status(400).json({ error: 'invalid_code' });
      if (newPassword.length < 8 || newPassword.length > 72) return res.status(400).json({ error: 'weak_password' });
      // Supabase consumes the recovery OTP and applies its own expiry and rate limits.
      // Do not accept a session token, identity or arbitrary verification type from the caller.
      var proof = await gotrue('/verify', { body: { email: recoveryEmail, token: recoveryCode, type: 'recovery' } });
      if (proof.status === 429) return res.status(429).json({ error: 'rate_limited' });
      if (proof.status >= 500) return res.status(503).json({ error: 'provider_unreachable' });
      if (!proof.ok || !proof.data.access_token || !proof.data.user ||
          !proof.data.user.id || !proof.data.user.email_confirmed_at ||
          String(proof.data.user.email || '').trim().toLowerCase() !== recoveryEmail) {
        if (proof.ok && proof.data.access_token) await gotrue('/logout?scope=local', { token: proof.data.access_token }).catch(function () {});
        return res.status(400).json({ error: 'invalid_code' });
      }
      var changed;
      try {
        changed = await gotrue('/user', { method: 'PUT', token: proof.data.access_token, body: { password: newPassword } });
      } catch (_) {
        return res.status(502).json({ error: 'recovery_update_failed' });
      } finally {
        // Never set the temporary recovery session as a normal website login.
        // On error revoke it locally, without logging out the user's other sessions.
        if (!changed || !changed.ok) await gotrue('/logout?scope=local', { token: proof.data.access_token }).catch(function () {});
      }
      if (!changed.ok) return res.status(502).json({ error: 'recovery_update_failed' });
      var revoked = await gotrue('/logout?scope=global', { token: proof.data.access_token }).catch(function () { return null; });
      clearSession(req, res);
      return res.status(200).json({ ok: true, sessionsRevoked: !!(revoked && revoked.ok) });
    }

    /* ----- NEW PASSWORD (from the link in the reset email) ----- */
    if (action === 'newpassword') {
      var tok = String(b.access_token || '');
      var np = String(b.password || '');
      if (!tok) return res.status(400).json({ error: 'invalid_link' });
      if (np.length < 8 || np.length > 72) return res.status(400).json({ error: 'weak_password' });
      var p = await gotrue('/user', { method: 'PUT', token: tok, body: { password: np } });
      if (!p.ok) {
        if (p.status === 401 || p.status === 403) return res.status(401).json({ error: 'invalid_link' });
        if (/weak|password/i.test(String(p.data.error_code || p.data.msg || ''))) return res.status(400).json({ error: 'weak_password' });
        console.error('newpassword failed', p.status);
        return res.status(502).json({ error: 'provider_error' });
      }
      var linkRevoked = await gotrue('/logout?scope=global', { token: tok }).catch(function () { return null; });
      clearSession(req, res);
      return res.status(200).json({ ok: true, sessionsRevoked: !!(linkRevoked && linkRevoked.ok) });
    }

    /* ----- ACCOUNT PAGE ACTIONS (need to be logged in) ----- */
    if (action === 'updateprofile' || action === 'changepassword' || action === 'setmarketing' || action === 'setavatar' || action === 'setclubresults' || action === 'getemailpreferences' || action === 'previewclubresults' || action === 'getfavorites' || action === 'setfavorites') {
      var ss = await getSession(req, res);
      if (!ss || !ss.user) return res.status(401).json({ error: 'not_logged_in' });

      if (action === 'updateprofile') {
        var nn = String(b.name || '').replace(/[\r\n<>]/g, ' ').trim().slice(0, 60);
        if (!nn) return res.status(400).json({ error: 'name_required' });
        var up = await gotrue('/user', { method: 'PUT', token: ss.token, body: { data: { name: nn } } });
        if (!up.ok) { console.error('updateprofile failed', up.status); return res.status(502).json({ error: 'provider_error' }); }
        return res.status(200).json({ ok: true, user: publicUser(up.data) });
      }

      if (action === 'setavatar') {
        var col = String(b.color || '').trim();
        if (col && !/^#[0-9a-f]{6}$/i.test(col)) return res.status(400).json({ error: 'invalid_color' });
        var au = await gotrue('/user', { method: 'PUT', token: ss.token, body: { data: { avatar_color: col.toLowerCase() } } });
        if (!au.ok) { console.error('setavatar failed', au.status); return res.status(502).json({ error: 'provider_error' }); }
        return res.status(200).json({ ok: true, user: publicUser(au.data) });
      }

      if (action === 'changepassword') {
        var cur = String(b.current_password || '');
        var npw = String(b.password || '');
        if (!cur) return res.status(400).json({ error: 'current_required' });
        if (npw.length < 8 || npw.length > 72) return res.status(400).json({ error: 'weak_password' });
        var chk = await gotrue('/token?grant_type=password', { body: { email: ss.user.email, password: cur } });
        if (!chk.ok) return res.status(chk.status === 429 ? 429 : 401).json({ error: chk.status === 429 ? 'rate_limited' : 'wrong_password' });
        var pu = await gotrue('/user', { method: 'PUT', token: ss.token, body: { password: npw } });
        if (!pu.ok) {
          var pc = String(pu.data.error_code || pu.data.msg || '');
          if (/same/i.test(pc)) return res.status(400).json({ error: 'same_password' });
          if (/weak|password/i.test(pc)) return res.status(400).json({ error: 'weak_password' });
          console.error('changepassword failed', pu.status);
          return res.status(502).json({ error: 'provider_error' });
        }
        return res.status(200).json({ ok: true });
      }

      if (action === 'getfavorites') {
        var favs = ss.user.user_metadata && ss.user.user_metadata.fs_favorites;
        return res.status(200).json({ ok: true, favorites: Array.isArray(favs) ? favs : [] });
      }

      if (action === 'setfavorites') {
        if (b.account && String(b.account).toLowerCase() !== String(ss.user.email || '').toLowerCase()) return res.status(409).json({error:'account_changed'});
        if (!Array.isArray(b.favorites) || b.favorites.length > 60)
          return res.status(400).json({ error: 'invalid_favorites' });
        var types = { club: 1, player: 1, league: 1 }, unique = {};
        var favorites = [];
        for (var fi = 0; fi < b.favorites.length; fi++) {
          var x = b.favorites[fi] || {}, typ = String(x.type || '');
          var id = String(x.id == null ? '' : x.id).trim().slice(0, 90);
          if (!types[typ] || !id || unique[typ + ':' + id]) continue;
          unique[typ + ':' + id] = true;
          favorites.push({
            id: id, type: typ,
            name: String(x.name || id).replace(/[<>\r\n]/g, '').slice(0, 80),
            badge: /^https:\/\//i.test(String(x.badge || '')) ? String(x.badge).slice(0, 500) : '',
            url: /^[a-z0-9-]+\.html(?:\?[^#]*)?$/i.test(String(x.url || '')) ? String(x.url).slice(0, 250) : '',
            ts: Number.isFinite(Number(x.ts)) ? Number(x.ts) : Date.now()
          });
        }
        var updated = await gotrue('/user', { method: 'PUT', token: ss.token, body: { data: { fs_favorites: favorites } } });
        if (!updated.ok) return res.status(502).json({ error: 'favorites_sync_failed' });
        return res.status(200).json({ ok: true, count: favorites.length });
      }

      if (action === 'previewclubresults') {
        const own=Array.isArray(ss.user.user_metadata&&ss.user.user_metadata.fs_favorites)?
          ss.user.user_metadata.fs_favorites:[];
        const clubs=own.filter(x=>x&&x.type==='club');
        const result=await clubResults.getResults(clubs);
        const news=await clubResults.getNews(own);
        if(String(b.format||'')==='html'){
          res.setHeader('Content-Type','text/html; charset=utf-8');
          return res.status(200).send(clubResults.html(result.matches,own,result.missing,news, /^https:\/\//.test(process.env.SITE_URL||'')?process.env.SITE_URL.replace(/\/$/,''):'https://'+req.headers.host));
        }
        return res.status(200).json({ok:true,previewOnly:true,clubCount:clubs.length,
          news:news.map(a=>({title:a.title,slug:a.slug})),matches:result.matches.map(f=>({id:f.id,date:f.date,home:f.home.name,away:f.away.name,
            score:f.goals.home+'-'+f.goals.away})),missingDays:result.missing});
      }

      if (action === 'getemailpreferences') {
        var ids=await brevoMembership(ss.user.email);
        return res.status(200).json({ok:true,marketing:ids.includes(Number(process.env.BREVO_LIST_ID)),
          clubResultsEmail:!!clubListId() && ids.includes(clubListId())});
      }

      if (action === 'setclubresults') {
        var enabled=b.enabled===true;
        if(!clubListId())return res.status(503).json({error:'club_results_list_not_configured'});
        try { await setClubBrevo(ss.user.email,publicUser(ss.user).name,enabled); }
        catch(e){console.error('club email preference sync',e.message);return res.status(502).json({error:'provider_error'});}
        var saved=await gotrue('/user',{method:'PUT',token:ss.token,
          body:{data:{club_results_email:enabled}}});
        if(!saved.ok)return res.status(502).json({error:'preferences_update_failed'});
        return res.status(200).json({ok:true,enabled:enabled});
      }

      if (action === 'setmarketing') {
        var want=b.marketing===true;
        var pub=publicUser(ss.user);
        var synced=want?await addToBrevo(pub.email,pub.name,true):await removeFromBrevo(pub.email);
        if(!synced)return res.status(502).json({error:'provider_error'});
        var mu=await gotrue('/user',{method:'PUT',token:ss.token,body:{data:{marketing:want,fs_brevo_signup_pending:false}}});
        if(!mu.ok)return res.status(502).json({error:'preferences_update_failed'});
        return res.status(200).json({ok:true,marketing:want,synced:true});
      }
    }

    return res.status(400).json({ error: 'unknown_action' });
  } catch (err) {
    console.error('auth error', action, err && err.message);
    return res.status(502).json({ error: 'provider_unreachable' });
  }
}

module.exports = { handleAuth };

