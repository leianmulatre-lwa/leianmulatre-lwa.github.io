"""Inspect sitemap destinations and the metadata served to crawlers."""
from concurrent.futures import ThreadPoolExecutor
from html.parser import HTMLParser
from urllib.request import urlopen
from xml.etree import ElementTree
from pathlib import Path

class Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.title = self.description = self.canonical = self.robots = ''
        self.in_title = False
        self.headings = 0

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == 'title':
            self.in_title = True
        if tag == 'h1':
            self.headings += 1
        if tag == 'link' and a.get('rel') == 'canonical':
            self.canonical = a.get('href')
        if tag == 'meta' and a.get('name') in ('description', 'robots'):
            setattr(self, a['name'], a.get('content', ''))

    def handle_data(self, data):
        if self.in_title:
            self.title += data

    def handle_endtag(self, tag):
        if tag == 'title':
            self.in_title = False

def check(url):
    p = Page()
    try:
        with urlopen(url, timeout=20) as response:
            p.feed(response.read().decode())
            issues = [k for k, v in {
                'redirect': response.url != url, 'canonical': p.canonical != url,
                'description': not p.description, 'title': not p.title,
                'h1 count': p.headings != 1, 'noindex': 'noindex' in p.robots,
                'brand movie intent': url == 'https://biglwa.com/' and
                    'movie' in (p.title + p.description).lower()
            }.items() if v]
            return url, p.title, issues
    except Exception as error:
        return url, '', [str(error)]

if __name__ == '__main__':
    urls = [n.text for n in ElementTree.parse(Path(__file__).resolve().parents[1] / 'sitemap.xml').iterfind('.//{*}loc')]
    titles = set()
    with ThreadPoolExecutor(5) as pool:
        for url, title, issues in pool.map(check, urls):
            if title and title in titles:
                issues.append('duplicate title')
            titles.add(title)
            print(url, title, ', '.join(issues) or 'OK', sep=' | ', flush=True)
