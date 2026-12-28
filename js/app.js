// Tulu's own screens: describe, questions, sign-off, build, change by asking, access, checks, approval.
{
const { ROLES, SCHEMA, POLICY, CLEAR, SCOPE, OPS, OPWORD, ai, labelOf } = Tulu;
const $ = (s, r = document) => r.querySelector(s), esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const view = $('#view'), copy = x => structuredClone(x), LOCAL = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
const KIND = { patient: ['Patient app', '#8f3b57'], dashboard: ['Dashboard', '#1d5c48'], assistant: ['Assistant', '#a9593c'], ward: ['Ward tool', '#454b50'], desk: ['Office tool', '#5a2033'] };
const TRIES = [
  ['Patients wait without knowing why', 'An app for patients on the day of a clinic visit: see their appointment, say they have arrived, and see how many people are ahead. The front desk keeps the queue moving.'],
  ['Complaints go unanswered', 'Patients and families can raise a complaint, the right department replies, and leadership sees what people complain about most and how long replies take.'],
  ['Blood runs short', 'Keep a register of blood donors with their blood group and last donation date, so staff can find who to call when we are short.'],
  ['New nurses feel lost', 'An assistant that helps new nurses in their first month: answers questions about how our wards work and keeps a checklist of what they have learned.']
];

/* ---------- saved state ---------- */
let store = LOCAL.get('tulu.data'); if (!store?.sources || store.made !== Tulu.day(0)) store = { ...Tulu.seedHospital(), apps: store?.apps ?? {} }; Tulu.data.prepare(store);
let audit = LOCAL.get('tulu.audit') ?? [], apps = [], db = null, dbDone = false, saveT;
const saveData = () => { clearTimeout(saveT); saveT = setTimeout(() => { LOCAL.set('tulu.data', store); LOCAL.set('tulu.audit', audit.slice(0, 200)); }, 300); };
const log = e => { const p = audit[0]; if (p && p.app === e.app && p.what === e.what && p.action === e.action && p.role === e.role && p.ok === e.ok && p.n === e.n && Date.now() - new Date(p.at) < 4000) return; audit.unshift(e); audit.length = Math.min(audit.length, 400); saveData(); if (ui.tab === 'log' && !$('.code[open]')) paintPane(); };
const saved = () => apps.filter(a => !a.sample || a.touched);
const keepLocal = () => LOCAL.set('tulu.apps', saved());
function save(a) { a.at = new Date().toISOString(); if (a.sample) a.touched = true; keepLocal(); if (db) db.doc('apps/' + a.id).set({ at: a.at, name: a.manifest?.name ?? '', json: JSON.stringify(a) }).then(() => { a.synced = true; keepLocal(); }).catch(() => { a.unshared = true; }); }
const SAMPLE = Object.fromEntries(Tulu.SAMPLES().map(s => [s.id, s]));
function load() { apps = LOCAL.get('tulu.apps') ?? []; for (const s of Tulu.SAMPLES()) if (!apps.some(a => a.id === s.id)) apps.push(s); apps.forEach(ready); apps.forEach(fresh); }
// Older builds were checked before Tulu tested whether people can finish their work
// and older saved copies of the examples did not yet name the work, the result or the starting number
const fresh = a => { const s = SAMPLE[a.id]; if (s) { for (const m of [a.manifest, a.live?.manifest]) if (m) { if (!m.jobs?.length) m.jobs = copy(s.manifest.jobs); m.outcome ??= copy(s.manifest.outcome); if (!m.next?.length) m.next = copy(s.manifest.next); } a.before ??= s.before; } if (a.checks && !a.checks.items.some(i => i.id === 'job')) a.checks = null; if (a.live && !a.live.v) Object.assign(a.live, { v: a.version, manifest: a.manifest, code: a.code }); };
const ready = a => { if (a.manifest && a.code && !store.apps[a.id]) Tulu.plantSeed(store, a); };
async function connect() {
  db = await window.claude?.use('db') ?? null; if (!db) { dbDone = true; if (location.hash.startsWith('#use-') && !ui.using) route(); return; }
  try { const snap = await db.collection('apps').get(); let changed = false;
    for (const d of snap.docs) { let a; try { a = JSON.parse(d.data().json); } catch { continue; } if (!a?.id || a.id !== d.id) continue; a.synced = true; const i = apps.findIndex(x => x.id === a.id); if (i < 0) apps.push(a); else if ((a.at || '') > (apps[i].at || '')) apps[i] = a; else continue; ready(a); fresh(a); changed = true; }
    if (!snap.metadata?.fromCache) { const there = new Set(snap.docs.map(d => d.id)), n = apps.length; apps = apps.filter(a => !a.synced || a.sample || there.has(a.id)); changed ||= n !== apps.length; }
    if (changed) { keepLocal(); if (!/^#(app|see|workshop)/.test(location.hash) || !ui.app && location.hash.startsWith('#app-') || location.hash.startsWith('#see-') && !ui.runs.length) route(); }
    follow();
  } catch {} finally { dbDone = true; if (location.hash.startsWith('#use-') && !ui.using) route(); }
}

/* ---------- one hospital on every screen ---------- */
// Each changed record is one shared document. Only the made-up records are shared: nothing from an imported file, no names or phone numbers, nothing that looks like a real number.
const device = Math.random().toString(36).slice(2), KNOWN = new Set(Tulu.seedHospital().core.patients.map(p => p.id)), sync = { on: false, no: false, queue: {}, other: 0 };
const synced = () => sync.no ? 'Changes stay on this device. Sharing needs edit access.' : sync.on ? 'Synced with your other screens.' : 'Changes stay on this device.';
const hears = (m, app, col) => (app === 'core' || app === m.id) && Object.values(m.manifest.grants).some(g => g[col]);
// Tell every tool on screen that uses these records, except the one that made the change
function spread(app, col, from) { for (const r of ui.runs) if (r !== from && hears(r.app, app, col)) r.changed(); clearTimeout(spread.t); spread.t = setTimeout(() => team.touched(location.hash.slice(1)), 60); }
Tulu.onWrite = (s, appId, col, row, gone) => {
  if (s !== store) return; const app = SCHEMA[col] ? 'core' : appId; spread(app, col, ui.writing);
  const pid = col === 'patients' ? row.id : row.patientId; if (!db || sync.no || row._batch || pid && !KNOWN.has(pid) || col === 'patients' && !KNOWN.has(row.id)) return;
  const out = { ...row }; if (col === 'patients') for (const k in SCHEMA.patients.fields) if (SCHEMA.patients.fields[k] === 'identity') delete out[k];
  const json = JSON.stringify(out); if (json.length > 20000 || realDetails(json)) return;
  const at = Date.now(), id = `${app}_${col}_${row.id}`.replace(/[^\w-]/g, '-').slice(0, 200); (store.seen ??= {})[id] = at; put(id, { day: Tulu.day(0), at, by: device, app, col, id: row.id, json, gone: !!gone });
};
async function put(id, d) { if (id in sync.queue) { sync.queue[id] = d; return; } sync.queue[id] = d; while (sync.queue[id]) { const x = sync.queue[id]; sync.queue[id] = null; try { await db.doc('live/' + id).set(x); sync.on = sync.wrote = true; } catch (e) { if (sync.wrote) say('That change was not shared with other screens.'); else sync.no = true; const l = $('#syncline'); if (l) l.textContent = synced(); break; } } delete sync.queue[id]; }
function follow() {
  if (!db || sync.following) return; sync.following = true;
  db.collection('live').where('day', '==', Tulu.day(0)).onSnapshot(snap => {
    sync.on = !sync.no; const docs = snap.docs.map(d => [d.id, d.data()]).filter(([, d]) => d && typeof d.at === 'number'), reset = docs.find(([id]) => id === 'reset')?.[1]; let any = false, renew = false;
    if (reset && reset.at > (store.from ?? 0)) { if (reset.by !== device) { store = Tulu.data.prepare(Tulu.seedHospital()); apps.forEach(ready); any = renew = true; } store.from = reset.at; }
    for (const [key, d] of docs) { if (key === 'reset' || d.by === device || d.at <= (store.from ?? 0) || d.at <= (store.seen?.[key] ?? 0)) continue;
      let row; try { row = JSON.parse(d.json); } catch { continue; } if (!row || typeof row !== 'object' || row.id !== d.id) continue; const shared = SCHEMA[d.col] && d.app === 'core', a = !shared && apps.find(x => x.id === d.app); if (!shared && !a?.manifest?.collections.some(c => c.name === d.col)) continue;
      const list = shared ? store.core[d.col] : (store.apps[d.app] ??= {})[d.col] ??= [], i = list.findIndex(x => x.id === d.id); if (d.gone) { if (i >= 0) list.splice(i, 1); } else if (i >= 0) Object.assign(list[i], row); else if (d.col !== 'patients') list.unshift(row); (store.seen ??= {})[key] = d.at; spread(d.app, d.col); any = true; }
    if (any) saveData(); if (renew) route(); const l = $('#syncline'); if (l) l.textContent = synced();
  }, () => { sync.following = false; });
}

/* ---------- the AI: Claude inside Claude, or the visitor's own key anywhere else ---------- */
const { llm } = Tulu, needsAI = () => llm.on && !llm.ready();
const connectAI = then => llm.open($('#modal'), ok => { if (location.hash === '#build') paintBuild(); say(ok ? 'Connected.' : 'Key removed.'); if (ok) then?.(); });
const gotSample = window.claude ? window.claude.use('sample').catch(() => null) : Promise.resolve(null);
const WHY = { not_granted: 'Tulu needs your permission to use Claude. Reload the page and choose Allow.', sampling_disabled: 'Claude is not available for this account.', rate_limited: 'Claude is busy or your usage limit is reached. Try again in a few minutes.', session_expired: 'Sign in to Claude again, then retry.', refused: 'Claude declined this request. Try wording it differently.', invalid_json: 'The answer came back incomplete. Try again.', none: 'Claude is not available on this page.' };
async function claudeCall(prompt, opts = {}) { if (llm.on) { const r = await llm.ask(prompt, opts); if (!opts.json) return r; const j = !r.truncated && ai.json(r.text); if (!j) throw { code: 'invalid_json' }; return j; }
  const s = await gotSample; if (!s) throw { code: 'none' }; return opts.json ? s.json(prompt, { cache: false, signal: opts.signal, effort: opts.effort }) : s(prompt, { cache: false, signal: opts.signal, onText: opts.onText }); }
const askInApp = app => async (q, ctx, gate) => { try { const h = Tulu.data.hideNames(store, JSON.stringify({ q, ctx })), safe = JSON.parse(h.text); return h.restore((await claudeCall(ai.assistant(app, gate, safe.q, safe.ctx))).text); } catch (e) { throw new Error(WHY[e.code] ?? e.say ?? 'The assistant could not answer. Try again.'); } };

/* ---------- screen state ---------- */
const ui = { runs: [], writing: null, app: null, tab: 'app', role: null, full: false, side: 'talk', busy: null, text: '' };
const say = t => { const e = $('#say'); e.textContent = t; clearTimeout(say.t); say.t = setTimeout(() => e.textContent = '', 3400); };
const shown = a => a.draft ? { ...a, ...a.draft } : a;
const status = a => !a.code ? ['Being planned', 'soft'] : a.draft ? ['Change waiting', 'review'] : a.live ? a.live.v < a.version ? ['Live, update waiting', 'review'] : ['Live in demo', 'pass'] : ['Not approved yet', 'review'];
const realDetails = t => /(\+?91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b|\b\d{4}\s\d{4}\s\d{4}\b/.test(t);
const PII = 'That looks like a real phone or ID number. Please remove it.';

function route() {
  const h = location.hash.slice(1), a = h.startsWith('app-') && apps.find(x => x.id === h.slice(4)); stopRun(); $('#modal').innerHTML = ''; view.scrollTop = 0;
  document.body.classList.remove('full'); ui.full = false; ui.app = null;
  document.querySelectorAll('nav a').forEach(x => x.classList.toggle('on', x.hash === '#' + (h.startsWith('app-') ? 'build' : /^(see|care|review)/.test(h) || !h ? 'home' : h)));
  const u = h.startsWith('use-') && h.slice(4); document.body.classList.toggle('using', !!u); ui.using = null;
  if (u) { ui.role = null; return paintUse(apps.find(x => x.id === u)); }
  if (a) { ui.app = a; ui.tab = 'app'; ui.role = null; ui.side = a.code ? 'app' : 'talk'; paintWork(); if (a.code && !a.checks && !a.draft) setTimeout(() => { if (ui.app === a && !a.checks && !ui.checking) runChecks(a); }, 1200); } else if (h === 'control') paintControl(); else if (h === 'data') dataPage.paint(); else if (h === 'build') paintBuild(); else if (h === 'settings' && llm.on) paintSettings(); else if (!team.paint(h)) team.paintHome();
}
addEventListener('hashchange', route);
const copyText = async t => { try { await navigator.clipboard.writeText(t); say('Copied'); } catch { say('Your browser did not allow copying.'); } };
const dataPage = Tulu.dataPage({ $, view, esc, say, log, copyText, getStore: () => store, save: () => saveData(), apps: () => apps });
// Runs a tool in a frame. When someone else changes its records, the tool redraws, or starts again if it was not written to redraw
function run(frame, app, role, onError) {
  const go = () => { let r; r = Tulu.runApp({ frame, app, role, store, log, ask: askInApp(app), onChange: saveData, onError: onError ?? (() => say('That step did not work.')), onStale: () => { r.stop(); ui.runs = ui.runs.filter(x => x !== r); go(); } }); r.app = app; const g = r.gate; for (const k of ['create', 'update', 'remove']) { const f = g[k].bind(g); g[k] = (...a) => { ui.writing = r; try { return f(...a); } finally { ui.writing = null; } }; } ui.runs.push(r); return r; }; return go();
}
const team = Tulu.team({ $, view, esc, say, go: h => go(h), begin: (t, x) => begin(t, x), copyText, LOCAL, ROLES, KIND, getStore: () => store, apps: () => apps, audit: () => audit, synced: () => synced(), run, runs: ui.runs, stopRun: () => stopRun(), address: a => address(a), realDetails, PII });
const host = () => (slug(team.hospital()).replace(/-/g, '') || 'cityhospital') + '.tuluhealth.com';
const go = h => location.hash === '#' + h ? route() : location.hash = h;

/* ---------- settings: the visitor's own AI ---------- */
if (!llm.on) $('nav a[href="#settings"]').remove();
function paintSettings() {
  view.innerHTML = `<div class="control"><h1>Settings</h1><p class="lead">${llm.ready() ? `Connected to <b>${esc(llm.label())}</b>.` : 'No AI connected. Add a key to build tools.'}</p><div id="aibox"></div></div>`;
  llm.open($('#aibox'), ok => { if (location.hash === '#settings') paintSettings(); say(ok ? 'Connected. You can build now.' : 'Key removed.'); }, true);
}

/* ---------- start screen ---------- */
function paintBuild() {
  const tile = a => { const [k, c] = KIND[a.manifest?.kind ?? 'desk'], [s] = status(a); return `<button class="tile" data-open="${esc(a.id)}"><span class="face" style="background:${c}"><span class="kind">${k}</span><b>${esc(a.manifest?.name ?? 'New app')}</b></span><span class="small soft">${esc(a.manifest?.tagline ?? a.request)}</span>${(o => o?.value != null ? `<span class="small"><b>${o.value}${o.unit}</b> ${esc(a.manifest.outcome.label.replace(/^./, x => x.toLowerCase()))}</span>` : '')(a.code ? Tulu.measure(store, a) : null)}${a.sample ? '' : `<span class="small">${s}</span>`}</button>`; };
  const mine = apps.filter(a => !a.sample).sort((a, b) => b.at > a.at ? 1 : -1);
  view.innerHTML = `<div class="top"><div class="ask"><h1>Describe a tool. Tulu builds it.</h1><form class="box" id="start"><textarea id="want" aria-label="Describe the app" placeholder="Who will use it, and what should it do?">${esc(ui.text)}</textarea><div><span class="small soft">No real patient details.${llm.on ? ` <button type="button" class="ai" data-do="ai">${llm.ready() ? `AI: ${esc(llm.label())}` : 'Connect your AI'}</button>` : ''}</span><button class="go">Build it</button></div></form>
    <div class="tries">${TRIES.map(([t], i) => `<button data-try="${i}">${t}</button>`).join('')}</div></div></div><div class="home">
    <div class="apps">${apps.filter(a => a.sample).sort((a, b) => ['sample-recovery', 'sample-opd', 'sample-policy', 'sample-beds'].indexOf(a.id) - ['sample-recovery', 'sample-opd', 'sample-policy', 'sample-beds'].indexOf(b.id)).map(tile).join('')}</div>
    ${mine.length ? `<section class="mine"><h2>Apps you started</h2><div class="apps">${mine.map(tile).join('')}</div></section>` : ''}
    <p class="foot">Prototype. All records are made up.</p></div>`;
}
function begin(text, extra = {}) {
  text = text.trim(); if (text.length < 12) return say('Say who will use it and what it should do.'); if (realDetails(text)) return say(PII); if (needsAI()) return connectAI(() => begin(text, extra));
  const a = { id: 'a' + Date.now().toString(36), request: text, chat: [{ t: 'user', text }], manifest: null, code: null, version: 0, versions: [], live: null, owner: 'You', ...extra, at: new Date().toISOString() };
  apps.push(a); ui.text = ''; save(a); go('app-' + a.id); intake(a);
}

/* ---------- the building steps ---------- */
async function work(a, label, fn, retry) {
  if (ui.busy) return say('Tulu is still working on the last step.');
  if (needsAI()) { a.chat = a.chat.filter(c => c.t !== 'error'); a.chat.push({ t: 'error', text: 'Connect your AI to carry on.', retry }); save(a); paintTalk(); return connectAI(() => { a.chat.pop(); work(a, label, fn, retry); }); }
  const ctl = new AbortController(), b = ui.busy = { app: a, label, at: Date.now(), ctl, stages: null }; a.chat = a.chat.filter(c => c.t !== 'error'); paintTalk();
  const tick = setInterval(() => { const e = $('#secs'); if (e) e.textContent = Math.round((Date.now() - b.at) / 1000) + ' s'; }, 1000);
  try { await fn(b); } catch (e) { if (e?.code !== 'cancelled') console.warn('Step failed', e?.code ?? e?.message); a.chat.push({ t: 'error', text: e?.code === 'cancelled' ? 'Stopped. Nothing was changed.' : WHY[e?.code] ?? e?.say ?? 'Something went wrong on the way. Nothing was lost.', retry }); }
  clearInterval(tick); ui.busy = null; save(a); if (ui.app === a) { paintTalk(); }
}
const intake = a => work(a, 'Reading your request', async b => {
  const r = await claudeCall(ai.intake(a.request), { json: 1, signal: b.ctl.signal, effort: 'low' }), rule = Tulu.clinicalHit(a.request);
  a.kind = r?.kind; const qs = Tulu.list(r?.questions).slice(0, 4).map(q => ({ q: Tulu.word(q?.q, 240), options: Tulu.list(q?.options).slice(0, 4).map(o => Tulu.word(o, 120)) })).filter(q => q.q);
  const ask = { t: 'questions', understood: Tulu.word(r?.understood, 400), qs };
  if (r?.clinical?.flag || rule) a.chat.push({ t: 'hold', why: rule || Tulu.word(r.clinical.part, 300), safe: Tulu.word(r?.clinical?.safe, 1500) || a.request + '\nLeave out anything that diagnoses, suggests treatment or doses, interprets tests, or ranks patients. Show recorded facts only.', next: ask });
  else a.chat.push(ask);
}, 'intake');
const plan = a => work(a, 'Writing the plan', async b => {
  const r = await claudeCall(ai.plan(a.request, a.qa ?? []), { json: 1, signal: b.ctl.signal }), trimmed = []; let m = Tulu.cleanManifest(r, trimmed);
  if (Tulu.unmet(m).length) { b.label = 'Fixing a step nobody was allowed to do'; paintTalk(); const why = Tulu.unmet(m).map(j => `${j.role} could not “${j.does}” (needed ${j.n})`).join('; '), t2 = [], m2 = Tulu.cleanManifest(await claudeCall(ai.plan(a.request, a.qa ?? [], why), { json: 1, signal: b.ctl.signal }), t2); if (Object.keys(m2.grants).length && Tulu.unmet(m2).length < Tulu.unmet(m).length) { m = m2; trimmed.splice(0, 99, ...t2); } }
  if (!Object.keys(m.grants).length) throw { say: 'The plan came back without anyone who can use the app. Try again.' };
  a.chat.forEach(c => { if (c.t === 'plan') c.old = true; }); a.manifest = m; a.chat.push({ t: 'plan', m: copy(m), trimmed });
}, 'plan');
const STAGES = [['SEED', 'Making sample records'], ['CSS', 'Setting the look'], ['HTML', 'Laying out the screens'], ['JS', 'Making everything work'], ['CHECK', 'Testing it as every role']];
const setStage = (b, s) => { if (b.stage !== s) { b.stage = s; paintTalk(); } };
function codeFrom(parts, old) {
  const seed = 'SEED' in parts ? ai.json(parts.SEED) : null; if ('SEED' in parts && !seed && !old) throw { say: 'The sample records came back damaged. Try again.' };
  return { seed: { ...(old?.seed ?? {}), ...(seed ?? {}) }, css: parts.CSS ?? old?.css ?? '', html: parts.HTML ?? old?.html ?? '', js: parts.JS ?? old?.js ?? '' };
}
async function stream(b, prompt) { const { text, truncated } = await claudeCall(prompt, { signal: b.ctl.signal, onText: ({ text }) => { const s = ai.split(text); if (s.last && s.last !== 'END') setStage(b, s.last); } }), s = ai.split(text); if (truncated || !s.done) throw { say: 'This app came out too long to finish in one go. Ask for fewer screens and try again.' }; return s.parts; }
const faults = c => c.items.filter(i => i.state === 'fail' && ['open', 'empty', 'net', 'job'].includes(i.id)).map(i => i.detail);
// Test a version, and let the AI fix faults once. The checks themselves are ordinary code.
async function prove(b, v) {
  setStage(b, 'CHECK'); let checks = await Tulu.checkApp(v, store), bad = faults(checks); if (!bad.length) return { v, checks, fixed: false };
  b.label = 'Fixing what the tests found'; const p = await stream(b, ai.repair(v, bad)).catch(e => { if (e?.code === 'cancelled') throw e; return null; }); if (!p) return { v, checks, fixed: false };
  const w = { ...v, manifest: p.PLAN ? Tulu.cleanManifest(ai.json(p.PLAN) ?? v.manifest) : v.manifest, code: codeFrom(p, v.code) }; setStage(b, 'CHECK'); const again = await Tulu.checkApp(w, store); return faults(again).length < bad.length ? { v: w, checks: again, fixed: true } : { v, checks, fixed: false };
}
const build = a => work(a, 'Building your app', async b => {
  b.stages = STAGES; const parts = await stream(b, ai.build(a.request, a.manifest)); if (!parts.JS || !parts.HTML && !parts.JS) throw { say: 'The app came back without its working parts. Try again.' };
  const first = { ...a, code: codeFrom(parts), version: 1 }; delete store.apps[a.id];
  const { v, checks, fixed } = await prove(b, first); Object.assign(a, { manifest: v.manifest, code: v.code, version: 1, checks }); delete store.apps[a.id]; Tulu.plantSeed(store, a); saveData();
  a.chat.push({ t: 'built', text: a.manifest.purpose, fixed }); if (ui.app === a) { ui.tab = 'app'; ui.side = 'app'; ui.role = null; paintStage(); }
}, 'build');
const change = (a, text, safe) => work(a, 'Working out the change', async b => {
  b.stages = STAGES; a.lastAsk = text; const parts = await stream(b, ai.edit(a, safe ? text + '\n(Leave out any part that diagnoses, suggests treatment or doses, interprets tests, or ranks patients.)' : text));
  const c = ai.json(parts.CHANGES) ?? {}, trimmed = [], m = parts.PLAN ? Tulu.cleanManifest(ai.json(parts.PLAN) ?? a.manifest, trimmed) : copy(a.manifest);
  if (!['PLAN', 'CSS', 'HTML', 'JS', 'SEED'].some(k => k in parts)) { a.chat.push({ t: 'note', text: c.clinical ? 'That needs a clinician’s review, so nothing was changed: ' + Tulu.word(c.clinical, 300) : 'Nothing needed to change for that.' }); return; }
  const { v, checks } = await prove(b, { ...a, manifest: m, code: codeFrom(parts, a.code), draft: null });
  a.draft = { manifest: v.manifest, code: v.code, checks }; a.chat.push({ t: 'change', summary: Tulu.list(c.summary).slice(0, 5).map(x => Tulu.word(x, 240)), who: Tulu.list(c.who).slice(0, 6).map(x => Tulu.word(x, 240)), clinical: Tulu.word(c.clinical, 300), diff: ai.accessDiff(a.manifest, m), bad: checks.items.filter(i => i.state === 'fail').map(i => i.name + ': ' + i.detail), trimmed });
  if (ui.app === a) paintStage();
}, 'change');
function settle(a, yes) {
  const c = a.chat.findLast(x => x.t === 'change' && !x.done); if (!c || !a.draft) return; c.done = yes ? 'on' : 'off';
  if (yes) { a.versions = [...a.versions, { v: a.version, manifest: a.manifest, code: a.code, checks: a.checks }].slice(-6); Object.assign(a, a.draft, { version: a.version + 1 }); Tulu.plantSeed(store, a, true); saveData(); }
  a.draft = null; save(a); paintTalk(); paintStage(); say(yes ? a.live ? 'Change made. Staff keep the live version until you approve this one.' : 'Change made.' : 'Change dropped. The app is as it was.');
}
function undo(a) { const p = a.versions.pop(); if (!p) return; Object.assign(a, { manifest: p.manifest, code: p.code, checks: p.checks, version: a.version + 1, draft: null }); a.chat.push({ t: 'note', text: `Went back to version ${p.v}.` }); save(a); paintTalk(); paintStage(); }

/* ---------- conversation ---------- */
const grants = m => Object.entries(m.grants).map(([r, g]) => `<li><b>${ROLES[r].plural}</b> can ${Object.entries(g).map(([c, o]) => o.map(x => OPWORD[x]).join(', ') + ' ' + esc(labelOf(m, c).toLowerCase())).join('; ') || 'open the app'}. <span class="soft">Limited to ${SCOPE[r]}.</span></li>`).join('');
const origins = m => { const cols = [...new Set(Object.values(m.grants).flatMap(g => Object.keys(g)))].filter(c => SCHEMA[c] && !['staff', 'departments'].includes(c)), late = cols.flatMap(c => Tulu.data.from(store, c)).filter(s => s.late); return cols.map(c => `<li>${SCHEMA[c].label}: ${Tulu.data.from(store, c).map(s => s.name).join(' and ') || 'no source connected yet'}</li>`).join('') + m.collections.map(c => `<li>${esc(c.label)}: ${c.shared ? 'kept up to date by staff' : 'added in this app'}</li>`).join('') + (late.length ? `<li class="review">${[...new Set(late.map(s => s.name))].join(' and ')} is behind. <a href="#data">See hospital data</a></li>` : ''); };
const ul = x => x.length ? `<ul>${x.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : '';
function item(a, c, i) {
  const last = i === a.chat.length - 1 && !ui.busy;
  if (c.t === 'user') return `<div class="me">${esc(c.text)}</div>`;
  if (c.t === 'note') return `<div class="step"><p>${esc(c.text)}</p></div>`;
  if (c.t === 'error') return `<div class="step"><p class="fail">${esc(c.text)}</p>${last && c.retry ? '<div class="btns"><button data-do="retry">Try again</button>' + (llm.on && llm.ready() ? '<button data-do="ai">Change AI</button>' : '') + '</div>' : ''}</div>`;
  if (c.t === 'hold') return `<div class="sign stop ${last ? '' : 'done'}"><div><h3>This needs a clinician first</h3><p>${esc(c.why)}</p></div><p class="small">Tulu can build the rest now. Care decisions stay with staff.</p><div class="btns"><button class="go" data-do="safe">Build without that part</button><button data-do="reword">Change my request</button></div></div>`;
  if (c.t === 'questions') return `<div class="step"><p>${esc(c.understood)}</p>${last ? `<form id="qs" class="step"><p><b>${c.qs.length ? 'Change anything that is wrong.' : 'Clear. Ready to plan.'}</b></p>${c.qs.map((q, n) => `<div><label for="q${n}"><b>${esc(q.q)}</b></label><div class="pick">${q.options.map((o, k) => `<button type="button" data-n="${n}" aria-pressed="${k === 0}">${esc(o)}</button>`).join('')}<button type="button" data-other="${n}" aria-pressed="false">Something else</button></div><input id="q${n}" placeholder="Say it your way" ${q.options.length ? 'hidden' : ''}></div>`).join('')}<div class="btns"><button class="go">Plan it</button></div></form>` : ''}</div>`;
  if (c.t === 'plan') { const m = c.m, stuck = Tulu.unmet(m), o = m.outcome; return `<div class="sign ${last ? '' : 'done'}"><div><h2>${esc(m.name)}</h2><p class="soft">${esc(m.purpose)}</p></div>${m.jobs?.length ? `<div><h3>Who does what</h3><ul>${m.jobs.map(j => `<li><b>${ROLES[j.role].label}:</b> ${esc(j.does.replace(/^./, x => x.toLowerCase()))}</li>`).join('')}</ul></div>` : ''}${o ? `<p><b>Measured by:</b> ${esc(o.label.replace(/^./, x => x.toLowerCase()))}${o.goal ? `, aiming for ${o.goal}${{ minutes: ' minutes', share: '%', count: '' }[o.how]}` : ''}.</p>` : ''}${stuck.length ? `<p class="fail">Hospital policy stops one step: ${esc(stuck.map(j => `${ROLES[j.role].plural.toLowerCase()} cannot ${j.does.toLowerCase()}`).join('; '))}. Say below who should do it instead.</p>` : ''}<div class="btns"><button class="go" data-do="build">Build it</button></div><details ${last && !m.jobs?.length ? 'open' : ''}><summary>Screens, rules, access and data</summary><div class="step"><div><h3>Screens</h3><ul>${m.screens.map(s => `<li><b>${esc(s.name)}.</b> ${esc(s.what)}</li>`).join('')}</ul></div><div><h3>Where its records come from</h3><ul>${origins(m)}</ul></div><div><h3>How it behaves</h3>${ul(m.rules)}</div><div><h3>Who can see and change what</h3><ul>${grants(m)}</ul>${c.trimmed.length ? `<p class="small soft">Hospital policy refused: ${esc(c.trimmed.join('; '))}.</p>` : ''}</div>${m.notIncluded.length ? `<div><h3>Left out on purpose</h3>${ul(m.notIncluded)}</div>` : ''}</div></details>${last ? '<p class="small soft">Something wrong? Say so below.</p>' : ''}</div>`; }
  if (c.t === 'built') return `<div class="step"><p><b>${esc(a.manifest.name)} is ${a.sample ? 'a finished example' : 'ready to try'}.</b> ${esc(c.text)}</p><p class="soft small">${c.fixed ? 'One fault was found and fixed. ' : ''}Try it, ask for a change, or go live.</p></div>`;
  if (c.t === 'change') return `<div class="sign ${c.done ? 'done' : ''}"><div><h3>${c.done === 'on' ? 'Change made' : c.done === 'off' ? 'Change dropped' : 'What will change'}</h3>${ul(c.summary)}</div>${c.who.length ? `<div><h3>Who will notice</h3>${ul(c.who)}</div>` : ''}<div><h3>Access</h3>${c.diff.length ? `<ul>${c.diff.map(d => `<li class="${d.up ? 'review' : ''}">${esc(d.text)}</li>`).join('')}</ul>` : '<p>Nobody gains or loses access.</p>'}</div>${c.trimmed?.length ? `<p class="small soft">Hospital policy refused: ${esc(c.trimmed.join('; '))}.</p>` : ''}${c.clinical ? `<p class="fail">Left out, needs a clinician first: ${esc(c.clinical)}</p>` : ''}${c.bad.length ? `<p class="fail">Testing found: ${esc(c.bad.join(' '))}</p>` : ''}${c.done ? '' : '<p class="small soft">Only you see this. Staff have the old version.</p>'}<div class="btns"><button class="go" data-do="keep">Make the change</button><button data-do="drop">Drop it</button></div></div>`;
  return '';
}
// Ready-made next requests, with a missing step always first
function ideas(a) { const bad = a.checks?.items.find(i => i.id === 'job' && i.state === 'fail'), asked = new Set(a.chat.filter(c => c.t === 'user').map(c => c.text)), l = [...(bad ? [`Fix this so the work can be finished: ${bad.detail}`] : []), ...(a.manifest.next?.length ? a.manifest.next : ['Let people switch to Hindi', 'Make the first screen simpler'])].filter(x => !asked.has(x)); return l.length ? `<div class="ideas">${bad ? '<p class="fail"><b>One step does not work yet.</b></p>' : '<p class="small soft">Try asking for</p>'}<div class="pick">${l.slice(0, 4).map((x, i) => `<button data-idea="${esc(x)}">${bad && !i ? 'Fix the missing step' : esc(x)}</button>`).join('')}</div></div>` : ''; }
function paintTalk() {
  const a = ui.app, box = $('.log'); if (!a || !box) return; const b = ui.busy?.app === a ? ui.busy : null, last = a.chat.at(-1), at = b?.stages?.findIndex(s => s[0] === b.stage) ?? -1;
  box.innerHTML = a.chat.map((c, i) => item(a, c, i)).join('') + (b ? `<div class="step"><p><b>${esc(b.label)}</b> <span class="soft" id="secs">${Math.round((Date.now() - b.at) / 1000)} s</span></p>${b.stages ? `<div class="prog">${b.stages.map(([, t], i) => `<div class="${i < at ? 'ok' : i === at ? 'now' : ''}"><i></i>${t}</div>`).join('')}</div>` : ''}<div class="btns"><button data-do="stop">Stop</button></div></div>` : '') + (a.code && !a.draft && !b && !['hold', 'error'].includes(last?.t) ? ideas(a) : '') + (a.versions.length && a.code && !a.draft && !b ? `<div><button class="plain" data-do="undo">Undo the last change</button></div>` : '');
  box.scrollTop = box.scrollHeight; const c = box.lastElementChild; if (c && c.offsetHeight > box.clientHeight) c.scrollIntoView({ block: 'start' });
  const s = $('.send'), can = !b && (a.code ? !a.draft : last?.t === 'plan'); s.hidden = false; $('#more').disabled = $('.send button').disabled = !can;
  $('#more').placeholder = a.code ? a.draft ? 'Keep or drop the change first' : 'Ask for a change' : last?.t === 'plan' ? 'Say what to correct in the plan' : 'Finish this step first';
}

/* ---------- the working area ---------- */
function paintWork() {
  view.innerHTML = `<div class="swap"><button data-side="talk">Conversation</button><button data-side="app">App</button></div><div class="work"><section class="talk" aria-label="Conversation"><div class="log" aria-live="polite"></div><form class="send" id="edit"><textarea id="more" aria-label="Ask for a change"></textarea><button class="go">Send</button></form></section><section class="stage" aria-label="App"></section></div>`;
  const a = ui.app; if (!a.code && ui.busy?.app !== a && a.chat.at(-1).t === 'user') a.chat.push({ t: 'error', text: 'This step was interrupted.', retry: a.qa ? 'plan' : 'intake' });
  paintTalk(); paintStage();
}
function paintStage() {
  const a = ui.app, st = $('.stage'); if (!a || !st) return; stopRun(); $('.work').dataset.side = ui.side; document.querySelectorAll('.swap button').forEach(b => b.setAttribute('aria-pressed', b.dataset.side === ui.side));
  if (!a.code) { st.innerHTML = `<div class="wait"><svg viewBox="0 0 220 90" aria-hidden="true"><path d="M10 20h70l30 30h100M10 40h50l30 30h120" fill="none" stroke-width="9" stroke="${KIND[a.manifest?.kind ?? 'desk'][1]}"/></svg><p>Your tool appears here after you approve the plan.</p></div>`; return; }
  const v = shown(a), roles = Object.keys(v.manifest.grants); if (!ROLES[ui.role] || (ui.tab !== 'app' && !roles.includes(ui.role))) ui.role = (roles.includes(a.first) ? a.first : roles[0]) ?? 'manager'; const [s, cls] = status(a);
  st.innerHTML = `<div class="bar"><h2>${esc(v.manifest.name)}</h2><span class="tag ${cls}">${s}</span><span class="sp btns"><button data-do="full">${ui.full ? 'Back to building' : 'Full screen'}</button>${a.live ? '<button data-do="address">Web address</button><button data-do="care">Kept running</button>' : ''}${a.draft || (a.live && a.live.v >= a.version) ? '' : `<button class="go" data-do="approve">${a.live ? 'Approve update' : 'Go live'}</button>`}</span></div>
   <div class="views" role="tablist">${[['app', 'Try it'], ['results', 'Results'], ['access', 'Access'], ['checks', 'Checks'], ['log', 'More']].map(([k, t]) => `<button role="tab" data-tab="${k}" aria-selected="${ui.tab === k}">${t}</button>`).join('')}</div><div class="pane"></div>`;
  paintPane(true);
}
function stopRun() { ui.runs.forEach(r => r.stop()); ui.runs.length = 0; }
function paintPane(fresh) {
  const a = ui.app, p = $('.pane'); if (!a || !p) return; const v = shown(a), m = v.manifest; p.className = 'pane' + (ui.tab === 'app' ? '' : ' pad'); if (ui.tab !== 'app' || fresh) stopRun();
  const people = Object.keys(m.grants), out = Object.keys(ROLES).filter(r => !m.grants[r]);
  const bar = `<div class="who" role="group" aria-label="Try it as"><span class="small soft">Try it as</span>${people.map(r => `<button data-role="${r}" aria-pressed="${r === ui.role}">${ROLES[r].label}</button>`).join('')}${out.length ? `<button data-role="${out.includes(ui.role) ? ui.role : out[0]}" aria-pressed="${out.includes(ui.role)}">No access</button>` : ''}</div>`;
  if (ui.tab === 'app') {
    if (!m.grants[ui.role]) { log({ at: new Date().toISOString(), app: a.id, appName: m.name, who: ROLES[ui.role].who, role: ui.role, action: 'open', what: 'the app', ok: false, why: ROLES[ui.role].label + ' is not a user of this app' }); p.innerHTML = bar + `<div class="wait"><h2>${ROLES[ui.role].who}, ${ROLES[ui.role].label.toLowerCase()}, cannot open this app</h2><p>${ROLES[ui.role].plural} have no access.</p></div>`; return; }
    p.innerHTML = bar + Tulu.freshLine(store, m, ui.role, esc) + (m.device === 'phone' ? '<div class="phone"><iframe class="app" title="App preview"></iframe></div>' : '<iframe class="app" title="App preview"></iframe>');
    if (a.draft) Tulu.plantSeed(store, v, true);
    run($('iframe', p), v, ui.role, () => say('This app hit an error on that step. Ask for a fix in the conversation.'));
  } else if (ui.tab === 'results') {
    const o = m.outcome, r = Tulu.measure(store, v), u = audit.filter(e => e.app === a.id && e.ok && e.role), acts = u.filter(e => ['add', 'change', 'message'].includes(e.action)), goal = a.goal ?? o?.goal, good = r?.value != null && goal ? o.better === 'down' ? r.value <= goal : r.value >= goal : null, max = Math.max(r?.value || 0, goal || 0, +a.before || 0, 1), bar2 = (l, x, c) => x === '' || x == null ? '' : `<div class="${c}"><span>${l}</span><i style="width:${x / max * 100}%"></i><b>${x}${r.unit}</b></div>`;
    p.innerHTML = `<h2>Results</h2>${o ? `<div class="result"><div class="huge ${good === null ? '' : good ? 'pass' : 'review'}">${r.value ?? 'None'}${r.value == null ? '' : r.unit}</div><div><h3>${esc(o.label)}</h3><p>${r.value == null ? 'No finished records yet.' : good === null ? '' : good ? 'At goal.' : 'Not at goal yet.'} <span class="soft">From ${r.n} records.</span></p></div></div><div class="rbars">${bar2('Before Tulu', a.before, 'b')}${bar2('Now', r.value, 'n')}${bar2('Goal', goal, 'g')}</div><form class="goals" id="goals"><label>Before Tulu<input id="before" inputmode="decimal" value="${esc(a.before ?? '')}" placeholder="Not set"></label><label>Your goal<input id="goal" inputmode="decimal" value="${esc(goal ?? '')}"></label><button>Save</button></form>${a.start && (a.before ?? '') === '' ? `<p class="small" style="margin-top:8px">From your workshop: ${esc(a.start.today)}${a.start.measure ? ` (${esc(a.start.measure)})` : ''}. Enter it in the unit shown above.</p>` : ''}` : `<p>No measure chosen yet.</p><p style="margin-top:12px"><button class="go" data-idea="Track one number that shows whether this app is working, and set it as the outcome">Choose one for me</button></p>`}
    <h3 style="margin-top:28px">Use</h3><p>${acts.length ? `${acts.length} ${acts.length === 1 ? 'change' : 'changes'} by ${new Set(acts.map(e => e.who)).size} ${new Set(acts.map(e => e.who)).size === 1 ? 'person' : 'people'}.` : 'No changes yet.'}</p><p class="small soft" style="margin-top:14px">Made-up records.</p>`;
  } else if (ui.tab === 'access') {
    const cols = [...new Set([...Object.values(m.grants).flatMap(g => Object.keys(g)), ...m.collections.map(c => c.name)])], roles = Object.keys(m.grants);
    p.innerHTML = `<h2>Who can see what</h2><p class="lead">Press an action to turn it on or off. The tool cannot get around this.</p><div class="scroll"><table><thead><tr><th>Records</th>${roles.map(r => `<th>${ROLES[r].plural}<div class="small soft" style="font-weight:400">${SCOPE[r]}</div></th>`).join('')}</tr></thead><tbody>${cols.map(c => `<tr><th>${esc(labelOf(m, c))}</th>${roles.map(r => { const most = SCHEMA[c] ? POLICY[r][c]?.ops ?? [] : OPS, f = SCHEMA[c]?.fields ?? m.collections.find(x => x.name === c)?.fields ?? {}, gone = Object.keys(f).filter(k => f[k] && !CLEAR[r].includes(f[k])); return `<td>${most.length ? `<div class="ops">${most.map(o => `<button data-op="${o}" data-r="${r}" data-c="${esc(c)}" aria-pressed="${!!m.grants[r][c]?.includes(o)}" ${a.draft ? 'disabled' : ''}>${OPWORD[o]}</button>`).join('')}</div>${gone.length && m.grants[r][c]?.includes('read') ? `<div class="small soft">Hidden: ${esc(gone.join(', '))}</div>` : ''}` : '<span class="none">Hospital policy blocks this</span>'}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div><p class="small soft" style="margin-top:14px">${Object.keys(ROLES).filter(r => !roles.includes(r)).map(r => ROLES[r].plural).join(', ') || 'No role'} have no access.</p>`;
  } else if (ui.tab === 'checks') {
    const c = v.checks; p.innerHTML = `<h2>Checks</h2><p class="lead">Independent tests that try to break the tool.</p>${c ? `<div class="checks">${c.items.map(i => `<div><b class="${i.state}">${{ pass: 'Passed', fail: 'Failed', review: 'Review' }[i.state]}</b><b>${esc(i.name)}</b><p>${esc(i.detail)}</p></div>`).join('')}</div>` : `<p>${ui.checking ? 'Running the app as every role…' : 'Not run for this version yet.'}</p>`}<p style="margin-top:18px"><button data-do="check" ${ui.checking ? 'disabled' : ''}>${c ? 'Run again' : 'Run the checks'}</button></p><p class="small soft" style="margin-top:14px">Real patient data also needs an outside security test.</p>`;
    if (!c && !ui.checking) runChecks(a);
  } else if (ui.tab === 'log') { const rows = audit.filter(e => e.app === a.id).slice(0, 80); p.innerHTML = `<h2>Activity</h2><p class="lead">Every record read, changed or blocked.</p>${logTable(rows, false)}<details class="code"><summary>See the code</summary><p class="lead">No patient data or passwords inside.</p><div class="btns"><button data-do="copy">Copy all</button></div>${[['Screens', v.code.html], ['Behaviour', v.code.js], ['Look', v.code.css]].map(([t, x]) => `<h3 style="margin-top:16px">${t}</h3><pre>${esc(x || 'Nothing extra')}</pre>`).join('')}</details>`; }
}
const logTable = (rows, app) => rows.length ? `<div class="scroll"><table class="stack"><thead><tr><th>Time</th>${app ? '<th>App</th>' : ''}<th>Who</th><th>What</th><th>Result</th></tr></thead><tbody>${rows.map(e => { const a = apps.find(x => x.id === e.app), l = a?.manifest ? labelOf(a.manifest, e.what).toLowerCase() : e.what; return `<tr><td class="small">${new Date(e.at).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', second: '2-digit' })}</td>${app ? `<td>${esc(e.appName)}</td>` : ''}<td>${esc(e.who)}<div class="small soft">${ROLES[e.role]?.label ?? ''}</div></td><td>${{ see: 'Looked at', add: 'Added', change: 'Changed', remove: 'Removed', message: 'Messaged', open: 'Opened' }[e.action] ?? esc(e.action)} ${esc(l)}${e.n != null && e.action === 'see' ? ` (${e.n})` : ''}</td><td>${e.ok ? `<span class="pass">Allowed</span>${e.why ? `<div class="small soft">${esc(e.why)}</div>` : ''}` : `<b class="fail">Blocked</b><div class="small">${esc(e.why)}</div>`}</td></tr>`; }).join('')}</tbody></table></div>` : '<p class="soft">Nothing yet.</p>';
async function runChecks(a) { ui.checking = true; if (ui.tab === 'checks') { const p = $('.pane .lead + p'); if (p) p.textContent = 'Running the app as every role…'; } const v = shown(a), c = await Tulu.checkApp(v, store); ui.checking = false; if (a.draft) a.draft.checks = c; else a.checks = c; keepLocal(); if (ui.app === a && ui.tab === 'checks') paintPane(); if (ui.app === a && !ui.busy && c.items.some(i => i.state === 'fail')) paintTalk(); return c; }
function toggle(a, { op, r, c }) {
  const g = a.manifest.grants[r], had = g[c]?.includes(op), next = OPS.filter(o => o === op ? !had : g[c]?.includes(o)); if (next.length) g[c] = next; else delete g[c];
  a.checks = null; if (a.live) { if (had) { const l = a.live.manifest.grants[r]; if (l?.[c]) { l[c] = l[c].filter(o => o !== op); if (!l[c].length) delete l[c]; } say('Taken away at once, in the live app too.'); } else { a.version++; say('Staff get this only after you approve the update.'); } }
  log({ at: new Date().toISOString(), app: a.id, appName: a.manifest.name, who: 'You', role: '', action: had ? 'Took away' : 'Gave back', what: `“${OPWORD[op]} ${labelOf(a.manifest, c).toLowerCase()}” for ${ROLES[r].plural.toLowerCase()}`, ok: true, why: '' }); save(a); paintStage();
}
async function approve(a) {
  const box = $('#modal'); box.innerHTML = '<form><h2>Running the safety checks…</h2></form>'; const c = a.checks ?? await runChecks(a); if (ui.app !== a) return;
  const bad = c.items.filter(i => i.state === 'fail'), rev = c.items.filter(i => i.state === 'review');
  box.innerHTML = `<form id="ok"><h2>${bad.length ? 'Not ready to go live' : (a.live ? 'Approve the update to ' : 'Put live: ') + esc(a.manifest.name)}</h2>${bad.length ? `<p>These checks failed:</p>${ul(bad.map(i => i.name + '. ' + i.detail))}` : `<p>${c.items.length - rev.length} of ${c.items.length} checks passed. Who approves it?</p><label>Your name<input id="apname" required value="${esc(a.live?.by ?? '')}"></label><label>Your position<input id="appos" required value="${esc(a.live?.pos ?? 'IT head')}"></label>${a.live ? '' : `<label>Web address<span class="addr"><span>${host()}/</span><input id="apslug" required maxlength="40" value="${slug(a.manifest.name)}"></span></label>`}${rev.length ? `<p class="review">${esc(rev[0].detail)}</p><label>Clinician who reviewed it<input id="apclin" required></label>` : ''}`}<div class="btns">${bad.length ? '' : '<button class="go">'+(a.live ? 'Approve update' : 'Go live')+'</button>'}<button type="button" data-do="shut">${bad.length ? 'Close' : 'Cancel'}</button></div></form>`; $('#modal input')?.focus();
}

/* ---------- live: a web address staff can open ---------- */
// On its own web address the page links to itself. Inside Claude it links to the published page
const OWN = !window.claude && /^https?:$/.test(location.protocol), PAGE = OWN ? location.href.split('#')[0] : 'https://claude.ai/artifact/8dtCSau2qQGDPkh9U2y93o';
const slug = n => n.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'app';
function address(a) {
  const link = `${PAGE}#use-${a.id}`, q = qrcode(0, 'M'); q.addData(link); q.make(); const n = q.getModuleCount(); let d = ''; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`;
  $('#modal').innerHTML = `<form class="live"><h2>${esc(a.manifest.name)} is live</h2><div class="qr"><svg viewBox="-3 -3 ${n + 6} ${n + 6}" role="img" aria-label="QR code that opens the app"><path fill="#fff" d="M-3-3h${n + 6}v${n + 6}h-${n + 6}z"/><path fill="#2a1119" d="${d}"/></svg><div><b>Scan to open on your phone</b><p></p><div class="btns"><a class="btnlike go" href="#use-${esc(a.id)}">Open the app</a><button type="button" data-do="link">Copy demo link</button></div></div></div>${a.unshared || (!a.sample && !db) ? '<p class="review small">This link works only in this browser.</p>' : `<p class="small soft">${OWN ? 'No sign-in needed. Changes stay on each device.' : 'People you share it with sign in to Claude. Screens sync only with edit access.'}</p>`}<details><summary>In the real product</summary><p>Staff open <b>${host()}/${esc(a.live.slug || slug(a.manifest.name))}</b></p><ul><li>Staff use their hospital sign-in. Patients get a code by phone.</li><li>The QR code goes on the ward wall.</li><li>You can use your own address, such as apps.yourhospital.in.</li><li>Updates need approval. The address stays the same.</li></ul></details><div class="btns"><button type="button" data-do="shut">Done</button><button type="button" data-do="offline">Take it offline</button></div></form>`;
}
function paintUse(a) {
  const l = a?.live; if (!l) { view.innerHTML = `<div class="wait"><h2>${dbDone ? 'This app is not live' : 'Opening the app…'}</h2>${dbDone ? '<p>It may be offline, or you may need to sign in to Claude.</p><p style="margin-top:12px"><a href="#home">Go to Tulu</a></p>' : ''}</div>`; return; }
  stopRun(); const v = { ...a, manifest: l.manifest, code: l.code }, m = v.manifest, roles = Object.keys(m.grants); ui.using = a;
  if (!roles.includes(ui.role)) { view.innerHTML = `<div class="signin"><p class="soft">${esc(team.hospital())} demo</p><h1>${esc(m.name)}</h1><p class="lead">${esc(m.tagline)}</p><p><b>Who is signing in?</b></p><div class="btns">${roles.map(r => `<button data-role="${r}">${ROLES[r].who}<span class="soft">${ROLES[r].label}</span></button>`).join('')}</div><p class="small soft">Demo sign-in. All records are made up. <a href="#app-${esc(a.id)}">Open in the builder</a></p></div>`; return; }
  view.innerHTML = `<div class="using-bar"><b>${esc(m.name)}</b><span>${ROLES[ui.role].who}</span><button data-do="signout">Sign out</button></div>${Tulu.freshLine(store, m, ui.role, esc).replace(/<a href="#data">.*?<\/a>/, '')}<iframe class="app" title="${esc(m.name)}"></iframe>`;
  Tulu.plantSeed(store, v, true); run($('iframe', view), v, ui.role, () => say('That step did not work. Please tell your IT team.'));
}

/* ---------- one screen for the IT head ---------- */
function paintControl() {
  const done = apps.filter(a => a.code), roles = Object.keys(ROLES), kinds = [['Names and phone numbers', a => r => reads(a, r, 'identity')], ['Health details', a => r => reads(a, r, 'clinical')], ['Appointments', a => r => a.manifest.grants[r]?.appointments?.includes('read')], ['Bills', a => r => a.manifest.grants[r]?.bills?.includes('read')], ['Lab results', a => r => a.manifest.grants[r]?.lab_results?.includes('read')], ['Beds', a => r => a.manifest.grants[r]?.beds?.includes('read')]];
  const reads = (a, r, s) => CLEAR[r].includes(s) && Object.entries(a.manifest.grants[r] ?? {}).some(([c, o]) => o.includes('read') && Object.values(SCHEMA[c]?.fields ?? a.manifest.collections.find(x => x.name === c)?.fields ?? {}).includes(s));
  const all = done.length, live = done.filter(a => a.live).length, no = audit.filter(e => !e.ok);
  view.innerHTML = `<div class="control"><h1>Who can see what</h1><p class="lead">${live} live, ${all - live} waiting for approval.</p>
  <section style="margin-top:0"><table class="stack"><thead><tr><th>App</th><th>Owner</th><th>Used by</th><th>Result</th><th>Status</th><th>Checks</th></tr></thead><tbody>${done.map(a => { const [s, c] = status(a), k = a.checks, f = k?.items.filter(i => i.state === 'fail').length, v = k?.items.filter(i => i.state === 'review').length; return `<tr><td><a href="#app-${esc(a.id)}"><b>${esc(a.manifest.name)}</b></a><div class="small soft">${KIND[a.manifest.kind][0]}</div></td><td>${esc(a.owner)}</td><td>${Object.keys(a.manifest.grants).map(r => ROLES[r].plural).join(', ')}</td><td>${(o => o?.value != null ? `<b>${o.value}${o.unit}</b><div class="small soft">${esc(a.manifest.outcome.label)}</div>` : '<span class="soft">Not tracked</span>')(Tulu.measure(store, a))}</td><td><span class="tag ${c}">${s}</span>${a.live ? `<div class="small soft">${esc(a.live.by)}, ${esc(a.live.pos)}${a.live.clin ? '. Reviewed by ' + esc(a.live.clin) : ''}</div>` : ''}</td><td>${!k ? '<span class="soft">Not run yet</span>' : f ? `<span class="fail">${f} failed</span>` : v ? '<span class="review">Clinical review needed</span>' : `<span class="pass">All ${k.items.length} passed</span>`}</td></tr>`; }).join('')}</tbody></table><p style="margin-top:14px"><button data-do="all">${ui.checking ? 'Checking…' : 'Check all now'}</button></p></section>
  <section><h2>Access by role</h2><div class="scroll"><table><thead><tr><th>Records</th>${roles.map(r => `<th>${ROLES[r].plural}</th>`).join('')}</tr></thead><tbody>${kinds.map(([t, f]) => `<tr><th>${t}</th>${roles.map(r => { const w = done.filter(a => f(a)(r)); return `<td class="cell">${w.map(a => `<a href="#app-${esc(a.id)}">${esc(a.manifest.name)}</a>`).join('') || '<span class="none">None</span>'}</td>`; }).join('')}</tr>`).join('')}<tr><th>Limited to</th>${roles.map(r => `<td class="cell soft">${SCOPE[r]}</td>`).join('')}</tr></tbody></table></div></section>
  <section><h2>Recent activity</h2><p class="lead">${no.length ? `${no.length} blocked.` : 'Nothing blocked yet.'}</p>${logTable([...no.slice(0, 8), ...audit.filter(e => e.ok).slice(0, 12)].sort((a, b) => b.at > a.at ? 1 : -1), true)}<p style="margin-top:16px"><button data-do="reset">Reset demo data</button></p></section></div>`;
}

/* ---------- actions ---------- */
document.addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset, a = ui.app;
  if (d.open) return go('app-' + d.open);
  if (d.try) { $('#want').value = ui.text = TRIES[d.try][1]; $('#want').focus(); return; }
  if (d.side) { ui.side = d.side; $('.work').dataset.side = d.side; document.querySelectorAll('.swap button').forEach(x => x.setAttribute('aria-pressed', x === b)); return; }
  if (d.tab) { ui.tab = d.tab; document.querySelectorAll('.views button').forEach(x => x.setAttribute('aria-selected', x === b)); return paintPane(true); }
  if (d.n) { b.parentElement.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); const q = $('#q' + d.n); q.value = ''; q.hidden = true; return; }
  if (d.other) { b.parentElement.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); const q = $('#q' + d.other); q.hidden = false; q.focus(); return; }
  if (d.idea) { $('#more').value = d.idea; $('#edit').requestSubmit(); return; }
  if (d.role) { ui.role = d.role; if (ui.using) return paintUse(ui.using); ui.tab = 'app'; return paintStage(); }
  if (d.op) return toggle(a, d);
  const act = { ai: () => connectAI(), stop: () => ui.busy?.ctl.abort(), full: () => { ui.full = !ui.full; ui.side = 'app'; $('.work').classList.toggle('full', ui.full); document.body.classList.toggle('full', ui.full); paintStage(); }, approve: () => approve(a), shut: () => $('#modal').innerHTML = '', address: () => address(a), link: () => copyText(`${PAGE}#use-${a.id}`), care: () => go('care-' + a.id), signout: () => { ui.role = null; paintUse(ui.using); }, offline: () => { a.live = null; save(a); $('#modal').innerHTML = ''; paintStage(); say('Offline. The link no longer opens the app.'); },
    check: () => runChecks(a), keep: () => settle(a, true), drop: () => settle(a, false), undo: () => undo(a), build: () => build(a),
    retry: () => { const r = a.chat.at(-1)?.retry; a.chat.pop(); ({ intake, plan, build }[r] ?? (x => change(x, x.lastAsk)))(a); },
    safe: () => { const h = a.chat.at(-1); if (h.edit) { a.chat.push({ t: 'user', text: 'Leave that part out' }); return change(a, h.edit, true); } a.request = h.safe; a.chat.push({ t: 'user', text: 'Build without that part' }, h.next); save(a); paintTalk(); },
    reword: () => { const h = a.chat.at(-1); if (h.edit) { a.chat.pop(); a.chat.pop(); paintTalk(); $('#more').value = h.edit; $('#more').focus(); return; } ui.text = a.request; apps = apps.filter(x => x !== a); keepLocal(); db?.doc('apps/' + a.id).delete().catch(() => {}); go('build'); },
    copy: async () => { const v = shown(a); try { await navigator.clipboard.writeText([v.code.html, `<style>\n${v.code.css}\n</style>`, `<script>\n${v.code.js}\n</script>`].join('\n\n')); say('Copied'); } catch { say('Your browser did not allow copying.'); } },
    reset: () => { store = Tulu.data.prepare(Tulu.seedHospital()); audit = []; apps.forEach(ready); store.from = Date.now(); if (db && !sync.no) put('reset', { day: Tulu.day(0), at: store.from, by: device }); saveData(); paintControl(); say('Demo data reset.'); },
    all: async () => { if (ui.checking) return; b.textContent = 'Checking…'; b.disabled = true; for (const x of apps.filter(x => x.code)) await runChecks(x); if (location.hash === '#control') paintControl(); } }[d.do]; act?.();
});
document.addEventListener('submit', e => {
  e.preventDefault(); const f = e.target, a = ui.app;
  if (f.id === 'start') begin($('#want').value);
  if (f.id === 'qs') { const c = a.chat.at(-1); a.qa = c.qs.map((q, n) => ({ q: q.q, a: $('#q' + n).value.trim() || f.querySelector(`[data-n="${n}"][aria-pressed=true]`)?.textContent || 'No preference' })); if (realDetails(a.qa.map(x => x.a).join(' '))) return say(PII); if (a.qa.length) a.chat.push({ t: 'user', text: a.qa.map(x => x.a).join('\n') }); plan(a); }
  if (f.id === 'edit') { const t = $('#more').value.trim(); if (!t) return; if (a.draft) return say('Keep or drop the change first.'); if (realDetails(t)) return say(PII); if (ui.busy) return say('Tulu is still working on the last step.'); $('#more').value = ''; a.chat.push({ t: 'user', text: t }); if (!a.code) { (a.qa ??= []).push({ q: 'Correction to the plan', a: t }); return plan(a); } const hit = Tulu.clinicalHit(t); if (hit) { a.chat.push({ t: 'hold', why: hit, edit: t }); save(a); return paintTalk(); } change(a, t); }
  if (f.id === 'goals') { const x = i => { const q = parseFloat($(i).value); return isFinite(q) && q >= 0 ? q : undefined; }; a.before = x('#before'); a.goal = x('#goal'); save(a); paintPane(); say('Saved.'); }
  if (f.id === 'ok') { a.live = { v: a.version, manifest: copy(a.manifest), code: copy(a.code), slug: $('#apslug') ? slug($('#apslug').value) : a.live?.slug, by: $('#apname').value.trim(), pos: $('#appos').value.trim(), clin: $('#apclin')?.value.trim() ?? '', at: new Date().toISOString() }; log({ at: a.live.at, app: a.id, appName: a.manifest.name, who: a.live.by, role: '', action: 'Approved', what: 'version ' + a.version, ok: true, why: '' }); save(a); paintStage(); paintTalk(); address(a); }
});
document.addEventListener('input', e => { if (e.target.id === 'want') { ui.text = e.target.value; LOCAL.set('tulu.text', ui.text); } });
document.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && ['more', 'want'].includes(e.target.id)) { e.preventDefault(); e.target.form.requestSubmit(); } if (e.key === 'Escape') $('#modal').innerHTML = ''; });

ui.text = LOCAL.get('tulu.text') ?? ''; load(); route(); connect();
Tulu.debug = { get apps() { return apps; }, get store() { return store; }, get audit() { return audit; } };
}
