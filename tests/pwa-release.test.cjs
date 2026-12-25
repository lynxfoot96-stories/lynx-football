const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const read=name=>fs.readFileSync(path.join(__dirname,'../site-files',name),'utf8');
const tick=()=>new Promise(resolve=>setImmediate(resolve));

const ORIGIN='https://football.example.test';
function worker({network=async req=>typeof req==='string'?new Response(req.endsWith('offline.html')?'<title>Offline — Football Stories</title><button id="retry">Try again</button>':'script',{headers:{'Content-Type':req.endsWith('offline.html')?'text/html':'application/javascript'}}):new Response('online'),fallback,cacheUnavailable=false}={}) {
  const handlers={},added=[],removed=[],stored=[],matches=[],calls=[];
  const cache={add:async url=>added.push(url),put:async(req,res)=>{if(typeof req==='string')added.push(req);else stored.push({req,res});}};
  let skip=0,claim=0;
  vm.runInNewContext(read('sw.js'),{
    self:{location:{origin:ORIGIN},addEventListener:(name,fn)=>handlers[name]=fn,skipWaiting:async()=>skip++,clients:{claim:async()=>claim++}},
    caches:{open:async()=>cache,keys:async()=>['fs-static-v4','fs-static-v5','fs-static-v6','fs-static-v7','unrelated-cache'],delete:async key=>removed.push(key),match:async(req,opts)=>{matches.push({req,cacheName:opts?.cacheName});if(cacheUnavailable)throw Error('Storage disabled');return fallback;}},
    fetch:async(req,opts)=>{calls.push({req,opts});return network(req,opts);},URL,Response,Promise
  });
  async function lifecycle(name){const waits=[];handlers[name]({waitUntil:p=>waits.push(p)});await Promise.all(waits);}
  async function request(url,mode='cors',method='GET'){
    const waits=[];let response;
    handlers.fetch({request:{url,mode,method},respondWith:p=>response=p,waitUntil:p=>waits.push(p)});
    const result=await response;await Promise.all(waits);return result;
  }
  return {lifecycle,request,added,removed,stored,matches,calls,get skip(){return skip},get claim(){return claim}};
}

test('service worker updates its own static cache, keeping unrelated caches and preloading the offline page',async()=>{
  const w=worker();await w.lifecycle('install');await w.lifecycle('activate');
  assert.deepEqual(w.added,['./offline.html','./site-header.js']);
  assert.deepEqual(w.removed,['fs-static-v4','fs-static-v5','fs-static-v6']);
  assert.equal(w.skip,1);assert.equal(w.claim,1);
});

test('worker refuses redirected, private, missing or wrong offline documents instead of replacing the prior worker',async()=>{
  const shell='<title>Offline — Football Stories</title><button id="retry">Try again</button>';
  const cases=[
    new Response('<title>Sign in</title>',{headers:{'Content-Type':'text/html'}}),
    new Response(shell,{status:503,headers:{'Content-Type':'text/html'}}),
    new Response(shell,{headers:{'Content-Type':'text/html','Cache-Control':'private'}}),
    new Response(shell,{headers:{'Content-Type':'text/html','Cache-Control':'no-store'}}),
    new Response(shell,{headers:{'Content-Type':'text/plain'}}),
    new Response(shell,{headers:{'Content-Type':'text/html'}}),
  ];
  Object.defineProperty(cases[5],'redirected',{value:true});
  for(const res of cases){
    const w=worker({network:async()=>res});
    await assert.rejects(w.lifecycle('install'));
    assert.equal(w.skip,0);assert.equal(w.added.length,0);
  }
  const offline=worker({network:async()=>{throw Error('network')}});
  await assert.rejects(offline.lifecycle('install'));assert.equal(offline.skip,0);
});

test('mandatory offline shell installs even if optional navigation script is unavailable or HTML',async()=>{
  const w=worker({network:async(req,opts)=>{
    assert.equal(opts.redirect,'error');assert.equal(opts.cache,'reload');
    return new Response(req.endsWith('offline.html')?'<title>Offline — Football Stories</title><button id="retry">Try again</button>':'<title>Sign in</title>',{headers:{'Content-Type':'text/html'}});
  }});
  await w.lifecycle('install');
  assert.deepEqual(w.added,['./offline.html']);assert.equal(w.skip,1);
});

test('service worker leaves scores, user sessions, account deletions, and external requests to the network',async()=>{
  const w=worker();
  for(const [url,method] of [[ORIGIN+'/api/scores?view=date','GET'],[ORIGIN+'/api/scores?action=me','GET'],[ORIGIN+'/api/scores?action=deleteaccount','POST'],[ORIGIN+'/login.html','POST'],['https://external.example.test/image.png','GET']])
    assert.equal(await w.request(url,'cors',method),undefined);
  assert.equal(w.calls.length,0);assert.equal(w.stored.length,0);
});

test('navigations are network-first and never cache account pages; offline uses only the current offline shell',async()=>{
  const w=worker();const res=await w.request(ORIGIN+'/account.html','navigate');
  assert.equal(await res.text(),'online');assert.equal(w.calls[0].opts.cache,'no-cache');assert.equal(w.stored.length,0);
  const offline=worker({network:async()=>{throw Error('offline')},fallback:new Response('Offline shell')});
  assert.equal(await (await offline.request(ORIGIN+'/account.html','navigate')).text(),'Offline shell');
  assert.deepEqual(offline.matches,[{req:'./offline.html',cacheName:'fs-static-v7'}]);
  assert.equal(offline.stored.length,0);
});

test('blocked storage still provides an honest offline response',async()=>{
  const w=worker({network:async()=>{throw Error('offline')},cacheUnavailable:true});
  const res=await w.request(ORIGIN+'/login.html','navigate');
  assert.equal(res.status,503);assert.match(await res.text(),/offline/i);
});

test('only public static responses enter the cache, with fallback limited to the active cache',async()=>{
  for(const [control,expected] of [['public, max-age=60',1],['private',0],['no-store',0]]){
    const w=worker({network:async()=>new Response('script',{headers:{'Cache-Control':control}})});
    await w.request(ORIGIN+'/site-header.js');assert.equal(w.stored.length,expected);
  }
  const w=worker({network:async()=>{throw Error('offline')},fallback:new Response('cached')});
  assert.equal(await(await w.request(ORIGIN+'/site-header.js')).text(),'cached');
  assert.equal(w.matches[0].cacheName,'fs-static-v7');
});

const marker='/* Installed PWA: detect newer production deployments without interrupting users. */';
const header=read('site-header.js');
assert.ok(header.includes(marker));
const updateScript=header.slice(header.indexOf(marker));
function updater({installed=true,registration=null,online=true,baseline='old'}={}){
  const storage=new Map(baseline?[['fs-app-version',baseline]]:[]),documentEvents={},windowEvents={},swEvents={},timers=new Map(),fetches=[],banners=[];
  const later={},now={},p={};let reloads=0,timerId=0;
  const sw={addEventListener:(k,fn)=>swEvents[k]=fn,removeEventListener:(k,fn)=>{if(swEvents[k]===fn)delete swEvents[k];},getRegistration:async()=>registration};
  const navigator={onLine:online,standalone:false,serviceWorker:sw};
  const document={readyState:'complete',visibilityState:'visible',head:{appendChild(){}},body:{appendChild(el){banners.push(el)}},getElementById:()=>null,
    createElement:()=>({setAttribute(){},remove(){this.removed=true},querySelector:s=>s==='[data-later]'?later:s==='[data-update]'?now:p}),addEventListener:(k,fn)=>documentEvents[k]=fn};
  let version='new',clock=1000000;
  vm.runInNewContext(updateScript,{document,navigator,matchMedia:()=>({matches:installed}),window:{addEventListener:(k,fn)=>windowEvents[k]=fn},
    sessionStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},
    location:{reload:()=>reloads++},Date:{now:()=>clock},setInterval:()=>1,setTimeout:fn=>{timers.set(++timerId,fn);return timerId},clearTimeout:id=>timers.delete(id),
    fetch:async(url,opts)=>{fetches.push({url,opts});return {ok:true,json:async()=>({ok:true,version})}}});
  return {storage,banners,fetches,swEvents,navigator,later,now,p,timers,get reloads(){return reloads},setVersion:v=>version=v,check:()=>{clock+=61000;documentEvents.visibilitychange?.()},setOnline:()=>{navigator.onLine=true;windowEvents.online?.()}};
}

test('installed app checks only the lightweight deployment endpoint and shows the correctly branded update',async()=>{
  const web=updater({installed:false});await tick();assert.equal(web.fetches.length,0);
  const first=updater({baseline:null});await tick();assert.equal(first.banners.length,0);assert.equal(first.storage.get('fs-app-version'),'new');
  const app=updater();await tick();assert.equal(app.fetches[0].url,'/api/scores?action=app-version');assert.equal(app.fetches[0].opts.cache,'no-store');
  assert.match(app.banners[0].innerHTML,/A new version of Football Stories is ready/);
  app.later.onclick();app.check();await tick();assert.equal(app.banners.length,1);
  app.setVersion('newer');app.check();await tick();assert.equal(app.banners.length,2);
});

test('update waits for an installing worker to control the app, then reloads once',async()=>{
  const registration={installing:{},waiting:null,update:async()=>registration};
  const u=updater({registration});await tick();u.now.onclick();await tick();
  assert.equal(u.reloads,0);const timeout=[...u.timers.values()][0];
  u.swEvents.controllerchange();assert.equal(u.reloads,1);assert.equal(u.storage.has('fs-app-version'),false);
  timeout();assert.equal(u.reloads,1);assert.equal(u.timers.size,0);
});

test('an unchanged or unavailable worker permits an immediate reload; offline update stays usable',async()=>{
  for(const registration of [null,{update:async()=>({installing:null,waiting:null})},{update:async()=>{throw Error('network')}}]){
    const u=updater({registration});await tick();u.now.onclick();await tick();assert.equal(u.reloads,1);
  }
  const offline=updater();await tick();offline.navigator.onLine=false;offline.now.onclick();await tick();
  assert.equal(offline.reloads,0);assert.match(offline.p.textContent,/Connect to the internet/);assert.notEqual(offline.now.disabled,true);
});

test('activation timeout and late update completion cannot trigger two reloads',async()=>{
  let done;const registration={update:()=>new Promise(resolve=>done=resolve)};
  const u=updater({registration});await tick();u.now.onclick();await tick();
  const timeout=[...u.timers.values()][0];timeout();assert.equal(u.reloads,1);
  done({installing:null,waiting:null});await tick();assert.equal(u.reloads,1);
});

test('shared navigation and videos favicon reuse the existing identical logo asset',()=>{
  const crypto=require('node:crypto');
  const logo=fs.readFileSync(path.join(__dirname,'../site-files/legal-logo.png'));
  assert.equal(crypto.createHash('sha256').update(logo).digest('hex').slice(0,16),'5a015e4e0d239022');
  assert.match(header,/src=\\"legal-logo\.png\\" alt=\\"Football Stories logo\\"/);
  assert.match(read('videos.html'),/<link rel="icon" type="image\/png" href="legal-logo\.png"/);
  assert.doesNotMatch(header,/data:image\/png;base64,/);
  assert.doesNotMatch(read('videos.html'),/data:image\/png;base64,/);
});

test('personalized pages request no indexing; public account deletion remains discoverable',()=>{
  for(const name of ['following.html','privacy-settings.html','account.html','login.html','signup.html','reset-password.html']) {
    assert.match(read(name),/<meta\s+name="robots"\s+content="noindex\b/i,name);
  }
  const sitemap=read('sitemap.xml');
  for(const name of ['following.html','privacy-settings.html','account.html','login.html','signup.html','reset-password.html']) assert.ok(!sitemap.includes('/'+name+'</loc>'),name);
  for(const name of ['delete-account.html','standings.html','clubs.html','matches.html']) assert.ok(sitemap.includes('/'+name+'</loc>'),name);
  assert.doesNotMatch(read('delete-account.html'),/<meta\s+name="robots"\s+content="[^\"]*noindex/i);
});

test('public football pages have descriptions and domain-neutral sharing metadata',()=>{
  for(const name of ['standings.html','clubs.html','matches.html']){
    const head=read(name).split('</head>')[0];
    assert.equal((head.match(/<meta\s+name="description"/g)||[]).length,1,name);
    for(const prop of ['og:type','og:site_name','og:title','og:description']) assert.equal((head.match(new RegExp('<meta property="'+prop+'"','g'))||[]).length,1,name+' '+prop);
    assert.doesNotMatch(head,/<meta property="og:url"/);
  }
});

test('offline retry stays put without connectivity, then returns to intended page and prevents double-submit',()=>{
  const html=read('offline.html'), start=html.indexOf("var b=document.getElementById('retry')");
  const script=html.slice(start,html.indexOf('</script>',start));
  function mount(pathname){
    const events={},buttonEvents={},button={disabled:false,addEventListener:(k,fn)=>buttonEvents[k]=fn},status={textContent:''};
    const nav={onLine:false},calls=[];
    vm.runInNewContext(script,{document:{getElementById:id=>id==='retry'?button:status},navigator:nav,
      location:{pathname,replace:p=>calls.push(p),reload:()=>calls.push('reload')},window:{addEventListener:(k,fn)=>events[k]=fn}});
    return {events,button,status,nav,calls,click:()=>{if(!button.disabled)buttonEvents.click()}};
  }
  for(const [path,expected] of [['/offline.html','./index.html'],['/matches.html','reload'],['/account.html','reload']]){
    const t=mount(path);t.click();assert.match(t.status.textContent,/Still offline/);assert.equal(t.calls.length,0);
    t.nav.onLine=true;t.events.online();assert.match(t.status.textContent,/Connection restored/);
    t.click();t.click();assert.deepEqual(t.calls,[expected]);assert.equal(t.button.disabled,true);
  }
});
