// The locked room a generated app runs in: no network, no access to the page, only the tulu.* calls below.
{
const KIT_CSS = `
*{box-sizing:border-box;min-width:0}html{-webkit-text-size-adjust:100%}
:root{--ink:#1b1d21;--soft:#5c6068;--line:#e2e4e8;--bg:#f5f6f7;--card:#fff;--accent:#7a2b45;--tint:color-mix(in srgb,var(--accent) 9%,#fff);--ok:#0a7a48;--warn:#9a5b00;--bad:#c81e1a}
body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;overflow-x:hidden}
.app{max-width:1160px;margin:0 auto;padding:20px}
h1{font-size:26px;line-height:1.15;margin:0 0 4px;letter-spacing:-.01em}h2{font-size:18px;line-height:1.25;margin:0 0 10px}h3{font-size:15px;margin:0 0 4px}p{margin:0 0 10px}
.muted{color:var(--soft)}.small{font-size:13px}.right{text-align:right}.big{font-size:20px;font-weight:700}
.top{display:flex;flex-wrap:wrap;gap:12px;align-items:center;justify-content:space-between;margin-bottom:18px}
.hero{background:var(--accent);color:#fff;border-radius:16px;padding:20px;margin-bottom:14px}.hero .muted{color:#fff;opacity:.85}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,210px),1fr));gap:14px;margin-bottom:14px}.grid.two{grid-template-columns:repeat(auto-fit,minmax(min(100%,340px),1fr))}
.card{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:16px;margin-bottom:14px}.grid>.card{margin:0}
.stat b{display:block;font-size:30px;line-height:1.1;letter-spacing:-.02em;font-variant-numeric:tabular-nums}.stat span{color:var(--soft);font-size:14px}
.row{display:flex;gap:12px;align-items:center;padding:12px 0;border-top:1px solid var(--line)}.row:first-child{border-top:0}.row>.grow{flex:1}
.wrap{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
button,.btn{font:inherit;font-weight:600;min-height:44px;padding:9px 16px;border-radius:99px;border:1px solid var(--line);background:#fff;color:var(--ink);cursor:pointer}
button:hover{border-color:#b9bdc7}button:focus-visible,input:focus-visible,select:focus-visible,textarea:focus-visible{outline:3px solid color-mix(in srgb,var(--accent) 45%,#fff);outline-offset:1px}
button.primary{background:var(--accent);border-color:var(--accent);color:#fff}button.danger{color:var(--bad)}button.wide{width:100%}button:disabled{opacity:.5;cursor:default}
.tabs{display:flex;gap:4px;overflow-x:auto;border-bottom:1px solid var(--line);margin-bottom:16px}.tabs button{border:0;background:none;border-radius:0;color:var(--soft);white-space:nowrap;border-bottom:3px solid transparent}.tabs button.on,.tabs button[aria-selected=true]{color:var(--ink);border-bottom-color:var(--accent)}
.choices{display:flex;flex-wrap:wrap;gap:8px}.choices button.on,.choices button[aria-pressed=true]{background:var(--accent);border-color:var(--accent);color:#fff}
label{display:block;font-weight:600;font-size:14px;margin:12px 0 5px}input,select,textarea{font:inherit;font-size:16px;width:100%;min-height:44px;padding:9px 12px;border:1px solid #c5c9d2;border-radius:10px;background:#fff;color:var(--ink)}input[type=checkbox],input[type=radio]{width:20px;min-height:20px;height:20px;accent-color:var(--accent);vertical-align:-4px;margin-right:8px}input[type=range]{padding:0;border:0;accent-color:var(--accent)}textarea{min-height:88px;resize:vertical}
.badge{display:inline-block;font-size:13px;font-weight:600;line-height:1.3;padding:3px 9px;border-radius:99px;background:#eceef2;color:#3d414b;white-space:nowrap}.badge.ok{background:#dff3e8;color:#075e37}.badge.warn{background:#fdeccf;color:#7a4700}.badge.bad{background:#fde0de;color:#a01512}.badge.info{background:var(--tint);color:var(--accent)}
.scroll{overflow-x:auto}table{width:100%;border-collapse:collapse}th{font-size:13px;font-weight:600;color:var(--soft);text-align:left;padding:8px 10px 8px 0;border-bottom:1px solid var(--line);white-space:nowrap}td{padding:10px 10px 10px 0;border-bottom:1px solid var(--line);vertical-align:top}
.bars{display:grid;gap:9px}.bars div{display:grid;grid-template-columns:minmax(90px,32%) 1fr auto;gap:10px;align-items:center;font-size:14px}.bars i{display:block;height:18px;border-radius:4px;background:var(--accent);min-width:2px}.bars b{font-variant-numeric:tabular-nums}.bars .hot i{background:var(--bad)}
.note{background:var(--tint);border-radius:12px;padding:12px 14px;margin-bottom:14px}.empty{text-align:center;color:var(--soft);padding:26px 12px}
.bubble{max-width:86%;padding:10px 14px;border-radius:16px;background:#fff;border:1px solid var(--line);margin:0 0 10px;white-space:pre-wrap}.bubble.me{margin-left:auto;background:var(--accent);border-color:var(--accent);color:#fff}
#tulu-toast{position:fixed;left:50%;bottom:20px;transform:translateX(-50%);background:var(--ink);color:#fff;padding:11px 16px;border-radius:10px;max-width:90vw;z-index:99}#tulu-toast:empty{display:none}
.sheet{position:fixed;inset:0;background:#0007;display:grid;place-items:center;padding:16px;z-index:50}.sheet>div{background:#fff;border-radius:16px;padding:20px;width:min(520px,100%);max-height:88vh;overflow:auto}
@media(prefers-reduced-motion:no-preference){.bars i{transition:width .3s}}`;

// Runs inside the sandboxed frame. Kept as a function so it stays readable, then passed in as text.
function sdk(boot) {
  let n = 0; const wait = {}, P = window.parent;
  const send = (op, a) => new Promise((ok, no) => { const id = ++n; wait[id] = [ok, no]; P.postMessage({ tulu: boot.key, id, op, a: JSON.parse(JSON.stringify(a)) }, '*'); });
  const fail = m => P.postMessage({ tulu: boot.key, op: 'error', a: [String(m).slice(0, 500)] }, '*');
  const toast = t => { let e = document.getElementById('tulu-toast'); if (!e) { e = document.createElement('div'); e.id = 'tulu-toast'; e.setAttribute('role', 'status'); document.body.append(e); } e.textContent = t; clearTimeout(toast.t); toast.t = setTimeout(() => e.textContent = '', 3200); };
  // Someone else changed a record. Wait until this person has stopped typing, then redraw
  let onchange = null, later; const typing = () => { const a = document.activeElement; return !!(a?.matches?.('input:not([type=checkbox]):not([type=radio]),textarea') || document.querySelector('.sheet') || [...document.querySelectorAll('form textarea,form input:not([type=checkbox]):not([type=radio])')].some(x => x.value !== x.defaultValue)); };
  addEventListener('message', e => {
    if (e.source !== P || e.data?.tulu !== boot.key) return; const d = e.data;
    if (d.changed) { if (typing()) { clearTimeout(later); later = setTimeout(() => dispatchEvent(new MessageEvent('message', { source: P, data: d })), 900); } else if (onchange) Promise.resolve().then(onchange).catch(() => {}); else P.postMessage({ tulu: boot.key, op: 'stale', a: [] }, '*'); return; }
    if (d.inspect) { const t = document.body.innerText || ''; P.postMessage({ tulu: boot.key, op: 'seen', a: [{ length: t.trim().length, odd: (t.match(/\bundefined\b|\bNaN\b|\[object Object\]|Invalid Date/) || [''])[0], wide: document.documentElement.scrollWidth > innerWidth + 4 }] }, '*'); return; }
    if ('point' in d) { pointing = d.point; document.documentElement.style.cursor = pointing ? 'crosshair' : ''; if (!pointing) mark?.remove(); return; }
    const w = wait[d.id]; if (!w) return; delete wait[d.id];
    if (d.error) { if (/^Not allowed/.test(d.error)) toast(d.error); const x = new Error(d.error); x.tulu = true; w[1](x); } else w[0](d.value);
  });
  // The builder asks the person to point at a part of the screen. That click is reported, never acted on
  let pointing = false, mark = null; const part = e => e.target.closest?.('button,a,input,select,textarea,label,tr,.stat,.badge,h1,h2,h3,p,li,.card,.row') ?? e.target;
  addEventListener('pointermove', e => { if (!pointing) return; const r = part(e).getBoundingClientRect(); if (!mark) { mark = document.createElement('div'); mark.style.cssText = 'position:fixed;pointer-events:none;z-index:999;outline:3px solid var(--accent);border-radius:8px'; } Object.assign(mark.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' }); document.body.append(mark); });
  for (const t of ['pointerdown', 'mousedown', 'mouseup', 'click']) addEventListener(t, e => { if (!pointing) return; e.preventDefault(); e.stopImmediatePropagation(); if (t !== 'click') return; const x = part(e), tag = x.tagName.toLowerCase(), kind = { button: 'button', a: 'link', select: 'list', input: 'box', textarea: 'box', tr: 'row' }[tag] ?? (/^h\d$/.test(tag) ? 'heading' : 'part'), text = (x.innerText || x.getAttribute('aria-label') || x.placeholder || x.labels?.[0]?.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 60); P.postMessage({ tulu: boot.key, op: 'pointed', a: [{ kind, text }] }, '*'); }, true);
  addEventListener('error', e => fail(e.message + (e.lineno ? ` (line ${e.lineno})` : '')));
  addEventListener('unhandledrejection', e => { if (e.reason?.tulu) { e.preventDefault(); return; } fail(e.reason?.message || e.reason); });
  addEventListener('submit', e => e.preventDefault(), true);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const D = s => { const m = String(s ?? '').match(/^(\d{4})-(\d\d)-(\d\d)(?:T(\d\d):(\d\d))?/); return m ? new Date(+m[1], m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0)) : null; };
  window.tulu = Object.freeze({
    me: Object.freeze(boot.me), today: boot.today,
    list: (c, q) => send('list', [c, q || {}]), get: (c, id) => send('get', [c, id]), create: (c, o) => send('create', [c, o]), update: (c, id, o) => send('update', [c, id, o]), remove: (c, id) => send('remove', [c, id]),
    message: (p, t, why) => send('message', [p, t, why || 'care']), ask: (q, ctx) => send('ask', [q, ctx ?? null]), onChange: f => { onchange = f; }, can: (op, c) => !!boot.can[c]?.includes(op)
  });
  window.ui = Object.freeze({
    esc, toast,
    date: s => D(s)?.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) ?? '–',
    time: s => D(s)?.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }) ?? '–',
    ago: s => { const d = D(s); if (!d) return '–'; const m = Math.round((Date.now() - d) / 6e4); return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' h ago' : m < 2160 ? 'yesterday' : Math.round(m / 1440) + ' days ago'; },
    money: x => '₹' + Math.round(+x || 0).toLocaleString('en-IN'),
    bars: (el, rows, f) => { const max = Math.max(1, ...rows.map(r => +r.value || 0)); el.className = 'bars'; el.innerHTML = rows.map(r => `<div class="${r.hot ? 'hot' : ''}"><span>${esc(r.label)}</span><i style="width:${(+r.value || 0) / max * 100}%"></i><b>${esc(f ? f(r.value) : r.value)}</b></div>`).join('') || '<div class="empty">Nothing to show</div>'; },
    line: (el, rows, f) => {
      const draw = () => { const w = Math.max(240, el.clientWidth), h = 190, l = 40, b = 24, v = rows.map(r => +r.value || 0), top = Math.max(1, ...v) * 1.1, x = i => l + (w - l - 14) * (rows.length < 2 ? .5 : i / (rows.length - 1)), y = q => 10 + (h - b - 10) * (1 - q / top), step = Math.ceil(rows.length / Math.max(2, Math.floor(w / 90)));
        el.innerHTML = `<svg width="${w}" height="${h}" role="img" aria-label="Line chart" style="display:block;font-size:12px">${[0, .5, 1].map(k => { const q = top / 1.1 * k; return `<line x1="${l}" x2="${w}" y1="${y(q)}" y2="${y(q)}" stroke="#e2e4e8"/><text x="${l - 6}" y="${y(q) + 4}" text-anchor="end" fill="#6b555c">${esc(f ? f(q) : Math.round(q))}</text>`; }).join('')}<polyline fill="none" stroke="var(--accent)" stroke-width="2.5" stroke-linejoin="round" points="${v.map((q, i) => x(i) + ',' + y(q)).join(' ')}"/>${v.map((q, i) => `<circle cx="${x(i)}" cy="${y(q)}" r="3.5" fill="var(--accent)"><title>${esc(rows[i].label)}: ${esc(f ? f(q) : q)}</title></circle>`).join('')}${rows.map((r, i) => i % step ? '' : `<text x="${x(i)}" y="${h - 5}" text-anchor="${i ? i > rows.length - 2 ? 'end' : 'middle' : 'start'}" fill="#6b555c">${esc(r.label)}</text>`).join('')}</svg>`; };
      draw(); const ro = new ResizeObserver(() => { if (el.dataset.w !== String(el.clientWidth)) { el.dataset.w = el.clientWidth; draw(); } }); ro.observe(el); },
    sheet: (title, html) => { document.querySelector('.sheet')?.remove(); const s = document.createElement('div'); s.className = 'sheet'; s.innerHTML = `<div role="dialog" aria-modal="true"><div class="top" style="margin-bottom:8px"><h2 style="margin:0">${esc(title)}</h2><button data-close>Close</button></div><div class="body">${html}</div></div>`; const shut = () => { s.remove(); removeEventListener('keydown', key); }, key = e => e.key === 'Escape' && shut(); addEventListener('keydown', key); s.onclick = e => { if (e.target === s || e.target.closest('[data-close]')) shut(); }; document.body.append(s); s.querySelector('.body input,.body select,.body textarea,button')?.focus(); return { el: s.querySelector('.body'), close: shut }; }
  });
  window.__tuluReady = () => P.postMessage({ tulu: boot.key, op: 'ready', a: [] }, '*');
}

const shut = s => String(s || '').replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--');

// Starts an app in a frame as one person. Returns { stop, inspect, errors, ready }.
function runApp({ frame, app, role, person, store, log, ask, onError, onChange, onStale, onPoint }) {
  const { ROLES, Gate, SCHEMA, OPS, day } = Tulu, gate = new Gate({ store, app, role, person, log }), key = 'k' + Math.random().toString(36).slice(2), me = gate.me, errors = [];
  let ok, seen; const ready = new Promise(r => ok = r); let asks = 0;
  const cols = [...Object.keys(SCHEMA), ...app.manifest.collections.map(c => c.name)];
  const boot = { key, today: day(0), me: { id: me.id, name: me.who, role, roleLabel: me.label, department: me.department || '', ward: me.ward || '', patientId: me.patientId || '' }, can: Object.fromEntries(cols.map(c => [c, OPS.filter(o => gate.can(o, c))])) };
  const hear = async e => {
    if (e.source !== frame.contentWindow || e.data?.tulu !== key) return;
    const { id, op, a = [] } = e.data, back = m => frame.contentWindow?.postMessage({ tulu: key, id, ...m }, '*');
    if (op === 'ready') return ok(true);
    if (op === 'seen') return seen?.(a[0]);
    if (op === 'stale') return onStale?.();
    if (op === 'pointed') return onPoint?.({ kind: String(a[0]?.kind).slice(0, 20), text: String(a[0]?.text ?? '').slice(0, 60) });
    if (op === 'error') { const m = String(a[0]).slice(0, 500); if (errors.length < 20) errors.push(m); onError?.(m); return; }
    try {
      let value;
      if (['list', 'get', 'create', 'update', 'remove', 'message'].includes(op)) { value = gate[op](...a.slice(0, 3)); if (op !== 'list' && op !== 'get') onChange?.(); }
      else if (op === 'ask') { if (!app.manifest.assistant) throw new Error('This app was not approved to use an assistant'); if (++asks > 40) throw new Error('The assistant has reached its limit for this session'); value = await ask(String(a[0]).slice(0, 4000), JSON.stringify(a[1] ?? null).slice(0, 14000), gate); }
      else throw new Error('Unknown request');
      back({ value });
    } catch (x) { back({ error: x?.message || 'That did not work' }); }
  };
  addEventListener('message', hear);
  frame.setAttribute('sandbox', 'allow-scripts allow-forms');
  frame.srcdoc = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; form-action 'none'; base-uri 'none'"><meta name="viewport" content="width=device-width"><style>${KIT_CSS}:root{--accent:${Tulu.brand.solid}}${String(app.code.css || '').replace(/<\/style/gi, '')}</style><script>(${sdk})(${JSON.stringify(boot).replace(/</g, '\\u003c')})<\/script></head><body>${app.code.html || ''}<script>(async()=>{try{${shut(app.code.js)}
}catch(e){if(!e?.tulu)dispatchEvent(new ErrorEvent('error',{message:e?.message||String(e)}))}finally{__tuluReady()}})()<\/script></body></html>`;
  return { errors, ready, gate, stop() { removeEventListener('message', hear); }, point(on) { frame.contentWindow?.postMessage({ tulu: key, point: !!on }, '*'); }, changed() { frame.contentWindow?.postMessage({ tulu: key, changed: 1 }, '*'); }, inspect: () => new Promise(r => { seen = r; frame.contentWindow?.postMessage({ tulu: key, inspect: 1 }, '*'); setTimeout(() => r(null), 1500); }) };
}

/* ---------- independent checks: ordinary code, not the AI that wrote the app ---------- */
async function checkApp(app, store) {
  const { ROLES, SCHEMA, CLEAR, PATIENT_LINKED, Gate, clinicalHit, labelOf, plantSeed } = Tulu, m = app.manifest, out = [], users = Object.keys(m.grants);
  const add = (id, name, state, detail) => out.push({ id, name, state, detail });
  const trial = async (role, empty) => {
    const copy = structuredClone(store); if (!copy.apps[app.id]) plantSeed(copy, app);
    if (empty) for (const k in copy.apps[app.id]) copy.apps[app.id][k] = [];
    const f = document.createElement('iframe'); f.title = 'Check run'; f.tabIndex = -1; f.setAttribute('aria-hidden', 'true'); f.style.cssText = `position:fixed;left:-3000px;top:0;border:0;height:760px;width:${m.device === 'phone' ? 380 : 1000}px`;
    document.body.append(f);
    const run = runApp({ frame: f, app, role, store: copy, ask: async () => 'This is a check run.' });
    const up = await Promise.race([run.ready, new Promise(r => setTimeout(() => r(false), 7000))]); await new Promise(r => setTimeout(r, 500));
    const s = up ? await run.inspect() : null; run.stop(); f.remove();
    const label = ROLES[role].label;
    return !up ? `${label}: the app did not start` : run.errors[0] ? `${label}: ${run.errors[0]}` : !s?.length ? `${label}: the screen is blank` : s.odd ? `${label}: the screen shows “${s.odd}”` : s.wide && m.device === 'phone' ? `${label}: a screen is wider than the phone` : '';
  };
  if (!users.length) add('open', 'Opens for every role', 'fail', 'No role can use this app yet.');
  else {
    const a = (await Promise.all(users.map(r => trial(r)))).filter(Boolean), b = (await Promise.all(users.map(r => trial(r, true)))).filter(Boolean);
    add('open', 'Opens for everyone who uses it', a.length ? 'fail' : 'pass', a.join('. ') || `${users.length} roles, no errors.`);
    add('empty', 'Works when empty', b.length ? 'fail' : 'pass', b.join('. ') || 'Nothing broke with no records.');
  }
  const broken = Tulu.unmet(m), old = m.jobs?.length ? [] : (app.chat ?? []).findLast?.(c => c.t === 'plan')?.trimmed ?? [], lost = old.filter(t => { const [r, x] = t.split(': '), role = Object.keys(ROLES).find(k => ROLES[k].label === r); return !role || !x || !Object.entries(m.grants[role] ?? {}).some(([c, o]) => x === o.map(q => Tulu.OPWORD[q]).join(', ') + ' ' + labelOf(m, c).toLowerCase() || o.some(q => x === Tulu.OPWORD[q] + ' ' + labelOf(m, c).toLowerCase())); });
  add('job', 'Everyone can do their part', broken.length || lost.length ? 'fail' : 'pass', broken.length ? broken.map(j => `${ROLES[j.role].plural} cannot “${j.does}”, because they may not ${Tulu.OPWORD[j.n.split(' ')[0]]} ${labelOf(m, j.n.split(' ')[1]).toLowerCase()}`).join('. ') + '.' : lost.length ? `The plan needed this, but the app never got it: ${lost.join('; ')}.` : m.jobs?.length ? `Checked ${m.jobs.length} jobs. All possible.` : 'No access the plan needed is missing.');
  const S = structuredClone(store); if (!S.apps[app.id]) plantSeed(S, app);
  const cols = [...Object.keys(SCHEMA), ...m.collections.map(c => c.name)], G = r => new Gate({ store: S, app, role: r }), leak = [], out2 = [], hid = [];
  let tries = 0, looked = 0;
  for (const r of Object.keys(ROLES)) { const g = G(r); for (const c of cols) {
    const rows = g.list(c); looked += rows.length;
    if (!m.grants[r]) { tries++; if (rows.length) out2.push(`${ROLES[r].label} saw ${labelOf(m, c)}`); }
    if (r === 'patient') for (const x of rows) { const pid = c === 'patients' ? x.id : x.patientId; if (pid && pid !== ROLES.patient.patientId) leak.push(labelOf(m, c)); }
    if (m.grants[r]) { const f = SCHEMA[c]?.fields ?? m.collections.find(k => k.name === c).fields; for (const k in f) if (Tulu.hiddenWhy(m, r, c, k) && rows.some(x => k in x)) hid.push(`${ROLES[r].label} saw ${Tulu.fieldName(k).toLowerCase()}`); }
  } }
  add('others', 'Patients see only their own records', leak.length ? 'fail' : 'pass', leak.length ? 'Leaked: ' + [...new Set(leak)].join(', ') : m.grants.patient ? 'Asked for everyone’s records. Got only their own.' : 'Patients have no access.');
  add('roles', 'Everyone else is kept out', out2.length ? 'fail' : 'pass', out2.join('. ') || (tries ? `${tries} attempts, all refused.` : 'Every role is a user of this app.'));
  add('mask', 'Hidden details stay hidden', hid.length ? 'fail' : 'pass', hid.join('. ') || `${looked} records checked. Nothing leaked.`);
  if (m.messages) { const r = Tulu.MAY_MESSAGE.find(x => m.grants[x]), g = r && G(r), no = g && S.core.patients.find(p => !p.consentMessages && g.inScope('patients', p)); let sent = false; if (no) try { g.message(no.id, 'Check', m.messages); sent = true; } catch {} add('consent', 'No message without consent', sent ? 'fail' : 'pass', sent ? 'A message went to a patient who had not agreed.' : no ? 'Tried to message a patient who had not agreed. It was blocked.' : 'No role in this app can message patients.'); }
  const code = [app.code.css, app.code.html, app.code.js].join('\n'), bad = [...new Set(code.match(/\b(fetch|XMLHttpRequest|WebSocket|EventSource|sendBeacon|importScripts|localStorage|sessionStorage|indexedDB)\b|https?:\/\/(?!www\.w3\.org)[^\s"'<)]+/g) || [])];
  add('net', 'Sends nothing outside the hospital', bad.length ? 'fail' : 'pass', bad.length ? 'The code tries to use: ' + bad.slice(0, 4).join(', ') : 'No outside links. Network off.');
  const hit = clinicalHit([m.name, m.tagline, m.purpose, m.assistant, ...m.screens.flatMap(s => [s.name, s.what]), ...m.rules].flatMap(t => String(t).split(/(?<=[.!?])\s+/)).filter(t => !/\b(not|never|no|without|cannot|leaves? out)\b/i.test(t)).join('. '));
  add('clinical', 'Makes no clinical decisions', hit ? 'review' : 'pass', hit ? hit + ' A named clinician must review it before it goes live.' : 'No diagnosis, treatment, dosing or ranking.');
  return { at: new Date().toISOString(), items: out, version: app.version };
}
// What the checks above can never show. Always listed beside the results, so a pass is not read as proof
const UNTESTED = ['Real staff signing in', 'Your real hospital records', 'Many people using it at once', 'A weak or lost connection', 'An attack by an outside security tester'];

// One named person against one tool: every limit is tried on a copy of the records, not just described
function probe(store, app, person) {
  const { ROLES, SCHEMA, OPWORD, Gate, labelOf, fieldName, fieldsOf, hiddenWhy, plantSeed } = Tulu, m = app.manifest, role = person.role, can = [], no = [], leaks = [];
  if (!m.grants[role]) return { can, no: [['Open this tool', role ? `${ROLES[role].plural} do not use it` : 'No role given yet']], leaks };
  const S = structuredClone(store); plantSeed(S, app, true); const g = new Gate({ store: S, app, role, person }), low = c => labelOf(m, c).toLowerCase(), tried = f => { try { return f(); } catch { return null; } };
  const block = (what, why, got) => (got ? leaks : no).push([what, why]);
  for (const c of [...new Set([...m.collections.map(x => x.name), ...Object.keys(SCHEMA)])]) {
    const ops = m.grants[role][c] ?? [], all = g.rows(c);
    if (!ops.length) { if (!['staff', 'departments'].includes(c)) block(`See ${low(c)}`, '', g.list(c).length); continue; }
    const rows = g.list(c), far = all.find(x => !g.inScope(c, x)); if (ops.includes('read')) can.push(`See ${rows.length} ${low(c)}`); const more = ops.filter(o => o !== 'read'); if (more.length) can.push(`${more.map(o => OPWORD[o]).join(', ').replace(/^./, x => x.toUpperCase())} ${low(c)}`);
    if (far) block(`See the other ${all.length - rows.length} ${low(c)}`, role === 'patient' ? 'Someone else’s' : role === 'doctor' ? 'Other departments' : 'Other wards', g.get(c, far.id));
    const kept = Object.keys(fieldsOf(m, c)).filter(k => hiddenWhy(m, role, c, k)); if (kept.length && rows.length) block(`See ${kept.map(k => fieldName(k).toLowerCase()).join(', ')} in ${low(c)}`, '', kept.some(k => rows.some(x => k in x)));
    if (rows[0] && !ops.includes('update') && !SCHEMA[c]) block(`Change ${low(c)}`, '', tried(() => g.update(c, rows[0].id, {})));
    if (rows[0] && !ops.includes('delete') && !SCHEMA[c]) block(`Remove ${low(c)}`, '', tried(() => g.remove(c, rows[0].id)));
  }
  return { can, no, leaks };
}
Object.assign(Tulu, { runApp, checkApp, probe, UNTESTED });
}
