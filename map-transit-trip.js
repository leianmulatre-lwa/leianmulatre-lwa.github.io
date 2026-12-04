/* Timetable route search + opt-in local GPS ride guide. No location upload. */
(function(root){'use strict';
const meters=(a,b)=>{const k=Math.PI/180,d=(b[0]-a[0])*k,l=(b[1]-a[1])*k,h=Math.sin(d/2)**2+Math.cos(a[0]*k)*Math.cos(b[0]*k)*Math.sin(l/2)**2;return 12742000*Math.asin(Math.min(1,Math.sqrt(h)))};
const walk=d=>Math.ceil(d/1.25);
const point=r=>[r[1],r[2]];
function search(stops,trips,origin,destination,now){
 const entries=Object.entries(stops),near=(p,r)=>entries.map(([id,s])=>[id,meters(point(s),p)]).filter(x=>x[1]<=r).sort((a,b)=>a[1]-b[1]).slice(0,12);
 const starts=near(origin,1100),ends=near(destination,1100);
 if(!starts.length||!ends.length)return null;
 const grid=new Map(),cell=p=>[Math.floor(p[0]*500),Math.floor(p[1]*500)],key=(a,b)=>a+':'+b;
 for(const [id,s] of entries){const [a,b]=cell(point(s)),k=key(a,b);if(!grid.has(k))grid.set(k,[]);grid.get(k).push(id)}
 const adjacent=id=>{const p=point(stops[id]),[a,b]=cell(p),res=[];for(let x=-2;x<=2;x++)for(let y=-2;y<=2;y++)for(const other of grid.get(key(a+x,b+y))||[]){if(other===id)continue;const d=meters(p,point(stops[other]));if(d<=180)res.push([other,d])}return res};
 let best=null,prev=new Map(starts.map(([id,d])=>[id,{time:now+walk(d),legs:[],access:d}]));
 for(let round=0;round<3;round++){
  const ride=new Map();
  for(const trip of trips){
   let board=null;
   for(let i=0;i<trip.seq.length;i++){
    const stop=trip.seq[i],id=stop[1],arr=trip.start+stop[2],dep=trip.start+stop[3];
    if(arr>now+6*3600)break;
    if(board&&i>board.i&&stop[5]===0&&(!ride.has(id)||ride.get(id).time>arr)){
     const leg={trip,from:board.i,to:i,departure:board.dep,arrival:arr,transfer:board.state.transfer||0};
     ride.set(id,{time:arr,legs:[...board.state.legs,leg],access:board.state.access});
    }
    const state=prev.get(id);
    if(!board&&state&&stop[4]===0&&dep>=state.time+(round?60:0)&&dep<=now+6*3600)board={i,dep,state};
   }
  }
  if(!ride.size)break;
  for(const [id,d] of ends){const state=ride.get(id);if(!state)continue;const arrival=state.time+walk(d);if(!best||arrival<best.arrival)best={...state,arrival,egress:d}}
  const next=new Map(ride);
  for(const [id,state] of ride)for(const [other,d] of adjacent(id)){const time=state.time+walk(d);if(!next.has(other)||next.get(other).time>time)next.set(other,{...state,time,transfer:d})}
  prev=next;
 }
 return best;
}
if(typeof module!=='undefined'&&module.exports)module.exports={search,meters};
if(!root?.document)return;
const doc=root.document;
if(new URLSearchParams(root.location.search).has('preview'))return;
const fetchJSON=async path=>{const r=await fetch(path,{signal:AbortSignal.timeout(18000)});if(!r.ok)throw Error('Timetable unavailable');return r.json()};
const base='/data/transit/', cache=new Map();
const get=path=>{if(!cache.has(path))cache.set(path,fetchJSON(base+path).catch(e=>{cache.delete(path);throw e}));return cache.get(path)};
const datesFor=tz=>{const day=new Intl.DateTimeFormat('en-CA',{timeZone:tz,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());const part=k=>day.find(x=>x.type===k).value;const d=new Date(part('year')+'-'+part('month')+'-'+part('day')+'T12:00:00Z');return [-1,0,1].map(n=>new Date(+d+n*86400000).toISOString().slice(0,10))};
const isLA=p=>p.lat>33.3&&p.lat<34.9&&p.lng>-119.1&&p.lng<-117.2;
const isRochester=p=>p.lat>43.8&&p.lat<44.2&&p.lng>-92.8&&p.lng<-92.2;
const make=(tag,text,cls)=>{const e=doc.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;return e};
const clock=(sec,tz)=>new Intl.DateTimeFormat(undefined,{hour:'numeric',minute:'2-digit',timeZone:tz}).format(new Date(sec*1000));
let layer=null,watch=null,rideSocket=null,rideTimer=null,epoch=0;
function reset(){epoch++;if(watch!==null)navigator.geolocation?.clearWatch(watch);watch=null;if(rideSocket)rideSocket.close();rideSocket=null;clearInterval(rideTimer);rideTimer=null;layer?.remove();layer=null}
root.addEventListener('biglwa:map-navigation-reset',reset);root.addEventListener('pagehide',reset);
root.addEventListener('biglwa:transit-mode',e=>{if(!e.detail)reset()});
function draw(itinerary,stops,routes,origin,destination){
 const bridge=root.BigLWAMapBridge;if(!bridge?.map)return;
 const {L,map}=bridge;layer=L.featureGroup().addTo(map);
 const marker=(p,name,color)=>{const label=make('span',name);L.marker(p,{icon:L.divIcon({className:'map-transit-stop-block',html:'<span></span>',iconSize:[16,16],iconAnchor:[8,8]})}).addTo(layer).bindTooltip(label,{permanent:false});};
 let last=[origin.lat,origin.lng];
 for(const leg of itinerary.legs){
  const pts=leg.trip.seq.slice(leg.from,leg.to+1).map(s=>point(stops[s[1]])),color=routes[leg.trip.route]?.[1]||'247453';
  if(meters(last,pts[0])>5)L.polyline([last,pts[0]],{color:'#777',weight:3,dashArray:'3 6'}).addTo(layer);
  L.polyline(pts,{color:/^[0-9a-f]{6}$/i.test(color)?'#'+color:'#247453',weight:5,dashArray:'7 4'}).addTo(layer);
  leg.trip.seq.slice(leg.from,leg.to+1).forEach(s=>marker(point(stops[s[1]]),stops[s[1]][0],color));
  last=pts.at(-1);
 }
 L.polyline([last,[destination.lat,destination.lng]],{color:'#777',weight:3,dashArray:'3 6'}).addTo(layer);
 if(layer.getLayers().length)map.fitBounds(layer.getBounds(),{padding:[35,35]});
}
function render(itinerary,stops,routes,host,tz,origin,destination,checked){
 const panel=make('section','','map-transit-trip'),duration=Math.ceil((itinerary.arrival-Date.now()/1000)/60);
 panel.append(make('strong',duration+' min · arrive about '+clock(itinerary.arrival,tz)),make('p','Scheduled estimate · '+(itinerary.legs.length-1)+' transfer(s) · Walking links and stop-to-stop map lines are approximate. Service disruptions are not included.'),make('small','Timetable checked '+new Date(checked).toLocaleString()));
 const list=make('ol');panel.append(list);
 const add=text=>{const li=make('li',text);list.append(li);return li};
 add('Walk about '+Math.round(itinerary.access)+' m to '+stops[itinerary.legs[0].trip.seq[itinerary.legs[0].from][1]][0]+'.');
 itinerary.legs.forEach((leg,i)=>{
  const seq=leg.trip.seq,route=routes[leg.trip.route]?.[0]||leg.trip.route;
  if(i)add('Transfer'+(leg.transfer?' · walk about '+Math.round(leg.transfer)+' m':'')+' at '+stops[seq[leg.from][1]][0]+'.');
  const li=add('Board '+route+(leg.trip.headsign?' toward '+leg.trip.headsign:'')+' at '+clock(leg.departure,tz)+' · '+stops[seq[leg.from][1]][0]+'. Get off at '+stops[seq[leg.to][1]][0]+' at '+clock(leg.arrival,tz)+' · '+(leg.to-leg.from)+' stops.');
  const detail=make('details'),summary=make('summary','Show named stops'),ol=make('ol');detail.append(summary,ol);seq.slice(leg.from,leg.to+1).forEach(s=>ol.append(make('li',stops[s[1]][0]+' · '+clock(leg.trip.start+s[2],tz))));li.append(detail);
 });
 add('Walk about '+Math.round(itinerary.egress)+' m to destination.');
 const controls=make('div','','map-transit-ride-controls'),go=make('button','Go · follow my trip'),board=make('button','I’m aboard'),next=make('button','Next leg / transfer'),stop=make('button','Stop GPS'),status=make('p','GPS stays on your device. Tap Go to start.');status.setAttribute('role','status');
 for(const b of [go,board,next,stop])b.type='button';board.hidden=next.hidden=stop.hidden=true;controls.append(go,board,next,stop,status);panel.append(controls);host.prepend(panel);
 let index=0,progress=0,confirmed=false,matched='',samples=0,lastFix=null,liveText='',liveAt=0;
 const leg=()=>itinerary.legs[index],routeName=()=>routes[leg().trip.route]?.[0]||leg().trip.route;
 function connect(){
  if(rideSocket)rideSocket.close();rideSocket=null;liveText='';liveAt=0;
  const l=leg();if(!l.trip.live||!root.WebSocket)return;
  root.BigLWALiveTransit?.enable?.();
  const route=routeName();if(!route||!/^[-\w ]{1,30}$/.test(route))return;
  const socket=new WebSocket('wss://api.metro.net/ws/'+l.trip.live+'/trip_updates/'+encodeURIComponent(route));rideSocket=socket;
  socket.onmessage=e=>{if(rideSocket!==socket)return;try{
   const d=JSON.parse(e.data),u=d.trip_update||d.tripUpdate;if(!u||String(u.trip?.trip_id||u.trip?.tripId)!==l.trip.id)return;
   const stamp=Number(u.timestamp||d.timestamp)*1000;if(!Number.isFinite(stamp)||Math.abs(Date.now()-stamp)>120000)return;
   if(/cancel/i.test(String(u.trip?.schedule_relationship||u.trip?.scheduleRelationship))){liveText='Trip canceled in provider feed. Check another route.';liveAt=stamp;paint();return}
   const s=l.trip.seq[l.to],row=(u.stop_time_update||u.stopTimeUpdate||[]).find(x=>String(x.stop_id||x.stopId)===s[1].split('|').at(-1)&&Number(x.stop_sequence??x.stopSequence??s[0])===s[0]);
   const t=Number(row?.arrival?.time);if(Number.isFinite(t)&&t>0){liveText='Live predicted exit '+clock(t,tz)+' · LA Metro';liveAt=stamp;paint()}
  }catch{}};
 }
 function paint(){
  const l=leg(),remaining=l.to-progress,n=stops[l.trip.seq[Math.min(l.to,progress+1)][1]][0],exit=stops[l.trip.seq[l.to][1]][0];
  const position=confirmed?(remaining===0?'Exit stop reached · '+exit:remaining===1?'Get off at the next stop · '+exit:remaining+' stops remaining · next '+n):'Board '+routeName()+' at '+stops[l.trip.seq[l.from][1]][0];
  const match=matched?' · nearby matching live vehicle (not proof of boarding)':'';
  status.textContent=position+match+' · '+(liveText&&Date.now()-liveAt<=120000?liveText:'Scheduled exit '+clock(l.arrival,tz)+(l.trip.live?' · live ETA not available':' · no live feed connected'));
 }
 function update(pos){
  const l=leg(),fix=[pos.coords.latitude,pos.coords.longitude];if(pos.coords.accuracy>70){status.textContent='GPS accuracy is low; check stop signs and vehicle announcements.';return}
  const vehicles=(root.BigLWALiveTransit?.vehicles?.()||[]).filter(v=>v.agency===l.trip.live&&v.tripId===l.trip.id&&meters(fix,[v.lat,v.lng])<65);
  const v=vehicles.length===1?vehicles[0]:null;
  if(v&&lastFix&&meters(lastFix,fix)>20){samples=matched===v.id?samples+1:1;matched=v.id}else if(!v){matched='';samples=0}
  lastFix=fix;
  if(!confirmed&&samples>=2)board.textContent='Confirm boarding · matching vehicle nearby';
  if(confirmed){
   let best=progress,dist=Infinity;
   for(let i=progress;i<=l.to;i++){const d=meters(fix,point(stops[l.trip.seq[i][1]]));if(d<dist){dist=d;best=i}}
   // Only advance near an actual named stop; never infer skipped stops from a distant route.
   if(dist<=Math.max(35,Math.min(65,pos.coords.accuracy+20)))progress=best;
  }
  paint();
 }
 function halt(){if(watch!==null)navigator.geolocation.clearWatch(watch);watch=null;if(rideSocket)rideSocket.close();rideSocket=null;clearInterval(rideTimer);rideTimer=null;go.hidden=false;board.hidden=next.hidden=stop.hidden=true;status.textContent='Trip tracking stopped. GPS is off.'}
 go.onclick=()=>{if(!navigator.geolocation?.watchPosition){status.textContent='GPS is unavailable in this browser.';return}if(watch!==null)return;go.hidden=true;board.hidden=next.hidden=stop.hidden=false;progress=leg().from;confirmed=false;connect();paint();rideTimer=setInterval(paint,15000);try{watch=navigator.geolocation.watchPosition(update,()=>{halt();status.textContent='Location permission unavailable. Follow the listed stops instead.'},{enableHighAccuracy:true,maximumAge:5000,timeout:15000})}catch{halt()}};
 board.onclick=()=>{confirmed=true;board.textContent='Boarding confirmed';paint()};
 next.onclick=()=>{if(index+1>=itinerary.legs.length){halt();status.textContent='Transit legs complete. Walk to your destination.';return}index++;progress=leg().from;confirmed=false;matched='';samples=0;lastFix=null;board.textContent='I’m aboard';connect();paint()};
 stop.onclick=halt;draw(itinerary,stops,routes,origin,destination);
}
root.BigLWATransitTrip={async plan(origin,destination,host,current=()=>true){
 const token=epoch;const la=isLA(origin)&&isLA(destination),roc=isRochester(origin)&&isRochester(destination);if(!la&&!roc)return false;
 const index=await get('index.json');if(!current()||epoch!==token)return false;
 const feeds=(index.feeds||[]).filter(f=>la?f.id==='la-bus'||f.id==='la-rail':f.id==='rochester');
 const stops={},routes={},trips=[];let tz=feeds[0]?.timezone;if(!tz)return false;
 await Promise.allSettled(feeds.map(async f=>{
  const d=await get(f.id+'/stops.json');
  for(const [id,row] of Object.entries(d.stops))stops[f.id+'|'+id]=row;
  for(const [id,row] of Object.entries(d.routes))routes[f.id+'|'+id]=row;
  await Promise.allSettled(datesFor(f.timezone).filter(date=>f.dates.includes(date)).map(async date=>{
   const day=await get(f.id+'/'+date+'.json');
   for(const [id,route,headsign,direction,seq] of day.trips)trips.push({id,route:f.id+'|'+route,headsign,direction,live:f.live,start:day.start,seq:seq.map(s=>[s[0],f.id+'|'+s[1],...s.slice(2)])});
  }));
 }));
 if(!current()||epoch!==token)return false;
 const result=search(stops,trips,[origin.lat,origin.lng],[destination.lat,destination.lng],Math.floor(Date.now()/1000));
 if(!result)return false;render(result,stops,routes,host,tz,origin,destination,index.checkedAt);return true;
}};
})(typeof window!=='undefined'?window:null);
