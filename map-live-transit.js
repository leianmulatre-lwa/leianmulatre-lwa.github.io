/* Opt-in public vehicle positions. No location or account data is sent. */
(() => {
  const railMeta = new Map();
  window.addEventListener('biglwa:metro-rail-loaded', event => {
    for (const route of event.detail?.routes || []) railMeta.set(String(route.id), route);
  });
  const toolbar = document.querySelector('body:not(.preview) .map-side > .toolbar');
  if (!toolbar) return;
  const button = document.createElement('button');
  button.type = 'button';button.id='mapLiveTransit';
  button.textContent = 'LA Metro live';
  button.setAttribute('aria-pressed', 'false');
  const status = document.createElement('p');
  status.className = 'map-transit-status';
  status.setAttribute('role', 'status');
  status.hidden = true;
  toolbar.append(button);
  toolbar.after(status);
  const detail=document.createElement('section');detail.hidden=true;detail.className='map-live-transit-detail';
  detail.style.cssText='padding:10px;border:1px dashed #916d78;border-radius:10px;background:#fff8ee;font:13px/1.5 system-ui';
  detail.innerHTML='<b>Live transit key</b><div class="transit-key-row"><span class="transit-key-dot bus">●</span> Bus · <span class="transit-key-dot rail">●</span> Rail · ○ Stop · dashed line: stop sequence</div><p class="transit-key-caveat">Line badges show the route number. Tap a vehicle to see its line, direction and named stops. GPS positions do not identify a driving lane.</p><label>Filter line <input aria-label="Filter live transit line" placeholder="e.g. 720" style="width:90px"></label><div class="transit-line-detail" role="status"></div>';
  status.after(detail);
  const filter=detail.querySelector('input'),lineDetail=detail.querySelector('.transit-line-detail');
  let stopLayer=null,selection=0,arrivalSocket=null,arrivalTimer=null;
  const nearby=document.createElement('section');nearby.setAttribute('aria-label','Lines near map view');detail.prepend(nearby);
  const arrivals=document.createElement('section');arrivals.setAttribute('aria-live','polite');detail.append(arrivals);
  const coverageBounds=[[33.65,-118.85],[34.45,-117.55]];
  function stopArrivals(){clearInterval(arrivalTimer);arrivalTimer=null;const old=arrivalSocket;arrivalSocket=null;old?.close();arrivals.replaceChildren()}
  function departures(agency,route,stop){
    stopArrivals();const id=String(stop.stop_id),predictions=new Map();arrivals.textContent='Waiting for published arrivals · '+stop.stop_name;
    const socket=new WebSocket('wss://api.metro.net/ws/'+agency+'/trip_updates/'+encodeURIComponent(route));arrivalSocket=socket;
    const paint=()=>{if(arrivalSocket!==socket)return;const now=Date.now();for(const [key,row] of predictions)if(row.at<now||now-row.received>120000)predictions.delete(key);arrivals.replaceChildren();const h=document.createElement('strong');h.textContent='Predicted arrivals · '+stop.stop_name;arrivals.append(h);for(const row of [...predictions.values()].sort((a,b)=>a.at-b.at).slice(0,5)){const p=document.createElement('p');p.textContent='Line '+route+' · '+Math.max(0,Math.ceil((row.at-now)/60000))+' min · '+new Date(row.at).toLocaleTimeString([], {hour:'numeric',minute:'2-digit'});arrivals.append(p)}if(!predictions.size)arrivals.append('No current prediction received.');};
    arrivalTimer=setInterval(paint,15000);socket.onmessage=e=>{if(arrivalSocket!==socket)return;try{const data=JSON.parse(e.data),trip=data.trip_update||data.tripUpdate;if(!trip)return;const stamp=Number(trip.timestamp||data.timestamp)*1000;if(!Number.isFinite(stamp)||Math.abs(Date.now()-stamp)>120000)return;const key=String(trip.trip?.trip_id||trip.trip?.tripId||data.id||'');if(!key)return;if(/cancel/i.test(String(trip.trip?.schedule_relationship||''))){predictions.delete(key);paint();return}for(const row of trip.stop_time_update||trip.stopTimeUpdate||[]){if(String(row.stop_id||row.stopId)!==id||/skip|no_data/i.test(String(row.schedule_relationship||'')))continue;const at=Number(row.arrival?.time||row.departure?.time)*1000;if(Number.isFinite(at)&&at>Date.now()&&at<Date.now()+7200000)predictions.set(key,{at,received:stamp});}paint()}catch{}};
    socket.onerror=()=>{if(arrivalSocket===socket){clearInterval(arrivalTimer);predictions.clear();arrivals.textContent='Arrival feed unavailable; check the posted schedule.'}};socket.onclose=()=>{if(arrivalSocket===socket){clearInterval(arrivalTimer);predictions.clear();arrivals.textContent='Arrival feed disconnected.'}};
  }
  filter.addEventListener('input',()=>{for(const row of markers.values()){if(!filter.value.trim()||row.route.toLowerCase().includes(filter.value.trim().toLowerCase()))layer.addLayer(row.marker);else layer.removeLayer(row.marker);}});
  async function showLine(agency,route,direction){
    const token=++selection;stopArrivals();stopLayer?.remove();stopLayer=null;lineDetail.textContent='Loading line '+route+' and stops…';
    try{
      if(!route)throw Error('This vehicle has no published line identifier.');
      const get=async path=>{const response=await fetch('https://api.metro.net/'+agency+'/'+path,{signal:AbortSignal.timeout(12000)});if(!response.ok)throw Error('Line details unavailable. Try another vehicle.');return response.json()};
      const [overview,rows]=await Promise.all([get('route_overview/'+encodeURIComponent(route)),get('route_stops/'+encodeURIComponent(route))]);
      if(token!==selection||!sockets.length)return;
      const info=Array.isArray(overview)?overview[0]:overview;
      const stops=(Array.isArray(rows)?rows:[]).filter(r=>direction==null||String(r.direction_id)===String(direction));
      const seen=new Set(),unique=stops.sort((a,b)=>a.stop_sequence-b.stop_sequence).filter(r=>{const key=r.direction_id+':'+r.stop_id;if(seen.has(key))return false;seen.add(key);return true});
      lineDetail.replaceChildren();
      const meta=railMeta.get(String(route));
      const head=document.createElement('div');head.className='transit-line-head';
      const badge=document.createElement('span');badge.className='transit-line-badge';badge.textContent=route;
      if(meta){badge.style.backgroundColor='#'+meta.color;badge.title=meta.name;}
      const title=document.createElement('h4');title.textContent='Line '+route+' · '+(meta?.name||info?.route_long_name||agency);
      head.append(badge,title);lineDetail.append(head);
      const terminal=unique.at(-1)?.stop_name;
      const directionName=[info?.route_desc,info?.['travel_direction_'+direction],info?.['description_'+direction]].filter(Boolean).join(' · ');
      const desc=document.createElement('p');desc.className='transit-direction-line';
      desc.textContent=[direction==null?'':'Direction '+direction,directionName,terminal?'toward '+terminal:''].filter(Boolean).join(' · ')||
       'Direction and terminal not published for this vehicle.';lineDetail.append(desc);
      const {L,map}=window.BigLWAMapBridge;stopLayer=L.featureGroup().addTo(map);const groups=new Map();
      const list=document.createElement('ol');list.style.cssText='max-height:180px;overflow:auto;padding-left:24px';lineDetail.append(list);
      for(const stop of unique){
        const point=stop.geometry?.coordinates;if(!Array.isArray(point)||!point.every(Number.isFinite))continue;
        const ll=[point[1],point[0]],label=document.createElement('span');label.textContent=stop.stop_name+' · line '+route;
        L.circleMarker(ll,{radius:5,color:'#166d53',fillColor:'#fff',fillOpacity:1,weight:2}).addTo(stopLayer).bindTooltip(label);
        if(!groups.has(stop.direction_id))groups.set(stop.direction_id,[]);groups.get(stop.direction_id).push(ll);
        const li=document.createElement('li'),button=document.createElement('button');button.type='button';button.textContent=stop.stop_name;button.addEventListener('click',()=>{map.setView(ll,17);departures(agency,route,stop)});li.append(button);list.append(li);
      }
      for(const points of groups.values())if(points.length>1)L.polyline(points,{color:'#166d53',weight:3,dashArray:'5 7',opacity:.55}).addTo(stopLayer);
      if(stopLayer.getLayers().length)map.fitBounds(stopLayer.getBounds(),{padding:[30,30],maxZoom:14});
      if(!unique.length)lineDetail.append('No named stops returned for this direction.');
    }catch(error){if(token===selection)lineDetail.textContent=error.message;}
  }

  const feeds = [['LACMTA','Bus'], ['LACMTA_Rail','Rail']];
  const markers = new Map();
  let sockets = [], layer, timer, connectionTimer, received = false;
  const freshness = 90 * 1000;
  function nearLines(){const map=window.BigLWAMapBridge?.map;if(!map||!sockets.length)return;const bounds=map.getBounds(),center=map.getCenter(),lines=new Map();for(const row of markers.values()){const point=row.marker.getLatLng();if(!bounds.contains(point)||!row.route)continue;const d=center.distanceTo(point),key=row.agency+':'+row.route+':'+row.direction;if(!lines.has(key)||lines.get(key).d>d)lines.set(key,{...row,d})}nearby.replaceChildren();const h=document.createElement('strong');h.textContent='Live lines in this map view';nearby.append(h);for(const row of [...lines.values()].sort((a,b)=>a.d-b.d).slice(0,24)){const b=document.createElement('button');b.type='button';b.textContent='Line '+row.route+' · '+row.label+(row.headsign?' · '+row.headsign:'');b.onclick=()=>showLine(row.agency,row.route,row.direction);nearby.append(b)}if(!lines.size)nearby.append('No reported vehicles in this view. Zoom out or move the map.');}

  function stop() {
    stopArrivals();window.BigLWAMapBridge?.map?.off('moveend',nearLines);
    for (const socket of sockets) socket.close();
    sockets = [];
    clearInterval(timer);
    clearTimeout(connectionTimer);
    layer?.remove();
    markers.clear();
    status.hidden = true;detail.hidden=true;selection++;stopLayer?.remove();stopLayer=null;
    button.setAttribute('aria-pressed', 'false');
  }

  function update() {
    for (const [key, row] of markers) {
      if (Date.now() - row.updated <= freshness) continue;
      layer.removeLayer(row.marker);
      markers.delete(key);
    }
    nearLines();const count = markers.size;
    status.textContent = count
      ? count + ' LA Metro vehicles on the map · Tap a line for direction and stops · Source: LA Metro'
      : 'No current LA Metro positions received. Check again shortly.';
  }

  function start() {
    const bridge = window.BigLWAMapBridge;
    if (!bridge?.map || !window.WebSocket) {
      status.hidden = false;
      status.textContent = 'Live transit is unavailable in this view.';
      return;
    }
    const { map, L } = bridge;
    status.hidden = false;
    received = false;
    status.textContent = 'Connecting to LA Metro vehicle positions…';detail.hidden=false;
    button.setAttribute('aria-pressed', 'true');
    layer = L.layerGroup().addTo(map);
    const coverage = L.latLngBounds(...coverageBounds);map.on('moveend',nearLines);
    if (!coverage.contains(map.getCenter()) || map.getZoom()<9) map.setView([34.05,-118.24],10);

    for (const [agency, label] of feeds) {
      const socket = new WebSocket('wss://api.metro.net/ws/' + agency + '/vehicle_positions');
      sockets.push(socket);
      socket.addEventListener('message', event => {
        if (!sockets.includes(socket)) return;
        let response;
        try { response = JSON.parse(event.data); } catch { return; }
        const vehicle = response?.vehicle;
        const id = String(response?.id ?? vehicle?.vehicle?.id ?? '').trim();
        const { latitude, longitude } = vehicle?.position || {};
        if (!id || !Number.isFinite(latitude) || !Number.isFinite(longitude) ||
            !coverage.contains([latitude,longitude])) return;
        const timestamp = Number(vehicle.timestamp ?? response.timestamp);
        if(!Number.isFinite(timestamp)||timestamp<=0)return;
        const updated = timestamp * 1000;
        if (Math.abs(Date.now()-updated) > freshness) return;
        const key = agency + ':' + id;
        const existing = markers.get(key);
        if (existing && existing.updated > updated) return;
        const marker = existing?.marker || L.circleMarker([latitude,longitude], {
          radius: label === 'Rail' ? 7 : 5, color:'#ffffff',
          fillColor:label === 'Rail' ? '#873c9a' : '#166d53', fillOpacity:1, weight:2
        }).addTo(layer);
        marker.setLatLng([latitude,longitude]);
        const route = String(response.route_code ?? vehicle.trip?.routeId ?? vehicle.trip?.route_id ?? '').split('-')[0].slice(0,24);
        const direction=vehicle.trip?.direction_id ?? vehicle.trip?.directionId;
        const headsign=String(vehicle.trip?.trip_headsign || vehicle.trip?.tripHeadsign || '').slice(0,80);
        const meta=railMeta.get(route);
        const description = document.createElement('span');
        marker.off('click');marker.on('click',()=>showLine(agency,route,direction));
        description.textContent = (meta?.name || 'LA Metro ' + label) +
          (route ? ' · Line ' + route : '') +
          (headsign ? ' · toward ' + headsign : '') +
          (direction == null ? '' : ' · Direction ' + direction);
        if (existing) marker.setTooltipContent(description);
        else marker.bindTooltip(description);
        markers.set(key,{marker,updated,route,agency,direction,label,headsign,tripId:String(vehicle.trip?.trip_id||vehicle.trip?.tripId||''),latitude,longitude,stopId:String(vehicle.stop_id||vehicle.stopId||''),sequence:Number(vehicle.current_stop_sequence??vehicle.currentStopSequence??NaN)});
        if(filter.value.trim()&&!route.toLowerCase().includes(filter.value.trim().toLowerCase()))layer.removeLayer(marker);else layer.addLayer(marker);
        if (!received) { received = true; update(); }
      });
    }
    connectionTimer = setTimeout(update,10000);
    timer = setInterval(update,15000);
  }

  window.BigLWALiveTransit={vehicles:()=>[...markers.entries()].filter(([,r])=>Date.now()-r.updated<=freshness).map(([id,r])=>({id,updated:r.updated,agency:r.agency,route:r.route,tripId:r.tripId,lat:r.latitude,lng:r.longitude,stopId:r.stopId,sequence:r.sequence})),enable:()=>{if(!sockets.length)start()}};
  button.addEventListener('click', () => sockets.length ? stop() : start());
  window.addEventListener('biglwa:transit-mode',e=>{if(!e.detail){if(sockets.length)stop();return}const bridge=window.BigLWAMapBridge;if(!sockets.length&&bridge?.map&&bridge.L.latLngBounds(...coverageBounds).contains(bridge.map.getCenter()))start()});
  window.addEventListener('pagehide', stop);
})();
