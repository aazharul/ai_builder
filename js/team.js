// What a hospital sees first: its AI team at work, the workshop, the tools Tulu has built, two people using one tool, the monthly review and who keeps it running.
{
/* ---------- tools Tulu has built, from the sales kit: no customer names and no prices ---------- */
const GROUPS = ['Front office', 'Care journeys', 'Operations and IT', 'Clinicians and members'];
const TOOLS = [
  { id: 'reception', g: 0, name: 'AI receptionist', fixes: 'Calls missed after hours', measure: 'Calls answered, out of 100', needs: ['Phone line', 'WhatsApp', 'Appointments'], v: 3, e: 2, words: /\b(call|calls|phone|missed call|after hours|receptionist|enquir|inquir)/i },
  { id: 'revive', g: 0, name: 'Dormant patient recall', fixes: 'Past patients do not return', measure: 'Patients returned a month', needs: ['Patient list', 'Consent records', 'WhatsApp'], v: 2, e: 1, words: /dormant|come back|recall|past patient|returning/i },
  { id: 'referral', g: 0, name: 'Referral management', fixes: 'Referrals get lost', measure: 'Days from referral to appointment', needs: ['Appointments', 'Partner doctor list'], v: 2, e: 2, words: /referr/i },
  { id: 'screening', g: 0, name: 'Screening lead capture', fixes: 'Screening enquiries never book', measure: 'Enquiries booked, out of 100', needs: ['Website', 'WhatsApp', 'Appointments'], v: 2, e: 1, words: /screening|camp|\blead/i },
  { id: 'presurgery', g: 1, name: 'Pre-surgery guidance', fixes: 'Surgeries delayed by unprepared patients', measure: 'Same-day cancellations', needs: ['Surgery list', 'WhatsApp'], v: 3, e: 2, words: /surger(y|ies) (are|is|get)? ?(delay|cancel)|before surgery|unprepared for surgery|pre-?(op|surgery)/i },
  { id: 'oncology', g: 1, name: 'Oncology care companion', fixes: 'Patients drop out between chemo cycles', measure: 'Follow-ups missed, out of 100', needs: ['Treatment schedule', 'WhatsApp'], v: 3, e: 2, words: /chemo|cancer|oncolog/i },
  { id: 'recovery', g: 1, name: 'Post-surgery recovery', fixes: 'Follow-ups missed after surgery', measure: 'Check-ins called back, out of 100', needs: ['Ward list', 'WhatsApp', 'Appointments'], v: 3, e: 1, app: 'sample-recovery', words: /after surgery|post-?surg|recover|physio|discharged patients|follow.?up/i },
  { id: 'tests', g: 1, name: 'Test preparation', fixes: 'Tests missed or repeated', measure: 'Tests missed or repeated, out of 100', needs: ['Test bookings', 'WhatsApp'], v: 2, e: 1, words: /\btests?\b|fasting|scan|\blab\b|diagnostic/i },
  { id: 'tickets', g: 2, name: 'Service and IT ticketing', fixes: 'Requests lost in calls and paper', measure: 'Hours to close a request', needs: ['Staff list'], v: 2, e: 1, soon: true, words: /ticket|\bIT\b|repair|maintenance|staff request|biomedical/ },
  { id: 'consent', g: 2, name: 'Consent management', fixes: 'Consent is patchy and hard to audit', measure: 'Consent on record, out of 100', needs: ['Patient list', 'Registration desk'], v: 2, e: 2, words: /consent/i },
  { id: 'dashboard', g: 2, name: 'Revenue and sales dashboard', fixes: 'Reports built by hand', measure: 'Hours on monthly reports', needs: ['Billing', 'Appointments'], v: 2, e: 2, words: /report|revenue|finance|dashboard|by hand|spreadsheet|excel/i },
  { id: 'clinician', g: 3, name: 'Clinician data view', fixes: 'Patient data is scattered', measure: 'Doctor’s prep time, minutes', needs: ['Lab system', 'Patient records'], v: 2, e: 3, words: /scattered|doctors? (spend|prepar|search|look)/i },
  { id: 'member', g: 3, name: 'Patient and member app', fixes: 'Results sent as unread PDFs', measure: 'Monthly app users', needs: ['Lab system', 'Patient records'], v: 2, e: 3, words: /pdf|patient app|member app|results (go|sent)/i },
  { id: 'questions', g: 3, name: 'Member assistant', fixes: 'Same questions, all day', measure: 'Answered without staff, out of 100', needs: ['Approved answers'], v: 1, e: 1, words: /same questions|\bfaq\b/i },
  { id: 'event', g: 3, name: 'Event assistant', fixes: 'Organisers swamped with questions', measure: 'Answered without staff, out of 100', needs: ['Event schedule'], v: 1, e: 1, words: /event|conference|attendee/i }
];
// Working examples in this prototype that are not in the catalogue
const EXTRA = [
  { id: 'beds', app: 'sample-beds', name: 'Bed ready', measure: 'Minutes to get a bed ready', needs: ['Bed list', 'Housekeeping staff list'], v: 3, e: 1, words: /\bbeds?\b|housekeeping|cleaning/i },
  { id: 'opd', app: 'sample-opd', name: 'Outpatient pulse', measure: 'Booked visits missed, out of 100', needs: ['Appointments', 'Billing'], v: 3, e: 1, words: /no.?show|miss(ed)? (their |the )?(visit|appointment)|outpatient|\bopd\b/i },
  { id: 'policy', app: 'sample-policy', name: 'Policy assistant', measure: 'Answered without a colleague, out of 100', needs: ['Hospital policies'], v: 1, e: 1, words: /polic(y|ies)|new nurses|protocol|\bsop/i }
];
const COMMON = ['Missed calls after hours', 'Missed appointments', 'Slow bed cleaning', 'Insurance delays discharge', 'No follow-up after surgery', 'Monthly reports by hand', 'Lost IT and repair requests', 'Lost referrals', 'Patients unprepared for tests'];
const KNOWN = { 'Insurance delays discharge': { v: 3, e: 3, measure: 'Hours from “fit to go” to leaving', needs: ['Billing', 'Bed list', 'Insurer portals'] } };
const LAYERS = [
  ['Hospital system link', 'Staff are warned when data is old.', 'Tulu', 'part', 'Link simulated. Warning works.'],
  ['Patient identity', 'One person, one record.', 'Tulu and front desk', 'yes', ''],
  ['Consent', 'No consent, no message.', 'Tulu and hospital', 'part', 'Deletion requests not built.'],
  ['Security', 'People see only what their job needs.', 'Tulu and IT head', 'part', 'Needs real sign-in and an outside test.'],
  ['WhatsApp, SMS and voice', 'Approved wording, registered numbers.', 'Tulu', 'sim', 'Nothing is sent.'],
  ['Clinical safety', 'AI never decides care.', 'Tulu and your clinician', 'part', 'Risky requests wait for a clinician.'],
  ['Monitoring', 'Backups, and someone on call at 2 am.', 'Tulu', 'no', ''],
  ['Adoption', 'Staff trained in the first month.', 'Tulu and department owner', 'no', ''],
  ['Measurement', 'The same number, every month.', 'Tulu, checked by you', 'yes', ''],
  ['Approval', 'Nothing goes live without a named yes.', 'You', 'yes', '']
];
const HOW = { yes: ['Works in demo', 'pass'], part: ['Partly in demo', 'review'], sim: ['Simulated', 'review'], no: ['Not in demo', 'soft'] };
const LEVEL = { v: ['Low', 'Medium', 'High'], e: ['Small', 'Medium', 'Large'] };

Tulu.team = ({ $, view, esc, say, go, begin, copyText, LOCAL, ROLES, KIND, getStore, apps, audit, synced, run, runs, stopRun, address, realDetails, PII }) => {
let W = LOCAL.get('tulu.workshop'); if (!Array.isArray(W?.list)) W = { list: [] };
const keep = () => LOCAL.set('tulu.workshop', W);
const hospital = () => LOCAL.get('tulu.hospital') || 'City Hospital';
const match = t => EXTRA.find(x => x.words.test(t)) ?? TOOLS.find(x => x.words.test(t));
const toolOf = p => [...TOOLS, ...EXTRA].find(x => x.id === p.tool);
const ranked = () => W.list.map((p, i) => ({ p, i })).sort((a, b) => (b.p.v * 1.5 - b.p.e) - (a.p.v * 1.5 - a.p.e) || b.p.v - a.p.v || a.i - b.i).map(x => x.p);
const example = id => apps().find(a => a.id === id && a.code);
const month = () => new Date().toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });

/* ---------- results ---------- */
const running = () => apps().filter(a => a.live && a.code);
function result(a) {
  const v = { ...a, manifest: a.live?.manifest ?? a.manifest }, o = v.manifest.outcome, r = o && Tulu.measure(getStore(), v); if (!o || r?.value == null) return null;
  const goal = a.goal ?? (o.goal || null), down = o.better === 'down', met = goal != null && (down ? r.value <= goal : r.value >= goal), was = a.before === '' || a.before == null ? null : +a.before, better = was != null && (down ? r.value < was : r.value > was);
  return { label: o.label, now: r.value, unit: r.unit, n: r.n, goal, met, was, better, down };
}
const bars = r => { const max = Math.max(r.now, r.was ?? 0, r.goal ?? 0, 1), b = (l, x, c) => x == null ? '' : `<div class="${c}"><span>${l}</span><i style="width:${x / max * 100}%"></i><b>${x}${r.unit}</b></div>`; return `<div class="rbars">${b('Before', r.was, 'b')}${b('Now', r.now, 'n')}${b('Goal', r.goal, 'g')}</div>`; };
const verdict = r => !r ? ['Measure it', 'Two weeks of numbers first.', 'review'] : r.met ? ['Keep it running', 'At goal.', 'pass'] : r.was == null ? ['Find the starting number', 'Nothing to compare with yet.', 'review'] : r.better ? ['Improve it', 'Better, not at goal yet.', 'review'] : ['Change it or stop it', 'No better than before.', 'fail'];

/* ---------- home ---------- */
function paintHome() {
  const on = running(), met = on.filter(a => result(a)?.met).length, wait = apps().filter(a => a.code && !a.live), doing = apps().filter(a => !a.code && !a.sample), next = ranked().slice(0, 4), mark = x => `<span class="mark" style="background:${KIND[x.manifest?.kind ?? 'desk'][1]}"></span>`;
  const top = view.scrollTop;
  view.innerHTML = `<div class="top"><div class="wide lead-in"><h1>Your hospital’s AI team.<br>Without hiring one.</h1><p class="lead">Tell us what slows your hospital down. We build and run the tool that fixes it.</p><div class="btns"><button class="go" data-go="workshop">Build your first tool</button><button data-go="see-sample-beds">See one in use</button></div></div></div>
  <div class="control team"><div class="split"><div><h2 class="serif">${esc(hospital())}, ${month()}</h2><p class="lead">${on.length} tools running. ${met} at goal.</p></div><div class="btns"><button data-team="name">Add your hospital’s name</button><button data-go="review">Monthly review</button></div></div>
    <p class="made">Example data. “Now” updates as people use the tools.</p>
    <div class="outs">${on.map(a => { const r = result(a), m = a.live.manifest; return `<article><div class="what"><h3><a href="#app-${esc(a.id)}">${esc(m.name)}</a></h3><p>${esc(r?.label ?? m.tagline)}</p></div><div class="now ${r?.met ? 'pass' : ''}">${r ? `${r.now}<small>${r.unit}</small>` : '<small>Not measured</small>'}</div><div>${r ? bars(r) : '<p class="small soft">Open it to choose a number.</p>'}</div><div class="btns"><button data-go="${Object.keys(m.grants).length > 1 ? 'see-' + esc(a.id) : 'use-' + esc(a.id)}">See it</button></div></article>`; }).join('') || '<p>No tool is running yet.</p>'}</div>
    <div class="cols"><section><h2>Being built</h2>${[...doing, ...wait].map(a => `<a class="line" href="#app-${esc(a.id)}">${mark(a)}<span><b>${esc(a.manifest?.name ?? 'New tool')}</b><span class="small soft">${a.code ? 'Ready for your approval' : 'Being planned'}</span></span></a>`).join('') || '<p class="soft">Nothing in the works.</p>'}</section>
    <section><h2>Next on your list</h2>${next.length ? next.map((p, i) => `<a class="line" href="#workshop"><b class="num">${i + 1}</b><span><b>${esc(p.t)}</b><span class="small soft">${LEVEL.v[p.v - 1]} value, ${LEVEL.e[p.e - 1].toLowerCase()} effort</span></span></a>`).join('') : '<p>No problems listed yet.</p><p style="margin-top:12px"><button data-go="workshop">List your problems</button></p>'}</section></div>
    <p class="foot">Prototype. All people and records are made up. Enter no real patient details.</p></div>`;
  view.scrollTop = top;
}

/* ---------- workshop ---------- */
function add(t) {
  t = t.trim().slice(0, 140); if (t.length < 6) return say('Add a few more words.'); if (realDetails(t)) return say(PII); if (W.list.length >= 10) return say('Ten at most. Remove one first.');
  if (W.list.some(p => p.t.toLowerCase() === t.toLowerCase())) return say('That is already on the list.');
  const k = KNOWN[t], m = k ? null : match(t); W.list.push({ id: 'w' + Date.now().toString(36) + W.list.length, t, tool: m?.id ?? '', v: k?.v ?? m?.v ?? 2, e: k?.e ?? m?.e ?? 3, measure: k?.measure ?? m?.measure ?? '', needs: k?.needs ?? m?.needs ?? [], today: '' }); keep(); board();
}
function paintWorkshop() {
  view.innerHTML = `<div class="control team shop"><h1>What slows your hospital down?</h1><p class="lead">Add your problems. Tulu ranks what to fix first.</p>
    <form id="problem" class="addrow"><input id="ptext" aria-label="Add a problem" maxlength="140" placeholder="Families wait hours for the bill" autocomplete="off"><button class="go">Add</button></form><div class="pick" id="common"></div><div id="board"></div></div>`;
  board();
}
const seg = (p, k, label) => `<div class="seg" role="group" aria-label="${label}"><span class="small soft">${label}</span>${LEVEL[k].map((t, i) => `<button data-set="${p.id}" data-k="${k}" data-x="${i + 1}" aria-pressed="${p[k] === i + 1}">${t}</button>`).join('')}</div>`;
function board() {
  const box = $('#board'); if (!box) return; const l = ranked(), first = l[0], t = first && toolOf(first), f = document.activeElement?.dataset, key = f?.set ? `[data-set="${f.set}"][data-k="${f.k}"][data-x="${f.x}"]` : '';
  const was = new Map([...box.querySelectorAll('[data-row]')].map(e => [e.dataset.row, e.getBoundingClientRect().top]));
  $('#common').innerHTML = COMMON.filter(c => !W.list.some(p => p.t === c)).map(c => `<button data-common="${esc(c)}">${esc(c)}</button>`).join('');
  if (!l.length) { box.innerHTML = '<p class="soft blank">Add three to start.</p>'; return; }
  const cell = (v, e) => l.map((p, i) => p.v === v && p.e === e ? `<b class="num ${i ? '' : 'one'}" title="${esc(p.t)}">${i + 1}</b>` : '').join('');
  box.innerHTML = `<div class="shopcols"><div class="ranks">${l.map((p, i) => { const m = toolOf(p); return `<div data-row="${p.id}"><b class="num ${i ? '' : 'one'}">${i + 1}</b><div><h3>${esc(p.t)}</h3><div class="segs">${seg(p, 'v', 'Value')}${seg(p, 'e', 'Effort')}</div><p class="small soft">${m ? m.g != null ? `${m.soon ? 'In build' : 'Already built'}: ${m.name}` : `Example: ${m.name}` : 'New build'}</p></div><button class="plain" data-del="${p.id}" aria-label="Remove ${esc(p.t)}">Remove</button></div>`; }).join('')}</div>
   <aside><div class="grid9" role="img" aria-label="Problems placed by value and effort. ${esc(l.map((p, i) => `${i + 1}: ${LEVEL.v[p.v - 1]} value, ${LEVEL.e[p.e - 1]} effort`).join('. '))}"><span class="ax y">More value</span>${[3, 2, 1].map(v => [1, 2, 3].map(e => `<div class="${v === 3 && e === 1 ? 'best' : ''}">${cell(v, e)}</div>`).join('')).join('')}<span class="ax x">More effort</span></div></aside></div>
   <section class="firstone"><div><p class="small">Start here</p><h2 class="serif">${esc(first.t)}</h2><p>${t ? t.soon ? 'Tulu is building this now.' : t.g != null ? `Tulu has built this: ${esc(t.name)}.` : 'Try the working example.' : 'A new build for your hospital.'}</p></div>
   <form id="baseline"><label>What should improve?<input id="pmeasure" maxlength="90" value="${esc(first.measure)}" placeholder="Minutes to bill"></label><label>Today’s number<input id="ptoday" inputmode="decimal" maxlength="9" value="${esc(first.today)}" placeholder="A guess is fine"></label><p class="small">We measure for two weeks before going live.</p><div class="btns"><button class="go">Build this first</button>${t?.app && example(t.app) ? `<button type="button" data-go="see-${t.app}">See the example</button>` : ''}</div></form></section>
   <section class="sheetlist"><div class="split"><h2>Your list</h2><div class="btns"><button data-team="copylist">Copy</button></div></div><div class="scroll"><table class="stack"><thead><tr><th>Problem</th><th>Measure</th><th>Value</th><th>Effort</th><th>Systems</th><th>Start from</th></tr></thead><tbody>${l.map((p, i) => { const m = toolOf(p); return `<tr><td><b>${i + 1}. ${esc(p.t)}</b></td><td>${esc(p.measure || 'To agree')}${p.today ? `<div class="small soft">Today: ${esc(p.today)}</div>` : ''}</td><td>${LEVEL.v[p.v - 1]}</td><td>${LEVEL.e[p.e - 1]}</td><td>${esc(p.needs.join(', ') || 'To find out')}</td><td>${m ? esc(m.name) + (m.g == null ? ' (example)' : m.soon ? ' (in build)' : '') : 'New build'}</td></tr>`; }).join('')}</tbody></table></div><p class="small soft" style="margin-top:10px">Value and effort are first guesses. Tulu confirms build time later.</p></section>`;
  if (key) $(key)?.focus();
  if (!matchMedia('(prefers-reduced-motion:reduce)').matches) box.querySelectorAll('[data-row]').forEach(e => { const y = was.get(e.dataset.row); if (y == null) return; const d = y - e.getBoundingClientRect().top; if (d) e.animate([{ transform: `translateY(${d}px)` }, { transform: 'none' }], { duration: 260, easing: 'ease-out' }); });
}
const listText = () => [`${hospital()}: what to fix first`, '', ...ranked().map((p, i) => `${i + 1}. ${p.t}\n   Measure: ${p.measure || 'to agree'}${p.today ? ` (today: ${p.today})` : ''}\n   Value: ${LEVEL.v[p.v - 1]}. Effort: ${LEVEL.e[p.e - 1]}. Systems: ${p.needs.join(', ') || 'to find out'}\n   Start from: ${toolOf(p)?.name ?? 'new build'}`), '', 'Next: two weeks of starting numbers for the first tool, then it goes live.'].join('\n');
function startFirst() {
  const p = ranked()[0]; p.measure = $('#pmeasure').value.trim(); p.today = $('#ptoday').value.trim(); keep(); if (realDetails(p.measure)) return say(PII); const n = parseFloat(p.today);
  begin(`${p.t}. Build a tool for our hospital staff that fixes this.${p.measure ? ` We will judge it by this number: ${p.measure}.` : ''}${p.needs.length ? ` It would use: ${p.needs.join(', ')}.` : ''}`, isFinite(n) && n >= 0 ? { start: { measure: p.measure, today: p.today } } : {});
}

/* ---------- catalogue ---------- */
function paintCatalogue() {
  const has = t => W.list.some(p => p.tool === t.id);
  view.innerHTML = `<div class="control team"><h1>Tools Tulu has built</h1><p class="lead">Start from one of these, or from scratch.</p>${GROUPS.map((g, i) => `<section><h2>${g}</h2><div class="cat">${TOOLS.filter(t => t.g === i).map(t => `<div><h3>${t.name}${t.soon ? ' <span class="tag review">In build</span>' : ''}</h3><p>${t.fixes}</p><p class="small soft">Measure: ${t.measure.replace(/^./, x => x.toLowerCase())}</p><div class="btns"><button data-want="${t.id}" ${has(t) ? 'disabled' : ''}>${has(t) ? 'Added' : 'Add to list'}</button>${t.app && example(t.app) ? `<button class="plain" data-go="see-${t.app}">Try it</button>` : ''}</div></div>`).join('')}</div></section>`).join('')}
    <section><h2>Examples to try</h2><div class="cat">${EXTRA.filter(t => example(t.app)).map(t => { const a = example(t.app); return `<div><h3>${esc(a.manifest.name)}</h3><p>${esc(a.manifest.tagline)}</p><div class="btns"><button data-go="see-${t.app}">Try it</button></div></div>`; }).join('')}</div></section>
    <p style="margin-top:32px"><button class="go" data-go="workshop">See your list</button></p></div>`;
}

/* ---------- two people, one tool ---------- */
let pair = {};
function paintSee(a) {
  const m = (a?.live ?? a)?.manifest; if (!a?.code) { view.innerHTML = '<div class="wait"><h2>That tool is not here</h2><p><a href="#home">Go to your AI team</a></p></div>'; return; }
  const v = a.live ? { ...a, manifest: a.live.manifest, code: a.live.code } : a, roles = Object.keys(v.manifest.grants), jobs = [...new Set([...(v.manifest.jobs ?? []).map(j => j.role), ...roles])].filter(r => roles.includes(r)), two = pair[a.id] ??= [jobs[0], jobs[1] ?? jobs[0]];
  view.innerHTML = `<div class="see"><div class="seebar"><div><h2>${esc(m.name)}</h2><p id="seenum"></p></div><div class="btns"><button data-go="care-${esc(a.id)}">Who runs it</button>${a.live ? '<button data-team="phone">Open on phone</button>' : ''}</div></div><div class="twos">${two.map((r, i) => `<section><label><span class="small soft">${i ? 'and' : 'You are'}</span><select data-side2="${i}" aria-label="Person ${i + 1}">${roles.map(x => `<option value="${x}" ${x === r ? 'selected' : ''}>${ROLES[x].who}, ${ROLES[x].label.toLowerCase()}</option>`).join('')}</select></label><iframe class="app" title="${esc(m.name)} as ${ROLES[r].label}"></iframe></section>`).join('')}</div><p class="small soft seefoot">${{ 'sample-beds': 'Press “Patient left”. Housekeeping gets the job.', 'sample-recovery': 'Send a check-in. The nurse sees it.' }[a.id] ?? 'Change something. The other person sees it.'} <span id="syncline">${synced()}</span></p></div>`;
  Tulu.plantSeed(getStore(), v, true); view.querySelectorAll('iframe').forEach((f, i) => run(f, v, two[i])); seen(a);
}
function seen(a) { const e = $('#seenum'), r = e && result(a); if (!e) return; const t = r ? `${r.label}: ${r.now}${r.unit}${r.was == null ? '' : `, was ${r.was}${r.unit}`}` : a.manifest.tagline; if (e.textContent && e.textContent !== t) e.animate?.([{ background: '#c97b5a66' }, { background: 'transparent' }], 1400); e.textContent = t; const s = $('#syncline'); if (s) s.innerHTML = synced(); }

/* ---------- monthly review ---------- */
function rows() { return running().map(a => { const r = result(a), v = verdict(r), used = audit().filter(e => e.app === a.id && e.ok && e.role && ['add', 'change', 'message'].includes(e.action)); return { a, r, v, used: used.length, people: new Set(used.map(e => e.who)).size, no: audit().filter(e => e.app === a.id && !e.ok).length, next: a.live.v < a.version ? 'An update is waiting for your approval.' : a.manifest.next?.[0] ?? '' }; }); }
function paintReview() {
  const l = rows(), up = ranked()[0], top = view.scrollTop;
  view.innerHTML = `<div class="control team"><div class="split"><h1>${month()} review</h1><div class="btns"><button data-team="copyreview">Copy</button></div></div><p class="lead">One decision per tool. If it does not help, we change it or stop it.</p><p class="made">Example data.</p>
   <div class="revs">${l.map(({ a, r, v, used, people, no, next }) => `<article><div><h2>${esc(a.live.manifest.name)}</h2><p>${r ? esc(r.label) : 'Not measured yet.'}</p>${r ? bars(r) : ''}</div><div><p class="tag ${v[2]}">${v[0]}</p><p>${v[1]}</p><dl>${used ? `<dt>Used</dt><dd>${used} ${used === 1 ? 'change' : 'changes'} by ${people} ${people === 1 ? 'person' : 'people'}</dd>` : ''}${no ? `<dt>Blocked</dt><dd>${no}</dd>` : ''}<dt>Owner</dt><dd>${esc(a.live.by)}, ${esc(a.live.pos)}</dd>${next ? `<dt>Next</dt><dd>${esc(next)}</dd>` : ''}</dl><div class="btns"><button data-go="app-${esc(a.id)}">Open</button><button class="plain" data-go="care-${esc(a.id)}">Who runs it</button></div></div></article>`).join('') || '<p>No tool is running yet.</p>'}</div>
   <section><h2>Build next</h2>${up ? `<p>${esc(up.t)}</p>` : '<p>Nothing listed yet.</p>'}<p style="margin-top:12px"><button data-go="workshop">${up ? 'Open your list' : 'List your problems'}</button></p></section></div>`; view.scrollTop = top;
}
const reviewText = () => [`${hospital()}: ${month()} review`, 'Example from made-up records.', '', ...rows().map(({ a, r, v }) => `${a.live.manifest.name}: ${r ? `${r.label}, now ${r.now}${r.unit}${r.was == null ? '' : `, was ${r.was}${r.unit}`}${r.goal == null ? '' : `, goal ${r.goal}${r.unit}`}` : 'not measured yet'}\n   Decision: ${v[0]}. ${v[1]}`)].join('\n');

/* ---------- who keeps it running ---------- */
function paintCare(a) {
  if (!a?.manifest) return paintSee(null); const r = result(a);
  view.innerHTML = `<div class="control team"><p class="small"><a href="#app-${esc(a.id)}">${esc(a.manifest.name)}</a></p><h1>Kept running by Tulu</h1><p class="lead">Ten jobs after go-live. Each has an owner.</p>
   <dl class="own"><div><dt>Department</dt><dd>${esc(a.owner)}</dd></div><div><dt>Approved by</dt><dd>${a.live ? `${esc(a.live.by)}, ${esc(a.live.pos)}` : 'Not approved yet'}</dd></div>${a.live?.clin ? `<div><dt>Clinician</dt><dd>${esc(a.live.clin)}</dd></div>` : ''}<div><dt>Result</dt><dd>${r ? `${esc(r.label)}: ${r.now}${r.unit}` : 'Not chosen yet'}</dd></div></dl>
   <div class="layers">${LAYERS.map(([n, w, who, how, note]) => `<div><div><h3>${n}</h3><p>${w}</p></div><p><span class="small soft">Owner</span> ${who}</p><p><span class="tag ${HOW[how][1]}">${HOW[how][0]}</span>${note ? `<br><span class="small">${note}</span>` : ''}</p></div>`).join('')}</div></div>`;
}

/* ---------- actions ---------- */
let current = null;
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.go) return go(d.go);
  if (d.common) return add(d.common);
  if (d.set) { W.list.find(p => p.id === d.set)[d.k] = +d.x; keep(); return board(); }
  if (d.del) { W.list = W.list.filter(p => p.id !== d.del); keep(); return board(); }
  if (d.want) { const t = TOOLS.find(x => x.id === d.want); if (W.list.length >= 10) return say('Ten at most. Remove one first.'); W.list.push({ id: 'w' + Date.now().toString(36), t: t.fixes, tool: t.id, v: t.v, e: t.e, measure: t.measure, needs: t.needs, today: '' }); keep(); b.disabled = true; b.textContent = 'Added'; return say('Added to your list.'); }
  ({ copylist: () => copyText(listText()), copyreview: () => copyText(reviewText()), phone: () => address(current),
    name: () => { $('#modal').innerHTML = `<form id="hname"><h2>Your hospital’s name</h2><p>Saved in this browser only.</p><label>Hospital name<input id="hosp" maxlength="60" value="${esc(LOCAL.get('tulu.hospital') ?? '')}" placeholder="City Hospital"></label><div class="btns"><button class="go">Save</button><button type="button" data-do="shut">Cancel</button></div></form>`; $('#hosp').focus(); } })[d.team]?.();
});
document.addEventListener('submit', e => {
  if (e.target.id === 'problem') { e.preventDefault(); const t = $('#ptext').value, n = W.list.length; add(t); if (W.list.length > n) $('#ptext').value = ''; $('#ptext').focus(); }
  if (e.target.id === 'baseline') { e.preventDefault(); startFirst(); }
  if (e.target.id === 'hname') { e.preventDefault(); LOCAL.set('tulu.hospital', $('#hosp').value.trim()); $('#modal').innerHTML = ''; paintHome(); }
});
document.addEventListener('change', e => {
  const p = ranked()[0]; if (e.target.id === 'pmeasure' && p) { p.measure = e.target.value.trim(); keep(); } if (e.target.id === 'ptoday' && p) { p.today = e.target.value.trim(); keep(); }
  if (e.target.dataset?.side2) { pair[current.id][e.target.dataset.side2] = e.target.value; stopRun(); paintSee(current); }
});
return {
  hospital,
  // Paints the screen for an address, or says it is not one of these
  paint(h) { current = null; const [, k, id] = h.match(/^(see|care)-(.+)$/) ?? [], a = id && apps().find(x => x.id === id);
    if (k === 'see') { current = a; paintSee(a); } else if (k === 'care') paintCare(a); else if (h === 'workshop') paintWorkshop(); else if (h === 'catalogue') paintCatalogue(); else if (h === 'review') paintReview(); else return false; return true; },
  paintHome,
  // Records changed somewhere: bring the numbers on screen up to date
  touched(h) { if (h === '' || h === 'home') paintHome(); else if (h === 'review') paintReview(); else if (current) seen(current); }
};
};
}
