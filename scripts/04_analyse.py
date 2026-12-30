"""Turn matches into hit rates per outage and warning rule. Writes data/results.json."""
import json, math, os, sys
from collections import defaultdict
sys.path.insert(0, 'scripts')
from match import blames
RULES = ('provider', 'place', 'role', 'chain')
def past(rows, O, hit):
    """Rule 5 and its control. Marks each pair with the providers this supplier had blamed by name before the outage began."""
    start = {o['id']: o['start'] for o in O}; prov = {o['id']: o['provider'] for o in O}; blamed = defaultdict(list)
    for (s, o), (b, _) in hit.items():
        if b == 'named': blamed[s].append((start[o], prov[o]))
    first = {p: min(o['start'] for o in O if o['provider'] == p) for p in set(prov.values())}
    for r in rows:
        o = r['outage']; before = {p for t, p in blamed[r['slug']] if t < start[o]}
        r['testable'] = start[o] > first[prov[o]]
        r['rules']['past'] = r['rules']['provider'] and prov[o] in before
        r['control'] = r['rules']['provider'] and prov[o] not in before and bool(before)
def wilson(k, n, z=1.96):
    if not n: return None
    p = k / n; d = 1 + z * z / n; m = p + z * z / (2 * n); s = z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n))
    return [round((m - s) / d, 4), round((m + s) / d, 4)]
def classify(rows, inc, prov, fix):
    out = {}
    for r in rows:
        best = None; code = None
        for c in r['codes']:
            k = r['slug'] + '/' + c; i = inc.get(k)
            if not i or i.get('error'): continue
            b = fix.get(k + '@' + r['outage'], {}).get('is') or blames(prov[r['outage']], ' '.join([i['name'] or ''] + i['body'] + [i['post']]))
            if b in ('none', None): continue
            if best is None or (best == 'upstream' and b == 'named'): best, code = b, c
        out[(r['slug'], r['outage'])] = (best, code)
    return out
def rate(k, n): return dict(k=k, n=n, ci=wilson(k, n))
def main():
    O = json.load(open('data/outages.json'))['outages']; prov = {o['id']: o['provider'] for o in O}
    rows = json.load(open('.cache/match_raw.json')); inc = json.load(open('.cache/incidents.json'))
    fix = json.load(open('data/corrections.json')) if os.path.exists('data/corrections.json') else {}
    hit = classify(rows, inc, prov, fix); by = defaultdict(list); past(rows, O, hit)
    for r in rows: by[r['outage']].append(r)
    res = []
    for o in O:
        R = by[o['id']]; H = lambda r: hit[(r['slug'], r['outage'])][0]; e = dict(id=o['id'], suppliers=len(R), rules={})
        for q in RULES + ('past',):
            if q == 'past' and not R[0]['testable']: continue
            w = [r for r in R if r['rules'][q]]; s = [r for r in R if not r['rules'][q]]
            e['rules'][q] = dict(warned=rate(sum(bool(H(r)) for r in w), len(w)), silent=rate(sum(bool(H(r)) for r in s), len(s)))
        c = [r for r in R if r['control']]
        if R[0]['testable']: e['control'] = rate(sum(bool(H(r)) for r in c), len(c))
        w = [r for r in R if r['rules']['provider']]; s = [r for r in R if not r['rules']['provider']]
        anyi = lambda x: rate(sum(bool(r['codes']) for r in x), len(x)); base = lambda x: round(sum(r['base'][0] for r in x) / max(1, sum(r['base'][1] for r in x)), 4)
        e.update(any_warned=anyi(w), any_silent=anyi(s), base_warned=base(w), base_silent=base(s), named=sum(H(r) == 'named' for r in R), upstream=sum(H(r) == 'upstream' for r in R))
        res.append(e)
    json.dump(res, open('data/results.json', 'w'), indent=1); json.dump({'%s@%s' % k: v for k, v in hit.items() if v[0]}, open('.cache/hits.json', 'w'))
    for o, e in zip(O, res):
        if 'control' in e: print('%-22s provider %d/%d | past %d/%d | control %d/%d | named hits outside past %d' % (e['id'], *[e['rules']['provider']['warned'][k] for k in 'kn'], *[e['rules']['past']['warned'][k] for k in 'kn'], *[e['control'][k] for k in 'kn'], e['rules']['past']['silent']['k']))
    for o, e in zip(O, res):
        q = e['rules']; f = lambda x: '%d/%d' % (x['k'], x['n'])
        print('%-22s warned %-9s silent %-8s | place %-9s %-8s | chain silent %-7s | any %.0f%% vs base %.0f%% ; silent any %.0f%% base %.0f%%' % (e['id'], f(q['provider']['warned']), f(q['provider']['silent']), f(q['place']['warned']), f(q['place']['silent']), f(q['chain']['silent']),
              100 * e['any_warned']['k'] / max(1, e['any_warned']['n']), 100 * e['base_warned'], 100 * e['any_silent']['k'] / max(1, e['any_silent']['n']), 100 * e['base_silent']))
if __name__ == '__main__': main()
