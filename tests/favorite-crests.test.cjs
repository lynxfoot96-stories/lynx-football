const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = file => fs.readFileSync(path.join(__dirname,'../site-files',file),'utf8');
const tick = () => new Promise(resolve => setImmediate(resolve));

const crest = 'https://crests.example.test/82.svg';
const getafe = { id:'82', type:'club', name:'Getafe CF', badge:'', url:'club.html?id=82' };
function node(tag) {
  return { tagName:tag.toUpperCase(), isConnected:true, children:[], _text:'',
    set textContent(value) { this._text = value; this.children = []; },
    get textContent() { return this._text; },
    appendChild(child) { this.children.push(child); return child; }
  };
}
function mount({dynamic, cached, directory = [{i:82,c:crest}], offline = false, meta} = {}) {
  const calls = [], storage = new Map(), session = new Map();
  if(cached) session.set('fs-club-dir-v1', JSON.stringify({t:Date.now(),d:cached}));
  const store = backing => ({getItem:key=>backing.get(key)||null,setItem:(key,v)=>backing.set(key,v)});
  const window = {FS_DYNAMIC_CLUB:dynamic, FSClubMeta:meta, addEventListener(){}};
  vm.runInNewContext(read('favorites.js'),{
    window, localStorage:store(storage), sessionStorage:store(session),
    document:{readyState:'loading',head:node('head'),createElement:node,addEventListener(){},dispatchEvent(){}},
    CustomEvent:function(){}, console,
    fetch:async url=>{calls.push(url); if(offline) throw Error('offline');return {ok:true,json:async()=>({ok:true,clubs:directory})};}
  });
  return {api:window.FS96Favorites,calls,session};
}

test('new dynamic club favorite stores the exact club-page crest immediately',()=>{
  const {api,calls}=mount({dynamic:{id:82,crest}});
  assert.equal(api.toggle(getafe),true);
  assert.equal(api.all()[0].badge,crest);
  assert.equal(api.all()[0].id,'82');
  assert.equal(calls.length,0);
});

test('a different club page crest is never assigned to a favorite with another ID',()=>{
  const {api}=mount({dynamic:{id:86,crest:'https://crests.example.test/86.png'}});
  api.toggle(getafe);
  assert.equal(api.all()[0].badge,'');
});

test('old account favorites without a badge recover the exact crest in both layouts with one directory fetch',async()=>{
  const {api,calls,session}=mount();
  const shelf=node('span'), following=node('span');
  api.renderBadge(shelf,getafe,'GE');
  api.renderBadge(following,getafe,'GC');
  await tick();
  for(const media of [shelf,following]) {
    assert.equal(media.children[0].src,crest);
    assert.equal(media.children[0].alt,'');
  }
  assert.deepEqual(calls,['/api/player?clubs=1']);
  assert.equal(JSON.parse(session.get('fs-club-dir-v1')).d[0].i,82);
  assert.ok(read('favorites.js').includes('renderBadge(badge, f, f.name.slice(0, 2))'));
  assert.ok(read('following.html').includes('F.renderBadge(media, f, initials(f.name))'));
});

test('saved badges, cached directory crests and current metadata need no directory request',()=>{
  const {api,calls}=mount({cached:[{i:82,c:crest}],meta:{crest:id=>id==='86'?'https://crests.example.test/86.png':null}});
  for(const [item,expected] of [[getafe,crest],[{...getafe,id:'86'},'https://crests.example.test/86.png'],[{...getafe,type:'player',badge:'https://photos.example.test/player.png'},'https://photos.example.test/player.png']]) {
    const media=node('span');api.renderBadge(media,item,'FC');assert.equal(media.children[0].src,expected);
  }
  assert.equal(calls.length,0);
});

test('failed stored badge gets a different directory crest, and failed replacement falls back without looping',async()=>{
  const {api,calls}=mount();const media=node('span');
  api.renderBadge(media,{...getafe,badge:'https://crests.example.test/old.svg'},'GE');
  media.children[0].onerror();await tick();
  assert.equal(media.children[0].src,crest);
  media.children[0].onerror();await tick();
  assert.equal(media.textContent,'GE');assert.equal(media.children.length,0);assert.equal(calls.length,1);
});

test('offline directory and unknown club preserve initials, and missing player media does not request the club directory',async()=>{
  for(const offline of [true,false]) {
    const {api,calls}=mount({offline,directory:[{i:86,c:'https://crests.example.test/86.png'}]});
    const club=node('span'), player=node('span');
    api.renderBadge(club,getafe,'GE');api.renderBadge(player,{type:'player',id:'p',name:'Player'},'P');
    await tick();assert.equal(club.textContent,'GE');assert.equal(player.textContent,'P');
    assert.deepEqual(calls,['/api/player?clubs=1']);
  }
});

function mountNewsletterScope({user=null,serverFavorites=[],offline=false,holdMe=false}={}){
  const guest={type:'club',id:'guest',name:'Guest club'},old={type:'club',id:'old',name:'Legacy favorite'};
  const storage=new Map([['fs96_favs_guest_isolated_v2',JSON.stringify([guest])],['fs96_user_favorites',JSON.stringify([old])]]);
  const callbacks={}, events=[],calls=[],doc={readyState:'loading',head:node('head'),body:node('body'),
    createElement:node,querySelector:()=>null,querySelectorAll:()=>[],
    addEventListener(name,fn){(callbacks[name]||=[]).push(fn)},
    dispatchEvent(e){events.push(e.type);(callbacks[e.type]||[]).forEach(fn=>fn(e));}
  };
  let resumeMe;
  const window={addEventListener(){}};
  vm.runInNewContext(read('favorites.js'),{
    window,document:doc,localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},
    sessionStorage:{getItem:()=>null,setItem(){}},CustomEvent:function(type,opts){this.type=type;this.detail=opts?.detail},
    MutationObserver:function(){this.observe=()=>{}},requestAnimationFrame:()=>{},location:{pathname:'/subscribe.html'},
    navigator:{onLine:true},clearTimeout,setTimeout,console,
    fetch:async(url)=>{calls.push(url);if(offline)throw Error('offline');
      if(url.includes('action=me')){if(holdMe)await new Promise(r=>resumeMe=r);return{ok:true,json:async()=>({user})}}
      if(url.includes('action=getfavorites'))return{ok:true,json:async()=>({ok:true,favorites:serverFavorites})};
      throw Error('unexpected network call')
    }
  });
  const api=window.FS96Favorites;
  return {api,calls,events,storage,start:()=>doc.dispatchEvent({type:'DOMContentLoaded'}),deleted:()=>doc.dispatchEvent({type:'fs96:account-deleted'}),resume:()=>resumeMe?.()};
}
test('newsletter favorites are hidden until the current scope is confirmed, then use actual signed-in favorites',async()=>{
  const t=mountNewsletterScope({user:{email:'fan@example.invalid'},serverFavorites:[getafe],holdMe:true});
  assert.equal(t.api.newsletterSelection(),null);t.start();assert.equal(t.api.newsletterSelection(),null);
  t.resume();await tick();await tick();
  const current=t.api.newsletterSelection();assert.match(current.scope,/fs96_favs_account_/);
  assert.deepEqual(JSON.parse(JSON.stringify(current.favorites)),[getafe]);assert.ok(t.events.includes('fs96:favorites-ready'));
  assert.equal(t.calls.length,2);
});
test('newsletter uses only isolated guest favorites when signed out; offline does not expose stale favorites',async()=>{
  const t=mountNewsletterScope();t.start();await tick();
  const current=t.api.newsletterSelection();assert.equal(current.scope,'fs96_favs_guest_isolated_v2');
  assert.equal(current.favorites[0].name,'Guest club');assert.equal(current.favorites.length,1);
  const f=mountNewsletterScope({offline:true});f.start();await tick();assert.equal(f.api.newsletterSelection(),null);
  const html=read('subscribe.html');assert.doesNotMatch(html,/fs96_user_favorites/);
  assert.match(html,/api\.newsletterSelection\(\)/);assert.match(html,/name="alerts">/);
});
test('account deletion immediately switches favorites to guest context and ignores in-flight account reads',async()=>{
  const t=mountNewsletterScope({user:{email:'fan@example.invalid'},serverFavorites:[getafe],holdMe:true});
  t.start();t.deleted();assert.equal(t.api.newsletterSelection().favorites[0].name,'Guest club');
  t.resume();await tick();await tick();assert.equal(t.api.newsletterSelection().scope,'fs96_favs_guest_isolated_v2');
  assert.equal(t.calls.length,1);
});

test('league standings badge resolution preserves the existing favorite button and its handler',()=>{
  const html=read('standings.html');
  const start=html.indexOf('function insertLeagueBadge(');
  const end=html.indexOf('async function loadStandings(){',start);
  assert.ok(start>=0&&end>start);
  const context={document:{createElement:node}};
  vm.runInNewContext(html.slice(start,end),context);
  for(const [logo,abbr,tag] of [[crest,'PL','IMG'],['','PL','DIV']]){
    let clicks=0;
    const favorite={className:'fs-fav',click:()=>clicks++};
    const names=node('span');
    const card={children:[names,favorite],prepend(child){this.children.unshift(child);}};
    context.insertLeagueBadge(card,logo,abbr);
    assert.equal(card.children.length,3);
    assert.equal(card.children[0].tagName,tag);
    assert.equal(card.children[2],favorite);
    card.children[2].click();assert.equal(clicks,1);
    if(logo){assert.equal(card.children[0].src,logo);assert.equal(card.children[0].alt,'');}
    else{assert.equal(card.children[0].className,'league-badge-fallback');assert.equal(card.children[0].textContent,abbr);}
  }
  // Do not reset the ready marker or serialize the button after the awaited API response.
  const load=html.slice(end,html.indexOf('const hasForm',end));
  assert.equal((load.match(/removeAttribute\('data-fav-ready'\)/g)||[]).length,1);
  assert.match(load,/insertLeagueBadge\(leagueIdEl, d\.league && d\.league\.logo, meta\.abbr\)/);
  assert.doesNotMatch(load,/\+\s*leagueIdEl\.innerHTML/);
});
