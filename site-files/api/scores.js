'use strict';
/**
 * GET /api/scores?view=date&date=YYYY-MM-DD&league=all|<id>[&tz=Europe/Lisbon]
 * GET /api/scores?view=live&league=all|<id>
 *
 * Self-contained on purpose: no local requires, so there is nothing for Vercel
 * to fail to resolve. Data source: API-Football (v3.football.api-sports.io).
 *
 * Env: API_FOOTBALL_KEY  (use the same variable name your api/match.js uses)
 * Response: { ok: true, fixtures: [...], leagues: { [id]: name } } or { ok: false, error }
 */
const { cacheGet, cacheSet, acquireLock, releaseLock } = require('./_lib/cache');
const { selectDetailLinks, allowDetails, filterAlreadyOpened } = require('./_lib/match-priority');
const { handleWeeklyPreview } = require('./_lib/preview');
const { handleMondayDebrief } = require('./_lib/monday-debrief');
const { handleClubDeliveryAudit } = require('./_lib/club-delivery-audit');
const { handleClubScoreArchive } = require('./_lib/club-score-archive');
const { handleWeeklyClubResults } = require('./_lib/weekly-club-results');
const { handleSubscribe } = require('./_lib/subscribe'); // newsletter signup (POST ?action=subscribe)
const { handleAuth } = require('./_lib/auth');           // accounts: sign up / log in / log out / me / password reset
const AUTH_ACTIONS = new Set(['oauth-providers', 'oauth-start', 'oauth-callback', 'deletion-status', 'deleteaccount', 'signup', 'login', 'logout', 'me', 'reset', 'recover-code', 'newpassword', 'updateprofile', 'changepassword', 'setmarketing', 'setavatar', 'getfavorites', 'setfavorites', 'setclubresults', 'getemailpreferences', 'previewclubresults']);

const API_BASE = 'https://v3.football.api-sports.io';

// Flat cache window for game scores (live + by-date), per your API-Football
// quota: everyone hitting Scores within this window gets the same cached
// fixtures instead of each triggering a fresh upstream call. This is separate
// from, and does not affect, the 24h stats/standings cache (API-Football.org).
const SCORES_TTL_SECONDS = 25 * 60;

// Must match the <select> options in index.html / GROUP_ORDER in matches.html
const LEAGUES = {
  39: 'Premier League', 140: 'La Liga', 135: 'Serie A', 78: 'Bundesliga', 61: 'Ligue 1',
  2: 'Champions League', 3: 'Europa League', 71: 'Brasileirão Série A', 94: 'Primeira Liga',
  5: 'UEFA Nations League', 29: 'Africa Cup of Nations - Qualification',
};

const LIVE_STATUSES = new Set(['1H', '2H', 'ET', 'BT', 'P', 'LIVE']); // HT is shown as "HT", not live
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

async function apiGet(path, params) {
  const key = process.env.API_FOOTBALL_KEY;
  if (!key) throw new Error('API_FOOTBALL_KEY is not set');
  const url = `${API_BASE}${path}?${new URLSearchParams(params)}`;
  const res = await fetch(url, { headers: { 'x-apisports-key': key }, signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`API-Football HTTP ${res.status}`);
  const json = await res.json();
  const errs = json.errors && (Array.isArray(json.errors) ? json.errors : Object.values(json.errors));
  if (errs && errs.length) throw new Error(`API-Football: ${errs.join('; ')}`);
  return json.response || [];
}

function normalise(item) {
  const f = item.fixture || {};
  const st = (f.status && f.status.short) || '';
  return {
    id: f.id,
    date: f.date,
    statusShort: st,
    minute: f.status ? f.status.elapsed : null,
    isLive: LIVE_STATUSES.has(st),
    league: { id: item.league.id, name: item.league.name, logo: item.league.logo },
    home: { id: item.teams.home.id, name: item.teams.home.name, logo: item.teams.home.logo, winner: item.teams.home.winner },
    away: { id: item.teams.away.id, name: item.teams.away.name, logo: item.teams.away.logo, winner: item.teams.away.winner },
    goals: { home: item.goals.home, away: item.goals.away },
  };
}

module.exports = async function handler(req, res) {
  // Account actions (signup/login/...) also share this file for the same 12-function reason.
  const action = String((req.query || {}).action || '');
  // Public deployment identifier only; no database or football-provider call.
  if (action === 'app-version') {
    if (req.method !== 'GET') return res.status(405).json({ok:false});
    res.setHeader('Cache-Control','no-store');
    const version = process.env.VERCEL_DEPLOYMENT_ID || process.env.VERCEL_GIT_COMMIT_SHA || null;
    return res.status(200).json({ok:!!version,version});
  }
  if (AUTH_ACTIONS.has(action)) return handleAuth(req, res, action);
  if (action === 'weekly-preview') return handleWeeklyPreview(req, res);
  if (action === 'monday-debrief') return handleMondayDebrief(req, res);
  if (action === 'club-delivery-audit') return handleClubDeliveryAudit(req,res);
  if (action === 'club-score-archive') return handleClubScoreArchive(req,res);
  if (action === 'weekly-club-results') return handleWeeklyClubResults(req,res);

  // Newsletter signup shares this file so the project stays within Vercel's 12-function Hobby limit.
  if (req.method === 'POST') return handleSubscribe(req, res);
  if (req.method !== 'GET') return res.status(405).json({ ok: false, error: 'Method not allowed' });

  const q = req.query || {};
  const view = q.view === 'live' ? 'live' : 'date';
  const league = String(q.league || 'all');
  if (league !== 'all' && !LEAGUES[league]) return res.status(400).json({ ok: false, error: 'Unknown league' });

  const params = {};
  if (view === 'live') {
    params.live = league === 'all' ? Object.keys(LEAGUES).join('-') : league;
  } else {
    const date = String(q.date || '');
    if (!DATE_RE.test(date)) return res.status(400).json({ ok: false, error: 'date must be YYYY-MM-DD' });
    params.date = date;
    // NOTE: the league is deliberately NOT sent to API-Football. A league+season query is rejected on
    // free plans for recent seasons; the plain date query always works, so we fetch the day once
    // (shared cache with "All Competitions") and filter by league below.
    if (q.tz && /^[A-Za-z_]+\/[A-Za-z_\-]+$/.test(String(q.tz))) params.timezone = String(q.tz);
  }

  try {
    const cacheKey = `scores:${JSON.stringify([view, params])}`;
    let fixtures = await cacheGet(cacheKey);

    if (!fixtures) {
      // Cache miss: only the request that wins the lock calls API-Football;
      // everyone else arriving in the same moment waits and reads what the
      // winner just cached, instead of each firing their own upstream call.
      const token = await acquireLock(cacheKey, 20);
      if (token) {
        try {
          fixtures = await cacheGet(cacheKey); // re-check: someone may have just filled it
          if (!fixtures) {
            const raw = await apiGet('/fixtures', params);
            fixtures = raw.filter(i => LEAGUES[i.league.id]).map(normalise);
            await cacheSet(cacheKey, fixtures, SCORES_TTL_SECONDS);
          }
        } finally {
          await releaseLock(cacheKey, token);
        }
      } else {
        // Someone else is already fetching this exact key: briefly wait for
        // their result instead of also calling the upstream API.
        for (let i = 0; i < 8 && !fixtures; i++) {
          await new Promise(r => setTimeout(r, 500));
          fixtures = await cacheGet(cacheKey);
        }
        if (!fixtures) {
          // Avoid duplicate upstream calls while another request holds the lock.
          res.setHeader('Cache-Control', 'no-store');
          res.setHeader('Retry-After', '5');
          return res.status(503).json({ok:false,error:'Scores refresh in progress. Please retry shortly.'});
        }
      }
    }

    // Preserve scores the website has already fetched for a future weekly
    // followed-club email. This adds NO API-Football request.
    if (view === 'date' && Array.isArray(fixtures) && params.date) {
      // Keep already-seen final scores even when a subsequent cached snapshot
      // is older or incomplete. Does not call the football provider.
      const snapshotKey = 'club-results:fixtures:' + params.date;
      const previous = await cacheGet(snapshotKey);
      const finals = new Set(['FT', 'AET', 'PEN']);
      const byId = new Map();
      for (const game of Array.isArray(previous) ? previous : []) {
        if (game && game.id != null) byId.set(String(game.id), game);
      }
      for (const game of fixtures) {
        if (!game || game.id == null) continue;
        const key = String(game.id), older = byId.get(key);
        if (older && finals.has(older.statusShort) && !finals.has(game.statusShort)) continue;
        byId.set(key, game);
      }
      await cacheSet(snapshotKey, Array.from(byId.values()), 9 * 24 * 60 * 60);
    }

    // Store a reusable UPCOMING-fixture snapshot for the Friday email. No extra
    // external football API call: these fixtures were fetched for the website.
    // Store only future dates; past scores never become long-lived snapshots.
    if (view === 'date' && params.date >= new Date().toISOString().slice(0, 10)) {
      await cacheSet('newsletter:fixtures:' + params.date, fixtures, 9 * 24 * 60 * 60);
    }

    // Match-details links: decided per day from the FULL day list (before the league
    // filter, so the picks don't change with the dropdown) and never written back into
    // the shared cache.
    //  - today (server UTC day): the day's top picks, once finished.
    //  - any other day (e.g. yesterday): only picks that were ALREADY opened on their day
    //    (data already cached), so nothing new can be fetched and the daily cap holds.
    if (view === 'date') {
      const isToday = params.date === new Date().toISOString().slice(0, 10);
      let linkable = selectDetailLinks(fixtures);
      if (isToday) await allowDetails(linkable); // lets /api/match call the API for exactly these ids
      else linkable = await filterAlreadyOpened(linkable);
      fixtures = fixtures.map(f => ({ ...f, detail: linkable.has(f.id) }));
    }

    if (league !== 'all') fixtures = fixtures.filter(f => String(f.league.id) === league);

    res.setHeader('Cache-Control', `public, s-maxage=${SCORES_TTL_SECONDS}, stale-while-revalidate=300`);
    return res.status(200).json({ ok: true, fixtures, leagues: LEAGUES });
  } catch (err) {
    console.error('scores error:', err.message);
    res.setHeader('Cache-Control', 'no-store');
    return res.status(502).json({ ok: false, error: 'Upstream error' });
  }
};

