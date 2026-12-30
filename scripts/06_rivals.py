"""Does the call order only find companies that write a lot? Compares it with two other orders. Writes data/rivals.json."""
import json, re, sys
from collections import defaultdict
sys.path.insert(0, 'scripts')
from match import opened, datetime
from order import reached, by_past
O = {o['id']: o for o in json.load(open('data/outages.json'))['outages']}; E = [e for e in json.load(open('data/order.json')) if e['testable']]
hits = json.load(open('.cache/hits.json')); want = {r['slug'] for e in E for r in e['rows']}
when = {}
for h in json.load(open('.cache/history.json')):
    if h['slug'] not in want or 'error' in h: continue
    t = [opened(i['ts'], i['year']) for i in h['incidents'] if i['impact'] != 'maintenance' and not re.match(r'\s*\[?scheduled', i['name'], re.I)]
    when[h['slug']] = sorted(x for x in t if x)
other = defaultdict(list)
for k, (b, _) in hits.items():
    s, o = k.split('@')
    if b == 'named': other[s].append(o)
def groups(e, score): return by_past([dict(past=score(r['slug']), hit=r['hit']) for r in e['rows']])
def total(S, f, n): return round(sum(reached(f(e), n) for e in S), 1)
out = {}
for name, S in (('all', E), ('since_2026', [e for e in E if '-2026-' in e['id']]), ('forward', [e for e in E if e['forward']])):
    start = lambda e: datetime.strptime(O[e['id']]['start'], '%Y-%m-%dT%H:%M')
    ways = dict(past=lambda e: e['groups'], register=lambda e: [(len(e['rows']), e['hit'])],
                writes_most=lambda e: groups(e, lambda s: sum(t < start(e) for t in when[s])),
                other_provider=lambda e: groups(e, lambda s: sum(O[x]['provider'] != O[e['id']]['provider'] and O[x]['start'] < O[e['id']]['start'] for x in other[s])))
    out[name] = dict(outages=len(S), hit=sum(e['hit'] for e in S), named=sum(len(e['rows']) for e in S), reached={w: {n: total(S, f, n) for n in (10, 25, 50, 100, 200)} for w, f in ways.items()})
    print(name, out[name]['hit'], json.dumps(out[name]['reached']))
json.dump(out, open('data/rivals.json', 'w'), indent=1)
