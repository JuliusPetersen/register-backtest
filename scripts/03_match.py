"""Match outages with supplier incidents. Writes data/match.json (one row per supplier and outage) and fetches the text of every incident in a window."""
import concurrent.futures as cf, importlib.util, json, re, sys
from collections import Counter
sys.path.insert(0, 'scripts')
from match import *
spec = importlib.util.spec_from_file_location('status', 'scripts/02_status.py'); status = importlib.util.module_from_spec(spec); spec.loader.exec_module(status)
O = json.load(open('data/outages.json'))['outages']; W = {o['id']: window(o) for o in O}
OUT = {'banking-circle',           # has a bank licence. No bank is part of this test
       'chronosphere'}             # its status address leads to the page of its new owner, Palo Alto Networks
L = {s['slug']: s for s in json.load(open('.cache/lists.json')) if s['slug'] not in OUT}; chain = json.load(open('.cache/chain.json'))
def one_per_page(H):
    """Brands of one group share a status page. Keep the brand whose own domain the page runs on, else the one with the longest list."""
    best = {}
    for h in H:
        s = L.get(h['slug'])
        if not s: continue
        own = s['domain'].split('.')[0] in h['base']
        key = (own, len(s['rows']), h['slug'])
        if h['base'] not in best or key > best[h['base']][0]: best[h['base']] = (key, h)
    seen = {}                            # the same page under two addresses has the same incidents
    for _, h in sorted(best.values(), key=lambda x: x[0], reverse=True):
        sig = tuple(i['code'] for i in h['incidents'][:5]) or h['slug']
        seen.setdefault(sig, h)
    return sorted(seen.values(), key=lambda h: h['slug'])
H = one_per_page([h for h in json.load(open('.cache/history.json')) if 'error' not in h])
AREA = dict(US=r'united states|\busa?\b|u\.s\.|america|virginia|oregon|iowa|ohio|california|washington|\bus-', CH=r'switzerland|\bch\b|z[uü]rich|geneva', IE=r'ireland|\bie\b|\beu\b|\beea\b|europe|dublin|eu-west-1',
            GB=r'united kingdom|\buk\b|\bgb\b|england|britain|london|europe-?west2', JP=r'japan|\bjp\b|asia|apac|tokyo', AE=r'emirates|\buae\b|\bae\b|middle east|dubai|\bme-central')
WORLD = r'global|world|various|multiple|all regions|any|customer|choice|choose|chosen|select'     # the customer picks the place, so it can be anywhere
ROLE = r'host|infrastruct|cloud|server|storage|comput|data ?cent|databas|platform|cdn|content delivery|network|dns|firewall|waf|security|ddos|backup|iaas|paas'
def rules(s, o):
    rows = names(o['provider'], s['rows']); p = o['provider']
    hop = {r['slug'] for r in s['rows'] if r['slug']}
    second = any(re.search({'aws': 'amazon-web|^aws|^amazon', 'google': '^google', 'microsoft': '^microsoft|azure', 'cloudflare': 'cloudflare'}[p], x, re.I) for h in hop for x in chain.get(h, []))
    place = o['area'] == 'global' or any(not r['where'] or re.search(AREA[o['area']] + '|' + WORLD, r['where'], re.I) for r in rows) if rows else False
    role = any(not r['purpose'] or re.search(ROLE, r['purpose'], re.I) for r in rows)
    return dict(provider=bool(rows), place=bool(place), role=role, chain=bool(rows) or second)
SHIFT = (-14, -7, 7, 14)
WIN = {(o['id'], k): window(o, k) for o in O for k in (0,) + SHIFT}
def control(o):
    """Shifted windows that do not touch any outage in the list."""
    return [k for k in SHIFT if not any(overlaps(WIN[o['id'], k], w) for w in W.values()) and WIN[o['id'], k][1] < datetime(2026, 12, 29)]
def main():
    out = []; need = {}
    skipped = Counter(); C = {o['id']: control(o) for o in O}
    for h in H:
        s = L.get(h['slug'])
        if not s: continue
        inc = []
        for i in h['incidents']:
            if i['impact'] == 'maintenance' or re.match(r'\s*\[?scheduled', i['name'], re.I): continue
            t = opened(i['ts'], i['year'], h['tz'])
            if t is None: skipped['time zone'] += 1; continue
            inc.append((t, i))
        first = datetime.strptime(h['created'][:10], '%Y-%m-%d')
        for o in O:
            a, b = W[o['id']]
            if first > a - timedelta(days=14): skipped['page younger than outage'] += 1; continue
            inside = [i for t, i in inc if a <= t <= b]
            ks = C[o['id']]; base = [any(WIN[o['id'], k][0] <= t <= WIN[o['id'], k][1] for t, _ in inc) for k in ks]
            for i in inside: need[(h['slug'], i['code'])] = h['base'] + '/incidents/%s.json' % i['code']
            out.append(dict(slug=h['slug'], outage=o['id'], rules=rules(s, o), codes=[i['code'] for i in inside], base=[sum(base), len(base)]))
    print(len(H), 'suppliers,', len(out), 'supplier and outage pairs,', len(need), 'incident texts,', dict(skipped), flush=True)
    keys = list(need)
    with cf.ThreadPoolExecutor(10) as ex: txt = dict(zip(keys, ex.map(lambda k: status.get(need[k]), keys)))
    inc = {}
    for (slug, code), t in txt.items():
        try: d = json.loads(t)
        except ValueError: inc[slug + '/' + code] = dict(error=t[:20]); continue
        d = d.get('incident', d); ups = d.get('incident_updates') or []
        body = [re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', ' ', u.get('body') or '')).strip() for u in ups]
        inc[slug + '/' + code] = dict(name=d.get('name'), impact=d.get('impact'), started=d.get('started_at') or d.get('created_at'), resolved=d.get('resolved_at'), post=d.get('postmortem_body') or '', body=body[::-1])
    json.dump(inc, open('.cache/incidents.json', 'w')); json.dump(out, open('.cache/match_raw.json', 'w'))
    print(sum('error' in v for v in inc.values()), 'texts not readable')
if __name__ == '__main__': main()
