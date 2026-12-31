"""Second test on licensed financial companies. The plan is docs/PLAN_FINANCE.md. Step 1 (fetch) reads the histories, step 2 (count) needs no network."""
import concurrent.futures as cf, importlib.util, json, os, random, re, sys
from collections import Counter, defaultdict
from datetime import datetime, timedelta
sys.path.insert(0, 'scripts')
from match import opened, window, blames
C = '.cache/finance/'; O = json.load(open('data/outages.json'))['outages']
def host(u): m = re.match(r'(?:https?://)?(?:www\.)?([^/:?]+)', (u or '').lower()); return m[1] if m else ''
def firms():
    """A page counts when it runs on the company's own address or links to it. A shared address with only the same name does not count."""
    fixed = json.load(open('data/finance_firms.json')); L = json.load(open('.cache/lists.json')); first = {s['domain'] for s in L}; out = {}
    for r in json.load(open(C + 'pages.json')):
        on = host(r['status']); to = host(r['page_url']); d = r['domain']
        if not (on.endswith('.' + d) or to == d or to.endswith('.' + d)): continue
        if d in fixed['left_out'] or d in first: continue
        out.setdefault(r['page'], dict(domain=d, name=fixed['names'].get(d) or r['page'], status=r['status'], source=r['source'], licence='ESMA register' if any('ESMA' in s for s in r['source']) else fixed['licence'][d]))
    return sorted(out.values(), key=lambda f: f['name'].lower())
def fetch():
    spec = importlib.util.spec_from_file_location('status', 'scripts/02_status.py'); S = importlib.util.module_from_spec(spec); spec.loader.exec_module(S)
    F = firms(); W = [window(o) for o in O]
    with cf.ThreadPoolExecutor(12) as ex: H = list(ex.map(lambda f: S.history(dict(slug=f['domain'], status=f['status'])), F))
    json.dump(H, open(C + 'history.json', 'w')); need = {}
    for h in H:
        for i in h.get('incidents', []):
            t = opened(i['ts'], i['year'], h['tz'])
            if t and i['impact'] != 'maintenance' and any(a <= t <= b for a, b in W): need[h['slug'] + '/' + i['code']] = h['base'] + '/incidents/%s.json' % i['code']
    with cf.ThreadPoolExecutor(10) as ex: T = dict(zip(need, ex.map(S.get, need.values())))
    inc = {}
    for k, t in T.items():
        try: d = json.loads(t)
        except ValueError: inc[k] = dict(error=t[:20]); continue
        d = d.get('incident', d); body = [re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', ' ', u.get('body') or '')).strip() for u in d.get('incident_updates') or []]
        inc[k] = dict(name=d.get('name'), post=d.get('postmortem_body') or '', body=body[::-1])
    json.dump(inc, open(C + 'incidents.json', 'w'))
    print(len(F), 'companies,', sum('error' not in h for h in H), 'histories,', len(need), 'notices in a window,', sum('error' in v for v in inc.values()), 'not readable'); print([(h['slug'], h['error']) for h in H if 'error' in h])
if __name__ == '__main__' and sys.argv[1:] == ['fetch']: fetch()
