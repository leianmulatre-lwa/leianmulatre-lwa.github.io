"""Public metadata only. Fixed publisher routes, no visitor location or credentials.
If a source denies access or changes format, preserve the last verified snapshot."""
import concurrent.futures as cf
import datetime as dt
import json, re, unicodedata
import xml.etree.ElementTree as ET
from html.parser import HTMLParser
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.parse import urljoin, urlsplit

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'assets/discovery/civic-law.json'
TODAY=dt.datetime.now(dt.timezone.utc).date().isoformat()
BASE='https://natlawreview.com'
STATES='AL Alabama|AK Alaska|AZ Arizona|AR Arkansas|CA California|CO Colorado|CT Connecticut|DE Delaware|DC District of Columbia|FL Florida|GA Georgia|HI Hawaii|ID Idaho|IL Illinois|IN Indiana|IA Iowa|KS Kansas|KY Kentucky|LA Louisiana|ME Maine|MD Maryland|MA Massachusetts|MI Michigan|MN Minnesota|MS Mississippi|MO Missouri|MT Montana|NE Nebraska|NV Nevada|NH New Hampshire|NJ New Jersey|NM New Mexico|NY New York|NC North Carolina|ND North Dakota|OH Ohio|OK Oklahoma|OR Oregon|PA Pennsylvania|RI Rhode Island|SC South Carolina|SD South Dakota|TN Tennessee|TX Texas|UT Utah|VT Vermont|VA Virginia|WA Washington|WV West Virginia|WI Wisconsin|WY Wyoming'
def get(url):
    with urlopen(Request(url,headers={'User-Agent':'BIGLWA-CivicMetadata/1.0 (+https://biglwa.com)'}),timeout=10) as r:
        if urlsplit(r.url).hostname != urlsplit(url).hostname: raise ValueError('unexpected redirect')
        return r.read(5000000)
class Articles(HTMLParser):
    def __init__(self):
        super().__init__();self.href='';self.parts=[];self.rows={}
    def handle_starttag(self,tag,attrs):
        if tag=='a':
            u=urlsplit(urljoin(BASE,dict(attrs).get('href','')))
            self.href=BASE+u.path if u.scheme=='https' and u.hostname=='natlawreview.com' and u.path.startswith('/article/') else ''
            self.parts=[]
    def handle_data(self,data):
        if self.href:self.parts.append(data)
    def handle_endtag(self,tag):
        if tag=='a' and self.href:
            title=' '.join(' '.join(self.parts).split())
            if 20<=len(title)<=240 and title.lower() not in ('read more','view article'):
                self.rows.setdefault(self.href,{'title':title,'url':self.href})
            self.href='';self.parts=[]
def edition(item):
    code,url=item
    try:
        p=Articles();p.feed(get(url).decode('utf-8','replace'))
        if not p.rows:raise ValueError('No article metadata')
        return code,{'checkedAt':TODAY,'rows':list(p.rows.values())[:12]}
    except Exception as e:
        print(code,'unavailable',type(e).__name__);return code,None
def key(name):
    return re.sub('[^a-z0-9]','',unicodedata.normalize('NFKD',name).lower())
def social():
    root='https://raw.githubusercontent.com/unitedstates/congress-legislators/main/'
    # Upstream public, official congressional social-media directory.
    legislators=json.loads(get(root+'legislators-current.json'))
    accounts={x['id']['bioguide']:x.get('social',{}) for x in json.loads(get(root+'legislators-social-media.json')) if x.get('id',{}).get('bioguide')}
    result={}
    for member in legislators:
        term=member['terms'][-1];n=member['name'];a=accounts.get(member['id']['bioguide'],{})
        if term['end']<=TODAY:continue
        district=term['state']+('-SEN' if term['type']=='sen' else '-%02d'%term['district'])
        urls=[]
        for field,prefix in [('twitter','https://x.com/'),('facebook','https://www.facebook.com/'),('instagram','https://www.instagram.com/'),('youtube','https://www.youtube.com/'),('youtube_id','https://www.youtube.com/channel/')]:
            v=a.get(field)
            if isinstance(v,str) and re.fullmatch(r'[A-Za-z0-9_.@-]{1,100}',v):urls.append(prefix+v)
        if not urls:continue
        names=[n.get('official_full',''),n['first']+' '+n['last'],n.get('nickname',n['first'])+' '+n['last']]
        for name in names:
            if name:result[key(name)]={'district':district,'urls':urls}
    if not result:raise ValueError('empty profiles')
    return result
def recap_feed(spec):
    source,url,needle=spec
    try:
        root=ET.fromstring(get(url))
        rows=[]
        for item in root.findall('.//item'):
            title=' '.join((item.findtext('title') or '').split())
            link=(item.findtext('link') or '').strip()
            date=(item.findtext('pubDate') or '').strip()
            if not title or urlsplit(link).scheme!='https':continue
            if needle and not re.search(needle,title,re.I):continue
            rows.append({'title':title[:220],'url':link,'source':source,'published':date,'detail':source+' · '+date})
        return source,rows[:4] or None
    except Exception as e:
        print(source,'unavailable',type(e).__name__);return source,None
def refresh_recap(old):
    feeds=[('Pew Research Center','https://www.pewresearch.org/publications/feed/',''),('ESPN Sports','https://www.espn.com/espn/rss/news',''),('DOJ · Epstein files','https://www.justice.gov/news/rss?type=press_release','epstein'),('Project 2025 coverage','https://www.pewresearch.org/publications/feed/','project 2025')]
    out=old.setdefault('recap',{})
    with cf.ThreadPoolExecutor(max_workers=4) as pool:
        for source,rows in pool.map(recap_feed,feeds):
            if rows:out[source]={'checkedAt':TODAY,'rows':rows}
    return out
def main():
    old=json.loads(OUT.read_text())
    routes=[('US',BASE+'/Federal-Law-News')]+[(x[:2],BASE+'/jurisdiction/all-states/'+x[3:].lower().replace(' ','-')) for x in STATES.split('|')]
    updated=False
    with cf.ThreadPoolExecutor(max_workers=6) as pool:
        for code,data in pool.map(edition,routes):
            if data:old['scopes'][code]=data;updated=True
    try:old['social']=social();updated=True
    except Exception as e:print('Official profiles unavailable:',type(e).__name__)
    refresh_recap(old)
    if updated:old['checkedAt']=TODAY
    OUT.write_text(json.dumps(old,ensure_ascii=False,indent=2)+'\n')
if __name__=='__main__':main()
