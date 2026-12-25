/* ==========================================================
   Football Stories - shared site header (ONE source for every page)
   Put this exactly where the old header was, on every page:
       <script src="site-header.js"></script>
   Pages whose old header was position:fixed (index.html, standings.html) use:
       <script src="site-header.js" data-fixed></script>
   It runs while the page is still being parsed, so the header is in place before
   the first paint: nothing moves when the page finishes loading.
   Edit the header here and it changes on every page.
   ========================================================== */
(function () {
  'use strict';
  // Progressive Web App metadata on every page sharing this header.
  if (!document.querySelector('link[rel="manifest"]')) {
    var fsManifest=document.createElement('link');
    fsManifest.rel='manifest';
    fsManifest.href='manifest.webmanifest';
    document.head.appendChild(fsManifest);
  }
  if (!document.querySelector('meta[name="theme-color"]')) {
    var fsTheme=document.createElement('meta');
    fsTheme.name='theme-color'; fsTheme.content='#8735ee';
    document.head.appendChild(fsTheme);
  }
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    window.addEventListener('load',function(){
      navigator.serviceWorker.register('./sw.js').catch(function(){ /* online site remains usable */ });
    },{once:true});
  }
  // Default to light on a first visit; respect the visitor's saved choice.
  // The inline head theme scripts handle pages which already set a theme.
  (function(){
    var saved=null,match=/(?:^|;)\\s*fs96-theme=(light|dark)/.exec(window.name||'');
    if(match)saved=match[1];
    if(!saved){try{saved=localStorage.getItem('fs96-theme')}catch(e){}}
    if(saved!=='light'&&saved!=='dark')document.documentElement.setAttribute('data-theme','light');
  })();
  var me = document.currentScript;
  var fixed = !!(me && me.hasAttribute('data-fixed'));
  var CSS = ".fs-hd{position:sticky;top:0;left:auto;right:auto;z-index:100;box-sizing:border-box;height:77px;margin:0;padding:0;\n  background:rgba(8,7,10,.72);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);border-bottom:1px solid var(--line,rgba(255,255,255,.08))}\n.fs-hd.fs-hd--fixed{position:fixed;top:0;left:0;right:0}\nhtml[data-theme=\"light\"] .fs-hd{background:rgba(247,246,251,.82)}\n.fs-hd__in{box-sizing:border-box;height:76px;width:100%;max-width:1360px;margin:0 auto;padding:0 28px;display:flex;align-items:center;justify-content:center;gap:16px}\n.fs-hd a{text-decoration:none}\n.fs-hd__logo{flex:0 0 auto;width:auto;display:flex;align-items:center;gap:10px;overflow:hidden;white-space:nowrap;\n  font-family:'Big Shoulders Display',Impact,'Arial Narrow',sans-serif;font-weight:800;font-size:22px;letter-spacing:.02em;color:var(--white,#F4F3F6)}\n.fs-hd__logo img{width:32px;height:32px;object-fit:contain;flex:none}\n.fs-search-slot{flex:0 1 260px;width:260px;min-width:0;height:42px;position:relative}\n.fs-search-slot:empty::before{content:\"Search players, clubs, leagues\\2026\";display:flex;align-items:center;box-sizing:border-box;height:42px;padding:0 12px 0 38px;\n  background:var(--panel,#121116) url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%239A96A3' stroke-width='2' stroke-linecap='round'%3E%3Ccircle cx='11' cy='11' r='7'/%3E%3Cpath d='m20 20-3.5-3.5'/%3E%3C/svg%3E\") no-repeat 12px center;\n  border:1px solid var(--line,rgba(255,255,255,.1));border-radius:10px;color:var(--muted,#9A96A3);font:500 14px Inter,sans-serif;white-space:nowrap;overflow:hidden}\n.fs-hd__nav{flex:none;display:flex;align-items:center;gap:6px;margin-left:2px}\n.fs-hd__link{flex:none;width:64px;display:inline-flex;justify-content:center;padding:8px 0;border-radius:6px;font:500 15px Inter,sans-serif;color:var(--muted,#9A96A3);transition:color .2s ease}\n.fs-hd__link:hover{color:var(--white,#F4F3F6)}\n.fs-hd__btn{position:relative;flex:none;box-sizing:border-box;height:40px;display:inline-flex;align-items:center;justify-content:center;gap:8px;padding:0;\n  background:var(--panel,#121116);border:1px solid var(--line,rgba(255,255,255,.1));border-radius:6px;color:var(--white,#F4F3F6);font:700 14px Inter,sans-serif;white-space:nowrap;\n  transition:border-color .2s ease,background .2s ease}\n.fs-hd__btn:hover{border-color:var(--purple-bright,#A868FF);background:var(--panel-2,#17151C)}\n.fs-hd__btn svg{flex:none;color:var(--orange-bright,#FF9A4D)}\n.fs-hd__btn--follow{width:124px}\n.fs-hd__btn--home{width:96px}\n.fs-hd__btn[aria-current=\"page\"]{border-color:var(--orange,#FF7A1A)}\n.fs-hd .fs-following-link svg{fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}\n.fs-hd .fs-following-count{position:absolute;top:-8px;right:-8px;margin:0;box-shadow:0 0 0 2px var(--bg,#08070A)}\n.fs-hd__right{margin-left:clamp(18px,3vw,48px);display:flex;align-items:center;gap:12px;flex:none}\n.fs-hd__subscribe{flex:none;box-sizing:border-box;min-width:108px;height:40px;padding:0 14px;display:inline-flex;align-items:center;justify-content:center;border-radius:6px;background:var(--purple,#8A3FFC);color:#fff;font:700 14px Inter,sans-serif;white-space:nowrap;transition:background .2s ease}\n.fs-hd__subscribe:hover{background:var(--purple-bright,#A868FF)}\n.fs-hd__signup{flex:none;box-sizing:border-box;width:100px;height:40px;display:inline-flex;align-items:center;justify-content:center;border-radius:6px;\n  background:var(--white,#F4F3F6);color:var(--black,#08070A);font:700 14px Inter,sans-serif;white-space:nowrap;transition:background .2s ease}\n.fs-hd__signup:hover{background:var(--orange-bright,#FF9A4D)}\nhtml[data-theme=\"light\"] .fs-hd__signup{background:var(--purple,#7B2CFF);color:#fff}\nhtml[data-theme=\"light\"] .fs-hd__signup:hover{background:var(--orange,#FF7A1A)}\n@media (max-width:1190px){\n  .fs-hd__in{gap:12px}\n  .fs-search-slot{flex-basis:210px;width:210px}\n  .fs-hd__right{margin-left:12px;gap:8px}\n  .fs-hd__link{width:58px}\n}\n@media (max-width:1100px){\n  .fs-hd__btn--follow{width:40px}\n  .fs-hd__lbl{display:none}\n}\n@media (max-width:1020px){ .fs-hd__link{display:none} .fs-hd__nav{margin-left:0} }\n@media (max-width:900px){ .fs-hd__in{gap:14px;padding:0 20px} .fs-hd__logo{font-size:20px} }\n@media (max-width:700px){ .fs-hd__btn--home{display:none} .fs-hd__right{gap:8px} }\n@media (max-width:640px){\n  .fs-hd__in{gap:10px;padding:0 14px}\n  .fs-search-slot{flex:0 0 40px;width:40px}\n  .fs-search-slot:empty::before{content:\"\";padding:0;width:40px;background-position:center}\n  .fs-hd__nav{margin-left:auto}\n  .fs-hd__right{margin-left:0}\n  .fs-hd__signup{width:78px}\n  .fs-hd__subscribe{min-width:80px;padding:0 8px;font-size:12px}\n}\n@media (max-width:560px){ .fs-hd__subscribe{display:none}  .fs-hd__logo{flex:1 1 auto;width:auto;min-width:0} }\n@media (max-width:470px){ .fs-hd__logo span{display:none} .fs-hd__logo{flex:0 0 32px;width:32px} }";
  CSS += "\n.fs-hd__login{gap:8px;display:inline-flex;align-items:center;justify-content:center}.fs-hd__login svg{flex:none}@media(max-width:640px){.fs-hd__login{width:82px}}";
  CSS += "\n.fs-hd .fs-search-slot{width:260px}\n@media(max-width:1190px){.fs-hd .fs-search-slot{width:210px}}\n@media(max-width:640px){.fs-hd .fs-search-slot{width:40px}}";
  var HTML = "<div class=\"fs-hd__in\"><a class=\"fs-hd__logo\" href=\"index.html\" aria-label=\"Football Stories home\"><img src=\"legal-logo.png\" alt=\"Football Stories logo\"><span>FOOTBALL STORIES</span></a><div class=\"fs-search-slot\"></div><nav class=\"fs-hd__nav\" aria-label=\"Main\"><a class=\"fs-hd__link\" href=\"index.html#categories\">Videos</a><a class=\"fs-hd__link\" href=\"news.html\">News</a><a class=\"fs-hd__link\" href=\"index.html#about\">About</a><a class=\"fs-hd__link\" href=\"index.html#latest\">Latest</a></nav><div class=\"fs-hd__right\"><a class=\"fs-hd__btn fs-hd__btn--follow fs-following-link\" href=\"following.html\" aria-label=\"Following\" title=\"Following\"><svg width=\"16\" height=\"16\" viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z\"/></svg><span class=\"fs-hd__lbl\">Following</span><b class=\"fs-following-count\" hidden></b></a><a class=\"fs-hd__subscribe\" href=\"index.html#subscribe\">Subscribe</a><a class=\"fs-hd__signup fs-hd__login\" href=\"login.html\" aria-label=\"Log in\"><svg width=\"17\" height=\"17\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.9\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><circle cx=\"12\" cy=\"8\" r=\"4\"/><path d=\"M4 21v-2a8 8 0 0 1 16 0v2\"/></svg><span>Login</span></a><button id=\"themeToggle\" class=\"theme-toggle\" type=\"button\" aria-label=\"Toggle light and dark mode\" title=\"Toggle light/dark mode\"><svg class=\"ti ti-sun\" width=\"16\" height=\"16\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"12\" cy=\"12\" r=\"4\"/><path d=\"M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41\"/></svg><svg class=\"ti ti-moon\" width=\"16\" height=\"16\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z\"/></svg></button></div></div>";
  var path = (location.pathname.split('/').pop() || 'index.html').toLowerCase();
  if (path === 'following.html') HTML = HTML.replace('class="fs-hd__btn fs-hd__btn--follow fs-following-link"', 'class="fs-hd__btn fs-hd__btn--follow fs-following-link" aria-current="page"');
  /* Shared mobile application navigation. The desktop header remains untouched. */
  var mobileTabs = [
    {name:'Home', href:'index.html', icon:'<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>'},
    {name:'Matches', href:'matches.html', icon:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4M17 3v4M3 10h18"/>'},
    {name:'Videos', href:'videos.html', icon:'<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m10 9 5 3-5 3z"/>'},
    {name:'News', href:'news.html', icon:'<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M7 8h10M7 12h10M7 16h5"/>'}
  ];

  // Installed app: editorial pages get a compact, non-sticky page title.
  // Keep the full global header on Home, Matches and detail/account pages.
  var compactPages = {
    'news.html': {title:'News', icon:mobileTabs[3].icon, cls:'news'},
    'videos.html': {title:'Videos', icon:mobileTabs[2].icon, cls:'videos'},
    'following.html': {title:'Following', icon:'<path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78L12 21.23l8.84-8.84a5.5 5.5 0 0 0 0-7.78z"/>', cls:'following'},
    'clubs.html': {title:'Clubs', icon:'<path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11z"/>', cls:'clubs'},
    'standings.html': {title:'Leagues', icon:'<path d="M8 3h8v6a4 4 0 0 1-8 0zM8 5H4v2a4 4 0 0 0 4 4m8-6h4v2a4 4 0 0 1-4 4M12 13v5m-4 3h8m-6-3h4"/>', cls:'leagues'}
  };
  var isInstalled = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  // Browser custom tabs and fullscreen browsing are not proof of installation.
  var compact = isInstalled && compactPages[path];
  if(!isInstalled){
    var installHref='/download.html';
    var androidIcon='<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M5 11a7 7 0 0 1 14 0v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2z"/><path d="m7 6-2-3m12 3 2-3" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><circle cx="9" cy="10" r="1" fill="var(--panel,#fff)"/><circle cx="15" cy="10" r="1" fill="var(--panel,#fff)"/></svg>';
    var appleIcon='<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M16 3c0 2-1.5 4-4 4 0-2 1.5-4 4-4zm4 14c-1 3-3 5-4.5 5-1 0-2-1-3.5-1s-2.5 1-4 1C5 22 2 16 3 12c1-4 4-5 7-3 1 .6 2 .6 3 0 3-2 6-1 7 2-3 2-3 4 0 6z"/></svg>';
    var installLink='<div class="fs-install-platforms" aria-label="Install application"><a class="fs-install-link" data-platform="android" href="'+installHref+'?platform=android" title="Install on Android or computer" aria-label="Install on Android or computer">'+androidIcon+'</a><a class="fs-install-link" data-platform="apple" href="'+installHref+'?platform=apple" title="Install on Apple devices" aria-label="Install on Apple devices">'+appleIcon+'</a></div>';
    var mobileInstall='<a class="fs-install-mobile" href="'+installHref+'" aria-label="Download Football Stories" title="Download Football Stories"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/></svg></a>';
    HTML=HTML.replace('<button id="themeToggle"',mobileInstall+ '<button id="themeToggle"').replace('</button></div></div>','</button>'+installLink+'</div></div>');
    CSS+=`
      .fs-install-platforms{display:flex;align-items:center;gap:6px;border-left:1px solid var(--line);padding-left:9px;flex:none}
      .fs-install-link{display:grid;place-items:center;width:32px;height:32px;border-radius:50%;background:var(--panel-2,#17151c);color:var(--white,#fff);text-decoration:none}
      .fs-install-link[data-platform="android"]{color:#16864b}
      .fs-install-link:hover{box-shadow:0 0 0 1px var(--purple-bright,#8735ee)}
      .fs-install-platforms[hidden]{display:none}
      .fs-install-mobile{display:none}
      @media(max-width:640px){
        .fs-hd .fs-install-platforms{display:none!important}
        .fs-hd .fs-install-mobile{display:grid!important;place-items:center;flex:none;width:40px;height:40px;border:1px solid var(--line);border-radius:10px;background:var(--panel,#fff);color:var(--purple-bright,#8735ee);text-decoration:none}
        .fs-hd .fs-hd__right{gap:6px;margin-left:0}
        .fs-hd .fs-hd__login{width:62px}
      }
      @media(max-width:360px){.fs-hd .fs-install-mobile{width:34px;height:36px}.fs-hd .fs-hd__right{gap:4px}}

      @media(max-width:640px){.fs-install-platforms{gap:4px;padding-left:5px}.fs-install-link{width:29px;height:29px}.fs-hd__in{gap:6px;padding:0 8px}.fs-hd__right{gap:5px}.fs-hd__login{width:62px}.fs-hd__login svg{display:none}}
      @media(max-width:360px){.fs-install-link{width:26px;height:26px}.fs-install-platforms{padding-left:3px;gap:3px}}
      @media(max-width:640px){
        .fs-hd .fs-hd__in{padding:0 8px!important;gap:5px!important;justify-content:space-between!important}
        .fs-hd .fs-hd__right{gap:5px!important;flex:0 0 auto!important;margin-left:0!important}
        .fs-hd .fs-hd__logo{flex:0 0 32px!important;width:32px!important;min-width:0!important}
        .fs-hd .fs-hd__logo span,.fs-hd .fs-hd__nav,.fs-hd .fs-hd__subscribe{display:none!important}
        .fs-hd .fs-search-slot{flex:0 0 36px!important;width:36px!important}
        .fs-hd .fs-install-mobile{display:inline-flex!important;align-items:center;justify-content:center;width:38px!important;height:40px!important;flex:0 0 38px!important;position:relative;visibility:visible!important;opacity:1!important;background:rgba(135,53,238,.10);border-color:rgba(135,53,238,.28)}
        .fs-hd .fs-hd__login{width:auto!important;min-width:48px!important;padding:0 8px!important}
      }
      @media(max-width:360px){.fs-hd .fs-hd__in{gap:3px!important;padding:0 5px!important}.fs-hd .fs-hd__right{gap:3px!important}}
      .fs-install-dialog{width:min(400px,calc(100vw - 32px));max-width:calc(100vw - 32px);box-sizing:border-box;margin:auto;padding:22px;border:1px solid var(--line,#777);border-radius:16px;background:var(--panel,#121116);color:var(--white,#fff);font:500 14px/1.6 Inter,system-ui,sans-serif}
      .fs-install-dialog::backdrop{background:rgba(0,0,0,.55)}.fs-install-dialog h2{font:750 20px Inter,system-ui,sans-serif;margin:0 0 12px}.fs-install-dialog p{margin:0 0 16px}.fs-install-dialog button{padding:10px 20px;border:0;border-radius:9px;background:#8735ee;color:#fff;font:700 14px Inter,system-ui,sans-serif;cursor:pointer}
    `;

  }


  if(compact){
    document.documentElement.classList.add('fs-app-compact','fs-app-'+compact.cls);
    fixed=false;
    var titleMarkup='<div class="fs-app-title"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+compact.icon+'</svg><span>'+compact.title+'</span></div>';
    // Preserve existing global controls and authentication hooks, but move them out
    // of the content-first pages. They remain visible on Home and Matches.
    HTML=HTML.replace('<div class="fs-search-slot"></div>',titleMarkup+'<div class="fs-search-slot"></div>');
    CSS += `
      html.fs-app-compact .fs-hd{position:relative!important;top:auto!important;height:58px!important;background:var(--panel,#121116);backdrop-filter:none;-webkit-backdrop-filter:none}
      html.fs-app-compact .fs-hd__in{height:57px!important;padding:0 16px;gap:12px;justify-content:flex-start}
      html.fs-app-compact .fs-hd__logo,html.fs-app-compact .fs-search-slot,html.fs-app-compact .fs-hd__nav,html.fs-app-compact .fs-hd__right{display:none!important}
      html.fs-app-compact .fs-app-title{display:flex;align-items:center;gap:10px;color:var(--white,#F4F3F6);font:750 23px/1.2 Inter,system-ui,sans-serif}
      html.fs-app-compact .fs-app-title svg{width:24px;height:24px;color:var(--purple-bright,#A868FF);flex:none}
      html.fs-app-compact .news-hero,html.fs-app-clubs .cl-hero{display:none!important}
      html.fs-app-news .news-list,html.fs-app-videos .vid-list{padding-top:16px}
      html.fs-app-following .fl-head{padding:0}
      html.fs-app-following .fl-title,html.fs-app-following .fl-sub{display:none}
      html.fs-app-following main>.wrap{padding-top:16px}
      html.fs-app-following .fl-tabs{margin-top:0}
      html.fs-app-leagues body.match-page-body{padding-top:0!important}
      html.fs-app-clubs body{padding-top:0!important}
    `;
  }

  var page = path;
  var current = page === 'matches.html' ? 'Matches' : page === 'videos.html' ? 'Videos' : page === 'news.html' ? 'News' : page === 'index.html' ? 'Home' : '';
  var mobileNav = '<nav class="fs-mobile-nav" aria-label="Primary mobile navigation">' + mobileTabs.map(function(t){
    return '<a href="' + t.href + '" class="fs-mobile-nav__tab' + (current === t.name ? ' is-active' : '') + '"' + (current === t.name ? ' aria-current="page"' : '') + '><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round">' + t.icon + '</svg><span>' + t.name + '</span></a>';
  }).join('') + '</nav>';
  var mobileCss = `
  @media(max-width:760px){
    body{padding-bottom:calc(76px + env(safe-area-inset-bottom, 0px))!important}
    .fs-mobile-nav{position:fixed;left:0;right:0;bottom:0;z-index:99990;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));padding:7px 8px calc(7px + env(safe-area-inset-bottom,0px));background:var(--panel,#fff);border-top:1px solid var(--line,#e4e4e8);box-shadow:0 -3px 14px rgba(0,0,0,.07)}
    .fs-mobile-nav__tab{min-width:0;min-height:51px;display:flex;flex-direction:column;gap:3px;align-items:center;justify-content:center;color:var(--muted,#75717e);text-decoration:none!important;border-radius:10px;font:600 11px/1.2 Inter,system-ui,sans-serif}
    .fs-mobile-nav__tab svg{width:21px;height:21px;flex-shrink:0}
    .fs-mobile-nav__tab.is-active{color:#8735ee;background:rgba(135,53,238,.09)}
    .fs-mobile-nav__tab:focus-visible{outline:2px solid #8735ee;outline-offset:-2px}
    html{scroll-padding-bottom:90px}
  }
  @media(min-width:761px){.fs-mobile-nav{display:none!important}}
  @media(prefers-reduced-motion:reduce){.fs-mobile-nav__tab{transition:none}}
  `;

  if(isInstalled){
    document.documentElement.classList.add('fs-installed-app');
    mobileCss += `
      @media(min-width:761px){
        html.fs-installed-app body{padding-bottom:calc(76px + env(safe-area-inset-bottom,0px))!important}
        html.fs-installed-app .fs-mobile-nav{position:fixed;left:0;right:0;bottom:0;z-index:99990;display:grid!important;grid-template-columns:repeat(4,minmax(0,1fr));padding:7px max(8px,env(safe-area-inset-right,0px)) calc(7px + env(safe-area-inset-bottom,0px)) max(8px,env(safe-area-inset-left,0px));background:var(--panel,#fff);border-top:1px solid var(--line,#e4e4e8);box-shadow:0 -3px 14px rgba(0,0,0,.07)}
        html.fs-installed-app .fs-mobile-nav__tab{min-width:0;min-height:51px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;color:var(--muted,#75717e);text-decoration:none!important;border-radius:10px;font:600 11px/1.2 Inter,system-ui,sans-serif;touch-action:manipulation;-webkit-tap-highlight-color:transparent}
        html.fs-installed-app .fs-mobile-nav__tab svg{width:22px;height:22px;flex-shrink:0}
        html.fs-installed-app .fs-mobile-nav__tab.is-active{color:#8735ee;background:rgba(135,53,238,.09)}
        html.fs-installed-app:not([data-theme="light"]) .fs-mobile-nav__tab.is-active{color:#b990ff;background:rgba(168,104,255,.14)}
        html.fs-installed-app .fs-mobile-nav__tab:focus-visible{outline:2px solid #8735ee;outline-offset:-2px}
        html.fs-installed-app{scroll-padding-bottom:90px}
      }
      @media(max-width:760px){
        html.fs-installed-app .fs-mobile-nav{padding-left:max(8px,env(safe-area-inset-left,0px));padding-right:max(8px,env(safe-area-inset-right,0px))}
        html.fs-installed-app .fs-mobile-nav__tab{touch-action:manipulation;min-height:51px}
        html.fs-installed-app .fs-mobile-nav__tab{-webkit-tap-highlight-color:transparent}
        html.fs-installed-app .fs-mobile-nav__tab:focus:not(:focus-visible){outline:none}
        html.fs-installed-app .fs-mobile-nav__tab:active{background:rgba(135,53,238,.09)}
        html.fs-installed-app:not([data-theme="light"]) .fs-mobile-nav__tab:active{background:rgba(168,104,255,.14)}

        html.fs-installed-app .fs-mobile-nav__tab svg{width:22px;height:22px}
        html.fs-installed-app:not([data-theme="light"]) .fs-mobile-nav__tab.is-active{color:#b990ff;background:rgba(168,104,255,.14)}
        html.fs-installed-app.fs-app-compact .fs-hd__in{padding-left:max(16px,env(safe-area-inset-left,0px));padding-right:max(16px,env(safe-area-inset-right,0px))}
        html.fs-installed-app.fs-app-news .news-list>.wrap,html.fs-installed-app.fs-app-videos .vid-list>.wrap,html.fs-installed-app.fs-app-following main>.wrap{padding-left:16px;padding-right:16px}
        html.fs-installed-app .app-news-search,html.fs-installed-app .app-video-search{box-sizing:border-box;min-height:48px;padding:8px 12px;gap:10px}
        html.fs-installed-app .app-news-search input,html.fs-installed-app .app-video-search input{flex:1;min-height:30px}
        html.fs-installed-app .app-news-search button,html.fs-installed-app .app-video-search button{min-width:32px;min-height:32px;font-size:20px;line-height:1}
        html.fs-installed-app .app-news-browse,html.fs-installed-app .vt-toggle{min-height:44px;box-sizing:border-box;border:1px solid var(--line);border-radius:22px;padding:10px 14px;gap:8px;font:600 13px/1.3 Inter,system-ui,sans-serif;touch-action:manipulation}
        html.fs-installed-app .app-news-browse[aria-expanded="true"],html.fs-installed-app .vt-toggle[aria-expanded="true"]{border-color:var(--purple-bright)}
        html.fs-installed-app .news-filter,html.fs-installed-app .vt-chip,html.fs-installed-app .fl-tab,html.fs-installed-app .app-standings-modes button{min-height:40px;touch-action:manipulation}
        html.fs-installed-app.fs-app-news .news-count{margin:0 0 12px}
        html.fs-installed-app.fs-app-videos .vt-bar{gap:8px 12px;scroll-margin-top:12px}
        html.fs-installed-app.fs-app-videos .vgrid{gap:16px;margin-top:16px}
        html.fs-installed-app.fs-app-news #grid{gap:16px;margin-top:16px}
        html.fs-installed-app.fs-app-news .news-list,html.fs-installed-app.fs-app-videos .vid-list{padding-bottom:24px}
        html.fs-installed-app.fs-app-compact .page-foot{display:none}
        html.fs-installed-app .app-standings-modes button:focus-visible,html.fs-installed-app .app-news-search button:focus-visible,html.fs-installed-app .app-video-search button:focus-visible{outline:2px solid var(--purple-bright);outline-offset:2px}
      }
    `;
  }

  document.write('<style id="fs-hd-css">' + CSS + '</style><style id="fs-mobile-nav-css">' + mobileCss + '</style>' +
    '<div class="fs-hd' + (fixed ? ' fs-hd--fixed' : '') + '" role="banner">' + HTML + '</div>' + mobileNav);

})();

/* ==========================================================
   Red "video play" button, applied to every page automatically.
   Covers .play-btn (big), .mini-play (cards), .vplay (news), .yt-play (clubs).
   To change the red or the sizes, edit the colors / numbers in the text below.
   ========================================================== */
(function () {
  if (document.getElementById('fs-play-css')) return;
  var s = document.createElement('style');
  s.id = 'fs-play-css';
  s.textContent = ":root{ --play-red-1:#ff3b30; --play-red-2:#d70f0f; --play-glow:rgba(255,40,30,.45); } .play-btn, .mini-play, .vplay, .yt-play{ border-radius:14px !important; background:linear-gradient(180deg,var(--play-red-1) 0%,var(--play-red-2) 100%) !important; border:0 !important; box-shadow:0 6px 18px var(--play-glow), inset 0 1px 0 rgba(255,255,255,.28) !important; backdrop-filter:none !important; -webkit-backdrop-filter:none !important; display:flex; align-items:center; justify-content:center; transition:transform .22s ease, box-shadow .22s ease, filter .22s ease !important; } .play-btn svg, .mini-play svg, .vplay svg, .yt-play svg{ fill:#fff; margin-left:2px !important; filter:drop-shadow(0 1px 2px rgba(0,0,0,.25)); } .play-btn{ width:86px !important; height:60px !important; border-radius:18px !important; } .play-btn svg{ width:28px !important; height:28px !important; margin-left:3px !important; } .mini-play{ width:54px !important; height:38px !important; } .mini-play svg{ width:18px !important; height:18px !important; } .vplay{ width:48px !important; height:34px !important; border-radius:12px !important; } .vplay svg{ width:16px !important; height:16px !important; } .yt-play{ width:52px !important; height:36px !important; } .yt-play svg{ width:18px !important; height:18px !important; } .play-btn:hover, .video-card:hover .mini-play, .vcard:hover .vplay, .nx-card:hover .vplay, .club-video-card:hover .yt-play, .featured:hover .play-btn{ background:linear-gradient(180deg,#ff5247 0%,#e81212 100%) !important; box-shadow:0 8px 24px rgba(255,40,30,.6), inset 0 1px 0 rgba(255,255,255,.35) !important; filter:brightness(1.05); } .play-btn:hover, .video-card:hover .mini-play, .vcard:hover .vplay, .nx-card:hover .vplay{ transform:scale(1.1) !important; } .club-video-card:hover .yt-play{ transform:translate(-50%,-50%) scale(1.1) !important; } @media (max-width:600px){ .play-btn{ width:68px !important; height:48px !important; border-radius:14px !important; } .play-btn svg{ width:22px !important; height:22px !important; } }";
  (document.head || document.documentElement).appendChild(s);
})();

/* Shared session verification: only concurrent reads are shared, never cached identity. */
(function () {
  if (window.FS96Session) return;
  var pending = null, epoch = 0;
  function invalidate() { epoch++; pending = null; }
  document.addEventListener('fs96:account-deleted', invalidate);
  window.FS96Session = {
    invalidate: invalidate,
    read: function () {
      if (pending) return pending;
      var requestEpoch = epoch;
      var request = fetch('/api/scores?action=me', { credentials: 'same-origin', cache: 'no-store' })
        .then(function (r) {
          if (r.status === 401) return { user: null };
          if (!r.ok) throw Error('Session unavailable');
          return r.json();
        }).then(function (j) {
          if (epoch !== requestEpoch) throw Error('Session changed');
          if (!j || !Object.prototype.hasOwnProperty.call(j, 'user') ||
              (j.user !== null && (!j.user || typeof j.user.email !== 'string' || !j.user.email))) {
            throw Error('Invalid session response');
          }
          return j;
        });
      pending = request;
      function settle() { if (pending === request) pending = null; }
      request.then(settle, settle);
      return request;
    }
  };
})();

/* ==========================================================
   Logged-in state: a round avatar replaces the "Login" button and opens
   an account menu (My account, Favorites, Preferences, Log out).
   Shows the member's photo if they have one, otherwise colored initials.
   Does nothing if nobody is logged in.
   ========================================================== */
(function () {
  var HINT = 'fs96_user_hint';
  // Remove legacy cached profile details; only a verified session can render an avatar.
  try { localStorage.removeItem(HINT); } catch (e) {}
  var PAL = [['#8A3FFC', '#5B21B6'], ['#FF7A1A', '#C2410C'], ['#2563EB', '#1E3A8A'], ['#0E9F8E', '#065F46'], ['#DB2777', '#9D174D'], ['#7C3AED', '#E8590C']];
  var ICON = {
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>',
    heart: '<path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>',
    sliders: '<path d="M4 6h8M18 6h2M4 12h2M12 12h8M4 18h10M20 18h0"/><circle cx="15" cy="6" r="2.2"/><circle cx="9" cy="12" r="2.2"/><circle cx="17" cy="18" r="2.2"/>',
    out: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="M16 17l5-5-5-5M21 12H9"/>'
  };
  var CSS = '.fsu-wrap{position:relative;display:inline-flex;flex:none}' +
    '.fsu-btn{width:42px;height:42px;border-radius:50%;padding:2px;border:0;cursor:pointer;background:linear-gradient(135deg,#8A3FFC,#FF7A1A);display:inline-flex;flex:none;transition:transform .2s ease,box-shadow .2s ease}' +
    '.fsu-btn:hover,.fsu-btn[aria-expanded="true"]{transform:scale(1.07);box-shadow:0 0 0 4px rgba(138,63,252,.25),0 6px 18px rgba(255,122,26,.25)}' +
    '.fsu-btn:focus-visible{outline:2px solid #A868FF;outline-offset:3px}' +
    '.fsu-av{width:100%;height:100%;border-radius:50%;display:grid;place-items:center;overflow:hidden;color:#fff;font:800 14px/1 Inter,Arial,sans-serif;letter-spacing:.03em;border:2px solid var(--black,#08070A);box-sizing:border-box}' +
    '.fsu-av img{width:100%;height:100%;object-fit:cover;display:block}' +
    '.fsu-menu{position:fixed;width:300px;max-width:calc(100vw - 24px);background:var(--panel,#121116);color:var(--white,#F4F3F6);border:1px solid var(--line,rgba(255,255,255,.12));border-radius:18px;box-shadow:0 22px 60px rgba(0,0,0,.45);z-index:100000;overflow:hidden;opacity:0;transform:translateY(-6px) scale(.98);transform-origin:top right;pointer-events:none;transition:opacity .16s ease,transform .16s ease;font-family:Inter,Arial,sans-serif}' +
    '.fsu-menu.open{opacity:1;transform:none;pointer-events:auto}' +
    '.fsu-top{padding:18px;display:flex;gap:14px;align-items:center;background:linear-gradient(135deg,rgba(138,63,252,.24),rgba(255,122,26,.12));border-bottom:1px solid var(--line,rgba(255,255,255,.12))}' +
    '.fsu-top .fsu-av{width:50px;height:50px;font-size:17px;flex:none;border:2px solid rgba(255,255,255,.25)}' +
    '.fsu-nm{font-weight:800;font-size:15px;line-height:1.25;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
    '.fsu-em{font-size:12px;color:var(--muted,#9A96A3);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;margin-top:2px}' +
    '.fsu-txt{min-width:0}' +
    '.fsu-list{padding:8px}' +
    '.fsu-item{display:flex;align-items:center;gap:12px;width:100%;padding:11px 12px;border-radius:11px;color:inherit;font:600 14px Inter,Arial,sans-serif;text-decoration:none;background:none;border:0;cursor:pointer;text-align:left;box-sizing:border-box}' +
    '.fsu-item:hover,.fsu-item:focus-visible{background:var(--panel-2,#17151C);outline:none}' +
    '.fsu-item svg{width:18px;height:18px;flex:none;stroke:currentColor;fill:none;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round;opacity:.85}' +
    '.fsu-sep{height:1px;background:var(--line,rgba(255,255,255,.12));margin:6px 8px}' +
    '.fsu-out{color:#ff6b6b}.fsu-out:hover,.fsu-out:focus-visible{background:rgba(255,80,80,.12)}';

  function pal(n) { var h = 0; for (var i = 0; i < n.length; i++) h = (h * 31 + n.charCodeAt(i)) >>> 0; return PAL[h % PAL.length]; }
  function ini(n) { var w = String(n || '?').trim().split(/\s+/); return ((w[0] || '?').charAt(0) + (w[1] ? w[1].charAt(0) : '')).toUpperCase(); }
  function safeImg(u) { return /^https:\/\//i.test(u || '') ? u : ''; }
  function svg(k) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + ICON[k] + '</svg>'; }

  function hexOk(c) { return /^#[0-9a-f]{6}$/i.test(c || ''); }
  function shade(hex, f) { var n = parseInt(hex.slice(1), 16); return 'rgb(' + Math.round((n >> 16) * f) + ',' + Math.round(((n >> 8) & 255) * f) + ',' + Math.round((n & 255) * f) + ')'; }
  function isLight(hex) { var n = parseInt(hex.slice(1), 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) > 175; }

  function fillAvatar(el, user) {
    el.textContent = '';
    if (hexOk(user.color)) {
      el.style.background = user.color;
      el.style.color = isLight(user.color) ? '#111' : '#fff';
    } else {
      var p = pal(String(user.email || user.name || '?'));
      el.style.background = p[0];
      el.style.color = '#fff';
    }
    var src = safeImg(user.avatar);
    if (src) {
      var img = document.createElement('img');
      img.alt = ''; img.referrerPolicy = 'no-referrer'; img.src = src;
      img.onerror = function () { img.remove(); el.textContent = ini(user.name); };
      el.appendChild(img);
    } else el.textContent = ini(user.name);
  }

  var state = { wrap: null, menu: null, login: null }, accountDeleted = false;

  function close() {
    if (!state.menu) return;
    state.menu.classList.remove('open');
    var b = state.wrap && state.wrap.firstChild; if (b) b.setAttribute('aria-expanded', 'false');
  }
  function place() {
    var b = state.wrap.firstChild.getBoundingClientRect();
    state.menu.style.top = (b.bottom + 10) + 'px';
    state.menu.style.right = Math.max(12, window.innerWidth - b.right) + 'px';
  }

  function build(user) {
    if (!document.getElementById('fsu-css')) {
      var st = document.createElement('style'); st.id = 'fsu-css'; st.textContent = CSS; document.head.appendChild(st);
    }
    var wrap = document.createElement('span'); wrap.className = 'fsu-wrap';
    var btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'fsu-btn'; btn.setAttribute('aria-haspopup', 'menu'); btn.setAttribute('aria-expanded', 'false');
    var av = document.createElement('span'); av.className = 'fsu-av'; btn.appendChild(av);
    wrap.appendChild(btn);

    var menu = document.createElement('div'); menu.className = 'fsu-menu'; menu.setAttribute('role', 'menu');
    menu.innerHTML =
      '<div class="fsu-top"><span class="fsu-av" data-big></span><div class="fsu-txt"><div class="fsu-nm"></div><div class="fsu-em"></div></div></div>' +
      '<div class="fsu-list">' +
      '<a class="fsu-item" role="menuitem" href="account.html#details">' + svg('user') + 'My account</a>' +
      '<a class="fsu-item" role="menuitem" href="account.html#favorites">' + svg('heart') + 'Favorites</a>' +
      '<a class="fsu-item" role="menuitem" href="account.html#preferences">' + svg('sliders') + 'Preferences</a>' +
      '<div class="fsu-sep"></div>' +
      '<button type="button" class="fsu-item fsu-out" role="menuitem">' + svg('out') + 'Log out</button>' +
      '</div>';
    document.body.appendChild(menu);

    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      var open = menu.classList.contains('open');
      if (open) return close();
      place(); menu.classList.add('open'); btn.setAttribute('aria-expanded', 'true');
    });
    document.addEventListener('click', function (e) { if (!menu.contains(e.target) && !wrap.contains(e.target)) close(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
    window.addEventListener('resize', function () { if (menu.classList.contains('open')) place(); });
    menu.querySelector('.fsu-out').addEventListener('click', function () {
      var out=this;if(out.disabled)return;out.disabled=true;
      fetch('/api/scores?action=logout', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: '{}' }).then(function(r){if(!r.ok)throw Error('Logout failed');return r.json();}).then(function(j){if(!j.ok)throw Error('Logout failed');window.FS96Session.invalidate();unrender();location.reload();}).catch(function(){out.disabled=false;window.alert('Could not log out. Check your connection and try again.');});
    });

    state.wrap = wrap; state.menu = menu;
    return { av: av };
  }

  function render(user) {
    if (accountDeleted) return;
    var login = document.querySelector('.fs-hd__login');
    if (!login) return;
    state.login = login;
    var parts;
    if (!state.wrap) {
      parts = build(user);
      login.parentNode.insertBefore(state.wrap, login);
      login.style.setProperty('display', 'none', 'important');
    } else parts = { av: state.wrap.querySelector('.fsu-av') };
    fillAvatar(parts.av, user);
    parts.av.parentNode.setAttribute('aria-label', 'Account menu for ' + user.name);
    fillAvatar(state.menu.querySelector('[data-big]'), user);
    state.menu.querySelector('.fsu-nm').textContent = user.name || 'My account';
    state.menu.querySelector('.fsu-em').textContent = user.email || '';
  }

  function unrender() {
    if (state.wrap) { state.wrap.remove(); state.menu.remove(); state.wrap = state.menu = null; }
    if (state.login) state.login.style.removeProperty('display');
  }

  document.addEventListener('fs96:account-deleted', function () {
    accountDeleted = true;
    try { localStorage.removeItem(HINT); } catch (e) {}
    unrender();
  });
  var checking = false, lastCheck = 0;
  function init(force) {
    if (accountDeleted || checking || (!force && Date.now() - lastCheck < 1000)) return;
    if (!document.querySelector('.fs-hd__login')) return;
    checking = true;
    lastCheck = Date.now();
    window.FS96Session.read()
      .then(function (j) {
        if(accountDeleted||!j||!Object.prototype.hasOwnProperty.call(j,'user'))return;
        if (j.user) render(j.user);
        else unrender();
      })
      .catch(function () { unrender(); })
      .finally(function () { checking = false; });
  }
  window.addEventListener('focus', function () { init(false); });
  window.addEventListener('pageshow', function (e) { if (e.persisted) init(true); });
  window.addEventListener('online', function () { init(true); });
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible') init(false);
    else close();
  });

  var tries = 0;
  (function wait() {
    if (document.querySelector('.fs-hd__login')) return init();
    if (++tries < 40) setTimeout(wait, 100);
  })();
})();


/* Installed PWA: detect newer production deployments without interrupting users. */
(function(){
  'use strict';
  if (!(matchMedia('(display-mode: standalone)').matches || navigator.standalone === true)) return;
  var baseline=null, lastCheck=0, busy=false, offered=null, dismissed=null, banner=null;
  var versionKey='fs-app-version', dismissKey='fs-app-dismissed-version';
  try{baseline=sessionStorage.getItem(versionKey);dismissed=sessionStorage.getItem(dismissKey);}catch(e){}
  function offer(version){
    if(dismissed===version || offered===version) return;
    if(banner) banner.remove();
    offered=version;
    var style=document.getElementById('fs-update-css');
    if(!style){
      style=document.createElement('style');style.id='fs-update-css';
      style.textContent=`
        .fs-update{position:fixed;z-index:99991;bottom:calc(82px + env(safe-area-inset-bottom,0px));left:50%;transform:translateX(-50%);width:calc(100% - 28px);max-width:400px;box-sizing:border-box;padding:16px;background:var(--panel,#121116);color:var(--white,#F4F3F6);border:1px solid var(--line,#777);border-radius:16px;box-shadow:0 8px 32px rgba(0,0,0,.24);font:500 14px/1.4 Inter,system-ui,sans-serif}
        .fs-update-head{display:flex;align-items:center;gap:12px}.fs-update-icon{display:grid;place-items:center;width:40px;height:40px;border-radius:12px;background:#8735ee;color:white;flex:none}.fs-update strong{font-size:16px}.fs-update p{margin:3px 0 0;color:var(--muted,#999);font-size:13px}
        .fs-update-actions{display:flex;gap:8px;margin-top:12px}.fs-update button{flex:1;min-height:44px;border:1px solid var(--line,#777);border-radius:10px;background:transparent;color:inherit;font:600 14px Inter,system-ui,sans-serif;cursor:pointer;-webkit-tap-highlight-color:transparent}.fs-update button[data-update]{background:#8735ee;color:white;border-color:#8735ee}.fs-update button:focus-visible{outline:2px solid #8735ee;outline-offset:2px}
      `;document.head.appendChild(style);
    }
    banner=document.createElement('aside');banner.className='fs-update';banner.setAttribute('aria-label','Application update');
    banner.innerHTML='<div class="fs-update-head"><span class="fs-update-icon"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 11a8 8 0 1 0-2 6M20 4v7h-7"/></svg></span><div role="status"><strong>Update available</strong><p>A new version of Football Stories is ready.</p></div></div><div class="fs-update-actions"><button type="button" data-later>Later</button><button type="button" data-update>Update now</button></div>';
    document.body.appendChild(banner);
    banner.querySelector('[data-later]').onclick=function(){dismissed=version;try{sessionStorage.setItem(dismissKey,version);}catch(e){}banner.remove();banner=null;};
    banner.querySelector('[data-update]').onclick=function(){
      if(!navigator.onLine){banner.querySelector('p').textContent='Connect to the internet to update.';return;}
      var updateButton=this;
      if(updateButton.disabled)return;
      updateButton.disabled=true;
      banner.querySelector('p').textContent='Updating Football Stories…';
      function reloadUpdated(){
        try{sessionStorage.removeItem(versionKey);sessionStorage.removeItem(dismissKey);}catch(e){}
        location.reload();
      }
      if('serviceWorker' in navigator){
        // A deployment may change sw.js or only the site files. If a new worker
        // is installing, allow it to take control before reloading. The bounded
        // timeout still permits network-first reloads if activation is delayed.
        var sw=navigator.serviceWorker,timer,finished=false;
        function finish(){
          if(finished)return;finished=true;clearTimeout(timer);
          sw.removeEventListener('controllerchange',finish);reloadUpdated();
        }
        sw.addEventListener('controllerchange',finish);
        timer=setTimeout(finish,5000);
        sw.getRegistration().then(function(reg){
          return reg?reg.update().then(function(updated){return updated||reg;}):null;
        }).then(function(reg){
          if(!reg||(!reg.installing&&!reg.waiting))finish();
        },finish);
      }else reloadUpdated();
    };
  }
  function check(){
    if(busy || !navigator.onLine || document.visibilityState==='hidden' || Date.now()-lastCheck<60000) return;
    busy=true;lastCheck=Date.now();
    fetch('/api/scores?action=app-version',{cache:'no-store',credentials:'same-origin'})
      .then(function(r){if(!r.ok)throw Error('Version unavailable');return r.json();})
      .then(function(d){if(!d.ok || typeof d.version!=='string' || !d.version)return;if(!baseline){baseline=d.version;try{sessionStorage.setItem(versionKey,baseline);}catch(e){}return;}if(d.version!==baseline)offer(d.version);})
      .catch(function(){/* Update check must never interrupt normal app use. */})
      .then(function(){busy=false;});
  }
  function start(){check();setInterval(check,600000);document.addEventListener('visibilitychange',check);window.addEventListener('online',function(){lastCheck=0;check();});}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();
