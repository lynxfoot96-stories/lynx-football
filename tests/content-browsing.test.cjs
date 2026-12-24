const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {mesh,frame}=require('../site-files/news-ball.js');
function source(file,match){return [...fs.readFileSync('site-files/'+file,'utf8').matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]).find(s=>s.includes(match));}
function el(){const e={hidden:false,value:'',textContent:'',innerHTML:'',attrs:{},events:{},classes:new Set(),children:[],classList:{},addEventListener(k,f){this.events[k]=f;},setAttribute(k,v){this.attrs[k]=v;},getAttribute(k){return this.attrs[k];},querySelector(){return this.span||(this.span=el());},querySelectorAll(){return [];},focus(){},scrollIntoView(){},appendChild(c){this.children.push(c);},before(){},after(){}};e.classList={toggle(k,v){if(v===undefined)v=!e.classes.has(k);v?e.classes.add(k):e.classes.delete(k);},contains(k){return e.classes.has(k);},remove(k){e.classes.delete(k);},add(k){e.classes.add(k);}};return e;}
function env(search=''){
  const location={href:'https://example.invalid/news.html'+search,search,hash:'',pathname:'/news.html'};
  const window={location,events:{},matchMedia:()=>({matches:false}),addEventListener(k,f){(this.events[k]??=[]).push(f)}};
  const history={replaceState(_,__,url){const u=new URL(url,location.href);Object.assign(location,{href:u.href,search:u.search,hash:u.hash,pathname:u.pathname});},pushState(_,__,url){this.replaceState(_,__,url);}};
  const doc={getElementById(){return el()},querySelectorAll(){return []},querySelector(){return el()},createElement(){return el()},createTextNode(text){return {textContent:text}}};
  return {window,document:doc,location,history,URL,URLSearchParams,console,setTimeout,clearTimeout};
}
const wait=ms=>new Promise(r=>setTimeout(r,ms));
function click(e,b){e.events.click({target:{closest:()=>b}})}
test('News: collapsed by default, all themes available, search matches title, category and accented keywords',async()=>{
  const e=env(),ids=Object.fromEntries(['filters','featured','grid','pager','count','note','news-top','news-search','news-search-clear','news-browse'].map(k=>[k,el()]));ids.filters.hidden=true;
  e.document.getElementById=k=>ids[k];
  e.fetch=async()=>({ok:true,json:async()=>({articles:Array.from({length:15},(_,i)=>({title:i===14?'Kylian Mbappé wins':'Football update '+i,summary:'News',category:'League '+i,published_date:'2026-12-24',created_at:'2026-12-24',slug:'story-'+i,image_url:'https://example.invalid/image.jpg'}))})});
  vm.runInNewContext(source('news.html','PER_PAGE_GRID'),e);await wait(5);
  assert.equal(ids.filters.hidden,true);assert.match(ids.filters.innerHTML,/League 14/);assert.match(ids.filters.innerHTML,/League 0/);
  ids['news-browse'].events.click();assert.equal(ids.filters.hidden,false);assert.equal(ids['news-browse'].attrs['aria-expanded'],'true');
  const chip=el();chip.attrs['data-cat']='League 14';click(ids.filters,chip);assert.equal(ids.filters.hidden,true);assert.match(ids.featured.innerHTML,/Mbappé/);assert.match(e.location.search,/cat=League%2014/);
  const input=ids['news-search'];input.value='mbappe';input.events.input();await wait(220);assert.match(ids.featured.innerHTML,/Mbappé/);assert.match(ids.count.textContent,/stor/);assert.match(e.location.search,/q=mbappe/);assert.doesNotMatch(e.location.search,/cat=/);
  input.value='League 11';input.events.input();await wait(220);assert.match(ids.featured.innerHTML,/Football update 11/);
  input.value='impossible xyz';input.events.input();await wait(220);assert.match(ids.grid.innerHTML,/No matching articles/);
  ids['news-search-clear'].events.click();assert.equal(input.value,'');assert.doesNotMatch(e.location.search,/q=/);
});
test('News: deep-link search works on ordinary website and keeps its URL through pagination',async()=>{
  const e=env('?q=mbappe'),ids=Object.fromEntries(['filters','featured','grid','pager','count','note','news-top','news-search','news-search-clear','news-browse'].map(k=>[k,el()]));ids.filters.hidden=true;e.document.getElementById=k=>ids[k];e.fetch=async()=>({ok:true,json:async()=>({articles:Array.from({length:12},(_,i)=>({title:'Mbappé story '+i,category:'La Liga',published_date:'2026-12-24',slug:'story-'+i,image_url:'https://example.invalid/image.jpg'}))})});vm.runInNewContext(source('news.html','PER_PAGE_GRID'),e);await wait(5);
  assert.equal(ids['news-search'].value,'mbappe');assert.match(ids.pager.innerHTML,/q=mbappe&page=2/);assert.match(ids.featured.innerHTML,/Mbappé/);
});
test('Videos: search visible in normal browser and filters actual videos and themes without additional provider calls',async()=>{
  const e=env();Object.assign(e.location,{href:'https://example.invalid/videos.html',pathname:'/videos.html'});
  const ids=Object.fromEntries(['vgrid','vtTrack','vtStrip','vtToggle','vtCurrent','vPager'].map(k=>[k,el()]));const bar=el(),search=el(),clear=el(),empty=el(),box=el();box.querySelector=s=>s==='input'?search:clear;let made=0;
  e.document.getElementById=k=>ids[k];e.document.querySelector=()=>bar;e.document.createElement=()=>made++===0?box:made===2?empty:el();
  const data=[{c:'Speed',title:'Kylian Mbappé'},{c:'Transfers',title:'Cristiano Ronaldo'},{c:'Speed',title:'Alphonso Davies'}];const cards=data.map(v=>{const c=el();c.attrs['data-cat']=v.c;c.textContent=v.title;return c});const chips=['all','Speed','Transfers'].map(v=>{const c=el();c.attrs['data-topic']=v;return c});ids.vgrid.querySelectorAll=()=>cards;ids.vtTrack.querySelectorAll=()=>chips;
  let loads=0; e.window.FSV={load(f){loads++;f(data)},THEMES:[{n:'Speed',i:''},{n:'Transfers',i:''}],ICON:{all:'',fallback:''},cardHTML:()=>'',esc:s=>s,hydrate:()=>{}};
  vm.runInNewContext(source('videos.html','var grid   = document.getElementById'),e);
  assert.equal(loads,1);search.value='mbappe';search.events.input();await wait(220);assert.equal(cards[0].classList.contains('vc-hide'),false);assert.equal(cards[1].classList.contains('vc-hide'),true);assert.equal(cards[2].classList.contains('vc-hide'),true);assert.match(e.location.search,/q=mbappe/);
  search.value='speed';search.events.input();await wait(220);assert.equal(cards[0].classList.contains('vc-hide'),false);assert.equal(cards[2].classList.contains('vc-hide'),false);assert.equal(cards[1].classList.contains('vc-hide'),true);
  clear.events.click();assert.equal(cards.every(c=>!c.classList.contains('vc-hide')),true);assert.equal(loads,1);
});
test('football surface has 12 pentagons and 20 hexagons; seam and patch projection rotates without invalid coordinates',()=>{
  const m=mesh();assert.equal(m.faces,32);assert.equal(m.vertices,60);assert.equal(m.edges.length,90);assert.equal(m.patches.length,12);const first=frame(m,0);assert.notEqual(first.patches,frame(m,Math.PI/2).patches);for(let i=0;i<36;i++){const f=frame(m,i*Math.PI/18);assert.ok(f.seams.length>0&&f.patches.length>0);assert.doesNotMatch(f.seams+f.patches,/NaN|Infinity/);for(const n of (f.seams+f.patches).match(/-?\d+\.\d+/g))assert.ok(Math.abs(Number(n))<=130.01)}
});
