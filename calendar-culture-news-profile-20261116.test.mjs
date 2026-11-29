import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import vm from 'node:vm';
const get=p=>readFileSync(new URL('./'+p,import.meta.url),'utf8');
const pop=get('pop-culture-calendar-20261114.js');
const pages=get('module-pages.js');
const css=get('calendar-editorial-20261116.css');
const profileCss=get('profile-stats-row-20261116.css');
const recovery=get('studio-recovery.js');
const shells=['index.html','studio/index.html','404.html','live-studio-shell.html'];

test('Writer of Pop Culture metadata supplies dated pop culture history',async()=>{
 const spaceJam={date:'2026-11-15T01:00:00',URL:'https://writerofpop.com/2026/11/15/this-day-in-pop-culture-for-november-15/',title:{rendered:'Pop Culture Flashback: &#8216;Space Jam&#8217; Turns 30 (Nov. 15)'},excerpt:{rendered:'<p>2026 marks the 30th anniversary of the film &#8220;Space Jam&#8221; starring Michael Jordan and Bugs Bunny.</p>\n'},featured_image:'https://writerofpop.com/wp-content/uploads/2020/11/Space-Jam.jpg'};
 const january20={date:'2020-01-20T15:30:00-08:00',URL:'https://writerofpop.com/2020/01/20/this-day-in-pop-culture-for-january-20/',title:'This Day in Pop Culture for January 20',excerpt:'<p>On this day in pop culture history, the first Martin Luther King Jr. Day was celebrated.</p>',featured_image:''};
 const requests=[];
 const scope={window:{},URL,URLSearchParams,AbortController,setTimeout,clearTimeout,Date,console,
  fetch:async url=>{
   requests.push(String(url));
   const data=String(url).includes('after=2026-11-15')?{posts:[spaceJam]}:
    String(url).includes('slug:this-day-in-pop-culture-for-january-20')?january20:{posts:[]};
   return {ok:true,json:async()=>data};
  }};
 vm.runInNewContext(pop,scope,{timeout:1500});
 const calendar=scope.window.BigLWAPopCultureCalendar;
 assert.equal(calendar.onDay('2026-11-15').length,0,'Live records appear only after metadata loads');
 assert.equal(calendar.onDay('2026-11-16').length,0);
 assert.equal(calendar.onDay('2026-01-20').length,6,'Reviewed fallback remains before loading');
 await calendar.load('2026-11-15');
 const rows=calendar.onDay('2026-11-15');
 assert.equal(rows.length,1);
 assert.equal(calendar.state('2026-11-15'),'ready');
 assert.equal(rows[0].title,'‘Space Jam’ Turns 30 (Nov. 15)');
 assert.match(rows[0].description,/30th anniversary/);
 assert.equal(rows[0].source,'Writer of Pop Culture');
 assert.match(rows[0].url,/^https:\/\/writerofpop\.com\/2026\/11\/15\//);
 assert.equal(rows[0].image,'https://writerofpop.com/wp-content/uploads/2020/11/Space-Jam.jpg');
 assert(rows[0].pop&&rows[0].readOnly&&rows[0].writerOfPop);
 assert(rows[0].description.length<220);
 await calendar.load('2026-01-20');
 const january=calendar.onDay('2026-01-20');
 assert.equal(january.length,1,'Live Writer of Pop metadata replaces the curated fallback');
 assert.match(january[0].title,/January 20/);
 assert(requests.some(url=>url.includes('public-api.wordpress.com/rest/v1.1/sites/writerofpop.com/posts/')));
 assert(!/localStorage|sessionStorage/.test(pop));
 assert.match(pop,/fetch\(/);
});

test('calendar Events show dated cultural history separately from future/current news',()=>{
 for(const pattern of [
  /const historyRows=readOnlyRows.filter\(e=>e.pop\)/,
  /class="calendar-pop-history-shelf"/,
  /class="calendar-news-shelf"/,
  /data-calendar-pop-history="1"/,
  /Read original article/,
  /Associated Press/,
  /Reuters/,
  /Al Jazeera/,
  /calendarAgendaRows\(readOnlyRows\)/,
  /not a claim of political neutrality or a live news feed/
 ])assert.match(pages,pattern);
 assert.match(pages,/window.BigLWAPopCultureCalendar\?\.onDay\(key\)/);
 assert.match(pages,/Metadata pulled from Writer of Pop Culture/);
 assert.match(pages,/data-calendar-reader="1"/);
 assert.match(pages,/biglwaCalendarLayoutV1/);
 assert.match(pages,/api\.load\(key\)/);
 assert(!/unCalendarStatus|UN days &amp; weeks|Auto-updated daily|Lunar dates require checking/.test(pages));
 assert(!/\bfetch\(\s*['"]https:\/\/www\.aljazeera\.com/.test(pages),'No browser-side RSS scraping or cross-origin assumptions');
});

test('Crush Day headings use exact Politic Stars and Stripes font but body remains readable',()=>{
 const politc=get('politc-orbit-tight-20261016.css');
 assert.match(politc,/font-family:"Stars and Stripes"/);
 assert.match(css,/StarsAndStripes-A4XM\.ttf/);
 assert.match(css,/\.calendar-crushes>h2/);
 assert.match(css,/\.calendar-crushes \.politc-panel h3/);
 assert.match(css,/\.calendar-crush-chip/);
 assert.match(css,/\.calendar-crush-agenda strong/);
 assert.match(css,/font-display:swap/);
 assert(existsSync(new URL('./stars-and-stripes-font/StarsAndStripes-A4XM.ttf',import.meta.url)));
});

test('both two-week calendar previews expose the MCM, TCT and WCW day colors',()=>{
  for(const pattern of [
   /function calendarCrushOnDay\(key\)/,
   /data-calendar-crush=/,
   /class="calendar-crush-chip"/,
   /\.calendar-mini-grid span\[data-calendar-crush\]/,
   /--crush-dark-tint:#5a3045/
  ])assert.match(pages,pattern,'module preview keeps '+pattern);
  for(const pattern of [
   /const crushByDay = \{/,
   /1:\{id:'mcm',short:'MCM',title:'Man Crush Monday'\}/,
   /2:\{id:'tct',short:'TCT',title:'Tea Crush Tuesday'\}/,
   /3:\{id:'wcw',short:'WCW',title:'Woman Crush Wednesday'\}/,
   /data-calendar-crush=/,
   /class="calendar-crush-chip"/,
   /--crush-dark-tint:#5a3045/
  ])assert.match(recovery,pattern,'recovery preview keeps '+pattern);
});

test('profile statistics share the biography line, with highlights beneath',()=>{
 const layout=get('profile-stats-row-20261116.js');
 const highlight=get('profile-social-showcase.js');
 assert.match(layout,/let left=line\.querySelector\(':scope > \.biglwa-profile-bio-roles'\)/);
 assert.match(layout,/left\.prepend\(bio\)/);
 assert.match(layout,/biglwa-profile-scoreboard/);
 assert.match(layout,/board\.append\(stats\)/);
 assert.match(layout,/line\.after\(highlights\)/);
 assert.match(profileCss,/grid-template-columns:minmax\(0,1fr\) auto/);
 assert.match(profileCss,/justify-content:flex-end!important/);
 assert.match(highlight,/stats\.closest\('.biglwa-profile-role-statline'\)/);
 assert(!/setDoc|localStorage|sessionStorage/.test(layout));
});

test('all Studio shells bust cached culture, editorial CSS, previews and profile assets',()=>{
 for(const path of shells){
  const html=get(path);
  assert.match(html,/calendar-editorial-20261116\.css\?v=20261116-stars-history-news-v1/,path);
  assert.match(html,/pop-culture-calendar-20261114\.js\?v=20261116-sourced-history-v2/,path);
  assert.match(html,/profile-stats-row-20261116\.css\?v=20261116-roles-stats-row-v2&scoreboard=20261118-1/,path);
  assert.match(html,/module-pages\.js\?v=[^"']+&calendar=20261116-events-news&crushpreview=20261118-1/,path);
  assert.match(html,/writerpop=20261128-1/,path);
  assert.match(html,/dayreader=20261128-1/,path);
  assert.match(html,/studio-recovery\.js\?v=[^"']+&crush=20261118-1/,path);
 }
});


test('Weekly Crushes live inside the left calendar board after each draw',()=>{
 assert.match(pages,/body\.replaceChildren\(calendarContent\);\s*renderCalendarCrushes\(crushSection\)/);
 assert.match(pages,/calendarContent\.querySelector\('\.calendar-board'\)\.append\(crushSection\)/);
 assert.doesNotMatch(pages,/body\.replaceChildren\(calendarContent,crushSection\)/);
 assert.match(pages,/\.calendar-board \.calendar-crush-grid\{grid-template-columns:repeat\(auto-fit,minmax\(min\(100%,210px\),1fr\)\)/);
 for(const path of shells)assert.match(get(path),/module-pages\.js\?[^"']+&crushlayout=20261126-1/,path);
});
