import runpy, json
A = runpy.run_path('scripts/15_alarm.py', run_name='m')['alarms']; F = json.load(open('data/finance.json')); D = json.load(open('data/alarm.json')); O = json.load(open('data/outages.json'))['outages']
def n(s, at): return dict(slug=s, at='2026-01-01T' + at)
def test_three_companies_ring(): assert [a['at'][11:] for a in A([n('a', '10:00'), n('b', '10:20'), n('c', '10:55')], 3)] == ['10:55']
def test_one_company_three_times_is_silent(): assert A([n('a', '10:00'), n('a', '10:20'), n('a', '10:55')], 3) == []
def test_too_slow_is_silent(): assert A([n('a', '10:00'), n('b', '10:50'), n('c', '11:01')], 3) == []
def test_one_alarm_per_trouble(): assert len(A([n(s, f'10:{i:02d}') for i, s in enumerate('abcdefgh')], 3)) == 1
def test_every_extra_alarm_was_read(): assert all(x['checked'].split(',')[0] in ('real', 'unclear') for x in D['3']['other'])
def test_alarms_add_up(): assert len(D['3']['inside']) <= len(O) == 22 and all(v['minutes'] >= 0 for v in D['3']['inside'].values())
def test_finance_share(): assert round(sum(r['place'] <= r['of'] / 4 for r in F['rows']) / len(F['rows']), 2) == round(F['share'], 2) == .67
def test_finance_pass_mark(): assert F['confirmed'] == (F['share'] >= .375 and F['ci'][0] > .25)
