"""Past incident against no past incident among equally talkative suppliers. Writes data/strata.json."""
import json, math, random, re, sys
from collections import defaultdict
sys.path.insert(0, 'scripts')
from match import opened, datetime
from order import reached, by_past
O = {o['id']: o for o in json.load(open('data/outages.json'))['outages']}; E = [e for e in json.load(open('data/order.json')) if e['testable']]
want = {r['slug'] for e in E for r in e['rows']}; when = {}
for h in json.load(open('.cache/history.json')):
    if h['slug'] in want and 'error' not in h:
        when[h['slug']] = [t for t in (opened(i['ts'], i['year']) for i in h['incidents'] if i['impact'] != 'maintenance' and not re.match(r'\s*\[?scheduled', i['name'], re.I)) if t]
def mh(tables):
    """Pooled odds ratio with a 95% interval (Robins, Breslow, Greenland). tables: (a, b, c, d) = past hit, past not, none hit, none not."""
    R = S = P1 = P2 = P3 = 0
    for a, b, c, d in tables:
        n = a + b + c + d
        if not n: continue
        r, s, p, q = a * d / n, b * c / n, (a + d) / n, (b + c) / n
        R += r; S += s; P1 += p * r; P2 += p * s + q * r; P3 += q * s
    if not R or not S: return None
    v = P1 / (2 * R * R) + P2 / (2 * R * S) + P3 / (2 * S * S); o = R / S; k = 1.96 * math.sqrt(v)
    return [round(o, 2), round(o * math.exp(-k), 2), round(o * math.exp(k), 2)]
def spread(S, n_of, reps=400):
    """The same supplier appears in many outages. Draw suppliers, not rows, to get an honest interval."""
    rnd = random.Random(1); per = defaultdict(list)
    for e in S:
        n = n_of(e); rows = sorted(e['rows'], key=lambda r: (n[r['slug']], r['slug'])); cut = len(rows) / 4
        for j, r in enumerate(rows): per[r['slug']].append(((e['id'], int(j // cut)), (0 if r['past'] else 2) + (0 if r['hit'] else 1)))
    keys = sorted(per); vals = []
    for _ in range(reps):
        T = defaultdict(lambda: [0, 0, 0, 0])
        for s in rnd.choices(keys, k=len(keys)):
            for cell, i in per[s]: T[cell][i] += 1
        o = mh(T.values())
        if o: vals.append(o[0])
    vals.sort(); return [vals[int(.025 * len(vals))], vals[int(.975 * len(vals))]]
res = {}
for name, S in (('all', E), ('since_2026', [e for e in E if '-2026-' in e['id']]), ('forward', [e for e in E if e['forward']])):
    raw, strat, show = [], [], defaultdict(lambda: [0, 0, 0, 0]); both = {n: 0 for n in (10, 25, 50, 100)}
    for e in S:
        t0 = datetime.strptime(O[e['id']]['start'], '%Y-%m-%dT%H:%M'); n = {r['slug']: sum(t < t0 for t in when[r['slug']]) for r in e['rows']}
        rows = sorted(e['rows'], key=lambda r: (n[r['slug']], r['slug'])); cut = len(rows) / 4; T = defaultdict(lambda: [0, 0, 0, 0])
        for j, r in enumerate(rows):
            q = int(j // cut); i = (0 if r['past'] else 2) + (0 if r['hit'] else 1); T[q][i] += 1; show[q][i] += 1
        raw.append([sum(T[q][i] for q in T) for i in range(4)]); strat += T.values()
        g = by_past([dict(past=r['past'] * 100000 + n[r['slug']], hit=r['hit']) for r in e['rows']])
        for k in both: both[k] += reached(g, k)
    count = lambda e: {r['slug']: sum(t < datetime.strptime(O[e['id']]['start'], '%Y-%m-%dT%H:%M') for t in when[r['slug']]) for r in e['rows']}
    res[name] = dict(crude=mh(raw), same_talk=mh(strat), by_supplier=spread(S, count), quarters={q: show[q] for q in sorted(show)}, both={k: round(v, 1) for k, v in both.items()})
    print(name, 'crude', res[name]['crude'], 'same talkativeness', res[name]['same_talk'], res[name]['by_supplier'], 'past then activity', res[name]['both'])
    for q in sorted(show): a, b, c, d = show[q]; print('   quarter', q + 1, 'past %d/%d %.1f%%' % (a, a + b, 100 * a / max(1, a + b)), 'none %d/%d %.1f%%' % (c, c + d, 100 * c / max(1, c + d)))
json.dump(res, open('data/strata.json', 'w'), indent=1)
