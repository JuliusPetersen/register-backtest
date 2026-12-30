"""Join the status page map with public subcontractor list addresses."""
import csv, json, re, sys
from collections import defaultdict
from urllib.parse import urlparse
AP, SS = sys.argv[1], sys.argv[2:]
norm = lambda t: re.sub(r'[^a-z0-9]', '', t.lower())
def reg(host):
    p = host.lower().split(':')[0].split('.')
    n = 3 if len(p) > 2 and p[-2] in ('co', 'com', 'org') and len(p[-1]) == 2 else 2
    return '.'.join(p[-n:])
lists = defaultdict(set); names = defaultdict(set)
for f in SS:
    for r in csv.DictReader(open(f, encoding='utf8')):
        d = r.get('company_domain') or ''
        if not d or not r.get('source_url'): continue
        lists[reg(d)].add(r['source_url']); names[norm(r['company'])].add(reg(d))
out = []; seen = set()
for v in csv.DictReader(open(AP, encoding='utf8')):
    if v['platform'] != 'statuspage': continue
    host = urlparse(v['base']).netloc; dom = reg(host)
    if dom == 'statuspage.io': dom = None
    by = 'domain'
    if dom not in lists:
        c = names.get(norm(v['name']), set())
        if len(c) != 1: continue
        dom = next(iter(c)); by = 'name'
    if v['base'] in seen: continue
    seen.add(v['base'])
    out.append(dict(slug=v['slug'], name=v['name'], status=v['base'], domain=dom, list_urls=sorted(lists[dom]), matched_by=by))
json.dump(out, open('data/frame.json', 'w'), indent=1)
print(len(out), 'suppliers', sum(o['matched_by'] == 'name' for o in out), 'by name')
