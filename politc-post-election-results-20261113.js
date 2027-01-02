/* BIG LWA Politic · post-election studio, public election results & county geography.
   No voter rolls, addresses, personal vote records or guessed party/precinct maps. */
(()=>{'use strict';
const ELECTION_END=new Date('2026-11-04T00:00:00-08:00').getTime();
const OFFICIAL_LA='https://results.lavote.gov/electionresults/json?electionid=4348';
const OFFICIAL_CA='https://electionresults.sos.ca.gov/returns/governor';
const OFFICIAL_MAP='https://electionresults.sos.ca.gov/maps/';
const BOUNDARIES='https://raw.githubusercontent.com/plotly/datasets/master/geojson-counties-fips.json';
// Sourced, name-verified politician portraits. Never guess a portrait from
// an unrelated name or a candidate's party. Additional people require
// review of their Commons file identity and reuse/license details.
const PORTRAITS=Object.freeze({
'XAVIER BECERRA':Object.freeze({
file:'HHS Xavier Becerra.jpg',
credit:'U.S. Department of Health and Human Services · public domain'
}),
'STEVE HILTON':Object.freeze({
file:'Steve Hilton Madera 2026.jpg',
credit:'TaurusEmerald · CC BY-SA 4.0'
})
});
const portraitInfo=name=>PORTRAITS[String(name||'').trim().replace(/\s+/g,' ').toUpperCase()]||null;
// A clearly dated copy of published LA County returns for fallback ONLY.
// Never describe these as current, certified, or statewide.
const SNAPSHOT={Timestamp:'2026-11-10T17:01:24.383',Election:{
ContestGroups:[
{Name:'Governor',Contests:[{Title:'GOVERNOR',Type:'Candidate',
AdditionalText:'LA County source snapshot, published November 10, 2026; NOT current or certified',
Candidates:[{Name:'XAVIER BECERRA',Party:'Democratic',Votes:2257836},
{Name:'STEVE HILTON',Party:'Republican',Votes:823543}]}]}
]}};
const tag=(name,className,txt)=>{
const el=document.createElement(name);
if(className)el.className=className;
if(txt!==undefined)el.textContent=String(txt);
return el;
};
const portrait=(name)=>{
const value=String(name||'').trim();
const frame=tag('span','politc-candidate-portrait');
const initials=value.split(/\s+/).filter(Boolean).slice(0,2).map(x=>x[0]).join('').toUpperCase()||'?';
const fallback=()=>tag('span','politc-candidate-portrait-fallback',initials);
const info=portraitInfo(value);
if(!info){frame.append(fallback());return frame;}
const photo=tag('img','politc-candidate-portrait-img');
photo.alt='Photograph of '+value;photo.loading='lazy';photo.decoding='async';
photo.referrerPolicy='no-referrer';
const file=encodeURIComponent(info.file.replace(/ /g,'_'));
photo.src='https://commons.wikimedia.org/wiki/Special:FilePath/'+file+'?width=240';
photo.addEventListener('error',()=>{
if(photo.isConnected)photo.replaceWith(fallback());
},{once:true});
frame.append(photo);
const credit=tag('a','politc-candidate-portrait-credit','Photo source');
credit.href='https://commons.wikimedia.org/wiki/File:'+file;
credit.title='Image: '+info.credit+' · Wikimedia Commons';
credit.setAttribute('aria-label','View photo source and license for '+value);
credit.target='_blank';credit.rel='noopener noreferrer';
frame.append(credit);
return frame;
};
const hydrateNominees=body=>{
const area=body.querySelector('#politcNominees');
if(!area)return;
const hydrate=()=>{
area.querySelectorAll('.politc-person').forEach(card=>{
if(card.querySelector('.politc-candidate-portrait'))return;
const name=card.querySelector('strong')?.textContent?.trim();
if(!name)return;
const image=portrait(name);
const old=card.firstElementChild;
if(old&&old!==card.querySelector('strong'))old.replaceWith(image);
else card.prepend(image);
});
};
hydrate();
if(typeof MutationObserver==='function'){
const observer=new MutationObserver(hydrate);
observer.observe(area,{childList:true});
}
};
const link=(url,label)=>{
const a=tag('a','politc-results-source',label+' ↗');a.href=url;a.target='_blank';
a.rel='noopener noreferrer';return a;
};
const stamp=iso=>{
try{const value=new Date(iso);if(!Number.isFinite(value.getTime()))return 'Time unavailable';
return new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit',timeZone:'America/Los_Angeles',timeZoneName:'short'}).format(value);
}catch{return 'Time unavailable';}
};
const fetchJSON=async(url,ms=10500)=>{
const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),ms);
try{
const res=await fetch(url,{signal:controller.signal,cache:'no-store',headers:{Accept:'application/json'}});
if(!res.ok)throw Error('HTTP '+res.status);
return await res.json();
}finally{clearTimeout(timer);}
};
const sourceContests=data=>{
const groups=data?.Election?.ContestGroups||[];
if(!Array.isArray(groups))return [];
return groups.flatMap(group=>{
const contests=Array.isArray(group.Contests)?group.Contests:[];
return contests.map(contest=>({
group:String(group.Name||'Other').slice(0,85),
title:String(contest.Title||'Untitled').slice(0,140),
scope:String(contest.AdditionalText||'').slice(0,130),
type:String(contest.Type||''),
candidates:(Array.isArray(contest.Candidates)?contest.Candidates:[])
.filter(c=>Number.isFinite(c.Votes)&&c.Votes>=0)
.slice(0,28)
.map(c=>({
name:String(c.Name||'').slice(0,100),
party:String(c.Party||'').slice(0,50),
votes:Math.floor(c.Votes)
}))
})).filter(row=>row.candidates.length);
});
};
function compactElection(body){
const zone=body.querySelector('.politc-election-zone');
if(!zone||zone.querySelector('.politc-post-election-details'))return;
if(Date.now()<ELECTION_END)return;
const details=tag('details','politc-post-election-details');
const sum=tag('summary','politc-post-election-summary');
const lead=tag('span','politc-post-election-lead');
lead.append(tag('span','politc-post-election-kicker','ELECTION DESK · UNITED STATES'),
tag('strong','','November 3, 2026 · General Election'),
tag('small','','Election Day passed · count and certification may continue'));
sum.append(lead,tag('span','politc-post-election-expand','View ballot tools & nominees ▾'));
details.append(sum);
const content=tag('div','politc-post-election-content');
// Existing controls remain in DOM, with their original listeners and IDs.
while(zone.firstChild)content.append(zone.firstChild);
details.append(content);zone.append(details);
zone.classList.add('politc-election-is-past');
zone.removeAttribute('style');
zone.setAttribute('aria-label','2026 election desk · compact completed-election mode');
}
function makeResults(body){
const board=body.querySelector('.politc-board');
const live=board?.querySelector('.politc-live-zone');
if(!board||!live||board.querySelector('#politcElectionResultExplorer'))return;
const section=tag('section','politc-result-explorer');
section.id='politcElectionResultExplorer';
const details=tag('details','politc-result-details');
const summary=tag('summary','politc-result-summary');
const label=tag('span','politc-result-summary-label');
label.append(tag('span','politc-result-kicker','2026 · RESULTS & COUNTY MAP'),
tag('strong','','See election returns & voter-map data'),
tag('small','','Los Angeles County reporting · California county geography · source linked'));
summary.append(label,tag('span','politc-result-open','Explore the results & map ▾'));
const panel=tag('div','politc-result-panel');
const sourceNote=tag('p','politc-result-note',
'Unofficial returns change while votes are counted. These LA County totals are not statewide totals, and a county outline is not a map of how anyone voted.');
const controls=tag('div','politc-result-tabs');
const resultsButton=tag('button','is-active','Election results');resultsButton.type='button';
const mapButton=tag('button','','California counties');mapButton.type='button';
controls.append(resultsButton,mapButton);
const results=tag('div','politc-result-feed');
results.setAttribute('aria-label','Los Angeles County election results');
const mapHolder=tag('div','politc-county-map-wrap');mapHolder.hidden=true;
const foot=tag('div','politc-result-footer');
foot.append(link('https://www.sos.ca.gov/elections/upcoming-elections/general-election-november-3-2026','CA canvass and certification timeline'),
link(OFFICIAL_CA,'California statewide results'),
link('https://www.lavote.gov/home/voting-elections/current-elections/election-results/live-results','LA County reporting'),
link(OFFICIAL_MAP,'Official CA election maps'));
panel.append(sourceNote,controls,results,mapHolder,foot);
details.append(summary,panel);section.append(details);
// Keep the election desk, county results and live trackers in one continuous source desk.
// The Reading Room remains its own tab; it is not used as a third column.
const election=board.querySelector('.politc-election-zone');
const liveZone=board.querySelector('.politc-live-zone');
if(election)election.insertAdjacentElement('afterend',section);
else if(liveZone)board.insertBefore(section,liveZone);
else board.append(section);
const status=tag('p','politc-result-status','LA County · Nov 3, 2026 general election');
status.setAttribute('role','status');results.append(status);
let current=SNAPSHOT,liveLoaded=false,loader=null;
const sorted=()=>sourceContests(current);
const count=n=>Number(n||0).toLocaleString('en-US');
function drawResults(){
const items=sorted();
results.replaceChildren();
const top=tag('div','politc-result-head');
top.append(tag('h3','','Los Angeles County · 2026 returns'),
tag('p','politc-result-status', (liveLoaded?'Official county feed · ':'Dated fallback · ')+stamp(current.Timestamp)+
(liveLoaded?' · subject to canvass':' · NOT current · refresh attempted on open')));
results.append(top);
const field=tag('label','politc-result-filter-label','Find a race');
const search=tag('input','politc-result-filter');
search.type='search';search.placeholder='Governor, U.S. Representative, measure…';
search.maxLength=100;field.append(search);results.append(field);
const grid=tag('div','politc-result-race-grid');results.append(grid);
const render=()=>{
grid.replaceChildren();
const q=search.value.trim().toLocaleLowerCase();
const filtered=items.filter(item=>!q||(item.title+' '+item.group+' '+item.candidates.map(x=>x.name).join(' ')).toLowerCase().includes(q)).slice(0,24);
if(!filtered.length){grid.append(tag('p','politc-result-status','No matching contests in this dataset. Check the original county feed for more.'));return;}
filtered.forEach(item=>{
const card=tag('article','politc-result-race');
card.append(tag('small','',item.group),tag('h4','',item.title));
const total=item.candidates.reduce((n,c)=>n+c.votes,0);
const ranked=[...item.candidates].sort((a,b)=>b.votes-a.votes);
ranked.slice(0,6).forEach(c=>{
const row=tag('div','politc-result-vote');
const person=tag('span','politc-result-person');
const title=tag('span','politc-result-candidate-name',
c.name+(c.party?' · '+c.party:''));
person.append(portrait(c.name),title);
const n=tag('b','',count(c.votes));
const bar=tag('span','politc-result-vote-bar');
const fraction=total>0?100*c.votes/total:0;
const fill=tag('i');fill.style.width=Math.max(0,Math.min(100,fraction))+'%';
bar.append(fill);row.append(person,n,bar);card.append(row);
});
card.append(tag('p','politc-result-scope',item.scope||'Los Angeles County contest returns; verify complete district totals where applicable.'));
grid.append(card);
});
};
search.addEventListener('input',render);render();
const source=tag('p','politc-result-source-line');
source.append('Source: Los Angeles County RR/CC JSON · ',
link(OFFICIAL_LA,'Download original returns'),
' · Returns are not a race call, certification, voter record, or statewide total.');
results.append(source);
}
async function updateResults(){
if(loader)return loader;
loader=(async()=>{
try{
const data=await fetchJSON(OFFICIAL_LA);
if(!data?.Election?.ContestGroups||!Number.isFinite(Date.parse(data.Timestamp)))throw Error('Unexpected results format');
current=data;liveLoaded=true;
}catch(error){
current=SNAPSHOT;liveLoaded=false;
}finally{drawResults();loader=null;}
})();return loader;
}
function setTab(which){
const showMap=which==='map';
results.hidden=showMap;mapHolder.hidden=!showMap;
mapButton.classList.toggle('is-active',showMap);
resultsButton.classList.toggle('is-active',!showMap);
if(showMap)loadCountyMap();
}
resultsButton.addEventListener('click',()=>setTab('results'));
mapButton.addEventListener('click',()=>setTab('map'));
drawResults();
details.addEventListener('toggle',()=>{if(details.open)updateResults();});
let mapLoaded=false;
function loadCountyMap(){
if(mapLoaded)return;mapLoaded=true;
const text=tag('p','politc-result-status','Loading California county boundaries…');
mapHolder.append(text);
fetchJSON(BOUNDARIES,15000).then(data=>{
const features=(Array.isArray(data?.features)?data.features:[])
.filter(f=>/^06\d{3}$/.test(String(f?.id||''))&&f.geometry);
if(features.length<55)throw Error('California county data unavailable.');
mapHolder.replaceChildren();
const title=tag('div','politc-county-map-heading');
title.append(tag('h3','','California county explorer'),
tag('p','','County outlines are geographic boundaries only—not precinct data, vote shares, or a map of individual voters.'));
const chooser=tag('label','politc-result-filter-label','Find county');
const select=tag('select','politc-result-filter');
const sortedFeatures=[...features].sort((a,b)=>String(a.properties?.name||'').localeCompare(String(b.properties?.name||'')));
sortedFeatures.forEach(feature=>{
const opt=tag('option','',String(feature.properties?.name||feature.id)+' County');
opt.value=String(feature.id);select.append(opt);
});
chooser.append(select);
const frame=tag('div','politc-county-map-grid');
const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
svg.setAttribute('viewBox','0 0 560 630');svg.setAttribute('role','group');
svg.setAttribute('aria-label','Interactive California county boundary map');
svg.classList.add('politc-county-svg');
const detail=tag('div','politc-county-detail');
const bounds={west:-125,east:-113.8,north:42.7,south:32};
const proj=point=>{
const lon=Number(point?.[0]),lat=Number(point?.[1]);
if(!Number.isFinite(lon)||!Number.isFinite(lat))return null;
return [40+(lon-bounds.west)/(bounds.east-bounds.west)*480,
15+(bounds.north-lat)/(bounds.north-bounds.south)*590];
};
const rings=feature=>{
const geom=feature.geometry;
if(geom.type==='Polygon')return geom.coordinates;
if(geom.type==='MultiPolygon')return geom.coordinates.flatMap(poly=>poly);
return [];
};
function outline(feature){
let result='';
for(const ring of rings(feature)){
if(!Array.isArray(ring)||ring.length<3)continue;
const pts=ring.map(proj).filter(Boolean);
if(pts.length<3)continue;
result+='M'+pts.map(([x,y])=>x.toFixed(1)+' '+y.toFixed(1)).join('L')+'Z';
}
return result;
}
let selected='06037';
const shapes=new Map();
function choose(fips){
selected=String(fips||'06037');select.value=selected;
for(const [code,el] of shapes)el.classList.toggle('is-selected',code===selected);
const county=features.find(feature=>String(feature.id)===selected);
const name=String(county?.properties?.name||'Unknown')+' County';
detail.replaceChildren(tag('h4','',name),
tag('p','','County shapes are not an election statistic. For live district and precinct details, use each election office’s reporting portal.'));
if(selected==='06037'){
detail.append(tag('p','','LA County results are available in the Election results tab above.'),
link(OFFICIAL_LA,'LA County official results JSON'),
link('https://results.lavote.gov/','LA County election returns'));
}else{
detail.append(tag('p','','Only LA County has an integrated contest feed in this pilot. Other counties are shown geographically, not with guessed vote totals.'),
link(OFFICIAL_CA,'Statewide and county returns'),
link('https://www.sos.ca.gov/elections/voting-resources/county-elections-offices','Find county election office'));
}
}
for(const feature of features){
const path=document.createElementNS('http://www.w3.org/2000/svg','path');
path.setAttribute('d',outline(feature));
path.setAttribute('data-fips',String(feature.id));
path.setAttribute('tabindex','0');path.setAttribute('role','button');
path.setAttribute('aria-label',String(feature.properties?.name||feature.id)+' County');
const titleEl=document.createElementNS('http://www.w3.org/2000/svg','title');
titleEl.textContent=String(feature.properties?.name||feature.id)+' County';
path.append(titleEl);
path.addEventListener('click',()=>choose(feature.id));
path.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();choose(feature.id);}});
shapes.set(String(feature.id),path);svg.append(path);
}
select.addEventListener('change',()=>choose(select.value));
frame.append(svg,detail);mapHolder.append(title,chooser,frame);
choose('06037');
const source=tag('p','politc-result-source-line');
source.append('County boundaries: public Plotly US county GeoJSON. ',
link(BOUNDARIES,'Geometry source'),'. See official California election maps for verified thematic vote data.');
mapHolder.append(source);
}).catch(()=>{
text.textContent='County geometry is temporarily unavailable. No map values are fabricated.';
mapHolder.append(link(OFFICIAL_MAP,'View official California election maps'));
});
}
}
function mountSystemsMap(body){
const board=body.querySelector('.politc-board');if(!board)return;
let map=body.querySelector('#politcSystemsMap');
if(!map){map=tag('section','politc-systems-map');map.id='politcSystemsMap';map.setAttribute('aria-labelledby','politcSystemsTitle');map.innerHTML="\n<header class=\"psm-header\">\n <span class=\"psm-kicker\">CIVICS · THE BIG PICTURE</span>\n <h2 id=\"politcSystemsTitle\">The United States government, mapped</h2>\n <p>Start with the people, follow the three branches, then see how they share power. Select a destination to open the source-backed desk below.</p>\n</header>\n<div class=\"psm-people-stage\">\n <article class=\"psm-people\">\n  <span class=\"psm-number\">01 · THE FOUNDATION</span><span class=\"psm-symbol\" aria-hidden=\"true\">◉</span>\n  <h3>The People</h3>\n  <p>Political authority comes from the people. Citizens vote, serve on juries, participate in public life and hold elected officials accountable.</p>\n  <div class=\"psm-links\"><a href=\"https://www.vote.gov/\" target=\"_blank\" rel=\"noopener noreferrer\">Register and vote ↗</a><a href=\"https://www.usa.gov/branches-of-government\" target=\"_blank\" rel=\"noopener noreferrer\">How government is organized ↗</a></div>\n  <button type=\"button\" data-map-open=\"election\">Election and representation tools ↓</button>\n </article>\n</div>\n<div class=\"psm-branch-label\"><span>02 · THREE BRANCHES</span><span>Separate responsibilities · shared power</span></div>\n<div class=\"psm-branches\">\n <article class=\"psm-branch psm-executive\">\n  <span class=\"psm-number\">A · EXECUTIVE</span><span class=\"psm-symbol\" aria-hidden=\"true\">⌂</span>\n  <h3>Executive Branch</h3><p class=\"psm-role\">Carries out and administers federal law.</p>\n  <ul><li>President and Vice President</li><li>Cabinet departments and federal agencies</li><li>Implements laws and directs foreign policy</li><li>Commands the armed forces subject to the Constitution and law</li></ul>\n  <a href=\"https://www.whitehouse.gov/about-the-white-house/our-government/the-executive-branch/\" target=\"_blank\" rel=\"noopener noreferrer\">Explore the executive branch ↗</a>\n </article>\n <article class=\"psm-branch psm-legislative\">\n  <span class=\"psm-number\">B · LEGISLATIVE</span><span class=\"psm-symbol\" aria-hidden=\"true\">▤</span>\n  <h3>Legislative Branch</h3><p class=\"psm-role\">Writes, debates and passes federal laws.</p>\n  <div class=\"psm-chambers\"><div><b>Senate</b><span>100 senators · 6-year terms</span></div><div><b>House</b><span>435 voting members · 2-year terms</span></div></div>\n  <ul><li>Both chambers must pass the same bill text</li><li>Approves federal spending and taxation</li><li>Conducts oversight and confirms many appointments</li></ul>\n  <a href=\"https://www.congress.gov/legislative-process\" target=\"_blank\" rel=\"noopener noreferrer\">Follow the lawmaking process ↗</a>\n </article>\n <article class=\"psm-branch psm-judicial\">\n  <span class=\"psm-number\">C · JUDICIAL</span><span class=\"psm-symbol\" aria-hidden=\"true\">⚖</span>\n  <h3>Judicial Branch</h3><p class=\"psm-role\">Resolves cases and interprets federal law and the Constitution.</p>\n  <ul><li>Federal district courts</li><li>Federal courts of appeals</li><li>Supreme Court of the United States</li><li>Courts may invalidate government action that violates the Constitution</li></ul>\n  <a href=\"https://www.uscourts.gov/about-federal-courts/court-role-and-structure\" target=\"_blank\" rel=\"noopener noreferrer\">Explore the federal courts ↗</a>\n </article>\n</div>\n<section class=\"psm-section\">\n <div class=\"psm-section-heading\"><span>03 · THE SYSTEM OF CHECKS</span><h3>Checks and balances</h3><p>No branch holds all federal power. Each has constitutional tools that can limit the others.</p></div>\n <div class=\"psm-check-grid\">\n  <article><b class=\"psm-check-tag\">PRESIDENT → CONGRESS</b><h4>Veto power</h4><p>The President may veto a bill. Congress can override a veto with a two-thirds vote in each chamber.</p></article>\n  <article><b class=\"psm-check-tag\">CONGRESS → PRESIDENT</b><h4>Oversight and confirmation</h4><p>Congress controls federal appropriations, investigates executive activity, confirms many appointments through the Senate and may impeach and remove officials through the constitutional process.</p></article>\n  <article><b class=\"psm-check-tag\">COURTS → GOVERNMENT</b><h4>Judicial review</h4><p>In deciding cases, courts can hold laws or executive actions unconstitutional. Judicial independence is protected by constitutional structure.</p></article>\n  <article><b class=\"psm-check-tag\">CONGRESS → COURTS</b><h4>Constitutional roles</h4><p>The Senate confirms federal judges. Congress establishes lower federal courts and can propose constitutional amendments; it cannot simply reverse a final court judgment by ordinary vote.</p></article>\n </div>\n</section>\n<section class=\"psm-section\">\n <div class=\"psm-section-heading\"><span>04 · FROM IDEA TO LAW</span><h3>How a federal law is made</h3><p>A bill has to pass both chambers in the same form before it reaches the President.</p></div>\n <ol class=\"psm-law-path\">\n  <li><b>01</b><h4>Introduction</h4><p>A member introduces a bill in the House or Senate.</p></li>\n  <li><b>02</b><h4>Committee work</h4><p>Committees may hold hearings, revise the text and vote on whether to advance it.</p></li>\n  <li><b>03</b><h4>Both chambers</h4><p>The House and Senate debate and pass identical text.</p></li>\n  <li><b>04</b><h4>President</h4><p>The President signs the bill or vetoes it. Congress may override a veto with two-thirds in each chamber.</p></li>\n </ol>\n <div class=\"psm-inline-actions\"><a href=\"https://www.congress.gov/legislative-process\" target=\"_blank\" rel=\"noopener noreferrer\">Congressional Research Service · legislative process ↗</a><button type=\"button\" data-map-open=\"results\">Explore election results and county geography ↓</button></div>\n</section>\n<section class=\"psm-section\">\n <div class=\"psm-section-heading\"><span>05 · ARTICLE V</span><h3>Changing the Constitution</h3><p>The amendment process requires broad agreement across Congress and the states.</p></div>\n <div class=\"psm-amendment-path\"><div><b>PROPOSE</b><p>Two-thirds of both Houses of Congress may propose an amendment, or Congress must call a proposing convention after applications from two-thirds of state legislatures.</p></div><span aria-hidden=\"true\">→</span><div><b>RATIFY</b><p>Three-fourths of the states must ratify it. Congress chooses whether ratification happens through state legislatures or state conventions.</p></div><span aria-hidden=\"true\">→</span><div><b>ADD TO THE CONSTITUTION</b><p>The amendment becomes part of the Constitution after ratification. The convention route for proposing amendments has never been used.</p></div></div>\n <a class=\"psm-source\" href=\"https://www.archives.gov/federal-register/constitution\" target=\"_blank\" rel=\"noopener noreferrer\">Read the Constitution and Article V ↗</a>\n</section>\n<section class=\"psm-section\">\n <div class=\"psm-section-heading\"><span>06 · FEDERALISM</span><h3>Federal, state and local government</h3><p>Authority is divided. Some responsibilities are shared, and local governments generally receive their authority under state law.</p></div>\n <div class=\"psm-federal-grid\">\n  <article><b>FEDERAL GOVERNMENT</b><ul><li>National defense and foreign affairs</li><li>Immigration and naturalization</li><li>Currency and interstate commerce</li><li>National parks and federal programs</li></ul></article>\n  <article><b>STATE GOVERNMENTS</b><ul><li>Education systems and professional licensing</li><li>Statewide elections administration</li><li>State criminal and civil law</li><li>State highways and public safety</li></ul></article>\n  <article><b>LOCAL GOVERNMENT</b><ul><li>City and county services</li><li>Local land use and zoning</li><li>Local roads, libraries and utilities</li><li>Local ordinances within state law</li></ul></article>\n </div>\n <p class=\"psm-shared-note\"><b>Shared or overlapping work:</b> taxation, transportation, courts, public health, environmental protection and emergency response can involve more than one level of government.</p>\n <a class=\"psm-source\" href=\"https://www.usa.gov/state-local-governments\" target=\"_blank\" rel=\"noopener noreferrer\">Explore state and local government ↗</a>\n</section>\n<section class=\"psm-participate\">\n <div><span class=\"psm-number\">07 · TAKE PART</span><h3>Where civic life meets the system</h3><p>Use primary sources, check who represents you and participate at the level where a decision is made.</p></div>\n <div class=\"psm-action-links\"><a href=\"https://www.vote.gov/\" target=\"_blank\" rel=\"noopener noreferrer\">Vote and registration ↗</a><a href=\"https://www.house.gov/representatives/find-your-representative\" target=\"_blank\" rel=\"noopener noreferrer\">Find your House representative ↗</a><a href=\"https://www.usa.gov/elected-officials\" target=\"_blank\" rel=\"noopener noreferrer\">Find elected officials ↗</a><button type=\"button\" data-map-open=\"trackers\">Open live trackers ↓</button><button type=\"button\" data-map-open=\"reading\">Open the Reading Room ↓</button><button type=\"button\" data-map-open=\"collections\">Explore people and collections ↓</button></div>\n</section>\n<footer class=\"psm-footer\">A simplified overview of the U.S. federal system, not a complete guide to every constitutional power, court doctrine or state constitution. Sources are linked at each topic. Data desks below retain their own dates, methods and limitations.</footer>\n";}
let source=body.querySelector('#politcSystemsSourceDesk');
if(!source){source=document.createElement('details');source.id='politcSystemsSourceDesk';source.className='politc-systems-source-desk';const summary=document.createElement('summary');summary.innerHTML='<span><small>DETAILED DESKS · SOURCE RECORDS</small><strong>Explore the dashboards, election tools and collections</strong><em>Open the working data and interactive resources ↓</em></span>';source.append(summary);source.append(board);}
if(!map.isConnected){const rail=body.querySelector('.politique-section-rail');if(rail)rail.insertAdjacentElement('afterend',map);else body.insertBefore(map,source);}
if(!source.isConnected)map.insertAdjacentElement('afterend',source);
if(!map.dataset.bound){map.dataset.bound='1';map.addEventListener('click',event=>{const button=event.target.closest?.('[data-map-open]');if(!button)return;const destination=button.dataset.mapOpen;if(destination==='reading'){body.querySelector('[data-politique-section="reading"]')?.click();body.querySelector('#politcResearchDesk')?.scrollIntoView({behavior:'smooth',block:'start'});return;}source.open=true;const targets={election:'.politc-election-zone',results:'#politcElectionResultExplorer',trackers:'.politc-live-zone',collections:'.politc-grid'};const target=body.querySelector(targets[destination]||'');if(!target)return;const fold=target.querySelector(':scope > details')||target.querySelector('details');if(fold)fold.open=true;target.scrollIntoView({behavior:'smooth',block:'start'});});}
}
function mount(){
const body=document.querySelector('#moduleWorkspace[data-module-key="politc"] #moduleWorkspaceBody');
if(!body)return;
compactElection(body);makeResults(body);mountSystemsMap(body);hydrateNominees(body);
}
window.BigLWAPolitcPostElection={mount,sourceContests,snapshot:SNAPSHOT,
portraitInfo};
document.addEventListener('biglwa:module-open',ev=>{if(ev.detail?.key==='politc')mount()});
})();