import * as R from './register.js';
const $ = id => document.getElementById(id), many = (n, one, more = one + 's') => `${n} ${n === 1 ? one : more}`;
const el = (tag, t, cls) => { const e = document.createElement(tag); if (t != null) e.textContent = t; if (cls) e.className = cls; return e; };
const date = at => new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }), HARD = ['easy to replace', 'can be replaced with some effort', 'very hard to replace', 'cannot be replaced'];
let banks = new Map(), reports = [], bad = [], all = [], inc = [], list = [], slow = [], invented = false;

async function add(files, example = false) {
  if (!files.length) return;
  if (example || invented) { banks.clear(); reports = []; } bad = []; invented = example; $('read').textContent = 'Reading the files.';
  for (const [name, bytes] of files) { const x = await R.read(name, bytes); for (const b of x.banks) banks.set(b.id, b); reports.push(...x.reports); bad.push(...x.bad); }
  all = R.groups([...banks.values()]); inc = R.incidents(reports, [...banks.values()]);
  $('read').textContent = `${many(banks.size, 'register')} and ${many(inc.length, 'incident')} read.${invented ? ' All of it is invented, so the results mean nothing.' : ''}`;
  $('bad').hidden = !bad.length; $('bad-title').textContent = `${many(bad.length, 'file')} could not be read`; $('bad-list').replaceChildren(...bad.map(([n, why]) => el('li', `${n}. ${why}`)));
  $('work').hidden = !all.length; if (!all.length) return;
  $('provider').replaceChildren(...all.map((g, i) => { const o = el('option', `${g.name}, ${many(g.banks.size, 'bank')}`); o.value = i; return o; }));
  const last = Math.max(0, ...inc.map(r => r.at)); $('at').value = new Date(invented ? Date.UTC(2026, 11, 31, 9) : Math.max(Date.now(), last + 6e4)).toISOString().slice(0, 16);
  if (invented) $('provider').value = Math.max(0, all.findIndex(g => g.name.startsWith('Northcloud Holding'))); provider();
  if (location.hash === '#targets') { $('targets').scrollIntoView({ behavior: 'instant' }); history.replaceState(null, '', location.pathname); }   // once, so that later files do not jump
}
function provider() {
  const near = R.alike(all[$('provider').value], all);
  $('alike').replaceChildren(...near.map(g => { const p = el('p', null, 'tick'), c = el('input'), l = el('label', `Also count ${g.name}. ${many(g.banks.size, 'bank files', 'banks file')} it under another parent.`); c.type = 'checkbox'; c.id = 'also-' + all.indexOf(g); c.value = all.indexOf(g); l.htmlFor = c.id; c.addEventListener('change', show); p.append(c, l); return p; })); show();
}
const span = h => h < 1 ? many(Math.round(h * 60), 'minute') : h < 48 ? many(Math.round(h * 10) / 10, 'hour') : many(Math.round(h / 2.4) / 10, 'day');
function depends(b) { return [b.functions.length ? b.functions.join(', ') : 'No critical function', b.target && `should be back within ${span(b.target.hours)}`, b.rank > 1 && 'through a subcontractor', b.hard != null && HARD[b.hard]].filter(Boolean).join(', '); }
function show() {
  const g = R.join([all[$('provider').value], ...[...$('alike').querySelectorAll(':checked')].map(c => all[c.value])]), at = Date.parse($('at').value + 'Z'), n = Math.max(1, Math.min(500, Math.round(+$('n').value) || 20)), critical = $('critical').checked, B = [...banks.values()];
  if (!Number.isFinite(at)) { $('answer').textContent = 'Set the start of the outage.'; return; }
  list = R.callOrder(B, inc, g, at, critical); const known = list.filter(b => b.past).length, sub = list.filter(b => b.rank > 1).length;
  $('answer').textContent = `${many(list.length, 'bank depends', 'banks depend')} on ${g.name}${sub ? `, ${sub} of them only through a subcontractor` : ''}. ${known || 'None'} had an incident with it before.`;
  $('list-title').textContent = list.length > n ? `The first ${n} calls` : 'All calls';
  $('rows').replaceChildren(...list.slice(0, n).map((b, i) => { const tr = el('tr'); tr.append(el('td', i + 1), el('td', b.name), el('td', `${b.past ? many(b.past, 'past outage') : 'No past outage'} with this provider, ${many(b.all, 'report')} in all`), el('td', depends(b))); return tr; }));
  slow = R.recovery(list, inc, g, at); const over = slow.filter(x => x.over);
  $('slow').textContent = slow.length ? `${over.length || 'None'} of ${many(slow.length, 'bank')} reported a longer downtime than ${over.length === 1 ? 'its' : 'their'} own target at least once when ${g.name} failed. For the others on the list there is nothing to compare. They have no target or no downtime in a report, or the target belongs to another company of the group.` : 'No bank on this list has both a recovery target in its register and a downtime in a past report.';
  $('slow-title').textContent = over.length > 10 ? `The first 10 of ${over.length}` : 'Longer than the target'; $('slow-sheet').hidden = !over.length;
  $('slow-rows').replaceChildren(...over.slice(0, 10).map(x => { const tr = el('tr'); tr.append(el('td', x.name + (x.entity ? `, through ${x.entity}` : '')), el('td', `${x.target.name}, ${span(x.target.hours)}`), el('td', `${span(x.down)}${x.estimate ? ` (${x.estimate})` : ''}, ${date(x.when)}`), el('td', `${x.over} of ${x.cases}`)); return tr; }));
  const open = list.filter(b => b.none.length); $('open').hidden = !open.length;
  $('open').textContent = `${many(open.length, 'bank has', 'banks have')} a critical function on this provider without any target. The register shows 0 there. ${open.length > 4 ? 'The first four are' : open.length === 1 ? 'It is' : 'They are'} ${open.slice(0, 4).map(b => `${b.name} with ${b.none.join(' and ')}`).join(', ')}.`;
  const r = R.replay(B, inc, g, n, critical), v = R.verdict(r), lost = R.unmatched(inc, all), byName = inc.filter(x => R.points(x, g) === 'name').length;
  $('verdict').textContent = { none: 'These files cannot answer that. It takes at least two past outages in which three or more banks blamed this provider.', thin: `Too few cases to decide. Only ${r.hit} reports can be replayed, and it takes at least 20.`,
    everyone: `The order does not matter with ${n} calls, because that is enough to call every bank on the list. Set a smaller number to compare.`,
    no: `No. With ${n} calls per outage, this order reaches ${r.order} of ${r.hit} banks that later reported. Without an order it would be about ${Math.round(r.chance)}. That can be luck.`,
    chance: `Partly. With ${n} calls per outage, this order reaches ${r.order} of ${r.hit} banks that later reported, against about ${Math.round(r.chance)} without an order. Calling the banks with the most reports first reaches ${r.most}, so the past incidents with this provider do not clearly add anything.`,
    both: `Yes, on these files. With ${n} calls per outage, this order reaches ${r.order} of ${r.hit} banks that later reported, against about ${Math.round(r.chance)} without an order and ${r.most} when the banks with the most reports come first. This check is rough, because the same banks can be hit again and again.` }[v];
  $('how').textContent = r.rows.length ? `Each outage is sorted only with reports that were due before it began. The registers are the ones you loaded, not those of that day. An outage is a day in which three or more banks blamed this provider. The first one is left out, because nothing was known before it.${byName ? ` ${many(byName, 'incident names', 'incidents name')} the provider without a code and ${byName === 1 ? 'was' : 'were'} matched by name.` : ''}${r.outside ? ` ${many(r.outside, 'report')} came from banks without this provider on the list.` : ''}` : '';
  const L = [...lost].sort((a, b) => b[1] - a[1]), sum = L.reduce((s, x) => s + x[1], 0); $('lost').hidden = !sum;
  $('lost').textContent = `${many(sum, 'incident names', 'incidents name')} a provider that fits none in these registers, so ${sum === 1 ? 'it is' : 'they are'} not counted for any. ${L.length > 5 ? 'The most frequent are' : 'Named'} ${L.slice(0, 5).map(x => x[0]).join(', ')}.`;
  const cells = x => [x.list ?? '', x.hit, x.chance.toFixed(1), x.most, x.order];
  $('replay').closest('.scroll').hidden = !r.rows.length;
  $('replay').replaceChildren(...[...r.rows.map(x => [date(x.start), ...cells(x)]), ['All together', ...cells(r)]].map(c => { const tr = el('tr'), th = el('th', c[0]); th.scope = 'row'; tr.append(th, ...c.slice(1).map(v => el('td', v))); return tr; }));
}
function save() {
  const q = v => { v = String(v).replace(/[\r\n\t]+/g, ' ').trim(); return `"${(/^[=+\-@]/.test(v) ? "'" : '') + v.replace(/"/g, '""')}"`; };   // no formulas and no new rows from file contents
  const rows = [['call', 'lei', 'bank', 'past_outages_with_provider', 'earlier_reports', 'critical_functions', 'rank_in_supply_chain', 'substitutability', 'shortest_recovery_target_hours', 'critical_functions_without_target', 'incidents_compared', 'incidents_over_target', 'furthest_over_downtime_hours', 'furthest_over_target_hours', 'furthest_over_company'], ...list.map((b, i) => { const s = slow.find(x => x.id === b.id); return [i + 1, b.id, b.name, b.past, b.all, b.functions.join('; '), b.rank, b.hard == null ? '' : HARD[b.hard], b.target?.hours ?? '', b.none.join('; '), s?.cases ?? '', s?.over ?? '', s ? Math.round(s.down * 100) / 100 : '', s?.target.hours ?? '', s ? s.entity || b.name : '']; })];
  const a = el('a'); a.href = URL.createObjectURL(new Blob(['\uFEFF' + rows.map(r => r.map(q).join(',')).join('\r\n')], { type: 'text/csv' })); a.download = 'call-list.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
const bytes = async f => [f.name, new Uint8Array(await f.arrayBuffer())];
$('pick').addEventListener('click', () => $('files').click()); $('files').addEventListener('change', async e => { const f = await Promise.all([...e.target.files].map(bytes)); e.target.value = ''; add(f); });
$('drop').addEventListener('dragover', e => { e.preventDefault(); $('drop').classList.add('over'); }); $('drop').addEventListener('dragleave', () => $('drop').classList.remove('over'));
$('drop').addEventListener('drop', async e => { e.preventDefault(); $('drop').classList.remove('over'); add(await Promise.all([...e.dataTransfer.files].filter(f => /\.(zip|json)$/i.test(f.name)).map(bytes))); });
$('example').addEventListener('click', async () => { const inline = document.getElementById('example-data'); add([['example.zip', inline ? Uint8Array.from(atob(inline.textContent), c => c.charCodeAt(0)) : new Uint8Array(await (await fetch('example.zip')).arrayBuffer())]], true); });
$('provider').addEventListener('change', provider); for (const id of ['at', 'n', 'critical']) $(id).addEventListener('change', show); $('save').addEventListener('click', save);
if (['#example', '#targets'].includes(location.hash)) $('example').click();
