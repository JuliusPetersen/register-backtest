import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import * as R from '../public/register.js';
const enc = s => new TextEncoder().encode(s);
const load = async path => { const x = await R.read('x.zip', new Uint8Array(readFileSync(path))); return { ...x, inc: R.incidents(x.reports, x.banks) }; };
test('csv reads quotes, line breaks, any column order and a byte order mark', () => {
  assert.deepEqual(R.csv('\uFEFFc0020,C0010\r\n"a, ""b""\nc",1\r\n\r\n'), [{ c0020: 'a, "b"\nc', c0010: '1' }]); assert.deepEqual(R.csv('c0010\n'), []); });
test('field 2.8 is read in the format of September 2026 and as free text', () => {
  const d = v => ({ affectedEntity: [{ LEI: 'B1' }], incident: { detectionDateTime: '2026-10-20T07:00:00Z', originatesFromThirdPartyProvider: v } });
  assert.deepEqual([R.report(d('Cloud X Ltd;CODE1;LEI;"public statement"'))[0].name, R.report(d('Cloud X Ltd;CODE1;LEI;x'))[0].code], ['Cloud X Ltd', 'CODE1']);
  assert.equal(R.report(d('Cloud X'))[0].name, 'Cloud X'); assert.equal(R.report(d(''))[0].name, ''); assert.throws(() => R.report({ incident: {} }), /date/); });
test('names are compared without legal forms', () => { assert.equal(R.plain('Cloud X EMEA Ltd.'), R.plain('CLOUD X, Inc')); assert.notEqual(R.plain('Cloud X'), R.plain('Cloud Y'));
  for (const n of ['Amazon Web Services EMEA S.A.R.L.', 'Amazon Web Services EMEA S.à r.l.', 'Amazon Web Services (AWS), Inc.', 'AMAZON WEB SERVICES EMEA SARL']) assert.equal(R.plain(n), 'amazon web services');
  assert.equal(R.plain('Cloud X S.p.A.'), 'cloud x'); assert.equal(R.plain('Cloud X B.V.'), 'cloud x'); });
const bank = (id, code, o = {}) => R.register({ 'b_01.01': [{ c0010: id, c0020: id }], 'b_02.02': [{ c0010: 'C1', c0030: o.direct ?? code, c0050: 'F1' }], 'b_05.02': [{ c0010: 'C1', c0030: code, c0050: o.direct ? '2' : '1' }], 'b_06.01': [{ c0010: 'F1', c0030: 'Payments', c0050: o.critical === false ? 'eba_BT:x29' : 'eba_BT:x28' }], 'b_05.01': [{ c0010: code, c0050: o.name ?? 'Cloud X', c0110: o.parent ?? 'P' }], 'b_07.01': [{ c0010: 'C1', c0020: code, c0050: 'eba_ZZ:x959' }] });
test('codes of one parent form one provider, and the most frequent parent wins', () => {
  const g = R.groups([bank('A', 'X1'), bank('B', 'X2'), bank('C', 'X2'), bank('D', 'X2', { parent: 'OTHER' })]); assert.equal(g[0].id, 'P'); assert.equal(g[0].banks.size, 4); });
test('the order uses past incidents first, then all incidents, and nothing from the future', () => {
  const B = [bank('A', 'X1'), bank('B', 'X1'), bank('C', 'X1', { critical: false }), bank('D', 'X1')], g = R.groups(B)[0], r = (bank, at, code = '', ref = String(at)) => ({ bank, at, known: at, stage: 2, code, name: '', ref });
  const inc = R.incidents([r('B', 1, 'X1'), r('C', 1), r('C', 2), r('D', 9, 'X1'), r('D', 10, 'X1')]);
  const o = R.callOrder(B, inc, g, 5); assert.deepEqual(o.map(x => x.id), ['B', 'C', 'A', 'D']); assert.deepEqual([o[0].past, o[1].all, o[3].past], [1, 2, 0]);
  assert.deepEqual(R.callOrder(B, inc, g, 5, true).map(x => x.id), ['B', 'A', 'D']); assert.deepEqual([o[0].functions, o[0].hard, o[1].functions], [['Payments'], 3, []]); });
test('a subcontractor is found through the supply chain', () => { const b = bank('A', 'X1', { direct: 'Y' }); assert.equal(b.uses.get('X1').rank, 2); assert.equal(b.uses.get('Y').rank, 1); assert.deepEqual([...b.uses.get('X1').functions], ['Payments']); });
test('initial and final report count as one incident and keep the provider', () => {
  const i = R.incidents([{ bank: 'A', ref: '1', at: 5, known: 5, stage: 0, name: '', code: '' }, { bank: 'A', ref: '1', at: 3, known: 9, stage: 2, name: 'Cloud X', code: 'X1' }]); assert.equal(i.length, 1); assert.deepEqual([i[0].at, i[0].known, i[0].says.at(-1).code], [3, 5, 'X1']); });
const say = (o = {}) => ({ bank: 'A', ref: '1', at: 1, known: 1, stage: 0, name: '', code: '', ...o });
test('the latest stage decides which provider is named, in any order of the files', () => {
  const B = [bank('A', 'X1'), bank('B', 'Y1', { name: 'Desk Y', parent: 'Q' })], G = R.groups(B), x = G.find(g => g.id === 'P'), y = G.find(g => g.id === 'Q'), L = [say({ code: 'X1' }), say({ stage: 2, known: 50, name: 'Desk Y' })];
  for (const o of [L, [...L].reverse()]) { const [i] = R.incidents(o); assert.deepEqual([R.points(i, x), R.points(i, y), R.points(i, x, 20), R.points(i, y, 20)], [null, 'name', 'code', null]); } });
test('a code of another provider is not overruled by a similar name', () => { const G = R.groups([bank('A', 'X1'), bank('B', 'Y1', { parent: 'Q' })]), [i] = R.incidents([say({ name: 'Cloud X', code: 'Y1' })]); assert.deepEqual(G.map(g => [g.id, R.points(i, g)]).sort(), [['P', null], ['Q', 'code']]); });
test('an abbreviation fits, and names that fit nothing are listed', () => {
  const G = R.groups([bank('A', 'X1', { name: 'Amazon Web Services EMEA SARL' })]), I = R.incidents([say({ name: 'AWS' }), say({ ref: '2', name: 'Other Ltd' }), say({ ref: '3' })]); assert.equal(R.points(I[0], G[0]), 'name'); assert.deepEqual([...R.unmatched(I, G)], [['Other Ltd', 1]]); });
test('an incident taken back as not major does not count', () => assert.equal(R.incidents([say(), say({ stage: 2, minor: true })]).length, 0));
test('an incident of a subsidiary counts for the group, unless it filed its own register', () => {
  const reg = (id, uses) => R.register({ 'b_01.01': [{ c0010: id }], 'b_02.02': uses.map(u => ({ c0010: 'C', c0020: u, c0030: 'X1' })) }), group = reg('G', ['G', 'S1', 'S2']), I = [say({ bank: 'S1' }), say({ bank: 'S2' })];
  assert.deepEqual(R.incidents(I, [group]).map(i => i.bank), ['G', 'G']); assert.deepEqual(R.incidents(I, [group, reg('S2', ['S2'])]).map(i => i.bank), ['G', 'S2']); });
test('an empty parent is not a vote', () => { const g = R.groups([bank('A', 'X1', { parent: '' }), bank('B', 'X1', { parent: '' }), bank('C', 'X1')]); assert.deepEqual([g.length, g[0].id, g[0].banks.size], [1, 'P', 3]); });
test('a single incident before an outage does not split it', () => {
  const B = 'ABCDEF'.split('').map(x => bank(x, 'X1')), g = R.groups(B)[0], h = 36e5, I = R.incidents([['F', 0], ['A', 23], ['B', 23.5], ['C', 25], ['D', 26]].map(([b, t]) => say({ bank: b, at: t * h, known: t * h, code: 'X1' })));
  assert.deepEqual(R.outages(I, g).map(o => [o.start / h, [...o.banks].sort().join('')]), [[23, 'ABCD']]); });
// A ZIP without compression, enough for the reader.
function zip(files) {
  const parts = [], dir = []; let at = 0; const b = (...n) => { const u = new Uint8Array(n.reduce((s, x) => s + x[1], 0)), v = new DataView(u.buffer); let p = 0; for (const [x, w] of n) { w === 4 ? v.setUint32(p, x, true) : v.setUint16(p, x, true); p += w; } return u; };
  for (const [name, s] of files) { const n = enc(name), d = enc(s); dir.push(b([0x02014b50, 4], [0, 2], [0, 2], [0, 2], [0, 2], [0, 4], [0, 4], [d.length, 4], [d.length, 4], [n.length, 2], [0, 2], [0, 2], [0, 2], [0, 2], [0, 4], [at, 4]), n); parts.push(b([0x04034b50, 4], [0, 2], [0, 2], [0, 2], [0, 4], [0, 4], [d.length, 4], [d.length, 4], [n.length, 2], [0, 2]), n, d); at += 30 + n.length + d.length; }
  const size = dir.reduce((s, x) => s + x.length, 0), all = [...parts, ...dir, b([0x06054b50, 4], [0, 4], [files.length, 2], [files.length, 2], [size, 4], [at, 4], [0, 2])], out = new Uint8Array(all.reduce((s, x) => s + x.length, 0)); let p = 0; for (const x of all) { out.set(x, p); p += x.length; } return out;
}
test('one ZIP can hold several registers and a report with any name, and nothing disappears silently', async () => {
  const reg = id => [[id + '/reports/b_01.01.csv', 'c0010\n' + id], [id + '/reports/b_02.02.csv', 'c0010,c0020,c0030\nC,' + id + ',X1']], rep = o => JSON.stringify({ affectedEntity: [o], incident: { detectionDateTime: '2026-01-01T00:00:00Z' } });
  const two = await R.read('x.zip', zip([...reg('A'), ...reg('B')])); assert.deepEqual([two.banks.map(b => b.id), two.bad], [['A', 'B'], []]);
  const one = await R.read('x.zip', zip([['report.json', rep({ LEI: 'A' })], ['other.json', rep({})], ['bad.json', '{']])); assert.deepEqual([one.reports.length, one.bad.map(b => b[0])], [1, ['other.json', 'bad.json']]); });
test('replay sorts each past outage only with what was known before it', () => {
  const B = 'ABCDEFGHIJ'.split('').map(x => bank(x, 'X1')), g = R.groups(B)[0], day = R.DAY, inc = R.incidents([1, 50, 100].flatMap(d => ['H', 'I', 'J'].map(b => ({ bank: b, ref: '' + d, at: d * day, known: d * day, stage: 2, code: 'X1', name: '' }))));
  const r = R.replay(B, inc, g, 3); assert.deepEqual([r.rows.length, r.hit, r.order], [2, 6, 6]); assert.ok(Math.abs(r.chance - 1.8) < 1e-9); assert.equal(R.verdict(r), 'thin'); });
test('a report counts in the replay only once it was due, and its provider only once a report names it', () => {
  const H = 36e5, d = (stage, named) => R.report({ incidentSubmission: stage, affectedEntity: [{ LEI: 'B' }], incident: { financialEntityCode: '1', detectionDateTime: '2026-01-01T00:00:00Z', classificationDateTime: '2026-01-01T02:00:00Z', originatesFromThirdPartyProvider: named } })[0];
  const t0 = Date.parse('2026-01-01T00:00:00Z'), i = R.incidents([d('final_report', 'Cloud X;X1'), d('initial_notification', '')])[0]; assert.equal(i.known, t0 + 6 * H); assert.equal(i.says[0].known, t0 + 2 * H + (76 + 31 * 24) * H);
  const B = [bank('A', 'X1'), bank('B', 'X1')], g = R.groups(B)[0], at = day => R.callOrder(B, [i], g, t0 + day * 24 * H, false, true).find(x => x.id === 'B');
  assert.deepEqual([at(.1).all, at(1).all, at(1).past, at(40).past], [0, 1, 0, 1]); assert.equal(R.callOrder(B, [i], g, t0 + 1, false).find(x => x.id === 'B').past, 1); });
test('downtime is read as days, hours and minutes', () => { assert.deepEqual(['00:04:30', '01:00:00', '100:23:54', '', undefined, '4 hours'].map(R.hours), [4.5, 24, 2423.9, null, null, null]); });
test('a bank is listed when a past downtime was longer than its own shortest target', () => {
  const reg = (id, f) => R.register({ 'b_01.01': [{ c0010: id }], 'b_02.02': f.map(([n], i) => ({ c0010: 'C' + i, c0020: id, c0030: 'X1', c0050: n })), 'b_06.01': f.map(([n, yes, h]) => ({ c0010: n, c0030: n, c0040: id, c0050: yes ? 'eba_BT:x28' : 'eba_BT:x29', c0080: String(h) })) });
  const B = [reg('A', [['Pay', 1, 4], ['Web', 1, 8], ['Mail', 0, 1]]), reg('B', [['Pay', 1, 4]]), reg('C', [['Pay', 1, 0]]), reg('D', [['Pay', 1, 2]])], g = R.groups(B)[0], d = (bank, ref, at, down, o = {}) => say({ bank, ref, at, known: at, stage: 2, code: 'X1', down, ...o });
  const I = R.incidents([d('A', '1', 1, 6), d('A', '2', 2, 3), d('A', '3', 90, 50), d('B', '1', 1, 4), d('C', '1', 1, 99), d('D', '1', 1, 9, { code: 'Z' }), d('A', '1', 1, 1, { stage: 1 })]), L = R.callOrder(B, I, g, 10), s = R.recovery(L, I, g, 10);
  assert.deepEqual(L.map(x => [x.id, x.target?.hours ?? null]).sort(), [['A', 4], ['B', 4], ['C', null], ['D', 2]]);
  assert.deepEqual(s.map(x => [x.id, x.over, x.cases, x.down, x.target.name]), [['A', 1, 2, 6, 'Pay'], ['B', 0, 1, 4, 'Pay']]); assert.deepEqual(L.filter(x => x.none.length).map(x => [x.id, x.none]), [['C', ['Pay']]]); });
test('two companies of a group may use the same number for different functions', () => {
  const r = R.register({ 'b_01.01': [{ c0010: 'G' }], 'b_02.02': [{ c0010: 'C', c0020: 'S1', c0030: 'X1', c0050: 'F1' }], 'b_06.01': [{ c0010: 'F1', c0030: 'Payments', c0040: 'S1', c0050: 'eba_BT:x28', c0080: '2' }, { c0010: 'F1', c0030: 'Canteen', c0040: 'S2', c0050: 'eba_BT:x29', c0080: '72' }] });
  assert.deepEqual([[...r.uses.get('X1').functions], [...r.uses.get('X1').targets]], [['Payments'], [['S1', { hours: 2, name: 'Payments' }]]]); });
test('in a group, a downtime is compared only with a target of the company that reported it', () => {
  const f = (of, h) => ({ c0010: 'F1', c0030: 'Pay ' + of, c0040: of, c0050: 'eba_BT:x28', c0080: h }), G = R.register({ 'b_01.01': [{ c0010: 'G', c0020: 'Group' }], 'b_01.02': [{ c0010: 'S1', c0020: 'One' }, { c0010: 'S2', c0020: 'Two' }, { c0010: 'S3' }], 'b_02.02': ['S1', 'S2', 'S3'].map(s => ({ c0010: 'C' + s, c0020: s, c0030: 'X1', c0050: 'F1' })), 'b_06.01': [f('S1', '1'), f('S2', '48'), f('S3', '0')] });
  const g = R.groups([G])[0], run = L => { const I = R.incidents(L.map(([bank, down], i) => say({ bank, ref: String(i), code: 'X1', down })), [G]); return R.recovery(R.callOrder([G], I, g, 9), I, g, 9).map(x => [x.entity, x.target.hours, x.down, x.over, x.cases]); };
  assert.deepEqual(run([['S2', 6]]), [['Two', 48, 6, 0, 1]]); assert.deepEqual(run([['S2', 6], ['S1', 3], ['S3', 90]]), [['One', 1, 3, 1, 2]]); });
test('three subsidiaries that report one outage count as one past outage of the group', () => {
  const uses = id => ({ 'b_02.02': [{ c0010: 'C', c0020: id, c0030: 'X1' }] }), G = R.register({ 'b_01.01': [{ c0010: 'G' }], 'b_01.02': ['S1', 'S2', 'S3'].map(c0010 => ({ c0010 })), ...uses('G') }), B = R.register({ 'b_01.01': [{ c0010: 'B' }], ...uses('B') }), h = 36e5;
  const d = (bank, at) => say({ bank, ref: String(at), at, known: at, code: 'X1' }), I = R.incidents([d('S1', h), d('S2', 2 * h), d('S3', 20 * h), d('B', h), d('B', 40 * h)], [G, B]);
  assert.deepEqual(R.callOrder([G, B], I, R.groups([G, B])[0], 99 * h).map(x => [x.id, x.past, x.all]), [['B', 2, 2], ['G', 1, 3]]); });
test('a report for several banks gives no downtime for a single one and counts once for a group', () => {
  const d = { submittingEntity: { code: 'P' }, affectedEntity: [{ LEI: 'S1' }, { LEI: 'S2' }, { LEI: 'B' }], incident: { financialEntityCode: '7', detectionDateTime: '2026-01-01T00:00:00Z' }, impactAssessment: { serviceImpact: { serviceDowntime: '00:09:00' } } };
  const L = R.report(d); assert.deepEqual(L.map(r => r.down), [null, null, null]); assert.equal(R.report({ ...d, affectedEntity: [{ LEI: 'B' }] })[0].down, 9);
  assert.deepEqual(R.incidents(L, [{ id: 'G', members: new Set(['S1', 'S2']) }]).map(i => i.bank).sort(), ['B', 'G']); });
test('the invented example loads completely', async () => {
  const x = await load('public/example.zip'); assert.deepEqual(x.bad, []); assert.equal(x.banks.length, 60); assert.ok(x.reports.length > x.inc.length);
  const G = R.groups(x.banks), g = G.find(y => y.name.startsWith('Northcloud Holding')); assert.ok(g.banks.size > 30); const a = R.alike(g, G); assert.equal(a.length, 1); const j = R.join([g, ...a]); assert.ok(j.banks.size > g.banks.size);
  const at = Date.parse('2026-12-31T09:00:00Z'), s = R.recovery(R.callOrder(x.banks, x.inc, j, at), x.inc, j, at); console.log('example', s.length, 'compared', s.filter(y => y.over).length, 'over target');
  const r = R.replay(x.banks, x.inc, j, 10); console.log('example', r.rows.length, 'outages', r.hit, r.order, r.most, r.chance.toFixed(1), R.verdict(r)); });
test('the verdict needs a clear lead, not one lucky call', () => {
  const r = o => ({ rows: [1], hit: 40, chance: 10, spread: 6, order: 22, only: 12, missed: 2, ...o }); assert.equal(R.verdict(r({})), 'both'); assert.equal(R.verdict(r({ only: 6, missed: 5 })), 'chance'); assert.equal(R.verdict(r({ order: 14 })), 'no'); assert.equal(R.verdict(r({ hit: 19 })), 'thin'); assert.equal(R.verdict({ rows: [] }), 'none'); assert.equal(R.verdict(r({ rows: [{ everyone: true }] })), 'everyone'); assert.equal(R.verdict(r({ order: 10, spread: 0 })), 'no');
  assert.equal(R.coin(1, 0), .5); assert.equal(R.coin(5, 0), 1 / 32); assert.equal(R.coin(0, 0), 1); });
test('broken files give a plain reason', async () => { await assert.rejects(R.unzip(enc('hello, this is no archive at all')), /not a ZIP/); assert.throws(() => R.register({}), /whose register/); });
