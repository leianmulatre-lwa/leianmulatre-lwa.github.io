"""Publish bounded, dated GTFS timetable snapshots. No rider data or credentials."""
import csv, datetime as dt, io, json, pathlib, sys, urllib.request, zipfile
from zoneinfo import ZoneInfo
from collections import defaultdict

FEEDS=[
 ("la-bus","LA Metro bus","America/Los_Angeles","LACMTA","https://gitlab.com/LACMTA/gtfs_bus/raw/master/gtfs_bus.zip"),
 ("la-rail","LA Metro rail","America/Los_Angeles","LACMTA_Rail","https://gitlab.com/LACMTA/gtfs_rail/raw/master/gtfs_rail.zip"),
 ("rochester","Rochester Public Transit","America/Chicago","","https://hub-mndot-prod.camsys-apps.com/static/v1/gtfs/rochester-mn-us/rochester.zip"),
]
def secs(value):
    try:
        h,m,s=map(int,value.split(":"))
        return h*3600+m*60+s if 0<=h<=47 and 0<=m<60 and 0<=s<60 else None
    except (ValueError,AttributeError): return None

def build(feed,out):
    key,name,tz,live,url=feed
    with urllib.request.urlopen(urllib.request.Request(url,headers={"User-Agent":"BIGLWA transit timetable"}),timeout=22) as response:
        raw=response.read(80_000_001)
    if len(raw)>80_000_000: raise ValueError("oversize archive")
    z=zipfile.ZipFile(io.BytesIO(raw))
    def rows(name):
        if name not in z.namelist(): return iter(())
        if z.getinfo(name).file_size>250_000_000: raise ValueError("oversize GTFS table")
        return csv.DictReader(io.TextIOWrapper(z.open(name),encoding="utf-8-sig",newline=""))
    stops={}
    for r in rows("stops.txt"):
        try:
            lat,lon=float(r["stop_lat"]),float(r["stop_lon"])
            if -90<=lat<=90 and -180<=lon<=180: stops[r["stop_id"]]=[r["stop_name"],lat,lon]
        except (KeyError,ValueError): pass
    routes={r["route_id"]:[r.get("route_short_name") or r.get("route_long_name") or r["route_id"],r.get("route_color") or "247453"] for r in rows("routes.txt")}
    trips={r["trip_id"]:[r["service_id"],r["route_id"],r.get("trip_headsign",""),r.get("direction_id","")] for r in rows("trips.txt") if r["route_id"] in routes}
    calendar=list(rows("calendar.txt"));exceptions=defaultdict(dict)
    for r in rows("calendar_dates.txt"): exceptions[r["date"]][r["service_id"]]=r["exception_type"]
    today=dt.datetime.now(ZoneInfo(tz)).date()
    services={}
    for offset in range(-1,8):
        day=today+dt.timedelta(days=offset);d=day.strftime("%Y%m%d")
        active={r["service_id"] for r in calendar if r["start_date"]<=d<=r["end_date"] and r[day.strftime("%A").lower()]=="1"}
        for service,kind in exceptions[d].items():
            if kind=="1":active.add(service)
            elif kind=="2":active.discard(service)
        services[day.isoformat()]=active
    wanted=set().union(*services.values())
    trips={k:v for k,v in trips.items() if v[0] in wanted}
    times=defaultdict(list)
    for r in rows("stop_times.txt"):
        tid=r["trip_id"]
        if tid not in trips or r["stop_id"] not in stops:continue
        a,b=secs(r.get("arrival_time")),secs(r.get("departure_time"))
        if a is None or b is None or b<a:continue
        times[tid].append([int(r["stop_sequence"]),r["stop_id"],a,b,int(r.get("pickup_type") or 0),int(r.get("drop_off_type") or 0)])
    # Frequency-based services are not exact timetables; exclude rather than invent.
    frequencies={r["trip_id"] for r in rows("frequencies.txt")}
    patterns=[]
    by_service=defaultdict(list)
    for tid,v in trips.items():
        seq=sorted(times.get(tid,[]))
        if len(seq)<2 or tid in frequencies or any(x[3]>y[2] for x,y in zip(seq,seq[1:])):continue
        by_service[v[0]].append([tid,v[1],v[2],v[3],seq])
    folder=out/key;folder.mkdir(parents=True,exist_ok=True)
    def save(path,value):path.write_text(json.dumps(value,ensure_ascii=False,separators=(",",":")),encoding="utf-8")
    dates=[]
    for day,active in services.items():
        entries=[trip for service in sorted(active) for trip in by_service[service]]
        if not entries:continue
        # Unix midnight for the GTFS service day; noon minus 12h handles DST.
        date=dt.date.fromisoformat(day)
        midnight=int(dt.datetime.combine(date,dt.time(12),ZoneInfo(tz)).timestamp()-43200)
        save(folder/(day+".json"),{"start":midnight,"trips":entries});dates.append(day)
    if not dates:raise ValueError("no scheduled service")
    save(folder/"stops.json",{"stops":stops,"routes":routes})
    return {"id":key,"name":name,"timezone":tz,"live":live,"dates":dates,"source":url}

def main():
    out=pathlib.Path(sys.argv[1]);out.mkdir(parents=True,exist_ok=True);feeds=[]
    for feed in FEEDS:
        try:feeds.append(build(feed,out))
        except Exception as exc:print("Transit feed unavailable:",feed[0],str(exc))
    (out/"index.json").write_text(json.dumps({"version":1,"checkedAt":dt.datetime.now(dt.timezone.utc).isoformat(),"feeds":feeds}),encoding="utf-8")
if __name__=="__main__":main()
