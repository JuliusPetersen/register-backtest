"""20 October 2026, Google Cloud in London. When did the first status pages name Google? Uses the time of each single update."""
import importlib.util, json, re, sys
sys.path.insert(0, 'scripts')
from datetime import datetime, timezone
from match import NAMES
spec = importlib.util.spec_from_file_location('status', 'scripts/02_status.py'); S = importlib.util.module_from_spec(spec); spec.loader.exec_module(S)
base = {h['slug']: h['base'] for h in json.load(open('.cache/history.json')) if 'error' not in h}; o = 'gcp-2026-10-20'
L = [(k.split('@')[0], base[k.split('@')[0]] + '/incidents/%s.json' % c) for k, (b, c) in json.load(open('.cache/hits.json')).items() if k.endswith('@' + o)]
L += [(r['name'], r['link'] + '.json') for r in json.load(open('data/finance.json'))['rows'] if r['outage'] == o]
utc = lambda s: datetime.fromisoformat(s.replace('Z', '+00:00')).astimezone(timezone.utc).strftime('%H:%M')
out = []
for name, url in L:
    d = json.loads(S.get(url)); d = d.get('incident', d); U = sorted(d['incident_updates'], key=lambda u: u.get('display_at') or u['created_at'])
    said = next((u for u in U if re.search(NAMES['google'], u.get('body') or '', re.I)), None)
    out.append(dict(name=name, link=url[:-5], opened=utc(d.get('started_at') or d['created_at']), first_update=utc(U[0]['created_at']), names_google=utc(said['created_at']) if said else None, title=d['name']))
out.sort(key=lambda x: x['names_google'] or '99'); json.dump(out, open('data/london.json', 'w'), indent=1, ensure_ascii=False); [print(x) for x in out]
