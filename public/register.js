// Reads registers of information and major incident reports in the formats that supervisors receive. Pure functions, covered by tests/register.test.mjs.
// Register: plain-csv package of the EBA (b_05.01.csv and so on). Report: JSON of the ESAs' incident schema. Nothing here touches the network.

export function csv(text) {
  const rows = [[]]; let cell = '', quoted = false;
  text = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) { if (c !== '"') cell += c; else if (text[i + 1] === '"') { cell += '"'; i++; } else quoted = false; }
    else if (c === '"') quoted = true;
    else if (c === ',') { rows.at(-1).push(cell); cell = ''; }
    else if (c === '\n') { rows.at(-1).push(cell); cell = ''; rows.push([]); }
    else if (c !== '\r') cell += c;
  }
  if (cell || rows.at(-1).length) rows.at(-1).push(cell);
  const [head = [], ...body] = rows.filter(r => r.length && r.some(Boolean)), keys = head.map(h => h.trim().toLowerCase());
  return body.map(r => Object.fromEntries(keys.map((k, i) => [k, (r[i] ?? '').trim()])));
}

// Entries of a ZIP file. Sizes are capped, so a broken or hostile file cannot fill the memory.
const MAX = 200e6;
export async function unzip(bytes) {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), out = []; let e = bytes.length - 22, total = 0;
  while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error('This is not a ZIP file.');
  for (let n = v.getUint16(e + 10, true), p = v.getUint32(e + 16, true); n > 0; n--) {
    if (v.getUint32(p, true) !== 0x02014b50) throw new Error('The ZIP file is damaged.');
    const method = v.getUint16(p + 10, true), packed = v.getUint32(p + 20, true), size = v.getUint32(p + 24, true), a = v.getUint16(p + 28, true), at = v.getUint32(p + 42, true);
    const name = new TextDecoder().decode(bytes.subarray(p + 46, p + 46 + a));
    p += 46 + a + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
    if (name.endsWith('/') || !/\.(csv|json|zip)$/i.test(name) || name.includes('__MACOSX')) continue;
    if ((total += size) > MAX) throw new Error('The ZIP file is larger than 200 MB when unpacked.');
    const from = at + 30 + v.getUint16(at + 26, true) + v.getUint16(at + 28, true), data = bytes.subarray(from, from + packed);
    if (method === 0) out.push({ name, bytes: data });
    else if (method === 8) out.push({ name, bytes: await inflate(data, size) });
    else throw new Error('The ZIP file uses a compression this page cannot read.');
  }
  return out;
}
async function inflate(data, size) {
  const read = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(), parts = []; let n = 0;
  for (let r; !(r = await read.read()).done;) { if ((n += r.value.length) > size) throw new Error('The ZIP file is damaged.'); parts.push(r.value); }
  const all = new Uint8Array(n); n = 0; for (const p of parts) { all.set(p, n); n += p.length; } return all;
}

// Everything in one file. A ZIP may hold registers, each in its own folder or ZIP, and incident reports.
export async function read(name, bytes) {
  const out = { banks: [], reports: [], bad: [] }, text = b => new TextDecoder().decode(b), fail = (n, e) => out.bad.push([n.split('/').at(-1), e instanceof SyntaxError ? 'This is not valid JSON.' : e.message]);
  if (!/\.zip$/i.test(name)) { try { out.reports.push(...report(JSON.parse(text(bytes)))); } catch (e) { fail(name, e); } return out; }
  let files; try { files = await unzip(bytes); } catch (e) { fail(name, e); return out; }
  const folders = new Map();
  for (const f of files) { const m = f.name.match(/^(.*?)(b_\d\d\.\d\d)\.csv$/i); if (!m) continue; if (!folders.has(m[1])) folders.set(m[1], {}); folders.get(m[1])[m[2].toLowerCase()] = csv(text(f.bytes)); }
  for (const [at, tables] of folders) try { out.banks.push(register(tables)); } catch (e) { fail(at.replace(/\/$/, '') || name, e); }
  for (const f of files) if (/\.zip$/i.test(f.name) || (/\.json$/i.test(f.name) && !(folders.size && /(^|\/)report(Package)?\.json$/i.test(f.name)))) { const x = await read(f.name, f.bytes); for (const k in out) out[k].push(...x[k]); }
  return out;
}

export const DAY = 864e5;
const YES = 'eba_BT:x28', HARD = { 'eba_ZZ:x959': 3, 'eba_ZZ:x960': 2, 'eba_ZZ:x961': 1, 'eba_ZZ:x962': 0 };
// One register. t holds the parsed tables by name, for example t['b_05.02'].
export function register(t) {
  const who = t['b_01.01']?.[0]; if (!who?.c0010) throw new Error('b_01.01 does not say whose register this is.');
  if (!t['b_05.02'] && !t['b_02.02']) throw new Error('b_05.02 and b_02.02 are missing.');
  // In a register for a group, every company numbers its own functions. So a function belongs to a company, and the bare number is only the fallback.
  const critical = new Map((t['b_06.01'] ?? []).flatMap(r => { const f = { name: r.c0030, yes: r.c0050 === YES, target: Number(r.c0080) || null, none: r.c0080 === '0', of: r.c0040 || who.c0010 }; return [[r.c0010, f], [r.c0010 + '|' + r.c0040, f]]; })), of = new Map(), uses = new Map();
  for (const r of t['b_02.02'] ?? []) { if (!of.has(r.c0010)) of.set(r.c0010, new Set()); if (r.c0050) of.get(r.c0010).add(critical.has(r.c0050 + '|' + r.c0020) ? r.c0050 + '|' + r.c0020 : r.c0050); }
  const use = (code, contract, rank) => {
    if (!code) return; const u = uses.get(code) ?? { rank: Infinity, functions: new Set(), hard: null, targets: new Map(), none: new Set() }; uses.set(code, u); u.rank = Math.min(u.rank, rank);
    for (const f of of.get(contract) ?? []) {
      const x = critical.get(f); if (!x?.yes) continue; u.functions.add(x.name || f.split('|')[0]);
      if (x.none) u.none.add(x.name || f.split('|')[0]);
      if (x.target && !(u.targets.get(x.of)?.hours <= x.target)) u.targets.set(x.of, { hours: x.target, name: x.name || f.split('|')[0] });
    }
  };
  for (const r of t['b_05.02'] ?? []) use(r.c0030, r.c0010, Number(r.c0050) || 1);
  for (const r of t['b_02.02'] ?? []) use(r.c0030, r.c0010, 1);
  for (const r of t['b_07.01'] ?? []) if (uses.has(r.c0020) && r.c0050 in HARD) uses.get(r.c0020).hard = Math.max(uses.get(r.c0020).hard ?? 0, HARD[r.c0050]);
  const members = new Set([...(t['b_02.02'] ?? []).map(r => r.c0020), ...(t['b_01.02'] ?? []).map(r => r.c0010)].filter(x => x && x !== who.c0010));
  return { id: who.c0010, name: who.c0020 || who.c0010, members, names: new Map((t['b_01.02'] ?? []).map(r => [r.c0010, r.c0020])), uses, providers: (t['b_05.01'] ?? []).filter(r => r.c0010).map(r => ({ code: r.c0010, name: r.c0050 || r.c0060, parent: r.c0110 })) };
}

// Latest hour at which a report must be with the supervisor, counted from the classification. Regulation (EU) 2025/301, Article 5: 4 hours, then 72 hours, then one month.
const H = 36e5, STAGE = { initial_notification: [0, 4 * H], intermediate_report: [1, 76 * H], final_report: [2, 76 * H + 31 * 24 * H] };
// Service downtime, field 3.16, as days:hours:minutes. In hours.
export function hours(s) { const m = /^\s*(\d{1,3}):(\d{1,2}):(\d{1,2})\s*$/.exec(s ?? ''); return m ? m[1] * 24 + +m[2] + m[3] / 60 : null; }
// One incident report. A provider is named in field 2.8, since September 2026 as "name;code;type;more". Field 1.1 can also take an incident back as not major.
export function report(d) {
  const i = d.incident ?? {}, e = (d.affectedEntity?.length ? d.affectedEntity : [d.submittingEntity ?? {}]).map(x => x.LEI || x.code).filter(Boolean), at = Date.parse(i.incidentOccurrenceDateTime ?? i.detectionDateTime ?? '');
  if (!Number.isFinite(at)) throw new Error('No date of the incident (field 2.2 or 3.2).');
  if (!e.length) throw new Error('No code of the bank that was affected.');
  const from = [i.classificationDateTime, i.detectionDateTime].map(x => Date.parse(x ?? '')).find(Number.isFinite) ?? at, [stage, due] = STAGE[d.incidentSubmission] ?? STAGE.final_report;
  const [name = '', code = ''] = String(i.originatesFromThirdPartyProvider ?? '').split(';').map(s => s.trim().replace(/^["”“]|["”“]$/g, ''));
  // A report for several banks gives only the longest downtime of all of them, so it says nothing about a single one.
  const several = e.length > 1, says = d.informationDurationServiceDowntimeActualOrEstimate;
  return e.map(bank => ({ bank, ref: i.financialEntityCode ?? '', joint: several ? `${d.submittingEntity?.code ?? d.submittingEntity?.LEI ?? ''}|${i.financialEntityCode ?? ''}|${at}` : '', at, stage, known: Math.max(at, from) + due, name, code, down: several ? null : hours(d.impactAssessment?.serviceImpact?.serviceDowntime), estimate: says === 'estimates' ? 'estimate' : says === 'actual_figures_and_estimates' ? 'partly an estimate' : '', minor: /reclassif/i.test(d.incidentSubmission ?? '') }));
}

const LEGAL = /\b(incorporated|inc|corporation|corp|limited|ltd|llc|plc|gmbh|ag|se|sa|sarl|srl|rl|spa|bv|nv|co|company|emea|europe|ireland|international|holding|holdings|group)\b/g;
// A name without legal form, country, accents and brackets. "S.à r.l." and "SARL" both disappear.
export function plain(name) {
  return (name ?? '').normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/\([^)]*\)/g, ' ').replace(/&/g, ' and ').replace(/\b(?:[a-z]\.\s?)+(?:[a-z]\b\.?)?/g, m => m.replace(/[.\s]/g, '') + ' ').replace(/[^\p{L}\p{N}]+/gu, ' ').replace(LEGAL, ' ').replace(/\s+/g, ' ').trim();
}
const initials = n => { const w = n.split(' '); return w.length > 2 ? w.map(x => x[0]).join('') : ''; };

// Provider groups over all registers. Banks may file different parents for one code, so the most frequent one wins.
export function groups(banks) {
  const seen = new Map();
  for (const b of banks) for (const p of b.providers) {
    const s = seen.get(p.code) ?? { names: new Map(), parents: new Map() }; seen.set(p.code, s);
    for (const [m, k] of [[s.names, p.name], [s.parents, p.parent]]) if (k) m.set(k, (m.get(k) ?? 0) + 1);
  }
  const top = m => [...m].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0]?.[0], out = new Map(), taken = new Set(seen.keys());
  for (const b of banks) for (const code of b.uses.keys()) {
    const parent = (seen.has(code) && top(seen.get(code).parents)) || code, g = out.get(parent) ?? { id: parent, codes: new Set(), names: new Set(), banks: new Set(), taken }; out.set(parent, g);
    g.codes.add(code).add(parent); g.banks.add(b.id); for (const c of [code, parent]) for (const n of seen.get(c)?.names.keys() ?? []) g.names.add(n);
    g.name = top(seen.get(parent)?.names ?? new Map()) ?? top(seen.get(code)?.names ?? new Map()) ?? parent;
  }
  for (const g of out.values()) g.fits = new Set([...g.names].map(plain).flatMap(p => [p, initials(p)]).filter(Boolean));
  return [...out.values()].sort((a, b) => b.banks.size - a.banks.size || (a.name < b.name ? -1 : 1));
}
// Other groups that start with the same word, for example a second code for the same company without a common parent.
export function alike(g, all) { const w = plain(g.name).split(' ')[0]; return w.length < 3 ? [] : all.filter(x => x !== g && [...x.names].some(n => plain(n).split(' ')[0] === w)); }
export function join(list) {
  const u = k => new Set(list.flatMap(g => [...g[k]]));
  return { id: list[0].id, name: list[0].name, codes: u('codes'), names: u('names'), banks: u('banks'), fits: u('fits'), taken: list[0].taken };
}
// 'code' when the report gives a code of the group, 'name' when only the name fits, otherwise null. With at, only what a report due by then said about the provider counts.
export function points(r, g, at = Infinity) {
  const s = r.says.filter(s => s.known < at).at(-1); if (!s) return null;
  if (s.code && g.codes.has(s.code)) return 'code';
  if (s.code && g.taken.has(s.code)) return null;
  return s.fit && g.fits.has(s.fit) ? 'name' : null;
}
// Names in field 2.8 that fit no provider in the registers. They count as a report, but not for a provider.
export function unmatched(inc, all) { const fits = new Set(all.flatMap(g => [...g.fits])), out = new Map(); for (const r of inc) { const s = r.says.at(-1); if (s && !all[0]?.taken.has(s.code) && !fits.has(s.fit)) out.set(s.name || s.code, (out.get(s.name || s.code) ?? 0) + 1); } return out; }

// Initial, intermediate and final report describe one incident, so a bank and its reference count once. A later stage corrects an earlier one, in whatever order the files come.
// An incident of a subsidiary counts for the group that filed the register, unless the subsidiary filed its own.
export function incidents(reports, banks = []) {
  const seen = new Map(), own = new Set(banks.map(b => b.id)), group = new Map(banks.flatMap(b => [...b.members].filter(m => !own.has(m)).map(m => [m, b.id])));
  reports.forEach((r, i) => { const k = r.bank + '|' + (r.ref || 'row ' + i); if (!seen.has(k)) seen.set(k, []); seen.get(k).push(r); });
  const joint = new Set();
  return [...seen.values()].filter(L => !L.some(r => r.minor)).map(L => {
    L.sort((a, b) => a.stage - b.stage); const says = L.filter(r => r.name || r.code).map(r => ({ known: r.known, name: r.name, code: r.code, fit: plain(r.name) })), last = L.filter(r => r.down != null).at(-1);
    return { bank: group.get(L[0].bank) ?? L[0].bank, entity: L[0].bank, joint: L[0].joint, at: Math.min(...L.map(r => r.at)), known: Math.min(...L.map(r => r.known)), says, down: last?.down ?? null, estimate: last?.estimate ?? '' };
  }).filter(r => { if (!r.joint) return true; const k = r.bank + '|' + r.joint; return !joint.has(k) && joint.add(k); }).sort((a, b) => a.at - b.at);   // one report for two companies of a group is one incident
}

// The call order on a given day: past outages with this provider, then all earlier incidents, then the name.
// Incidents that start within 24 hours are one outage. Otherwise a group whose subsidiaries all report it would move up.
// With strict, an incident counts only once its report was due, and the provider only as the reports due by then name it.
export function callOrder(banks, inc, g, at, onlyCritical = false, strict = false) {
  const past = new Map(), all = new Map(), last = new Map();
  for (const r of inc) if ((strict ? r.known : r.at) < at) { all.set(r.bank, (all.get(r.bank) ?? 0) + 1); if (points(r, g, strict ? at : Infinity) && !(r.at - last.get(r.bank) <= DAY)) { past.set(r.bank, (past.get(r.bank) ?? 0) + 1); last.set(r.bank, r.at); } }
  return banks.flatMap(b => {
    const u = [...b.uses].filter(([c]) => g.codes.has(c)).map(x => x[1]); if (!u.length) return [];
    const functions = new Set(u.flatMap(x => [...x.functions])); if (onlyCritical && !functions.size) return [];
    const hard = u.map(x => x.hard).filter(x => x != null), targets = u.map(x => x.targets), target = targets.flatMap(m => [...m.values()]).sort((a, b) => a.hours - b.hours)[0] ?? null;
    return [{ id: b.id, name: b.name, names: b.names, target, targets, none: [...new Set(u.flatMap(x => [...x.none]))].sort(), past: past.get(b.id) ?? 0, all: all.get(b.id) ?? 0, rank: Math.min(...u.map(x => x.rank)), functions: [...functions].sort(), hard: hard.length ? Math.max(...hard) : null }];
  }).sort((a, b) => b.past - a.past || b.all - a.all || (a.name.toLowerCase() < b.name.toLowerCase() ? -1 : 1));
}

// The register says how fast a critical function should be back (B_06.01), the incident report how long the service was down (field 3.16).
// A register for a group holds targets of several companies. A downtime is only compared with a target of the company that reported it.
// Which function was down is only text in the report, so the shortest target of a critical function on this provider is used. The case furthest over its target is shown.
export function recovery(list, inc, g, at) {
  return list.flatMap(b => {
    const own = r => b.targets.map(m => m.get(r.entity)).filter(Boolean).sort((x, y) => x.hours - y.hours)[0];
    const L = inc.filter(r => r.bank === b.id && r.at < at && r.down != null && points(r, g)).map(r => ({ r, t: own(r) })).filter(x => x.t); if (!L.length) return [];
    const { r, t } = L.reduce((a, x) => x.r.down / x.t.hours > a.r.down / a.t.hours ? x : a);
    return [{ id: b.id, name: b.name, entity: r.entity === b.id ? '' : b.names?.get(r.entity) || r.entity, target: t, cases: L.length, over: L.filter(x => x.r.down > x.t.hours).length, down: r.down, estimate: r.estimate, when: r.at }];
  }).sort((a, b) => b.over - a.over || b.down / b.target.hours - a.down / a.target.hours || (a.name.toLowerCase() < b.name.toLowerCase() ? -1 : 1));
}

// Past outages: days on which several banks blamed the provider. The day with the most banks is taken first, so a single incident shortly before cannot split it.
// Each is replayed with the reports that were due before it began, and with the registers that are loaded now.
export function outages(inc, g, least = 3) {
  let L = inc.filter(r => points(r, g)).sort((a, b) => a.at - b.at); const out = [];
  while (L.length) {
    let best = null; const inside = new Map();
    for (let i = L.length - 1, j = L.length - 1; i >= 0; i--) {
      inside.set(L[i].bank, (inside.get(L[i].bank) ?? 0) + 1);
      while (L[j].at - L[i].at > DAY) { const n = inside.get(L[j].bank) - 1; if (n) inside.set(L[j].bank, n); else inside.delete(L[j].bank); j--; }
      if (!best || inside.size > best.banks.size) best = { start: L[i].at, banks: new Set(inside.keys()) };
    }
    if (best.banks.size < least) break;
    out.push(best); L = L.filter(r => r.at < best.start || r.at > best.start + DAY);
  }
  return out.sort((a, b) => a.start - b.start);
}
export function replay(banks, inc, g, calls, onlyCritical = false, least = 3) {
  const all = outages(inc, g, least), lead = new Map(), res = all.slice(1).map(o => {
    const order = callOrder(banks, inc, g, o.start, onlyCritical, true), n = order.length, k = Math.min(calls, n), hit = order.filter(b => o.banks.has(b.id)).length, first = L => L.slice(0, k).filter(b => o.banks.has(b.id)).map(b => b.id);
    const a = first(order), m = first([...order].sort((a, b) => b.all - a.all || (a.name.toLowerCase() < b.name.toLowerCase() ? -1 : 1)));
    for (const x of a) if (!m.includes(x)) lead.set(x, (lead.get(x) ?? 0) + 1); for (const x of m) if (!a.includes(x)) lead.set(x, (lead.get(x) ?? 0) - 1);
    return { start: o.start, list: n, everyone: k === n, hit, order: a.length, most: m.length, chance: n ? hit * k / n : 0, spread: n > 1 ? hit * k / n * (1 - hit / n) * (n - k) / (n - 1) : 0, outside: o.banks.size - hit };
  });
  const sum = k => res.reduce((s, r) => s + r[k], 0), net = [...lead.values()];
  return { rows: res, only: net.filter(x => x > 0).length, missed: net.filter(x => x < 0).length, ...Object.fromEntries(['hit', 'order', 'most', 'chance', 'spread', 'outside'].map(k => [k, sum(k)])) };
}
// Chance that a fair coin gives at least a heads out of a + b.
export function coin(a, b) { let p = 0, c = 1; const n = a + b; for (let i = 0; i <= n; i++) { if (i >= a) p += c; c = c * (n - i) / (i + 1); } return p / 2 ** n; }
// 'everyone': there are enough calls for the whole list, so no order can help. only and missed count banks, not hits, because one bank can be hit in many outages.
// 'both': clearly better than no order and than the banks that report most. 'chance': only better than no order. 'thin': fewer than 20 cases.
export function verdict(r) {
  if (!r.rows.length) return 'none';
  if (r.rows.every(x => x.everyone)) return 'everyone';
  if (r.hit < 20) return 'thin';
  if (r.order - r.chance <= 2 * Math.sqrt(r.spread)) return 'no';
  return coin(r.only, r.missed) < .05 ? 'both' : 'chance';
}
