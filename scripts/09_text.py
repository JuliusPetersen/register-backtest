"""Put the computed numbers into the text of the page. Every number in a data-n span comes from data/numbers.json."""
import json, re
N = json.load(open('data/numbers.json')); W = 'zero one two three four five six seven eight nine ten'.split()
V = {k: str(v) for k, v in N.items() if isinstance(v, (int, float))}
V.update(zero_word=W[N['zero']], fwd_outages_word=W[N['fwd_outages']], swiss_n=str(N['swiss']['named']['n']), swiss_place_n=str(N['swiss']['place']['n']), swiss_k_word=W[N['swiss']['place']['k']], london_lost_word=W[N['london']['named']['k'] - N['london']['place']['k']], london_place_n=str(N['london']['place']['n']), london_n=str(N['london']['named']['n']), london_k=str(N['london']['named']['k']),
         cf_all=str(N['cf']['named']['k'] + N['cf']['silent']['k']), cf_silent=str(N['cf']['silent']['k']), odds=f"{N['odds']:.1f}")
F = json.load(open('data/finance.json')); A = json.load(open('data/alarm.json')); X = A; A = A['3']; pct = lambda x: str(round(100 * x)); early = sorted(v['before_provider'] for v in A['inside'].values() if v.get('before_provider', 0) > 0); late = sorted(-v['before_provider'] for v in A['inside'].values() if v.get('before_provider', 0) < 0)
V.update(fin_firms=str(F['companies']), fin_hits_low=W[F['hits']], fin_outages=str(F['outages']), fin_first_word=W[round(F['share'] * F['hits'])].capitalize(), fin_notices_word=W[round(F['by_notices'] * F['hits'])], fin_lo=pct(F['ci'][0]), fin_hi=pct(F['ci'][1]), fin_silent=str(F['outages'] - F['outages_with_hits']),
         fin_past_word=W[sum(r['past'] > 0 for r in F['rows'])], alarm_rang=str(len(A['inside'])), alarm_other=str(len(A['other'])), alarm_real=str(sum(x['checked'].startswith('real') for x in A['other'])), alarm_lo=str(early[0]), alarm_hi=str(early[-1]), alarm_google_word=W[sum(v.get('before_provider', 0) > 0 for o, v in A['inside'].items() if o.startswith('gcp'))], alarm_edited=str(X['edited']), alarm_notices=f"{X['notices']:,}", alarm_strict=str(len(X['strict'])), alarm_strict_early_word=W[sum(v.get('before_provider', 0) > 0 for v in X['strict'].values())], alarm_late_lo=str(late[0]), alarm_late_hi=str(late[-1]))
t = open('public/index.html').read(); seen = set()
def fill(m): seen.add(m[1]); return f'<span data-n="{m[1]}">{V[m[1]]}</span>'
t = re.sub(r'<span data-n="(\w+)">[^<]*</span>', fill, t); open('public/index.html', 'w').write(t)
print({k: V[k] for k in sorted(seen)})
