// Tulu's own screens: describe, questions, sign-off, build, change by asking, access, checks, approval.
{
const { ROLES, SCHEMA, POLICY, CLEAR, SCOPE, OPS, OPWORD, ai, labelOf } = Tulu;
const $ = (s, r = document) => r.querySelector(s), esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const view = $('#view'), copy = x => structuredClone(x), LOCAL = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
const TRIES = [
  ['Complaints', 'Patients and families raise a complaint. The right department replies. Leadership sees what people complain about and how long replies take.'],
  ['Blood donors', 'Keep a register of blood donors with blood group and last donation date, so staff know who to call when we are short.'],
  ['Shift handover', 'Nurses write a short handover note for their ward at the end of a shift. The next shift reads it and ticks what is done.']
];

/* ---------- saved state ---------- */
// People added on the Access page outlive the daily refresh of the made-up records
const addPeople = s => { for (const p of s.added ??= []) if (!s.core.staff.some(x => x.id === p.id)) s.core.staff.push(p); return s; };
let store = LOCAL.get('tulu.data'); if (!store?.sources || store.made !== Tulu.day(0)) store = { ...Tulu.seedHospital(), apps: store?.apps ?? {}, added: store?.added ?? [] }; Tulu.data.prepare(store); addPeople(store);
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
const fresh = a => { const s = SAMPLE[a.id]; if (s) { for (const m of [a.manifest, a.live?.manifest]) if (m) { if (!m.jobs?.length) m.jobs = copy(s.manifest.jobs); m.outcome ??= copy(s.manifest.outcome); if (!m.next?.length) m.next = copy(s.manifest.next); } a.people ??= s.people; } if (a.checks && !a.checks.items.some(i => i.id === 'job')) a.checks = null; if (a.live && !a.live.v) Object.assign(a.live, { v: a.version, manifest: a.manifest, code: a.code }); };
const ready = a => { if (a.manifest && a.code && !store.apps[a.id]) Tulu.plantSeed(store, a); };
async function connect() {
  db = await window.claude?.use('db') ?? null; if (!db) { dbDone = true; if (location.hash.startsWith('#use-') && !ui.using) route(); return; }
  try { const snap = await db.collection('apps').get(); let changed = false;
    for (const d of snap.docs) { let a; try { a = JSON.parse(d.data().json); } catch { continue; } if (!a?.id || a.id !== d.id) continue; a.synced = true; const i = apps.findIndex(x => x.id === a.id); if (i < 0) apps.push(a); else if ((a.at || '') > (apps[i].at || '')) apps[i] = a; else continue; ready(a); fresh(a); changed = true; }
    if (!snap.metadata?.fromCache) { const there = new Set(snap.docs.map(d => d.id)), n = apps.length; apps = apps.filter(a => !a.synced || a.sample || there.has(a.id)); changed ||= n !== apps.length; }
    if (changed) { keepLocal(); if (!/^#(app|see|workshop|settings|control)/.test(location.hash) || !ui.app && location.hash.startsWith('#app-') || location.hash.startsWith('#see-') && !ui.runs.length) route(); }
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
    if (reset && reset.at > (store.from ?? 0)) { if (reset.by !== device) { store = addPeople(Tulu.data.prepare({ ...Tulu.seedHospital(), added: store.added })); apps.forEach(ready); any = renew = true; } store.from = reset.at; }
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
const ui = { runs: [], writing: null, app: null, tab: 'app', role: null, person: null, point: null, full: false, side: 'talk', busy: null, text: '' };
const say = t => { const e = $('#say'); e.textContent = t; clearTimeout(say.t); say.t = setTimeout(() => e.textContent = '', 3400); };
const shown = a => a.draft ? { ...a, ...a.draft } : a;
const status = a => !a.code ? ['Being planned', 'soft'] : a.live && a.paused ? ['Paused', 'fail'] : a.draft ? ['Change waiting', 'review'] : a.live ? a.live.v < a.version ? ['In use, update waiting', 'review'] : ['In use', 'pass'] : ['Needs approval', 'review'];
const realDetails = t => /(\+?91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b|\b\d{4}\s\d{4}\s\d{4}\b/.test(t);
const PII = 'That looks like a real phone or ID number. Please remove it.';

function route() {
  const h = location.hash.slice(1), a = h.startsWith('app-') && apps.find(x => x.id === h.slice(4)); stopRun(); $('#modal').innerHTML = ''; view.scrollTop = 0;
  document.body.classList.remove('full'); ui.full = false; ui.app = null;
  document.querySelectorAll('nav a').forEach(x => x.classList.toggle('on', x.hash === '#' + (/^(app|see|review)/.test(h) || !h ? 'home' : h === 'workshop' ? 'build' : h)));
  const u = h.startsWith('use-') && h.slice(4); document.body.classList.toggle('using', !!u); ui.using = null;
  ui.point = null; if (u) { ui.role = null; return paintUse(apps.find(x => x.id === u)); }
  if (a) { ui.app = a; ui.tab = 'app'; ui.role = ui.person = null; ui.side = a.code ? 'app' : 'talk'; paintWork(); if (a.code && !a.checks && !a.draft) setTimeout(() => { if (ui.app === a && !a.checks && !ui.checking) runChecks(a); }, 1200); } else if (h === 'control') paintControl(); else if (h === 'data') dataPage.paint(); else if (h === 'build') paintBuild(); else if (h === 'settings') paintSettings(); else if (h === 'security') paintSecurity(); else if (!team.paint(h)) team.paintHome();
}
addEventListener('hashchange', route);
const copyText = async t => { try { await navigator.clipboard.writeText(t); say('Copied'); } catch { say('Your browser did not allow copying.'); } };
const dataPage = Tulu.dataPage({ $, view, esc, say, log, copyText, getStore: () => store, save: () => saveData(), apps: () => apps });
// Runs a tool in a frame. When someone else changes its records, the tool redraws, or starts again if it was not written to redraw
function run(frame, app, who, onError) {
  const person = typeof who === 'string' ? personFor(app, who) : who, role = person.role;
  const go = () => { let r; r = Tulu.runApp({ frame, app, role, person, store, log, ask: askInApp(app), onChange: saveData, onPoint: pointed, onError: onError ?? (() => say('That step did not work.')), onStale: () => { r.stop(); ui.runs = ui.runs.filter(x => x !== r); go(); } }); r.app = app; const g = r.gate; for (const k of ['create', 'update', 'remove']) { const f = g[k].bind(g); g[k] = (...a) => { ui.writing = r; try { return f(...a); } finally { ui.writing = null; } }; } ui.runs.push(r); return r; }; return go();
}
const team = Tulu.team({ $, view, esc, say, go: h => go(h), begin: (t, x) => begin(t, x), copyText, LOCAL, ROLES, pause, getStore: () => store, apps: () => apps, audit: () => audit, synced: () => synced(), run, runs: ui.runs, stopRun: () => stopRun(), address: a => address(a), realDetails, PII });
const personFor = (a, role) => { const l = Tulu.people(store).filter(p => p.role === role); return l.find(p => p.id === a.people?.[role]) ?? l.find(p => p.id === ROLES[role].id) ?? l[0]; };
function pause(a) { a.paused = !a.paused; log({ at: new Date().toISOString(), app: a.id, appName: a.manifest.name, who: 'You', role: '', action: a.paused ? 'Paused' : 'Restarted', what: 'the tool', ok: true, why: '' }); save(a); say(a.paused ? 'Paused. Staff cannot open it. Records are kept.' : 'Running again.'); }
const host = () => (slug(team.hospital()).replace(/-/g, '') || 'cityhospital') + '.tuluhealth.com';
const go = h => location.hash === '#' + h ? route() : location.hash = h;

/* ---------- settings: the visitor's own AI ---------- */
function paintSettings() {
  const b = Tulu.brand;
  view.innerHTML = `<div class="control slim"><h1>Settings</h1><section><h2>Your look</h2><p class="lead">Set once. Every tool follows it.</p><form id="look"><label>Hospital name<input id="bname" required maxlength="60" value="${esc(b.name)}"></label><label>Colour<span class="addr"><input type="color" id="bcolor" value="${esc(b.color)}"></span></label><div><b>Logo</b><div class="logorow"><span id="blogo">${Tulu.brandMark()}</span><label class="btnlike">Change<input type="file" id="bfile" accept="image/png,image/jpeg,image/webp"></label></div></div><div class="btns"><button class="go">Save</button><button type="button" data-do="unbrand">Reset</button></div></form></section>${llm.on ? `<section><h2>AI</h2><p class="lead">${llm.ready() ? `Connected to <b>${esc(llm.label())}</b>.` : 'Not connected. Add a key to build tools.'}</p><div id="aibox"></div></section>` : ''}</div>`;
  if (llm.on) llm.open($('#aibox'), ok => { if (location.hash === '#settings') paintSettings(); say(ok ? 'Connected. You can build now.' : 'Key removed.'); }, true);
}
// Logos are shrunk here, so a large photo does not fill the browser's storage
async function readLogo(file) { const i = await createImageBitmap(file), k = Math.min(1, 200 / Math.max(i.width, i.height)), c = document.createElement('canvas'); c.width = i.width * k; c.height = i.height * k; c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); return c.toDataURL('image/png'); }

/* ---------- security: what a hospital's IT head asks, answered once ---------- */
const SECURITY = [
  ['Who can see what?', 'Each role sees only what its job needs. No tool can go past the hospital’s limits.', 'demo'],
  ['Who opened a record?', 'Every view, change and refusal is logged with a name.', 'demo'],
  ['Can unsafe AI work go live?', 'No. A failed test blocks it. A named person approves every version.', 'demo'],
  ['Can AI make medical decisions?', 'No. Diagnosis, doses and ranking patients are stopped for a clinician.', 'demo'],
  ['What does the AI see when it builds?', 'Your request and column headings. Never patient records.', 'demo'],
  ['What does an assistant inside a tool see?', 'The question and the records it needs. Patient names and phone numbers are hidden. Health details are not, yet.', 'part'],
  ['Where is our data kept?', 'In India, in a database of your own.', 'plan'],
  ['How do staff sign in?', 'With your hospital’s own sign-in.', 'plan'],
  ['How long are logs kept?', 'At least one year.', 'plan'],
  ['Are there backups?', 'Daily, with a tested restore.', 'plan'],
  ['Has an outside expert tested it?', 'Not yet. It happens before first use.', 'plan'],
  ['Which certificates do you hold?', 'None yet.', 'none'],
  ['Who are your suppliers?', 'The cloud, sign-in and AI companies will be named here before you sign.', 'plan']
], SECTAG = { demo: ['Working in this demo', 'pass'], part: ['Partly working', 'review'], plan: ['Before first use', 'soft'], none: ['None', 'fail'] };
const DUTY = [['Tulu', ['Builds, tests and runs the tools', 'Fixes faults and keeps backups', 'Tells you quickly about any breach']], ['Hospital', ['Decides who has access', 'Approves every release', 'Gets patients’ consent', 'Removes people who leave']]];
function paintSecurity() {
  view.innerHTML = `<div class="control slim"><div class="split"><h1>Security</h1><button data-do="copysec">Copy</button></div><p class="lead">Straight answers for your IT head.</p><div class="qa">${SECURITY.map(([q, a, t]) => `<div><h3>${q}</h3><p>${a}</p><span class="tag ${SECTAG[t][1]}">${SECTAG[t][0]}</span></div>`).join('')}</div>
  <section><h2>Who does what</h2><div class="cols">${DUTY.map(([w, l]) => `<div><h3>${w}</h3>${ul(l)}</div>`).join('')}</div></section></div>`;
}
const securityText = () => `Security answers, Tulu\n\n${SECURITY.map(([q, a, t]) => `${q}\n${a} [${SECTAG[t][0]}]`).join('\n\n')}\n\n${DUTY.map(([w, l]) => `${w}:\n${l.map(x => '- ' + x).join('\n')}`).join('\n\n')}`;

/* ---------- new tool ---------- */
function paintBuild() {
  const h = ui.heads;
  view.innerHTML = `<div class="control slim"><h1>What do you need?</h1><form class="box" id="start"><textarea id="want" aria-label="Describe the tool" placeholder="Who uses it? What should it do?">${esc(ui.text)}</textarea>${h ? `<div class="heads"><p class="small"><b>From ${esc(h.name)}</b> Only these headings are used.</p><div class="chips">${h.list.map((x, i) => `<button type="button" data-head="${i}" aria-label="Remove ${esc(x)}">${esc(x)}<span aria-hidden="true">×</span></button>`).join('')}</div></div>` : ''}<div class="boxfoot"><label class="btnlike">${h ? 'Change file' : 'Attach your Excel register'}<input type="file" id="regfile" accept=".xlsx,.csv,.tsv"></label><button class="go">Build it</button></div></form>
    <p class="small soft under">No patient details here.${llm.on ? ` <button type="button" class="ai" data-do="ai">${llm.ready() ? `AI: ${esc(llm.label())}` : 'Connect your AI'}</button>` : ''}</p>
    <div class="pick">${TRIES.map(([t], i) => `<button data-try="${i}">${t}</button>`).join('')}<button data-go="workshop">Not sure? List your problems</button></div>
    <section><h2>Or start from a ready tool</h2><div class="rows">${apps.filter(a => a.sample).sort((a, b) => ORDER.indexOf(a.id) - ORDER.indexOf(b.id)).map(a => `<article><div><h3>${esc(SAMPLE[a.id].manifest.name)}</h3><p>${esc(SAMPLE[a.id].manifest.tagline)}</p></div><div class="btns"><button data-go="see-${a.id}">Look</button><button data-use="${a.id}">Use this</button></div></article>`).join('')}</div></section></div>`;
}
const ORDER = ['sample-repairs', 'sample-beds', 'sample-opd', 'sample-recovery', 'sample-policy'];
// A copy starts from the original tool, with no approval and no records from anyone else's use
function copyTool(id) {
  const s = SAMPLE[id], a = { id: 'a' + Date.now().toString(36), request: s.request, manifest: copy(s.manifest), code: copy(s.code), first: s.first, people: s.people, checks: null, version: 1, versions: [], live: null, owner: 'You', chat: [{ t: 'note', text: `Your copy of ${s.manifest.name}. Say what to change.` }], at: new Date().toISOString() };
  apps.push(a); Tulu.plantSeed(store, a); saveData(); save(a); go('app-' + a.id);
}
function begin(text, extra = {}) {
  const h = ui.heads; text = text.trim(); if (h && !text) text = 'A tool that replaces the register we keep today.'; if (h && !text.includes('columns today:')) text += `\nOur register has these columns today: ${h.list.join(', ')}.`; if (text.length < 12) return say('Say who uses it and what it should do.'); if (realDetails(text)) return say(PII); if (needsAI()) return connectAI(() => begin(text, extra));
  const a = { id: 'a' + Date.now().toString(36), request: text, chat: [{ t: 'user', text }], manifest: null, code: null, version: 0, versions: [], live: null, owner: 'You', ...extra, at: new Date().toISOString() };
  apps.push(a); ui.text = ''; ui.heads = null; LOCAL.set('tulu.text', ''); save(a); go('app-' + a.id); intake(a);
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
async function stream(b, prompt) { const { text, truncated } = await claudeCall(prompt, { signal: b.ctl.signal, onText: ({ text }) => { const s = ai.split(text); if (s.last && s.last !== 'END') setStage(b, s.last); } }), s = ai.split(text); if (truncated || !s.done) throw { say: 'The tool came out too long to finish in one go. Ask for fewer screens and try again.' }; return s.parts; }
const faults = c => c.items.filter(i => i.state === 'fail' && ['open', 'empty', 'net', 'job'].includes(i.id)).map(i => i.detail);
// Test a version, and let the AI fix faults once. The checks themselves are ordinary code.
async function prove(b, v) {
  setStage(b, 'CHECK'); let checks = await Tulu.checkApp(v, store), bad = faults(checks); if (!bad.length) return { v, checks, fixed: false };
  b.label = 'Fixing what the tests found'; const p = await stream(b, ai.repair(v, bad)).catch(e => { if (e?.code === 'cancelled') throw e; return null; }); if (!p) return { v, checks, fixed: false };
  const w = { ...v, manifest: p.PLAN ? Tulu.cleanManifest(ai.json(p.PLAN) ?? v.manifest) : v.manifest, code: codeFrom(p, v.code) }; setStage(b, 'CHECK'); const again = await Tulu.checkApp(w, store); return faults(again).length < bad.length ? { v: w, checks: again, fixed: true } : { v, checks, fixed: false };
}
const byAI = (a, action, v) => log({ at: new Date().toISOString(), app: a.id, appName: a.manifest.name, who: 'Tulu AI', role: '', action, what: 'version ' + v, ok: true, why: 'Asked by you' });
const build = a => work(a, 'Building it', async b => {
  b.stages = STAGES; const parts = await stream(b, ai.build(a.request, a.manifest)); if (!parts.JS || !parts.HTML && !parts.JS) throw { say: 'The tool came back without its working parts. Try again.' };
  const first = { ...a, code: codeFrom(parts), version: 1 }; delete store.apps[a.id];
  const { v, checks, fixed } = await prove(b, first); Object.assign(a, { manifest: v.manifest, code: v.code, version: 1, checks }); delete store.apps[a.id]; Tulu.plantSeed(store, a); saveData(); byAI(a, 'Built', 1);
  a.chat.push({ t: 'built', text: a.manifest.purpose, fixed }); if (ui.app === a) { ui.tab = 'app'; ui.side = 'app'; ui.role = null; paintStage(); }
}, 'build');
const change = (a, text, safe) => work(a, 'Working out the change', async b => {
  b.stages = STAGES; a.lastAsk = text; const parts = await stream(b, ai.edit(a, safe ? text + '\n(Leave out any part that diagnoses, suggests treatment or doses, interprets tests, or ranks patients.)' : text));
  const c = ai.json(parts.CHANGES) ?? {}, trimmed = [], p = parts.PLAN ? ai.json(parts.PLAN) ?? a.manifest : null, m = p ? Tulu.cleanManifest({ hide: a.manifest.hide, ...p }, trimmed) : copy(a.manifest);
  if (!['PLAN', 'CSS', 'HTML', 'JS', 'SEED'].some(k => k in parts)) { a.chat.push({ t: 'note', text: c.clinical ? 'That needs a clinician’s review, so nothing was changed: ' + Tulu.word(c.clinical, 300) : 'Nothing needed to change for that.' }); return; }
  const { v, checks } = await prove(b, { ...a, manifest: m, code: codeFrom(parts, a.code), draft: null });
  a.draft = { manifest: v.manifest, code: v.code, checks }; a.chat.push({ t: 'change', summary: Tulu.list(c.summary).slice(0, 5).map(x => Tulu.word(x, 240)), who: Tulu.list(c.who).slice(0, 6).map(x => Tulu.word(x, 240)), clinical: Tulu.word(c.clinical, 300), diff: ai.accessDiff(a.manifest, m), bad: checks.items.filter(i => i.state === 'fail').map(i => i.name + ': ' + i.detail), trimmed });
  if (ui.app === a) paintStage();
}, 'change');
function settle(a, yes) {
  const c = a.chat.findLast(x => x.t === 'change' && !x.done); if (!c || !a.draft) return; c.done = yes ? 'on' : 'off';
  if (yes) { a.versions = [...a.versions, { v: a.version, manifest: a.manifest, code: a.code, checks: a.checks }].slice(-6); Object.assign(a, a.draft, { version: a.version + 1 }); Tulu.plantSeed(store, a, true); saveData(); byAI(a, 'Changed', a.version); }
  a.draft = null; save(a); paintTalk(); paintStage(); say(yes ? a.live ? 'Change made. Staff keep the live version until you approve this one.' : 'Change made.' : 'Change dropped. The app is as it was.');
}
function goBack(a, v) { const p = a.versions.findLast(x => x.v === v); if (!p) return; const now = { v: a.version, manifest: a.manifest, code: a.code, checks: a.checks }; Object.assign(a, { manifest: copy(p.manifest), code: copy(p.code), checks: null, version: a.version + 1, draft: null, versions: [...a.versions, now].slice(-6) }); a.chat.push({ t: 'note', text: `Went back to version ${v}. Records stay as they are.` }); save(a); $('#modal').innerHTML = ''; paintTalk(); paintStage(); say('Done. Records stay as they are.'); }
const askBack = v => { $('#modal').innerHTML = `<form><h2>Go back to version ${v}?</h2><p>Screens and rules go back. <b>Records stay as they are.</b></p><div class="btns"><button type="button" class="go" data-back="${v}">Go back</button><button type="button" data-do="shut">Cancel</button></div></form>`; };

/* ---------- conversation ---------- */
const grants = m => Object.entries(m.grants).map(([r, g]) => `<li><b>${ROLES[r].plural}</b> can ${Object.entries(g).map(([c, o]) => o.map(x => OPWORD[x]).join(', ') + ' ' + esc(labelOf(m, c).toLowerCase())).join('; ') || 'open the tool'}. <span class="soft">Limited to ${SCOPE[r]}.</span></li>`).join('');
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
  if (c.t === 'built') return `<div class="step"><p><b>${esc(a.manifest.name)} is ${a.sample ? 'a finished example' : 'ready to try'}.</b> ${esc(c.text)}</p><p class="soft small">${c.fixed ? 'One fault was found and fixed. ' : ''}Try it, ask for a change, or approve it.</p></div>`;
  if (c.t === 'change') return `<div class="sign ${c.done ? 'done' : ''}"><div><h3>${c.done === 'on' ? 'Change made' : c.done === 'off' ? 'Change dropped' : 'What changes'}</h3>${ul(c.summary)}</div>${c.who.length ? `<div><h3>Who will notice</h3>${ul(c.who)}</div>` : ''}<div><h3>Access</h3>${c.diff.length ? `<ul>${c.diff.map(d => `<li class="${d.up ? 'review' : ''}">${esc(d.text)}</li>`).join('')}</ul>` : '<p>Nobody gains or loses access.</p>'}</div>${c.trimmed?.length ? `<p class="small soft">Hospital policy refused: ${esc(c.trimmed.join('; '))}.</p>` : ''}${c.clinical ? `<p class="fail">Left out, needs a clinician first: ${esc(c.clinical)}</p>` : ''}${c.bad.length ? `<p class="fail">Testing found: ${esc(c.bad.join(' '))}</p>` : ''}${c.done ? '' : '<p class="small soft">Only you see this. Staff have the old version.</p>'}<div class="btns"><button class="go" data-do="keep">Make the change</button><button data-do="drop">Drop it</button></div></div>`;
  return '';
}
// Ready-made next requests, with a missing step always first
function ideas(a) { const bad = a.checks?.items.find(i => i.id === 'job' && i.state === 'fail'), asked = new Set(a.chat.filter(c => c.t === 'user').map(c => c.text)), l = [...(bad ? [`Fix this so the work can be finished: ${bad.detail}`] : []), ...(a.manifest.next?.length ? a.manifest.next : ['Let people switch to Hindi', 'Make the first screen simpler'])].filter(x => !asked.has(x)); return l.length ? `<div class="ideas">${bad ? '<p class="fail"><b>One step does not work yet.</b></p>' : '<p class="small soft">Try asking for</p>'}<div class="pick">${l.slice(0, 4).map((x, i) => `<button data-idea="${esc(x)}">${bad && !i ? 'Fix the missing step' : esc(x)}</button>`).join('')}</div></div>` : ''; }
function paintTalk() {
  const a = ui.app, box = $('.log'); if (!a || !box) return; const b = ui.busy?.app === a ? ui.busy : null, last = a.chat.at(-1), at = b?.stages?.findIndex(s => s[0] === b.stage) ?? -1;
  box.innerHTML = a.chat.map((c, i) => item(a, c, i)).join('') + (b ? `<div class="step"><p><b>${esc(b.label)}</b> <span class="soft" id="secs">${Math.round((Date.now() - b.at) / 1000)} s</span></p>${b.stages ? `<div class="prog">${b.stages.map(([, t], i) => `<div class="${i < at ? 'ok' : i === at ? 'now' : ''}"><i></i>${t}</div>`).join('')}</div>` : ''}<div class="btns"><button data-do="stop">Stop</button></div></div>` : '') + (a.code && !a.draft && !b && !['hold', 'error'].includes(last?.t) ? ideas(a) : '') + (a.versions.length && a.code && !a.draft && !b ? `<div><button class="plain" data-askback="${a.versions.at(-1).v}">Undo the last change</button></div>` : '');
  const pt = $('#about'); if (pt) { pt.hidden = !ui.point; pt.innerHTML = ui.point ? `<span>About: <b>${esc(ui.point)}</b></span><button type="button" class="plain" data-do="unpoint">Clear</button>` : ''; } const pb = $('#pointer'); if (pb) { pb.hidden = !a.code; pb.disabled = !!b || !!a.draft; pb.setAttribute('aria-pressed', !!ui.pointing); pb.textContent = ui.pointing ? 'Now press a part' : 'Point at a part'; }
  box.scrollTop = box.scrollHeight; const c = box.lastElementChild; if (c && c.offsetHeight > box.clientHeight) c.scrollIntoView({ block: 'start' });
  const s = $('.send'), can = !b && (a.code ? !a.draft : last?.t === 'plan'); s.hidden = false; $('#more').disabled = $('.send button').disabled = !can;
  $('#more').placeholder = a.code ? a.draft ? 'Keep or drop the change first' : 'Ask for a change' : last?.t === 'plan' ? 'Say what to correct in the plan' : 'Finish this step first';
}

// Press a part of the tool instead of describing where it is
function pointing(on) { ui.pointing = on; if (on && ui.tab !== 'app') { ui.tab = 'app'; paintStage(); } if (on) { ui.side = 'app'; $('.work').dataset.side = 'app'; document.querySelectorAll('.swap button').forEach(b => b.setAttribute('aria-pressed', b.dataset.side === 'app')); say('Press the part you want to change.'); } Promise.resolve(ui.runs[0]?.ready).then(() => ui.runs[0]?.point(ui.pointing)); paintTalk(); }
function pointed(x) { if (!ui.app) return; ui.point = x.text ? `${x.kind} “${x.text}”` : `a ${x.kind}`; pointing(false); ui.side = 'talk'; $('.work').dataset.side = 'talk'; document.querySelectorAll('.swap button').forEach(b => b.setAttribute('aria-pressed', b.dataset.side === 'talk')); $('#more').focus(); }

/* ---------- the working area ---------- */
function paintWork() {
  view.innerHTML = `<div class="swap"><button data-side="talk">Conversation</button><button data-side="app">App</button></div><div class="work"><section class="talk" aria-label="Conversation"><div class="log" aria-live="polite"></div><div id="about" hidden></div><form class="send" id="edit"><button type="button" id="pointer" data-do="point" aria-pressed="false">Point at a part</button><textarea id="more" aria-label="Ask for a change"></textarea><button class="go">Send</button></form></section><section class="stage" aria-label="App"></section></div>`;
  const a = ui.app; if (!a.code && ui.busy?.app !== a && a.chat.at(-1).t === 'user') a.chat.push({ t: 'error', text: 'This step was interrupted.', retry: a.qa ? 'plan' : 'intake' });
  paintTalk(); paintStage();
}
function paintStage() {
  const a = ui.app, st = $('.stage'); if (!a || !st) return; stopRun(); $('.work').dataset.side = ui.side; document.querySelectorAll('.swap button').forEach(b => b.setAttribute('aria-pressed', b.dataset.side === ui.side));
  if (!a.code) { st.innerHTML = `<div class="wait"><p>Your tool appears here after you approve the plan.</p></div>`; return; }
  const v = shown(a), roles = Object.keys(v.manifest.grants); if (!ui.person && !ROLES[ui.role]) { ui.role = (roles.includes(a.first) ? a.first : roles[0]) ?? 'manager'; ui.person = null; } ui.person ??= personFor(a, ui.role); ui.pointing = false; const [s, cls] = status(a);
  st.innerHTML = `<div class="bar"><h2>${esc(v.manifest.name)}</h2><span class="tag ${cls}">${s}</span><span class="sp btns"><button data-do="full">${ui.full ? 'Back to chat' : 'Full screen'}</button>${a.live ? '<button data-do="address">Share</button>' : ''}${a.draft || (a.live && a.live.v >= a.version) ? '' : `<button class="go" data-do="approve">${a.live ? 'Review update' : 'Review and approve'}</button>`}</span></div>
   <div class="views" role="tablist">${[['app', 'Try it'], ['access', 'Access'], ['checks', 'Tests'], ['results', 'Result'], ['log', 'History']].map(([k, t]) => `<button role="tab" data-tab="${k}" aria-selected="${ui.tab === k}">${t}</button>`).join('')}</div><div class="pane"></div>`;
  paintPane(true);
}
function stopRun() { ui.runs.forEach(r => r.stop()); ui.runs.length = 0; }
function paintPane(fresh) {
  const a = ui.app, p = $('.pane'); if (!a || !p) return; const v = shown(a), m = v.manifest; p.className = 'pane' + (ui.tab === 'app' ? '' : ' pad'); if (ui.tab !== 'app' || fresh) stopRun();
  const all = Tulu.people(store), me = ui.person, opt = p => `<option value="${esc(p.id)}" ${p.id === me.id ? 'selected' : ''}>${esc(p.name)}, ${p.role ? ROLES[p.role].label.toLowerCase() : 'no role yet'}${p.ward ? ', ' + p.ward : ''}</option>`, users = all.filter(p => m.grants[p.role]), others = all.filter(p => !m.grants[p.role]);
  if (ui.tab === 'app') {
    const r = Tulu.probe(store, v, me), first = me.name.replace(/^(Dr|Sister) /, '').split(' ')[0];
    const bar = `<div class="who"><label for="viewas">View as</label><select id="viewas"><optgroup label="Uses this tool">${users.map(opt).join('')}</optgroup><optgroup label="No access">${others.map(opt).join('')}</optgroup></select></div>`;
    const side = `<details class="probe" ${innerWidth > 1180 ? 'open' : ''}><summary>${r.leaks.length ? 'Limits failed' : `What ${esc(first)} can’t do`}</summary>${r.leaks.length ? `<p class="fail"><b>These should be blocked and are not:</b></p>${ul(r.leaks.map(x => x[0]))}` : ''}<p class="small soft">Tried just now as ${esc(first)}. All blocked.</p><ul class="no">${r.no.map(([t, w]) => `<li>${esc(t)}${w ? `<span class="small soft">${esc(w)}</span>` : ''}</li>`).join('')}</ul>${r.can.length ? `<h3>Can</h3><ul class="yes">${r.can.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}</details>`;
    if (!m.grants[me.role]) { log({ at: new Date().toISOString(), app: a.id, appName: m.name, who: me.name, role: me.role, action: 'open', what: 'the tool', ok: false, why: me.role ? `${ROLES[me.role].plural} do not use this tool` : 'No role given yet' }); p.innerHTML = bar + `<div class="wait"><h2>${esc(me.name)} can’t open this</h2><p>${me.role ? `${ROLES[me.role].plural} do not use it.` : 'Give them a role on the Access page first.'}</p></div>`; return; }
    p.innerHTML = bar + Tulu.freshLine(store, m, me.role, esc) + `<div class="try">${m.device === 'phone' ? '<div class="phone"><iframe class="app" title="Tool preview"></iframe></div>' : '<iframe class="app" title="Tool preview"></iframe>'}${side}</div>`;
    if (a.draft) Tulu.plantSeed(store, v, true);
    run($('iframe', p), v, me, () => say('That step failed. Ask for a fix in the conversation.'));
  } else if (ui.tab === 'results') {
    const o = m.outcome, r = Tulu.measure(store, v), u = audit.filter(e => e.app === a.id && e.ok && e.role), acts = u.filter(e => ['add', 'change', 'message'].includes(e.action)), goal = a.goal ?? o?.goal, good = r?.value != null && goal ? o.better === 'down' ? r.value <= goal : r.value >= goal : null, max = Math.max(r?.value || 0, goal || 0, +a.before || 0, 1), bar2 = (l, x, c) => x === '' || x == null ? '' : `<div class="${c}"><span>${l}</span><i style="width:${x / max * 100}%"></i><b>${x}${r.unit}</b></div>`;
    p.innerHTML = `<h2>Is it working?</h2>${o ? `<div class="result"><div class="huge ${good === null ? '' : good ? 'pass' : 'review'}">${r.value ?? 'None'}${r.value == null ? '' : r.unit}</div><div><h3>${esc(o.label)}</h3><p>${r.value == null ? 'No finished records yet.' : good === null ? '' : good ? 'At goal.' : 'Not at goal yet.'} <span class="soft">From ${r.n} records.</span></p></div></div><div class="rbars">${bar2('Before', a.before, 'b')}${bar2('Now', r.value, 'n')}${bar2('Goal', goal, 'g')}</div><form class="goals" id="goals"><label>Before this tool<input id="before" inputmode="decimal" value="${esc(a.before ?? '')}" placeholder="Not set"></label><label>Your goal<input id="goal" inputmode="decimal" value="${esc(goal ?? '')}"></label><button>Save</button></form>${a.start && (a.before ?? '') === '' ? `<p class="small" style="margin-top:8px">From your workshop: ${esc(a.start.today)}${a.start.measure ? ` (${esc(a.start.measure)})` : ''}. Enter it in the unit shown above.</p>` : ''}` : `<p>No measure chosen yet.</p><p style="margin-top:12px"><button class="go" data-idea="Track one number that shows whether this app is working, and set it as the outcome">Choose one for me</button></p>`}
    <h3 style="margin-top:28px">Use</h3><p>${acts.length ? `${acts.length} ${acts.length === 1 ? 'change' : 'changes'} by ${new Set(acts.map(e => e.who)).size} ${new Set(acts.map(e => e.who)).size === 1 ? 'person' : 'people'}.` : 'No changes yet.'}</p><p class="small soft" style="margin-top:14px">Made-up records.</p>`;
  } else if (ui.tab === 'access') {
    const roles = Object.keys(m.grants), mine = m.collections.map(c => c.name), cols = [...new Set([...mine, ...Object.values(m.grants).flatMap(g => Object.keys(g))])];
    p.innerHTML = `<h2>Who can see what</h2><p class="lead">Press to change. Taking access away is instant. Giving it needs approval.</p>${a.draft ? '<p class="review">Keep or drop the waiting change first.</p>' : ''}<div class="scroll"><table class="grid1"><thead><tr><th class="name">Records</th>${roles.map(r => `<th>${ROLES[r].plural}</th>`).join('')}</tr></thead>${cols.map(c => { const F = Object.keys(Tulu.fieldsOf(m, c) ?? {}).filter(k => k !== 'id'), on = ui.openCols?.has(c) ?? mine.includes(c); return `<tbody><tr class="head"><th class="name"><button class="plain fold" data-fold="${esc(c)}" aria-expanded="${on}">${esc(labelOf(m, c))}</button></th>${roles.map(r => { const most = SCHEMA[c] ? POLICY[r][c]?.ops ?? [] : OPS; return `<td>${most.length ? `<div class="ops">${most.map(o => `<button data-op="${o}" data-r="${r}" data-c="${esc(c)}" aria-pressed="${!!m.grants[r][c]?.includes(o)}" ${a.draft ? 'disabled' : ''}>${OPWORD[o].replace(/^./, x => x.toUpperCase())}</button>`).join('')}</div>` : '<span class="none">Hospital blocks this</span>'}</td>`; }).join('')}</tr>${on ? F.map(k => `<tr><th class="name">${esc(Tulu.fieldName(k))}</th>${roles.map(r => { if (!m.grants[r][c]?.includes('read')) return '<td class="none">–</td>'; const w = Tulu.hiddenWhy(m, r, c, k); return `<td>${w === 'hospital' ? '<span class="none">Hidden by hospital</span>' : `<button class="eye" data-hide="${esc(k)}" data-r="${r}" data-c="${esc(c)}" aria-pressed="${!w}" aria-label="${esc(Tulu.fieldName(k))}, ${ROLES[r].plural}" ${a.draft ? 'disabled' : ''}>${w ? 'Hidden' : 'Sees it'}</button>`}</td>`; }).join('')}</tr>`).join('') : ''}</tbody>`; }).join('')}</table></div><p class="small soft" style="margin-top:14px">No access: ${Object.keys(ROLES).filter(r => !roles.includes(r)).map(r => ROLES[r].plural.toLowerCase()).join(', ') || 'no one'}.${mine.some(c => m.collections.find(x => x.name === c).byWard) && m.grants.nurse ? ' Nurses see their own ward only.' : ''}</p>`;
  } else if (ui.tab === 'checks') {
    const c = v.checks, by = k => c.items.filter(i => i.state === k), sec = (t, l, k) => l.length ? `<section><h3 class="${k}">${t}</h3><dl>${l.map(i => `<div><dt>${esc(i.name)}</dt><dd>${esc(i.detail)}</dd></div>`).join('')}</dl></section>` : '';
    p.innerHTML = `<h2>What was tested</h2><p class="lead">Version ${a.version}${a.draft ? ', with the waiting change' : ''}. Any change means testing again.</p>${c ? `<div class="tests">${sec('Failed', by('fail'), 'fail')}${sec('Needs a clinician', by('review'), 'review')}${sec('Passed', by('pass'), 'pass')}<section><h3>Not tested by anyone</h3><ul>${Tulu.UNTESTED.map(t => `<li>${t}</li>`).join('')}</ul></section></div>` : `<p>${ui.checking ? 'Testing as every role…' : 'This version has not been tested.'}</p>`}<p style="margin-top:18px"><button data-do="check" ${ui.checking ? 'disabled' : ''}>${c ? 'Test again' : 'Test now'}</button></p>`;
    if (!c && !ui.checking) runChecks(a);
  } else if (ui.tab === 'log') { const rows = audit.filter(e => e.app === a.id).slice(0, 80); const V = [{ v: a.version, now: 1 }, ...[...a.versions].reverse()]; p.innerHTML = `<h2>Versions</h2><div class="rows vers">${V.map(x => `<article><div><h3>Version ${x.v}</h3><p>${a.live?.v === x.v ? `In use. Approved by ${esc(a.live.by)}, ${esc(a.live.pos)}` : x.now ? 'Waiting for approval' : 'Earlier version'}</p></div>${x.now || a.draft ? '' : `<button data-askback="${x.v}">Go back to this</button>`}</article>`).join('')}</div><h2 style="margin-top:32px">Who did what</h2><p class="lead">Every view, change and refusal.</p>${logTable(rows, false)}<details class="code"><summary>See the code</summary><p class="lead">No patient data or passwords inside.</p><div class="btns"><button data-do="copy">Copy all</button></div>${[['Screens', v.code.html], ['Behaviour', v.code.js], ['Look', v.code.css]].map(([t, x]) => `<h3 style="margin-top:16px">${t}</h3><pre>${esc(x || 'Nothing extra')}</pre>`).join('')}</details>`; }
}
const logTable = (rows, app) => rows.length ? `<div class="scroll"><table class="stack"><thead><tr><th>Time</th>${app ? '<th>Tool</th>' : ''}<th>Who</th><th>What</th><th>Result</th></tr></thead><tbody>${rows.map(e => { const a = apps.find(x => x.id === e.app), l = a?.manifest ? labelOf(a.manifest, e.what).toLowerCase() : e.what; return `<tr><td class="small">${new Date(e.at).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', second: '2-digit' })}</td>${app ? `<td>${esc(e.appName)}</td>` : ''}<td>${esc(e.who)}<div class="small soft">${ROLES[e.role]?.label ?? ''}</div></td><td>${{ see: 'Viewed', add: 'Added', change: 'Changed', remove: 'Removed', message: 'Messaged', open: 'Opened' }[e.action] ?? esc(e.action)} ${esc(l)}${e.rec ? ` <span class="soft">${esc(e.rec)}</span>` : e.n != null && e.action === 'see' ? ` (${e.n})` : ''}</td><td>${e.ok ? `<span class="pass">Allowed</span>${e.why ? `<div class="small soft">${esc(e.why)}</div>` : ''}` : `<b class="fail">Blocked</b><div class="small">${esc(e.why)}</div>`}</td></tr>`; }).join('')}</tbody></table></div>` : '<p class="soft">Nothing yet.</p>';
async function runChecks(a) { ui.checking = true; if (ui.tab === 'checks') { const p = $('.pane .lead + p'); if (p) p.textContent = 'Testing as every role…'; } const v = shown(a), c = await Tulu.checkApp(v, store); ui.checking = false; if (a.draft) a.draft.checks = c; else a.checks = c; keepLocal(); if (ui.app === a && ui.tab === 'checks') paintPane(); if (ui.app === a && !ui.busy && c.items.some(i => i.state === 'fail')) paintTalk(); return c; }
function toggle(a, { op, r, c }) {
  const g = a.manifest.grants[r], had = g[c]?.includes(op), next = OPS.filter(o => o === op ? !had : g[c]?.includes(o)); if (next.length) g[c] = next; else delete g[c];
  a.checks = null; if (a.live) { if (had) { const l = a.live.manifest.grants[r]; if (l?.[c]) { l[c] = l[c].filter(o => o !== op); if (!l[c].length) delete l[c]; } say('Taken away at once, in the tool in use too.'); } else { a.version++; say('Staff get this only after you approve the update.'); } }
  log({ at: new Date().toISOString(), app: a.id, appName: a.manifest.name, who: 'You', role: '', action: had ? 'Took away' : 'Gave back', what: `“${OPWORD[op]} ${labelOf(a.manifest, c).toLowerCase()}” for ${ROLES[r].plural.toLowerCase()}`, ok: true, why: '' }); save(a); paintStage();
}
// One field for one role. Hiding reaches the tool in use at once. Showing waits for approval
function toggleField(a, { hide: k, r, c }) {
  const set = (m, on) => { const h = ((m.hide ??= {})[r] ??= {}); h[c] = (h[c] ?? []).filter(x => x !== k); if (on) h[c].push(k); }, was = a.manifest.hide?.[r]?.[c]?.includes(k); set(a.manifest, !was); a.checks = null;
  if (a.live) { if (!was) { set(a.live.manifest, true); say('Hidden at once, in the tool in use too.'); } else { a.version++; say('Staff see it after you approve.'); } }
  log({ at: new Date().toISOString(), app: a.id, appName: a.manifest.name, who: 'You', role: '', action: was ? 'Showed' : 'Hid', what: `${Tulu.fieldName(k).toLowerCase()} ${was ? 'to' : 'from'} ${ROLES[r].plural.toLowerCase()}`, ok: true, why: '' }); save(a); paintStage();
}
async function approve(a) {
  const box = $('#modal'); box.innerHTML = '<form><h2>Testing…</h2></form>'; const c = a.checks ?? await runChecks(a); if (ui.app !== a) return;
  const bad = c.items.filter(i => i.state === 'fail'), rev = c.items.filter(i => i.state === 'review'), ok = c.items.filter(i => i.state === 'pass'), d = a.live && ai.versionDiff(a.live, a), none = '<p>No one gains or loses access.</p>';
  const acc = d ? d.access.length ? `<ul class="acc">${d.access.map(x => `<li class="${x.up ? 'up' : 'down'}"><b>${x.up ? 'Gains' : 'Loses'}</b> ${esc(x.text)}</li>`).join('')}</ul>` : none : `<ul>${grants(a.manifest)}</ul>`;
  const diff = d && (d.rows.length || d.look) ? `<section><h3>What changes</h3>${d.rows.length ? `<table class="diff2"><thead><tr><th>Now</th><th>After</th></tr></thead><tbody>${d.rows.map(([x, y]) => `<tr><td>${esc(x || '–')}</td><td>${esc(y)}</td></tr>`).join('')}</tbody></table>` : '<p>Screens look or behave differently. Try it first.</p>'}</section>` : '';
  box.innerHTML = `<form id="ok" class="wide"><div><h2>${bad.length ? 'Can’t approve yet' : `Approve ${esc(a.manifest.name)}`}</h2><p class="soft">${a.live ? `Version ${a.version} replaces version ${a.live.v}. Records stay as they are.` : 'First version.'}</p></div>${bad.length ? `<section><h3 class="fail">Failed</h3>${ul(bad.map(i => i.name + '. ' + i.detail))}</section>` : `<section><h3>${d ? 'Access' : 'Who gets access'}</h3>${acc}</section>${diff}<section class="two"><div><h3 class="pass">Passed</h3>${ul(ok.map(i => i.name))}</div><div><h3>Not tested by anyone</h3>${ul(Tulu.UNTESTED)}</div></section><div class="two"><label>Your name<input id="apname" required maxlength="60"></label><label>Your position<input id="appos" required maxlength="60" value="IT head"></label></div>${rev.length ? `<p class="review">${esc(rev[0].detail)}</p><label>Clinician who reviewed it<input id="apclin" required maxlength="60"></label>` : ''}`}<div class="btns">${bad.length ? '' : '<button class="go">Approve</button>'}<button type="button" data-do="shut">${bad.length ? 'Close' : 'Not now'}</button></div></form>`; $('#modal form').scrollTop = 0;
}

/* ---------- live: a web address staff can open ---------- */
// On its own web address the page links to itself. Inside Claude it links to the published page
const OWN = !window.claude && /^https?:$/.test(location.protocol), PAGE = OWN ? location.href.split('#')[0] : Tulu.brand.page;
const slug = n => n.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'app';
function address(a) {
  const link = `${PAGE}#use-${a.id}`, q = qrcode(0, 'M'); q.addData(link); q.make(); const n = q.getModuleCount(); let d = ''; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`;
  $('#modal').innerHTML = `<form class="live"><h2>${esc(a.manifest.name)} is in use</h2>${PAGE ? `<div class="qr"><svg viewBox="-3 -3 ${n + 6} ${n + 6}" role="img" aria-label="QR code that opens the tool"><path fill="#fff" d="M-3-3h${n + 6}v${n + 6}h-${n + 6}z"/><path fill="#111" d="${d}"/></svg><div><b>Scan to open on a phone</b><div class="btns"><a class="btnlike go" href="#use-${esc(a.id)}">Open</a><button type="button" data-do="link">Copy link</button></div></div></div>` : `<div class="btns"><a class="btnlike go" href="#use-${esc(a.id)}">Open</a></div>`}${a.unshared || (!a.sample && !db) ? '<p class="review small">This link works only in this browser.</p>' : ''}<p class="small soft">Demo sign-in. In the real product, staff use their hospital sign-in.</p><div class="btns"><button type="button" data-do="shut">Done</button></div></form>`;
}
function paintUse(a) {
  const l = a?.live; if (l && a.paused) { view.innerHTML = `<div class="wait"><h2>${esc(a.manifest.name)} is paused</h2><p>Your IT team paused it. Your records are safe.</p></div>`; return; } if (!l) { view.innerHTML = `<div class="wait"><h2>${dbDone ? 'This tool is not in use' : 'Opening…'}</h2>${dbDone ? '<p>It may not be approved yet, or you may need to sign in to Claude.</p><p style="margin-top:12px"><a href="#home">All tools</a></p>' : ''}</div>`; return; }
  stopRun(); const v = { ...a, manifest: l.manifest, code: l.code }, m = v.manifest, roles = Object.keys(m.grants); ui.using = a;
  if (!roles.includes(ui.role)) { view.innerHTML = `<div class="signin"><div class="signlogo">${Tulu.brandMark()}<b>${esc(team.hospital())}</b></div><h1>${esc(m.name)}</h1><p class="lead">${esc(m.tagline)}</p><p><b>Who is signing in?</b></p><div class="btns">${roles.map(r => `<button data-role="${r}">${esc(personFor(v, r).name)}<span class="soft">${ROLES[r].label}</span></button>`).join('')}</div><p class="small soft">Demo sign-in. All records are made up. <a href="#app-${esc(a.id)}">Manage this tool</a></p></div>`; return; }
  view.innerHTML = `<div class="using-bar"><b>${esc(m.name)}</b><span>${esc(personFor(v, ui.role).name)}</span><button data-do="signout">Sign out</button></div>${Tulu.freshLine(store, m, ui.role, esc).replace(/<a href="#data">.*?<\/a>/, '')}<iframe class="app" title="${esc(m.name)}"></iframe>`;
  Tulu.plantSeed(store, v, true); run($('iframe', view), v, ui.role, () => say('That step did not work. Please tell your IT team.'));
}

/* ---------- one screen for the IT head ---------- */
function paintControl() {
  const done = apps.filter(a => a.code), roles = Object.keys(ROLES), no = audit.filter(e => !e.ok), ppl = Tulu.people(store).slice(1), wards = [...new Set(store.core.beds.map(b => b.ward))], deps = store.core.departments.map(d => d.name), y = view.scrollTop;
  const used = (r, c, k) => done.some(a => a.live && !a.paused && a.live.manifest.grants[r]?.[c]?.includes('read') && (!k || !Tulu.hiddenWhy(a.live.manifest, r, c, k)));
  const cell = (r, c, k) => !POLICY[r][c] || k && Tulu.hiddenWhy({ collections: [] }, r, c, k) ? '<td class="c-no">Never</td>' : used(r, c, k) ? '<td class="c-use">In use</td>' : '<td class="c-ok">Allowed</td>';
  view.innerHTML = `<div class="control"><h1>Access</h1>
  <section><h2>Tools</h2><div class="rows">${done.map(a => { const [s, c] = status(a), k = a.checks, f = k?.items.filter(i => i.state === 'fail').length; return `<article><div><h3><a href="#app-${esc(a.id)}">${esc(a.manifest.name)}</a></h3><p>${Object.keys(a.manifest.grants).map(r => ROLES[r].plural).join(', ')}</p></div><div><span class="tag ${c}">${s}</span><p class="small soft">${!k ? 'Not tested yet' : f ? `<span class="fail">${f} failed</span>` : `${k.items.length} tests passed, ${Tulu.UNTESTED.length} things untested`}</p></div><div class="btns">${a.live ? `<button data-pause="${esc(a.id)}">${a.paused ? 'Restart' : 'Pause'}</button>` : `<button data-go="app-${esc(a.id)}">Open</button>`}</div></article>`; }).join('')}</div><p style="margin-top:14px"><button data-do="all">${ui.checking ? 'Testing…' : 'Test all now'}</button></p></section>
  <section><h2>The hospital’s limits</h2><p class="lead">No tool can go past these.</p><div class="scroll"><table class="grid1 lim"><thead><tr><th class="name">Records</th>${roles.map(r => `<th>${ROLES[r].plural}</th>`).join('')}</tr></thead>${Object.keys(SCHEMA).filter(c => !['staff', 'departments'].includes(c)).map(c => { const on = ui.openLim?.has(c); return `<tbody><tr class="head"><th class="name"><button class="plain fold" data-foldlim="${c}" aria-expanded="${!!on}">${SCHEMA[c].label}</button></th>${roles.map(r => cell(r, c)).join('')}</tr>${on ? Object.keys(SCHEMA[c].fields).filter(k => k !== 'id').map(k => `<tr><th class="name">${Tulu.fieldName(k)}</th>${roles.map(r => cell(r, c, k)).join('')}</tr>`).join('') : ''}</tbody>`; }).join('')}<tbody><tr class="head"><th class="name">Whose records</th>${roles.map(r => `<td class="small">${SCOPE[r].replace(/^./, x => x.toUpperCase())}</td>`).join('')}</tr></tbody></table></div></section>
  <section><h2>People</h2><p class="lead">New people start with no access.</p><form id="addp" class="addrow"><input id="pname" aria-label="Name" required maxlength="60" placeholder="Name" autocomplete="off"><button class="go">Add</button></form>${(l => l.length ? `<div class="rows">${l.map(p => `<article><div><h3>${esc(p.name)}</h3><p>${p.role ? ROLES[p.role].label : 'No access'}</p></div><div class="btns"><select data-prole="${p.id}" aria-label="Role for ${esc(p.name)}"><option value="">No access</option>${roles.slice(1).map(r => `<option value="${r}" ${p.role === r ? 'selected' : ''}>${ROLES[r].label}</option>`).join('')}</select>${p.role === 'nurse' ? `<select data-pward="${p.id}" aria-label="Ward">${wards.map(w => `<option ${w === p.ward ? 'selected' : ''}>${w}</option>`).join('')}</select>` : p.role === 'doctor' ? `<select data-pdep="${p.id}" aria-label="Department">${deps.map(w => `<option ${w === p.department ? 'selected' : ''}>${w}</option>`).join('')}</select>` : ''}<button class="plain" data-pdel="${p.id}">Remove</button></div></article>`).join('')}</div>` : '')(ppl.filter(p => p._added))}<details><summary>${ppl.length - ppl.filter(p => p._added).length} made-up staff</summary><table class="stack"><tbody>${ppl.filter(p => !p._added).map(p => `<tr><td><b>${esc(p.name)}</b></td><td>${ROLES[p.role].label}</td><td class="soft">${esc(p.ward || p.department)}</td></tr>`).join('')}</tbody></table></details></section>
  <section><h2>Who did what</h2><p class="lead">${no.length ? `${no.length} blocked.` : 'Nothing blocked yet.'}</p>${logTable([...no.slice(0, 6), ...audit.filter(e => e.ok).slice(0, 10)].sort((a, b) => b.at > a.at ? 1 : -1), true)}<p style="margin-top:16px"><button data-do="reset">Reset the demo</button></p></section></div>`; view.scrollTop = y;
}
const setPerson = (id, x) => { const p = store.core.staff.find(s => s.id === id), q = store.added.find(s => s.id === id); if (!p) return; Object.assign(p, x); if (q && q !== p) Object.assign(q, x); };
const noteAccess = (p, what) => log({ at: new Date().toISOString(), app: 'people', appName: 'Access', who: 'You', role: '', action: 'Set', what: `${p.name}: ${what}`, ok: true, why: '' });

/* ---------- actions ---------- */
// Inside a file preview, a plain #link can lead to a blank page. Moving between screens by script works there too
document.addEventListener('click', e => { const l = e.target.closest('a[href^="#"]'); if (!l || e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); go(l.getAttribute('href').slice(1)); });
document.addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset, a = ui.app;
  if (d.use) return copyTool(d.use);
  if (d.head) { ui.heads.list.splice(+d.head, 1); if (!ui.heads.list.length) ui.heads = null; return paintBuild(); }
  if (d.pause) { pause(apps.find(x => x.id === d.pause)); return paintControl(); }
  if (d.fold) { const m = shown(a).manifest, s = ui.openCols ??= new Set(m.collections.map(c => c.name)); s.has(d.fold) ? s.delete(d.fold) : s.add(d.fold); paintPane(); return $(`[data-fold="${d.fold}"]`)?.focus(); }
  if (d.foldlim) { const s = ui.openLim ??= new Set(); s.has(d.foldlim) ? s.delete(d.foldlim) : s.add(d.foldlim); paintControl(); return $(`[data-foldlim="${d.foldlim}"]`)?.focus({ preventScroll: true }); }
  if (d.hide) return toggleField(a, d);
  if (d.askback) return askBack(d.askback);
  if (d.back) return goBack(a, +d.back);
  if (d.pdel) { const p = store.added.find(x => x.id === d.pdel); store.added = store.added.filter(x => x !== p); store.core.staff = store.core.staff.filter(x => x.id !== d.pdel); if (p) noteAccess(p, 'removed'); saveData(); return paintControl(); }
  if (d.try) { $('#want').value = ui.text = TRIES[d.try][1]; $('#want').focus(); return; }
  if (d.side) { ui.side = d.side; $('.work').dataset.side = d.side; document.querySelectorAll('.swap button').forEach(x => x.setAttribute('aria-pressed', x === b)); return; }
  if (d.tab) { ui.tab = d.tab; document.querySelectorAll('.views button').forEach(x => x.setAttribute('aria-selected', x === b)); return paintPane(true); }
  if (d.n) { b.parentElement.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); const q = $('#q' + d.n); q.value = ''; q.hidden = true; return; }
  if (d.other) { b.parentElement.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); const q = $('#q' + d.other); q.hidden = false; q.focus(); return; }
  if (d.idea) { $('#more').value = d.idea; $('#edit').requestSubmit(); return; }
  if (d.role) { ui.role = d.role; if (ui.using) return paintUse(ui.using); ui.person = personFor(a, d.role); ui.tab = 'app'; return paintStage(); }
  if (d.op) return toggle(a, d);
  const act = { ai: () => connectAI(), stop: () => ui.busy?.ctl.abort(), full: () => { ui.full = !ui.full; ui.side = 'app'; $('.work').classList.toggle('full', ui.full); document.body.classList.toggle('full', ui.full); paintStage(); }, approve: () => approve(a), shut: () => $('#modal').innerHTML = '', address: () => address(a), link: () => copyText(`${PAGE}#use-${a.id}`), signout: () => { ui.role = null; paintUse(ui.using); }, point: () => pointing(!ui.pointing), unpoint: () => { ui.point = null; paintTalk(); }, copysec: () => copyText(securityText()), unbrand: () => { Tulu.clearBrand(); paintSettings(); say('Reset.'); },
    check: () => runChecks(a), keep: () => settle(a, true), drop: () => settle(a, false), build: () => build(a),
    retry: () => { const r = a.chat.at(-1)?.retry; a.chat.pop(); ({ intake, plan, build }[r] ?? (x => change(x, x.lastAsk)))(a); },
    safe: () => { const h = a.chat.at(-1); if (h.edit) { a.chat.push({ t: 'user', text: 'Leave that part out' }); return change(a, h.edit, true); } a.request = h.safe; a.chat.push({ t: 'user', text: 'Build without that part' }, h.next); save(a); paintTalk(); },
    reword: () => { const h = a.chat.at(-1); if (h.edit) { a.chat.pop(); a.chat.pop(); paintTalk(); $('#more').value = h.edit; $('#more').focus(); return; } ui.text = a.request; apps = apps.filter(x => x !== a); keepLocal(); db?.doc('apps/' + a.id).delete().catch(() => {}); go('build'); },
    copy: async () => { const v = shown(a); try { await navigator.clipboard.writeText([v.code.html, `<style>\n${v.code.css}\n</style>`, `<script>\n${v.code.js}\n</script>`].join('\n\n')); say('Copied'); } catch { say('Your browser did not allow copying.'); } },
    reset: () => { store = addPeople(Tulu.data.prepare({ ...Tulu.seedHospital(), added: store.added })); audit = []; apps.forEach(ready); store.from = Date.now(); if (db && !sync.no) put('reset', { day: Tulu.day(0), at: store.from, by: device }); saveData(); paintControl(); say('Reset. People you added are kept.'); },
    all: async () => { if (ui.checking) return; b.textContent = 'Checking…'; b.disabled = true; for (const x of apps.filter(x => x.code)) await runChecks(x); if (location.hash === '#control') paintControl(); } }[d.do]; act?.();
});
document.addEventListener('submit', e => {
  e.preventDefault(); const f = e.target, a = ui.app;
  if (f.id === 'start') begin($('#want').value);
  if (f.id === 'look') { const name = $('#bname').value.trim(); if (!name) return; const ok = Tulu.setBrand({ name, color: $('#bcolor').value, logo: ui.logo ?? Tulu.brand.logo }); ui.logo = undefined; say(ok ? 'Saved. Every tool now looks like this.' : 'Shown now, but this browser could not save it.'); paintSettings(); }
  if (f.id === 'addp') { const name = $('#pname').value.trim(); if (!name) return; if (realDetails(name)) return say(PII); const p = { id: 'U' + Date.now().toString(36), name, role: '', department: '', ward: '', onShift: true, _added: true }; store.added.push(p); store.core.staff.push(p); noteAccess(p, 'added, no access'); saveData(); paintControl(); say(`${name} has no access yet.`); }
  if (f.id === 'qs') { const c = a.chat.at(-1); a.qa = c.qs.map((q, n) => ({ q: q.q, a: $('#q' + n).value.trim() || f.querySelector(`[data-n="${n}"][aria-pressed=true]`)?.textContent || 'No preference' })); if (realDetails(a.qa.map(x => x.a).join(' '))) return say(PII); if (a.qa.length) a.chat.push({ t: 'user', text: a.qa.map(x => x.a).join('\n') }); plan(a); }
  if (f.id === 'edit') { let t = $('#more').value.trim(); if (!t) return; if (a.draft) return say('Keep or drop the change first.'); if (realDetails(t)) return say(PII); if (ui.busy) return say('Tulu is still working on the last step.'); $('#more').value = ''; if (ui.point) { t = `On ${ui.point}: ${t}`; ui.point = null; } a.chat.push({ t: 'user', text: t }); if (!a.code) { (a.qa ??= []).push({ q: 'Correction to the plan', a: t }); return plan(a); } const hit = Tulu.clinicalHit(t); if (hit) { a.chat.push({ t: 'hold', why: hit, edit: t }); save(a); return paintTalk(); } change(a, t); }
  if (f.id === 'goals') { const x = i => { const q = parseFloat($(i).value); return isFinite(q) && q >= 0 ? q : undefined; }; a.before = x('#before'); a.goal = x('#goal'); save(a); paintPane(); say('Saved.'); }
  if (f.id === 'ok') { a.live = { v: a.version, manifest: copy(a.manifest), code: copy(a.code), slug: $('#apslug') ? slug($('#apslug').value) : a.live?.slug, by: $('#apname').value.trim(), pos: $('#appos').value.trim(), clin: $('#apclin')?.value.trim() ?? '', at: new Date().toISOString() }; log({ at: a.live.at, app: a.id, appName: a.manifest.name, who: a.live.by, role: '', action: 'Approved', what: 'version ' + a.version, ok: true, why: '' }); save(a); paintStage(); paintTalk(); address(a); }
});
document.addEventListener('change', async e => {
  const t = e.target, d = t.dataset ?? {};
  if (t.id === 'viewas') { ui.person = Tulu.people(store).find(p => p.id === t.value); ui.role = ui.person.role; paintStage(); $('#viewas')?.focus(); }
  if ('prole' in d) { setPerson(d.prole, { role: t.value, ward: t.value === 'nurse' ? 'Ward 1' : '', department: t.value === 'doctor' ? store.core.departments[0].name : '' }); noteAccess(store.added.find(p => p.id === d.prole), t.value ? ROLES[t.value].label.toLowerCase() : 'no access'); saveData(); paintControl(); }
  if (d.pward) { setPerson(d.pward, { ward: t.value }); saveData(); } if (d.pdep) { setPerson(d.pdep, { department: t.value }); saveData(); }
  if (t.id === 'regfile' && t.files[0]) { try { ui.heads = { name: t.files[0].name.slice(0, 60), list: await Tulu.data.heads(t.files[0]) }; paintBuild(); } catch (x) { say(x.message?.length < 90 ? x.message : 'That file could not be read.'); t.value = ''; } }
  if (t.id === 'bfile' && t.files[0]) { try { ui.logo = await readLogo(t.files[0]); $('#blogo').innerHTML = `<img src="${ui.logo}" alt="New logo" height="44">`; } catch { say('That picture could not be read.'); } }
});
document.addEventListener('input', e => { if (e.target.id === 'want') { ui.text = e.target.value; LOCAL.set('tulu.text', ui.text); } });
document.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && ['more', 'want'].includes(e.target.id)) { e.preventDefault(); e.target.form.requestSubmit(); } if (e.key === 'Escape') $('#modal').innerHTML = ''; });

ui.text = LOCAL.get('tulu.text') ?? ''; load(); route(); connect();
Tulu.debug = { get apps() { return apps; }, get store() { return store; }, get audit() { return audit; } };
}
