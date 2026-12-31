"""Invented example files for the page that reads own files. 60 invented banks and 4 invented providers in the official formats:
registers as plain-csv packages of the EBA, incident reports as JSON of the ESAs' schema. Nothing in them is real, and no result can be drawn from them."""
import io, json, random, zipfile
from datetime import datetime, timedelta
R = random.Random(7); Q = random.Random(11); N = 60; T0 = (2026, 12, 31, 0, 0, 0)
lei = lambda kind, i: ('INVENTED' + kind)[:13].ljust(13, 'X') + '%05d' % i + '00'
PROV = {'north': (lei('NORTH', 1), 'Northcloud Holding (invented)', lei('NORTH', 1)), 'north_eu': (lei('NORTH', 2), 'Northcloud Europe Ltd (invented)', lei('NORTH', 1)),
        'north_old': (lei('NORTH', 9), 'Northcloud Services SA (invented)', ''),              # the same group, but filed without its parent
        'south': (lei('SOUTH', 1), 'Southcloud Inc (invented)', lei('SOUTH', 1)), 'desk': (lei('DESK', 1), 'Desk Software GmbH (invented)', lei('DESK', 1)), 'pay': (lei('PAY', 1), 'Card Switch BV (invented)', lei('PAY', 1))}
HARD = ['eba_ZZ:x959', 'eba_ZZ:x960', 'eba_ZZ:x961', 'eba_ZZ:x962']
def table(cols, rows):
    q = lambda v: '"%s"' % str(v).replace('"', '""') if any(c in str(v) for c in ',"\n') else str(v)
    return '\r\n'.join([','.join(cols)] + [','.join(q(v) for v in r) for r in rows]) + '\r\n'
def pack(files):
    b = io.BytesIO()
    with zipfile.ZipFile(b, 'w', zipfile.ZIP_DEFLATED) as z:
        for n, d in files: z.writestr(zipfile.ZipInfo(n, T0), d, zipfile.ZIP_DEFLATED)
    return b.getvalue()
banks = [dict(id=lei('BANK', i + 1), name='Bank %02d (invented)' % (i + 1), weak=R.random() ** 2, talk=R.random()) for i in range(N)]
files = []
for b in banks:
    uses = [R.choices(['north', 'north_eu', 'north_old'], [2, 6, 1])[0]] if R.random() < .85 else []
    uses += [p for p, s in (('south', .5), ('desk', .9), ('pay', .6)) if R.random() < s]; b['uses'] = uses; b['critical'] = {}
    rto = {'F1': Q.choice([1, 2, 2, 4, 4, 8, 0]), 'F2': Q.choice([2, 4, 4, 8, 12, 0]), 'F3': Q.choice([24, 48]), 'F4': 0}      # hours, 0 means that no target is set
    F = [('F1', 'Payments', True), ('F2', 'Online banking', True), ('F3', 'Reporting', False), ('F4', 'Office work', False)]
    c22, c52, c71 = [], [], []; no = int(b['name'][5:7]); b['sub'] = (lei('SUB', no), 'Bank %02d Leasing (invented)' % no) if no % 10 == 5 else None      # six groups with one subsidiary
    for k, p in enumerate(uses):
        con = 'C-%d' % (k + 1); f = R.choices(F[:3], [2, 2, 1])[0] if p != 'desk' else F[3]; b['critical'][p] = f[2]; code = PROV[p][0]; sub = p.startswith('north') and R.random() < .35; direct = PROV['pay'][0] if sub else code
        c22.append((con, b['id'], direct, 'eba_qCO:qx2000', f[0], 'eba_TA:S17')); c52.append((con, 'eba_TA:S17', direct, 'eba_qCO:qx2000', 1, '', ''))
        if sub: c52.append((con, 'eba_TA:S17', code, 'eba_qCO:qx2000', 2, direct, 'eba_qCO:qx2000'))
        if b['sub']: c22.append(('S-%d' % (k + 1), b['sub'][0], code, 'eba_qCO:qx2000', 'F1', 'eba_TA:S17')); c52.append(('S-%d' % (k + 1), 'eba_TA:S17', code, 'eba_qCO:qx2000', 1, '', ''))
        if f[2]: c71.append((con, code, 'eba_qCO:qx2000', 'eba_TA:S17', R.choice(HARD)))
    codes = sorted({r[2] for r in c52}); pr = [v for v in PROV.values() if v[0] in codes]
    root = '%s.%s_DE_DORA010100_DORA_2025-12-31_20260315120000000' % (b['id'], 'CON' if b['sub'] else 'IND'); rs = Q.choice([12, 24, 48])
    tab = {'b_01.01': (('c0010', 'c0020', 'c0030', 'c0040'), [(b['id'], b['name'], 'eba_GA:DE', 'eba_CT:x12')]),
           'b_01.02': (('c0010', 'c0020'), [(b['id'], b['name'])] + ([b['sub']] if b['sub'] else [])),
           'b_02.02': (('c0010', 'c0020', 'c0030', 'c0040', 'c0050', 'c0060'), c22),
           'b_05.01': (('c0010', 'c0020', 'c0050', 'c0110', 'c0120'), [(c, 'eba_qCO:qx2000', n, par, 'eba_qCO:qx2000' if par else '') for c, n, par in pr]),
           'b_05.02': (('c0010', 'c0020', 'c0030', 'c0040', 'c0050', 'c0060', 'c0070'), c52),
           'b_06.01': (('c0010', 'c0030', 'c0040', 'c0050', 'c0080'), [(a, n, b['id'], 'eba_BT:x28' if y else 'eba_BT:x29', rto[a]) for a, n, y in F] + ([('F1', 'Leasing contracts', b['sub'][0], 'eba_BT:x28', rs)] if b['sub'] else [])),
           'b_07.01': (('c0010', 'c0020', 'c0030', 'c0040', 'c0050'), c71)}
    files.append(('registers/%s.zip' % root, pack([('%s/reports/%s.csv' % (root, k), table(*v)) for k, v in tab.items()])))
def report(b, at, prov, n, stage='final_report', who=None):
    code, called = who or (b['id'], b['name'])
    t = lambda d: d.strftime('%Y-%m-%dT%H:%M:%SZ'); name = PROV[prov][1] if prov else ''
    new = '%s;%s;LEI;invented' % (name, PROV[prov][0]) if prov and at >= datetime(2026, 9, 16) else (R.choice([name, name.split(' (')[0]]) if prov else '')
    d = dict(incidentSubmission=stage, reportCurrency='EUR', submittingEntity=dict(entityType='SUBMITTING_ENTITY', name=called, code=code), affectedEntity=[dict(entityType='AFFECTED_ENTITY', name=called, affectedEntityType=['credit_institution'], LEI=code)],
             incident=dict(financialEntityCode='INC-%03d' % n, detectionDateTime=t(at + timedelta(minutes=20)), classificationDateTime=t(at + timedelta(hours=3)), incidentDescription='Invented incident', originatesFromThirdPartyProvider=new))
    if stage != 'initial_notification':
        d['incident']['incidentOccurrenceDateTime'] = t(at); m = round(60 * min(90, Q.lognormvariate(.6 + 1.3 * b['weak'], .8)))
        d['impactAssessment'] = dict(serviceImpact=dict(serviceDowntime='%02d:%02d:%02d' % (m // 1440, m % 1440 // 60, m % 60))); d['informationDurationServiceDowntimeActualOrEstimate'] = Q.choice(['actual_figures', 'actual_figures', 'estimates'])
    return ('reports/%s_%03d_%s.json' % (b['id'], n, stage[:3]), json.dumps(d, indent=1))
seq = {b['id']: 0 for b in banks}
def add(b, at, prov):
    seq[b['id']] += 1; who = b['sub'] if b['sub'] and Q.random() < .5 else None; files.extend(report(b, at, prov, seq[b['id']], s, who) for s in ('initial_notification', 'final_report'))
for start, p, share in ((datetime(2025, 3, 4, 7), 'north', .45), (datetime(2025, 6, 11, 13), 'south', .4), (datetime(2025, 8, 19, 9), 'north', .5), (datetime(2025, 11, 25, 6), 'north', .35), (datetime(2026, 2, 17, 15), 'south', .4), (datetime(2026, 4, 9, 10), 'north', .5), (datetime(2026, 7, 2, 8), 'north', .3), (datetime(2026, 10, 14, 11), 'north', .45)):
    for b in banks:
        q = [u for u in b['uses'] if u.startswith(p) and b['critical'][u]]     # a major incident hits a critical or important function
        if q and R.random() < share * (.15 + 1.6 * b['weak']): add(b, start + timedelta(minutes=R.randint(5, 300)), q[0])
for b in banks:                                      # incidents of their own
    for _ in range(int(b['talk'] * 4)): add(b, datetime(2025, 2, 1) + timedelta(hours=R.randint(0, 16000)), None)
open('public/example.zip', 'wb').write(pack(sorted(files))); print(len(files), 'files,', len(banks), 'banks')
