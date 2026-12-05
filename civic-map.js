/* Shared civic layer, opt-in; does not send user coordinates or political preferences. */
(()=>{'use strict';
const endpoint='https://tigerweb.geo.census.gov/arcgis/rest/services/Generalized_ACS2025/State_County/MapServer/9/query';
const params=new URLSearchParams({where:'1=1',outFields:'STUSAB,NAME',returnGeometry:'true',outSR:'4326',f:'geojson'});
function classify(rows){if(rows.length!==2||rows.some(r=>!r.party))return 'unknown';if(rows.every(r=>r.party==='Democrat'||r.party==='Democratic'))return 'democrat';if(rows.every(r=>r.party==='Republican'))return 'republican';return 'mixed'}
const colors={democrat:'#4269b5',republican:'#b54b4b',mixed:'#8953a3',unknown:'#84817d'};
function node(tag,text){const n=document.createElement(tag);if(text)n.textContent=text;return n}
async function load(url){const r=await fetch(url,{signal:AbortSignal.timeout(15000),credentials:'omit',referrerPolicy:'no-referrer'});if(!r.ok)throw Error('Source unavailable');return r.json()}
function install(map,L,host,auto=false){
 if(!map||!L||!host||host.dataset.civicReady)return;host.dataset.civicReady='1';
 const wrap=node('div');wrap.className='lwa-civic-control';const toggle=node('button','Politique · civic layer');toggle.type='button';toggle.setAttribute('aria-pressed','false');const status=node('div');status.className='lwa-civic-status';status.hidden=true;status.setAttribute('role','status');wrap.append(toggle,status);host.append(wrap);
 let layer=null,active=false,serial=0,cached=null;
 function off(){active=false;serial++;if(layer){map.removeLayer(layer);layer=null}toggle.setAttribute('aria-pressed','false');status.hidden=true}
 async function on(){active=true;const id=++serial;toggle.setAttribute('aria-pressed','true');status.hidden=false;status.textContent='Loading public civic boundaries…';
 try{
  if(!cached)cached=await Promise.all([load(endpoint+'?'+params),load('/politique-federal.json')]);
  if(!active||id!==serial)return;
  const [geo,roster]=cached;if(geo.type!=='FeatureCollection'||!Array.isArray(geo.features)||!Array.isArray(roster.rows))throw Error('Invalid civic data');
  const today=new Date().toISOString().slice(0,10);const senators=roster.rows.filter(r=>r.office==='sen'&&r.end>today);
  const entries=f=>senators.filter(r=>r.state===f.properties?.STUSAB);
  layer=L.geoJSON(geo,{style:f=>({color:'#554b43',weight:1,fillColor:colors[classify(entries(f))],fillOpacity:.48}),onEachFeature(f,l){const rows=entries(f),content=node('div');content.append(node('strong',String(f.properties?.NAME||'State')),node('p','U.S. Senate delegation · '+roster.asOf));for(const r of rows){const a=node('a',r.name+' · '+(r.party||'Party unavailable'));a.href='https://bioguide.congress.gov/search/bio/'+encodeURIComponent(r.id||'');a.target='_blank';a.rel='noopener noreferrer';content.append(a,node('br'))}if(!rows.length)content.append(node('p','No Senate seats in this roster.'));const open=node('button','Open Politique');open.type='button';open.onclick=()=>{try{const target=window.parent!==window?window.parent:window;const fn=target.openBIGLWAModule||target.BigLWAOpenModule;if(typeof fn==='function'){fn('politc');return}}catch{}window.open('/studio','_blank','noopener')};content.append(open);l.bindPopup(content)}}).addTo(map);
  status.replaceChildren(node('strong','Senate delegation · '+roster.asOf));for(const [key,label] of Object.entries({democrat:'Two Democrats',republican:'Two Republicans',mixed:'Mixed / other',unknown:'No complete party data'})){const item=node('span',label),swatch=node('i');swatch.style.background=colors[key];item.prepend(swatch);status.append(item)}const source=node('a','Census boundaries · 2025');source.href=endpoint.replace('/query','');source.target='_blank';source.rel='noopener noreferrer';status.append(source,node('small','Not election results or voter preferences.'));
 }catch{if(id!==serial)return;cached=null;active=false;toggle.setAttribute('aria-pressed','false');status.textContent='Civic data unavailable. Tap to retry.'}}
 toggle.onclick=()=>active?off():on();if(auto)on();
}
window.BigLWACivicMap=Object.freeze({install,classify});
const bridge=window.BigLWAMapBridge;if(bridge)install(bridge.map,bridge.L,document.querySelector('.map-stage'),new URLSearchParams(location.search).get('civic')==='1');
})();