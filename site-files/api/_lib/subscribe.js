'use strict';
// Newsletter guest signup: inbox proof before any Brevo contact/list writes.
// All Redis records expire; provider logs/backup retention is
// independent of this flow. No additional Vercel function is required.
const { randomBytes, randomInt, createHmac } = require('node:crypto');
const { isIP } = require('node:net');
const TTL = 15 * 60;
const MAX_ATTEMPTS = 5;
const BREVO = 'https://api.brevo.com/v3';
const RATE_SCRIPT = `
local n = tonumber(redis.call('GET', KEYS[1]) or '0')
if n >= tonumber(ARGV[1]) then return 0 end
n = redis.call('INCR', KEYS[1])
if n == 1 then redis.call('EXPIRE', KEYS[1], tonumber(ARGV[2])) end
return 1
`;
const VERIFY_SCRIPT = `
local raw = redis.call('GET', KEYS[1])
if not raw then return nil end
local pending = cjson.decode(raw)
if pending.hash == ARGV[1] then
  redis.call('DEL', KEYS[1])
  return raw
end
pending.attempts = pending.attempts + 1
if pending.attempts >= tonumber(ARGV[2]) then
  redis.call('DEL', KEYS[1])
else
  local ttl = redis.call('PTTL', KEYS[1])
  if ttl > 0 then redis.call('SET', KEYS[1], cjson.encode(pending), 'PX', ttl) end
end
return nil
`;
function cleanList(v, max) {
  if (!Array.isArray(v)) return [];
  return v.slice(0, 100).filter(x => typeof x === 'string')
    .map(x => x.replace(/[|\r\n]/g, ' ').trim().slice(0, 60)).filter(Boolean).slice(0, max);
}
function piped(list) { return list.length ? '|' + list.join('|') + '|' : ''; }
function config() {
  const e = process.env;
  const listId = Number(e.BREVO_LIST_ID);
  if (!e.BREVO_API_KEY || !e.BREVO_SENDER_EMAIL || !Number.isSafeInteger(listId) || listId <= 0 ||
      !e.UPSTASH_REDIS_REST_TOKEN || !/^https:\/\//.test(e.UPSTASH_REDIS_REST_URL || '')) return null;
  const scope = e.VERCEL_ENV === 'production' ? 'production' : 'preview';
  return { key:e.BREVO_API_KEY, listId, sender:e.BREVO_SENDER_EMAIL,
    name:e.BREVO_SENDER_NAME || 'Football Stories',
    url:e.UPSTASH_REDIS_REST_URL.replace(/\/$/, ''), token:e.UPSTASH_REDIS_REST_TOKEN,
    prefix:'fs:newsletter:verify:v1:' + scope + ':', preview:scope !== 'production' };
}
function digest(cfg, value) { return createHmac('sha256', cfg.token).update(value).digest('hex'); }
function sameOrigin(req) {
  const h = req.headers || {};
  const host = String(h.host || '');
  if (!/^[a-z0-9.-]+(?::[0-9]{1,5})?$/i.test(host)) return false;
  const local = /^(localhost|127\.0\.0\.1)(?::[0-9]+)?$/i.test(host);
  return h.origin === (local ? 'http://' : 'https://') + host && h['sec-fetch-site'] !== 'cross-site';
}
async function redis(cfg, command) {
  const r = await fetch(cfg.url, { method:'POST', headers:{authorization:'Bearer '+cfg.token,'content-type':'application/json'},
    body:JSON.stringify(command), signal:AbortSignal.timeout(5000) });
  if (!r.ok) throw Error('redis_unavailable');
  const data = await r.json();
  if (data.error || !Object.hasOwn(data, 'result')) throw Error('redis_error');
  return data.result;
}
function clientIP(req) {
  const h = req.headers || {};
  const ip = String(h['x-vercel-forwarded-for'] || h['x-forwarded-for'] || '').split(',')[0].trim();
  return isIP(ip) ? ip : 'unknown';
}
async function rate(cfg, key, limit, seconds) {
  return (await redis(cfg,['EVAL',RATE_SCRIPT,1,cfg.prefix+'rate:'+key,limit,seconds])) === 1;
}
function validEmail(v) {
  return typeof v === 'string' && v.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
}
async function brevo(cfg, path, payload) {
  return fetch(BREVO+path,{method:'POST',headers:{'api-key':cfg.key,'content-type':'application/json',accept:'application/json'},
    body:JSON.stringify(payload),signal:AbortSignal.timeout(8000)});
}
function response(res, status, error) { return res.status(status).json({error}); }
async function handleSubscribe(req, res) {
  res.setHeader('Cache-Control','no-store');
  if (req.method !== 'POST') { res.setHeader('Allow','POST'); return response(res,405,'method_not_allowed'); }
  if (!sameOrigin(req)) return response(res,403,'invalid_origin');
  if (!/^application\/json(?:\s*;|$)/i.test(String(req.headers['content-type'] || ''))) return response(res,415,'json_required');
  let b = req.body;
  if (typeof b === 'string') {
    if (b.length > 20000) return response(res,400,'invalid_request');
    try { b = JSON.parse(b); } catch (_) { return response(res,400,'invalid_request'); }
  }
  if (!b || typeof b !== 'object' || Array.isArray(b)) return response(res,400,'invalid_request');
  // Honeypot must not send email or make provider writes.
  if (b.company) return res.status(200).json({ok:true,confirmationRequired:true,challenge:randomBytes(24).toString('hex')});
  const cfg = config();
  if (!cfg) return response(res,503,'not_configured');
  const ipKey = digest(cfg,'ip:'+clientIP(req));
  try {
    if (b.step === 'confirm') {
      if (typeof b.challenge !== 'string' || !/^[a-f0-9]{48}$/.test(b.challenge) ||
          typeof b.code !== 'string' || !/^\d{8}$/.test(b.code)) return response(res,400,'invalid_code');
      if (!await rate(cfg,'confirm:'+ipKey,30,900)) return response(res,429,'rate_limited');
      // Atomically consume the challenge on success or after five wrong guesses.
      const raw = await redis(cfg,['EVAL',VERIFY_SCRIPT,1,cfg.prefix+'pending:'+b.challenge,
        digest(cfg,'code:'+b.challenge+':'+b.code),MAX_ATTEMPTS]);
      if (!raw) return response(res,400,'invalid_code');
      const pending = JSON.parse(raw);
      // The email and preferences come only from the verified original request.
      // Never explicitly clear a Brevo-level blocklist/unsubscribe.
      const result = await brevo(cfg,'/contacts',{email:pending.email,listIds:[cfg.listId],
        updateEnabled:true,attributes:pending.attributes});
      if (![200,201,204].includes(result.status)) return response(res,502,'confirmation_failed');
      return res.status(200).json({ok:true,confirmed:true});
    }
    if (b.step !== undefined && b.step !== 'request') return response(res,400,'invalid_request');
    const email = typeof b.email === 'string' ? b.email.trim().toLowerCase() : '';
    if (!validEmail(email)) return response(res,400,'invalid_email');
    if (b.consent !== true) return response(res,400,'consent_required');
    if (!await rate(cfg,'request:'+ipKey,6,900) ||
        !await rate(cfg,'email:'+digest(cfg,'email:'+email),2,900) ||
        !await rate(cfg,'global',cfg.preview?20:80,3600)) return response(res,429,'rate_limited');
    const challenge = randomBytes(24).toString('hex');
    const code = String(randomInt(0,100000000)).padStart(8,'0');
    const pending = {email,hash:digest(cfg,'code:'+challenge+':'+code),attempts:0,attributes:{
      FAVORITE_LEAGUES:piped(cleanList(b.leagues,10)),
      FAVORITE_CLUBS:piped(cleanList(b.clubs,20)),
      FAVORITE_PLAYERS:piped(cleanList(b.players,20)),
      MATCHDAY_ALERTS:b.alerts === true,
      SIGNUP_SOURCE:'newsletter-confirmed'
    }};
    const pendingKey = cfg.prefix+'pending:'+challenge;
    if (await redis(cfg,['SET',pendingKey,JSON.stringify(pending),'EX',TTL,'NX']) !== 'OK') throw Error('store_failed');
    const message = 'Your Football Stories newsletter confirmation code is '+code+
      '. Enter it on the subscription page within 15 minutes. If you did not request this, ignore this email; no subscription will be made.';
    let sent;
    try {
      sent = await brevo(cfg,'/smtp/email',{sender:{email:cfg.sender,name:cfg.name},to:[{email}],
        subject:'Confirm your Football Stories subscription',textContent:message,
        htmlContent:'<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;padding:28px;border:1px solid #e6deef;border-radius:16px"><p style="font-weight:bold;color:#6a2ad6">FOOTBALL STORIES</p><h1 style="font-size:26px">Confirm your subscription</h1><p>Enter this code on the newsletter page within 15 minutes:</p><p style="padding:18px;background:#f4efff;color:#5a25be;font-size:30px;font-weight:bold;letter-spacing:5px;text-align:center;border-radius:12px">'+code+'</p><p>If you did not request this, ignore this email. You have not been subscribed.</p></div>'});
      if (!sent.ok) throw Error('send_failed');
    } catch (_) {
      await redis(cfg,['DEL',pendingKey]).catch(()=>{});
      return response(res,502,'email_delivery_failed');
    }
    return res.status(200).json({ok:true,confirmationRequired:true,challenge});
  } catch (_) {
    // Don't log provider payloads, addresses, tokens, or confirmation codes.
    return response(res,503,'temporarily_unavailable');
  }
}
module.exports = { handleSubscribe };
