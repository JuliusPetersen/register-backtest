"""Write public/data.json for the page and data/numbers.json for every number quoted in the text."""
import json, re, sys
from collections import defaultdict
sys.path.insert(0, 'scripts')
from match import opened, datetime, names
from order import reached
OUT = json.load(open('data/outages.json'))['outages']; O = {o['id']: o for o in OUT}; E = json.load(open('data/order.json')); L = {s['slug']: s for s in json.load(open('data/lists.json'))}
inc = json.load(open('.cache/incidents.json')); raw = json.load(open('.cache/match_raw.json')); hits = json.load(open('.cache/hits.json')); when = {}; base = {}
used = {r['slug'] for r in raw}
for h in json.load(open('.cache/history.json')):
    if h['slug'] in used and 'error' not in h:
        base[h['slug']] = h['base']
        when[h['slug']] = [t for t in (opened(i['ts'], i['year']) for i in h['incidents'] if i['impact'] != 'maintenance' and not re.match(r'\s*\[?scheduled', i['name'], re.I)) if t]
blamed = defaultdict(list)
for k, (b, c) in hits.items():
    s, o = k.split('@')
    if b == 'named': blamed[s].append(o)
S = [e for e in E if e['testable']]; ids = sorted({r['slug'] for e in S for r in e['rows']}, key=lambda s: L[s]['name'].lower()); ix = {s: i for i, s in enumerate(ids)}
def short(t, n=90): t = re.sub(r'\s+', ' ', t or '').strip(); return t if len(t) <= n else t[:n - 1].rsplit(' ', 1)[0] + '…'
page = dict(companies=[[L[s]['name'], base[s]] for s in ids], outages=[]); at50 = dict(order=0, az=0)
for e in S:
    o = O[e['id']]; t0 = datetime.strptime(o['start'], '%Y-%m-%dT%H:%M'); rows = []
    for r in e['rows']:
        n = sum(t < t0 for t in when[r['slug']]); rows.append((r, n))
    rows.sort(key=lambda x: (-x[0]['past'], -x[1], L[x[0]['slug']]['name'].lower()))
    az = sorted(rows, key=lambda x: L[x[0]['slug']]['name'].lower())
    at50['order'] += sum(bool(r['hit']) for r, _ in rows[:50]); at50['az'] += sum(bool(r['hit']) for r, _ in az[:50])
    hit = {ix[r['slug']]: [1 if r['hit'] == 'named' else 2, r['code'], short(inc[r['slug'] + '/' + r['code']]['name'])] for r, _ in rows if r['hit']}
    past = {ix[r['slug']]: sorted(x for x in blamed[r['slug']] if O[x]['provider'] == o['provider'] and O[x]['start'] < o['start']) for r, _ in rows if r['past']}
    page['outages'].append(dict(id=e['id'], label=o['label'], provider=o['provider'], start=o['start'], end=o['end'], source=o['source'], forward=e['forward'], outside=e['outside'],
                                order=[ix[r['slug']] for r, _ in rows], notices=[n for _, n in rows], hit=hit, past=past))
page['past_labels'] = {o['id']: [o['label'], o['start'][:10]] for o in OUT}
st = json.load(open('data/strata.json')); rv = json.load(open('data/rivals.json')); res = {r['id']: r for r in json.load(open('data/results.json'))}
q = st['all']['quarters']; f = lambda x: round(100 * x[0] / (x[0] + x[1]), 1)
sizes = [len(e['rows']) for e in S]
N = dict(suppliers=len(used), outages_all=len(OUT), outages=len(S), named_min=min(sizes), named_max=max(sizes), calls=sum(sizes), hit=sum(e['hit'] for e in S), silent_pct=round(100 - 100 * sum(e['hit'] for e in S) / sum(sizes)),
         order50=at50['order'], az50=at50['az'], register50=round(rv['all']['reached']['register']['50']), past50=round(rv['all']['reached']['past']['50']), writes50=round(rv['all']['reached']['writes_most']['50']), other50=round(rv['all']['reached']['other_provider']['50']),
         other10=round(rv['all']['reached']['other_provider']['10']), past10=round(rv['all']['reached']['past']['10']),
         fwd_outages=rv['forward']['outages'], fwd_hit=rv['forward']['hit'], fwd50=round(st['forward']['both']['50']), fwd_register50=round(rv['forward']['reached']['register']['50']),
         odds=st['all']['same_talk'][0], odds_lo=round(st['all']['by_supplier'][0], 1), odds_hi=round(st['all']['by_supplier'][1], 1),
         quarters=[[f(v[:2]), f(v[2:]), v[0], v[0] + v[1], v[2], v[2] + v[3]] for v in q.values()], zero=sum(e['hit'] == 0 for e in S),
         per_outage=[[e['id'], len(e['rows']), e['hit'], round(reached([(len(e['rows']), e['hit'])], 50), 1), sum(bool(e2) for e2 in [r in page['outages'][i]['hit'] for r in page['outages'][i]['order'][:50]])] for i, e in enumerate(S)],
         london=dict(named=res['gcp-2026-10-20']['rules']['provider']['warned'], place=res['gcp-2026-10-20']['rules']['place']['warned']), gulf=dict(named=res['aws-2026-03-01']['rules']['provider']['warned'], place=res['aws-2026-03-01']['rules']['place']['warned']),
         cf=dict(named=res['cloudflare-2025-11-18']['rules']['provider']['warned'], silent=res['cloudflare-2025-11-18']['rules']['provider']['silent']), read=len(json.load(open('data/corrections.json'))))
page['quarters'] = N['quarters']; json.dump(page, open('public/data.json', 'w'), separators=(',', ':'), ensure_ascii=False)
json.dump(N, open('data/numbers.json', 'w'), indent=1); print(json.dumps(N))
