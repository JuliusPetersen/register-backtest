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
KEY = dict(order=lambda r: (-r['past'], -r['notices'], r['name'].lower()), notices=lambda r: (-r['notices'], r['name'].lower()), past=lambda r: (-r['past'], r['name'].lower()))
def table():
    """One row per company and outage. Same windows, matching rules and age limit as in the first test."""
    F = {f['domain']: f for f in firms()}; H = json.load(open(C + 'history.json')); I = json.load(open(C + 'incidents.json')); fix = json.load(open('data/finance_corrections.json')); rows = []; named = defaultdict(list)
    for o in O:
        a, b = window(o); t0 = datetime.strptime(o['start'], '%Y-%m-%dT%H:%M')
        for h in H:
            if h['slug'] not in F or datetime.strptime(h['created'][:10], '%Y-%m-%d') > a - timedelta(days=14): continue
            inc = [(opened(i['ts'], i['year'], h['tz']), i) for i in h['incidents'] if i['impact'] != 'maintenance' and not re.match(r'\s*\[?scheduled', i['name'], re.I)]; inc = [x for x in inc if x[0]]; best = code = None
            for t, i in inc:
                if not a <= t <= b: continue
                k = h['slug'] + '/' + i['code']; d = I[k]; v = fix.get(k + '@' + o['id'], {}).get('is') or blames(o['provider'], ' '.join([d['name'] or ''] + d['body'] + [d['post']]))
                if v in ('named', 'upstream') and best != 'named' and v != best: best, code = v, h['base'] + '/incidents/' + i['code']
            rows.append(dict(outage=o['id'], slug=h['slug'], name=F[h['slug']]['name'], hit=best, link=code, notices=sum(t < t0 for t, _ in inc), past=sum(p == o['provider'] and s < o['start'] for p, s in named[h['slug']])))
            if best == 'named': named[h['slug']].append((o['provider'], o['start']))
    return rows
def top(rows, how, part=.25):
    """Hits in the first part of the order. The last place counts by the share of it that still fits, so that no order gives exactly this part."""
    by = defaultdict(list); got = n = 0
    for r in rows: by[r['outage']].append(r)
    for R in by.values():
        R.sort(key=KEY[how]); cut = len(R) * part
        got += sum(max(0, min(1, cut - i)) for i, r in enumerate(R) if r['hit']); n += sum(bool(r['hit']) for r in R)
    return got, n
def count():
    rows = table(); first = {p: min(o['start'] for o in O if o['provider'] == p) for p in {o['provider'] for o in O}}; late = {o['id'] for o in O if o['start'] > first[o['provider']]}
    T = [r for r in rows if r['outage'] in late]; got, n = top(T, 'order'); by = defaultdict(list); rnd = random.Random(20261231); draws = []
    for r in T: by[r['slug']].append(r)
    names = sorted(by)
    for _ in range(4000):
        g, m = top([r for s in rnd.choices(names, k=len(names)) for r in by[s]], 'order')
        if m: draws.append(g / m)
    draws.sort(); ci = [draws[int(len(draws) * q)] for q in (.025, .975)]; share = got / n; H = [r for r in T if r['hit']]
    size = Counter(r['outage'] for r in T); rank = {}
    for o in size:
        for i, r in enumerate(sorted((r for r in T if r['outage'] == o), key=KEY['order'])): rank[o, r['slug']] = i + 1
    out = dict(companies=len(firms()), on_a_list=len(names), pairs=len(T), notices=sum(max(r['notices'] for r in R) for R in by.values()), outages=len(size), hits=n, hit_companies=len({r['slug'] for r in H}), outages_with_hits=len({r['outage'] for r in H}), share=round(share, 4), ci=[round(x, 4) for x in ci],
        confirmed=bool(share >= .375 and ci[0] > .25), by_notices=round(top(T, 'notices')[0] / n, 4), by_past=round(top(T, 'past')[0] / n, 4), first_outages={o: sum(bool(r['hit']) for r in rows if r['outage'] == o) for o in {r['outage'] for r in rows} - late},
        rows=[dict(outage=r['outage'], name=r['name'], hit=r['hit'], link=r['link'], past=r['past'], notices=r['notices'], place=rank[r['outage'], r['slug']], of=size[r['outage']]) for r in H],
        list=[dict(name=f['name'], domain=f['domain'], status=f['status'], licence=f['licence']) for f in firms()])
    json.dump(out, open('data/finance.json', 'w'), indent=1, ensure_ascii=False); print({k: v for k, v in out.items() if k not in ('rows', 'list')}); [print(r) for r in out['rows']]
if __name__ == '__main__': dict(fetch=fetch, count=count)[sys.argv[1]]()
