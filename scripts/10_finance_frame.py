"""Second sample: licensed financial firms in Europe that run a public status page. Finds the pages, looks at no incident.
Firms come from the ESMA register of crypto-asset service providers and e-money token issuers (which includes banks that notified) and from Open Banking Tracker (CC BY-NC-SA 4.0, only used to find web addresses).
Usage: python3 -I scripts/10_finance_frame.py <folder with CASPS.csv, EMTWP.csv and obt/>"""
import concurrent.futures as cf, csv, glob, json, os, re, socket, sys, urllib.request
SRC = sys.argv[1]; UA = 'register-backtest research script'
EUROPE = set('AT BE BG CY CZ DE DK EE ES FI FR GR HR HU IE IS IT LI LT LU LV MT NL NO PL PT RO SE SI SK GB CH'.split())
TWO = {'co.uk', 'org.uk', 'com.mt', 'com.cy', 'com.pl', 'com.gr', 'com.ro', 'com.pt', 'com.es', 'co.at', 'com.tr'}
def domain(u):
    m = re.match(r'(?:https?://)?(?:www\d?\.)?([a-z0-9.-]+)', (u or '').strip().lower())
    if not m or '.' not in m[1]: return None
    p = m[1].strip('.').split('.'); return '.'.join(p[-3:] if '.'.join(p[-2:]) in TWO else p[-2:])
firms = {}
def add(dom, name, source, urls=()):
    if not dom: return
    f = firms.setdefault(dom, dict(domain=dom, name=name, source=[], urls=[]))
    if source not in f['source']: f['source'].append(source)
    f['urls'] += [u for u in urls if u and u not in f['urls']]
for file, tag in (('CASPS.csv', 'ESMA CASP'), ('EMTWP.csv', 'ESMA EMT')):
    for r in csv.DictReader(open(os.path.join(SRC, file), encoding='utf-8-sig')):
        for u in re.split(r'[|;,\s]+', r.get('ae_website') or ''): add(domain(u), r.get('ae_commercial_name') or r['ae_lei_name'], tag)
for f in glob.glob(os.path.join(SRC, 'obt/data/account-providers/*.json')):
    try: d = json.load(open(f, encoding='utf8'))
    except ValueError: continue
    if d.get('countryHQ') not in EUROPE: continue
    st = [d.get('statusUrl'), d.get('serviceStatusUrl')] + [x if isinstance(x, str) else (x or {}).get('url') for x in (d.get('apiStatusUrls') or [])]
    add(domain(d.get('websiteUrl')), d.get('name'), 'OBT', st)
def resolves(h):
    try: socket.getaddrinfo(h, 443); return True
    except OSError: return False
def page(base):
    try: t = urllib.request.urlopen(urllib.request.Request(base + '/history.json?page=1', headers={'User-Agent': UA}), timeout=10).read(4_000_000).decode('utf8', 'ignore'); d = json.loads(t)
    except Exception: return None
    return d['page_status']['page'] if isinstance(d, dict) and 'months' in d and 'page_status' in d else None
def probe(f):
    core = f['domain'].split('.')[0]; hosts = ['status.' + f['domain'], core + '.statuspage.io', core + 'status.com'] + [re.sub(r'^https?://', '', u).split('/')[0] for u in f['urls']]
    for h in dict.fromkeys(hosts):
        if not resolves(h): continue
        p = page('https://' + h)
        if p: return dict(f, status='https://' + h, page=p.get('name'), page_url=p.get('url'), created=p.get('created_at'), tz=p.get('time_zone'))
if __name__ == '__main__':
    socket.setdefaulttimeout(6); todo = list(firms.values())
    print(len(todo), 'web addresses', flush=True)
    with cf.ThreadPoolExecutor(48) as ex: res = [r for r in ex.map(probe, todo) if r]
    json.dump(res, open('.cache/finance/pages.json', 'w'), indent=0, ensure_ascii=False)
    print(len(res), 'status pages in the same format')
    for r in sorted(res, key=lambda r: r['domain']): print(r['domain'], '|', r['name'], '|', r['status'], '|', r['page'], '|', '+'.join(r['source']), '|', (r['created'] or '')[:10])
