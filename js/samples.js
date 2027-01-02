// Five finished apps, in exactly the format the builder asks the AI for. They run through the same gate as any new app.
{
const F = (...a) => a.map(x => { const [name, sensitivity = ''] = x.split(':'); return { name, sensitivity }; });
const S = [];

S.push({ id: 'sample-recovery', request: 'A daily check-in for patients after surgery, with their exercises and next visit. Nurses call them back.',
manifest: { name: 'Back on your feet', tagline: 'Daily recovery check-in after surgery', kind: 'patient', device: 'phone', purpose: 'Patients check in daily. Nurses call back.',
  screens: [{ name: 'Today', what: 'Patients fill in a short daily check-in and see their next visit' }, { name: 'Exercises', what: 'The exercises the ward gives every patient after surgery' }, { name: 'Check-ins', what: 'Nurses and doctors read what patients wrote, newest first, and record a call back' }],
  rules: ['One check-in a day for each patient', 'Check-ins are listed by time. The app does not rank patients or judge the answers', 'Only a nurse can record a call back'], notIncluded: ['Medicine advice', 'Alerts based on symptoms'],
  jobs: [{ role: 'patient', does: 'Send a daily check-in', needs: ['create checkins'] }, { role: 'nurse', does: 'Call people back and record it', needs: ['read checkins', 'update checkins', 'read patients'] }],
  outcome: { label: 'Check-ins called back', how: 'share', collection: 'checkins', field: 'calledBy', equals: ['*'], goal: 90, better: 'up' }, next: ['Let patients switch to Hindi', 'Show who has not checked in today'],
  collections: [{ name: 'checkins', label: 'Daily check-ins', fields: F('patientId', 'date', 'pain:clinical', 'walked:clinical', 'note:clinical', 'calledBy', 'calledAt') }, { name: 'exercises', label: 'Exercises', shared: true, fields: F('title', 'how', 'times') }],
  grants: { patient: { checkins: ['read', 'create'], exercises: ['read'], appointments: ['read'], staff: ['read'] }, nurse: { checkins: ['read', 'update'], exercises: ['read'], patients: ['read'] }, doctor: { checkins: ['read'], patients: ['read'] } } },
code: { seed: { checkins: [
  { patientId: 'P001', date: '{{today-1}}', pain: 4, walked: 'Around the house', note: 'Slept better. Knee is stiff in the morning.', calledBy: '', calledAt: '' },
  { patientId: 'P001', date: '{{today-2}}', pain: 5, walked: 'A few steps', note: '', calledBy: 'Sister Anjali Thomas', calledAt: '{{now-26h}}' },
  { patientId: 'P001', date: '{{today-3}}', pain: 6, walked: 'A few steps', note: 'Hard to climb the stairs.', calledBy: '', calledAt: '' },
  { patientId: 'P002', date: '{{today}}', pain: 3, walked: 'Outside', note: 'Doing the exercises twice a day.', calledBy: '', calledAt: '' },
  { patientId: 'P004', date: '{{today}}', pain: 6, walked: 'Not yet', note: 'Please call about the dressing.', calledBy: '', calledAt: '' },
  { patientId: 'P005', date: '{{today-1}}', pain: 2, walked: 'Outside', note: '', calledBy: 'Sister Anjali Thomas', calledAt: '{{now-20h}}' },
  { patientId: 'P007', date: '{{today}}', pain: 5, walked: 'Around the house', note: 'When can I shower?', calledBy: '', calledAt: '' }],
  exercises: [{ title: 'Ankle pumps', how: 'Lie down. Point your toes away, then pull them towards you.', times: '10 times, every hour you are awake' }, { title: 'Heel slides', how: 'Slide your heel slowly towards you, hold for 5 seconds, then slide back.', times: '10 times, morning and evening' }, { title: 'Straight leg raise', how: 'Tighten your thigh and lift the leg a little off the bed. Lower it slowly.', times: '8 times, morning and evening' }] },
css: `.pain{display:grid;grid-template-columns:repeat(6,1fr);gap:6px}.pain button{padding:0;font-size:17px}.pain button.on{background:var(--accent);border-color:var(--accent);color:#fff}.week{display:flex;gap:8px;align-items:end;height:96px}.week div{flex:1;text-align:center;font-size:13px;color:var(--soft)}.week i{display:block;background:var(--accent);border-radius:5px 5px 0 0;margin-bottom:4px}`,
html: `<main class="app" id="root"></main>`,
js: `const root = document.getElementById('root'); let tab = 'today', pain = null;
async function patientView() {
  const [mine, ex, visits, staff] = await Promise.all([tulu.list('checkins', { sort: '-date' }), tulu.list('exercises'), tulu.list('appointments', { where: { status: 'Booked' }, sort: 'date' }), tulu.list('staff')]);
  const next = visits.find(v => v.date >= tulu.today), doc = next && staff.find(s => s.id === next.doctorId), done = mine.find(c => c.date === tulu.today), week = mine.slice(0, 7).reverse();
  root.innerHTML = '<div class="hero"><h1>Hello, ' + ui.esc(tulu.me.name.split(' ')[0]) + '</h1><p class="muted" style="margin:0">' + (next ? 'Next visit: ' + ui.date(next.date) + ', ' + ui.esc(next.time) + (doc ? ' with ' + ui.esc(doc.name) : '') : 'No visit booked yet') + '</p></div>' +
    '<div class="tabs"><button data-tab="today" class="' + (tab === 'today' ? 'on' : '') + '">Today</button><button data-tab="ex" class="' + (tab === 'ex' ? 'on' : '') + '">Exercises</button></div>' +
    (tab === 'ex' ? ex.map(e => '<div class="card"><h3>' + ui.esc(e.title) + '</h3><p>' + ui.esc(e.how) + '</p><span class="badge info">' + ui.esc(e.times) + '</span></div>').join('') || '<div class="empty">Your ward has not added exercises yet.</div>' :
    (done ? '<div class="card"><h2>Today’s check-in is done</h2><p class="muted" style="margin:0">Your ward can see it. If you feel very unwell, call the hospital or 112. Do not wait for a reply here.</p></div>' :
    '<form class="card" id="f"><h2>How are you today?</h2><label>Pain right now, 0 is none and 10 is the worst</label><div class="pain">' + [0, 2, 4, 6, 8, 10].map(n => '<button type="button" data-pain="' + n + '" class="' + (pain === n ? 'on' : '') + '">' + n + '</button>').join('') + '</div><label for="walked">How far did you walk?</label><select id="walked"><option>Not yet</option><option>A few steps</option><option>Around the house</option><option>Outside</option></select><label for="note">Anything to tell the ward?</label><textarea id="note"></textarea><p></p><button class="primary wide">Send to my ward</button></form>') +
    (week.length ? '<div class="card"><h2>Your pain this week</h2><div class="week">' + week.map(c => '<div>' + ui.esc(c.pain) + '<i style="height:' + (4 + c.pain * 6) + 'px"></i>' + ui.date(c.date) + '</div>').join('') + '</div></div>' : ''));
}
async function wardView() {
  const [all, pts] = await Promise.all([tulu.list('checkins', { sort: '-date' }), tulu.list('patients')]), by = Object.fromEntries(pts.map(p => [p.id, p])), wait = all.filter(c => !c.calledBy);
  const show = tab === 'called' ? all.filter(c => c.calledBy) : wait;
  root.innerHTML = '<div class="top"><div><h1>Check-ins</h1><span class="muted">' + ui.esc(tulu.me.ward || tulu.me.department) + ', newest first</span></div></div><div class="tabs"><button data-tab="today" class="' + (tab !== 'called' ? 'on' : '') + '">Not called yet (' + wait.length + ')</button><button data-tab="called" class="' + (tab === 'called' ? 'on' : '') + '">Called (' + (all.length - wait.length) + ')</button></div>' +
    (show.map(c => { const p = by[c.patientId] || {}; return '<div class="card"><div class="top" style="margin:0 0 6px"><h3>' + ui.esc(p.name || c.patientId) + '</h3><span class="muted small">' + ui.date(c.date) + '</span></div><p>' + ui.esc(c.note || 'No note') + '</p><div class="wrap"><span class="badge">Pain ' + ui.esc(c.pain) + ' of 10</span><span class="badge">' + ui.esc(c.walked) + '</span>' + (c.calledBy ? '<span class="badge ok">Called by ' + ui.esc(c.calledBy) + '</span>' : tulu.can('update', 'checkins') ? '<button data-call="' + ui.esc(c.id) + '">Record call back</button>' : '') + '</div></div>'; }).join('') || '<div class="empty">Nothing here.</div>');
}
const draw = () => tulu.me.role === 'patient' ? patientView() : wardView();
root.addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.tab) { tab = b.dataset.tab; draw(); }
  if (b.dataset.pain) { pain = +b.dataset.pain; root.querySelectorAll('[data-pain]').forEach(x => x.classList.toggle('on', x === b)); }
  if (b.dataset.call) { await tulu.update('checkins', b.dataset.call, { calledBy: tulu.me.name, calledAt: new Date().toISOString() }); ui.toast('Call back recorded'); draw(); }
});
root.addEventListener('submit', async e => { e.preventDefault(); if (pain === null) return ui.toast('Choose a pain number first'); await tulu.create('checkins', { patientId: tulu.me.patientId, date: tulu.today, pain, walked: root.querySelector('#walked').value, note: root.querySelector('#note').value.trim(), calledBy: '', calledAt: '' }); ui.toast('Sent to your ward'); draw(); });
tulu.onChange(draw); await draw();` } });

S.push({ id: 'sample-opd', request: 'A dashboard of outpatient no-shows, waiting time, booking sources and unpaid bills. Doctors see only their department.',
manifest: { name: 'Outpatient pulse', tagline: 'Visits, waiting time and missed appointments', kind: 'dashboard', device: 'desktop', purpose: 'Shows where outpatient visits are lost.',
  screens: [{ name: 'Overview', what: 'Missed visits, waiting time and completed visits for a chosen period' }, { name: 'Where bookings come from', what: 'Volume and missed visits by WhatsApp, website, phone and walk-in' }, { name: 'Bills not yet paid', what: 'Leadership only: open amounts by who pays' }],
  rules: ['The app shows leadership totals, never patient names', 'A doctor sees only their own department', 'Missed rate leaves out cancelled visits'], notIncluded: ['Clinical outcomes', 'Comparing individual doctors'],
  jobs: [{ role: 'manager', does: 'See where visits are missed', needs: ['read appointments', 'read bills'] }, { role: 'doctor', does: 'See how their own clinic runs', needs: ['read appointments'] }],
  outcome: { label: 'Missed appointments', how: 'share', collection: 'appointments', field: 'status', equals: ['No-show'], within: { field: 'status', equals: ['Completed', 'No-show'] }, goal: 18, better: 'down' }, next: ['Compare this week with last week', 'Show the busiest hours of the day'], collections: [],
  grants: { manager: { appointments: ['read'], bills: ['read'], departments: ['read'] }, doctor: { appointments: ['read'], departments: ['read'] } } },
code: { seed: {}, css: `.filters{display:flex;flex-wrap:wrap;gap:10px}.filters select{width:auto}.lead{font-size:20px;line-height:1.35;max-width:46ch;margin-bottom:18px}`,
html: `<main class="app"><div class="top"><h1 id="title">Outpatient pulse</h1><div class="filters"><select id="dep" aria-label="Department"></select><select id="days" aria-label="Period"><option value="28">Last 4 weeks</option><option value="14">Last 2 weeks</option><option value="7">Last 7 days</option></select></div></div><p class="lead" id="lead"></p><div class="grid" id="stats"></div><div class="grid two"><div class="card"><h2>Visits completed each day</h2><div id="trend"></div></div><div class="card"><h2>Missed visits by booking source</h2><div id="src"></div></div><div class="card"><h2>Average wait by department, minutes</h2><div id="wait"></div></div><div class="card" id="money"><h2>Bills not yet paid</h2><div id="owed"></div></div></div></main>`,
js: `const $ = id => document.getElementById(id), [visits, bills, deps] = await Promise.all([tulu.list('appointments'), tulu.can('read', 'bills') ? tulu.list('bills') : [], tulu.list('departments')]);
const names = [...new Set(visits.map(v => v.department))].sort();
$('dep').innerHTML = (names.length > 1 ? '<option value="">All departments</option>' : '') + names.map(n => '<option>' + ui.esc(n) + '</option>').join('');
if (!tulu.can('read', 'bills')) $('money').remove();
const rate = v => { const n = v.filter(x => x.status !== 'Cancelled').length; return n ? v.filter(x => x.status === 'No-show').length / n * 100 : 0; }, avg = v => v.length ? v.reduce((a, x) => a + x.waitMinutes, 0) / v.length : 0;
const group = (v, k) => Object.entries(v.reduce((o, x) => ((o[x[k]] ??= []).push(x), o), {}));
function draw() {
  const from = new Date(Date.now() - $('days').value * 864e5), start = from.getFullYear() + '-' + String(from.getMonth() + 1).padStart(2, '0') + '-' + String(from.getDate()).padStart(2, '0'), dep = $('dep').value;
  const past = visits.filter(v => v.date >= start && v.date < tulu.today), v = past.filter(x => !dep || x.department === dep), done = v.filter(x => x.status === 'Completed'), missed = v.filter(x => x.status === 'No-show');
  const src = group(v, 'source').map(([label, r]) => ({ label, value: Math.round(rate(r)) })).sort((a, b) => b.value - a.value);
  $('lead').textContent = src.length ? src[0].label + ' bookings are missed most often: ' + src[0].value + '%, against ' + Math.round(rate(v)) + '% overall.' : 'No visits in this period.';
  $('stats').innerHTML = [[done.length, 'visits completed'], [Math.round(rate(v)) + '%', 'missed, ' + missed.length + ' visits'], [Math.round(avg(done)) + ' min', 'average wait'], [visits.filter(x => x.status === 'Booked' && x.date >= tulu.today && (!dep || x.department === dep)).length, 'booked for the next 7 days']].map(([n, l]) => '<div class="card stat"><b>' + n + '</b><span>' + ui.esc(l) + '</span></div>').join('');
  ui.line($('trend'), group(done, 'date').sort().map(([d, r]) => ({ label: ui.date(d), value: r.length })));
  ui.bars($('src'), src.map((s, i) => ({ ...s, hot: i === 0 })), x => x + '%');
  ui.bars($('wait'), group(past.filter(x => x.status === 'Completed'), 'department').map(([label, r]) => ({ label, value: Math.round(avg(r)) })).sort((a, b) => b.value - a.value));
  if ($('owed')) ui.bars($('owed'), group(bills.filter(b => b.status !== 'Paid' && b.date >= start && (!dep || b.department === dep)), 'payer').map(([label, r]) => ({ label, value: r.reduce((a, b) => a + b.amount, 0) })).sort((a, b) => b.value - a.value), ui.money);
}
$('dep').onchange = $('days').onchange = draw; draw();` } });

S.push({ id: 'sample-beds', request: 'When a patient leaves, nurses ask for cleaning and housekeeping picks it up. Show how long beds stay empty.',
manifest: { name: 'Bed ready', tagline: 'From empty bed to next patient', kind: 'ward', device: 'desktop', purpose: 'Nurses ask. Housekeeping cleans. The bed shows as free.',
  screens: [{ name: 'Ward board', what: 'Nurses see every bed on their ward and ask for cleaning' }, { name: 'My jobs', what: 'Housekeeping starts and finishes jobs, oldest first' }, { name: 'Turnaround', what: 'Leadership sees open jobs and average time by ward' }],
  rules: ['A bed becomes free only when housekeeping finishes the job', 'One open job for each bed', 'Housekeeping never sees who was in the bed'], notIncluded: ['Assigning patients to beds'],
  jobs: [{ role: 'nurse', does: 'Record that the patient left', needs: ['update patients', 'create jobs'] }, { role: 'support', does: 'Clean the bed and mark it ready', needs: ['update jobs', 'update beds'] }, { role: 'manager', does: 'See how long beds stay empty', needs: ['read jobs'] }],
  outcome: { label: 'Bed turnaround time', how: 'minutes', collection: 'jobs', from: 'askedAt', to: 'doneAt', goal: 45, better: 'down' }, next: ['Let nurses mark a bed as urgent', 'Show which ward waits longest'],
  collections: [{ name: 'jobs', label: 'Cleaning jobs', fields: F('bedId', 'ward', 'status', 'note', 'askedAt', 'startedAt', 'doneAt', 'takenBy') }],
  grants: { nurse: { beds: ['read', 'update'], jobs: ['read', 'create'], patients: ['read', 'update'] }, support: { beds: ['read', 'update'], jobs: ['read', 'update'] }, manager: { beds: ['read'], jobs: ['read'] } } },
code: { seed: { jobs: [
  { bedId: '111', ward: 'Ward 1', status: 'Done', note: '', askedAt: '{{now-300m}}', startedAt: '{{now-284m}}', doneAt: '{{now-251m}}', takenBy: 'Baby Kumari' },
  { bedId: '209', ward: 'Ward 2', status: 'Done', note: '', askedAt: '{{now-240m}}', startedAt: '{{now-190m}}', doneAt: '{{now-158m}}', takenBy: 'Suresh Pawar' },
  { bedId: '404', ward: 'Ward 4', status: 'Done', note: '', askedAt: '{{now-200m}}', startedAt: '{{now-188m}}', doneAt: '{{now-160m}}', takenBy: 'Baby Kumari' },
  { bedId: '312', ward: 'Ward 3', status: 'Waiting', note: 'Isolation room, needs full clean', askedAt: '{{now-52m}}', startedAt: '', doneAt: '', takenBy: '' },
  { bedId: '410', ward: 'Ward 4', status: 'Waiting', note: '', askedAt: '{{now-34m}}', startedAt: '', doneAt: '', takenBy: '' }] },
css: `.bedgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px}.bed{background:#fff;border:1px solid var(--line);border-top:6px solid #b9bdc7;border-radius:12px;padding:12px}.bed b{font-size:22px;display:block}.bed.Free{border-top-color:#0a7a48}.bed.Occupied{border-top-color:#3d414b}.bed.Cleaning{border-top-color:#d98a00}.bed.Repair{border-top-color:#c81e1a}.bed button{width:100%;margin-top:8px;padding:6px}`,
html: `<main class="app" id="root"></main>`,
js: `const root = document.getElementById('root'), mins = (a, b) => Math.round((new Date(b) - new Date(a)) / 6e4), now = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); };
async function nurse() {
  const [beds, jobs, pts] = await Promise.all([tulu.list('beds', { where: { ward: tulu.me.ward }, sort: 'id' }), tulu.list('jobs'), tulu.list('patients')]), name = Object.fromEntries(pts.map(p => [p.id, p.name]));
  root.innerHTML = '<div class="top"><div><h1>' + ui.esc(tulu.me.ward) + '</h1><span class="muted">' + beds.filter(b => b.status === 'Free').length + ' free of ' + beds.length + ' beds</span></div></div><div class="bedgrid">' + beds.map(b => { const j = jobs.find(x => x.bedId === b.id && x.status !== 'Done'); return '<div class="bed ' + ui.esc(b.status) + '"><b>' + ui.esc(b.id) + '</b><span class="small">' + ui.esc(b.status) + '</span><div class="small muted">' + ui.esc(b.patientId ? name[b.patientId] || '' : b.type) + '</div>' + (j ? '<span class="badge warn">' + (j.status === 'Waiting' ? 'Asked ' + ui.ago(j.askedAt) : 'Being cleaned') + '</span>' : b.status === 'Occupied' || b.status === 'Cleaning' ? '<button data-ask="' + ui.esc(b.id) + '">' + (b.status === 'Occupied' ? 'Patient left' : 'Ask for cleaning') + '</button>' : '') + '</div>'; }).join('') + '</div>';
}
async function cleaner() {
  const jobs = (await tulu.list('jobs', { sort: 'askedAt' })), open = jobs.filter(j => j.status !== 'Done');
  root.innerHTML = '<div class="top"><div><h1>Cleaning jobs</h1><span class="muted">Oldest first</span></div><span class="badge info">' + open.length + ' open</span></div>' + (open.map(j => '<div class="card"><div class="top" style="margin:0"><div><div class="big">Bed ' + ui.esc(j.bedId) + '</div><span class="muted">' + ui.esc(j.ward) + ', asked ' + ui.ago(j.askedAt) + '</span>' + (j.note ? '<div>' + ui.esc(j.note) + '</div>' : '') + '</div>' + (j.status === 'Waiting' ? '<button class="primary" data-start="' + ui.esc(j.id) + '">Start</button>' : '<button class="primary" data-done="' + ui.esc(j.id) + '" data-bed="' + ui.esc(j.bedId) + '">Bed is ready</button>') + '</div></div>').join('') || '<div class="empty">No jobs waiting.</div>') + '<h2>Finished</h2><div class="card">' + (jobs.filter(j => j.status === 'Done').reverse().slice(0, 6).map(j => '<div class="row"><div class="grow">Bed ' + ui.esc(j.bedId) + ', ' + ui.esc(j.ward) + '</div><span class="muted">' + mins(j.askedAt, j.doneAt) + ' min</span></div>').join('') || '<div class="empty">None yet</div>') + '</div>';
}
async function leader() {
  const [beds, jobs] = await Promise.all([tulu.list('beds'), tulu.list('jobs')]), done = jobs.filter(j => j.status === 'Done'), avg = l => l.length ? Math.round(l.reduce((a, j) => a + mins(j.askedAt, j.doneAt), 0) / l.length) : 0, wards = [...new Set(beds.map(b => b.ward))].sort();
  root.innerHTML = '<h1>Bed turnaround</h1><p class="muted">From the request to a bed that is ready</p><div class="grid"><div class="card stat"><b>' + avg(done) + ' min</b><span>average turnaround</span></div><div class="card stat"><b>' + jobs.filter(j => j.status === 'Waiting').length + '</b><span>jobs not started</span></div><div class="card stat"><b>' + beds.filter(b => b.status === 'Free').length + '</b><span>beds free now</span></div></div><div class="grid two"><div class="card"><h2>Average minutes by ward</h2><div id="a"></div></div><div class="card"><h2>Beds being cleaned or waiting</h2><div id="b"></div></div></div>';
  ui.bars(root.querySelector('#a'), wards.map(w => ({ label: w, value: avg(done.filter(j => j.ward === w)) })).filter(r => r.value)); ui.bars(root.querySelector('#b'), wards.map(w => ({ label: w, value: beds.filter(b => b.ward === w && b.status === 'Cleaning').length })));
}
const draw = () => ({ nurse, support: cleaner, manager: leader })[tulu.me.role]();
root.addEventListener('click', async e => {
  const d = e.target.closest('button')?.dataset; if (!d) return;
  if (d.ask) { const bed = await tulu.get('beds', d.ask), seen = bed.patientId && await tulu.get('patients', bed.patientId); if (seen) await tulu.update('patients', bed.patientId, { status: 'Discharged' }); else await tulu.update('beds', d.ask, { status: 'Cleaning', patientId: '', since: now() }); await tulu.create('jobs', { bedId: d.ask, ward: tulu.me.ward, status: 'Waiting', note: '', askedAt: now(), startedAt: '', doneAt: '', takenBy: '' }); ui.toast('Housekeeping has the job'); }
  if (d.start) await tulu.update('jobs', d.start, { status: 'Started', startedAt: now(), takenBy: tulu.me.name });
  if (d.done) { await tulu.update('jobs', d.done, { status: 'Done', doneAt: now() }); await tulu.update('beds', d.bed, { status: 'Free', since: now() }); ui.toast('Bed ' + d.bed + ' is free'); }
  draw();
});
tulu.onChange(draw); await draw();` } });

S.push({ id: 'sample-policy', request: 'An assistant that answers staff questions from our policies and shows its source.',
manifest: { name: 'Ask the handbook', tagline: 'Staff questions, answered from hospital policy', kind: 'assistant', device: 'phone', purpose: 'Answers staff questions from your own policies.',
  screens: [{ name: 'Ask', what: 'Type a question and see the answer with its source' }, { name: 'Policies', what: 'Read every policy. The front desk and leadership can add or edit them' }], rules: ['Answers come only from the policies in the app', 'If no policy covers it, the assistant says so and names who to ask', 'No patient records are used'], notIncluded: ['Questions about a patient’s care'],
  jobs: [{ role: 'nurse', does: 'Get an answer from hospital policy', needs: ['read policies'] }, { role: 'frontdesk', does: 'Keep the policies up to date', needs: ['create policies', 'update policies'] }], next: ['Let staff say if an answer helped', 'Answer in Hindi when asked in Hindi'],
  assistant: 'Answer staff questions only from the hospital policies given as context. Two or three short sentences. End with "Source: " and the policy title. If no policy covers it, say so and suggest asking the duty manager.',
  collections: [{ name: 'policies', label: 'Policies', shared: true, fields: F('title', 'text', 'owner', 'updated') }], grants: { nurse: { policies: ['read'] }, doctor: { policies: ['read'] }, frontdesk: { policies: ['read', 'create', 'update'] }, support: { policies: ['read'] }, manager: { policies: ['read', 'create', 'update'] } } },
code: { seed: { policies: [
  { title: 'Visiting hours', text: 'Visitors are welcome from 11 am to 1 pm and 5 pm to 7 pm. Two visitors for each patient at a time. Children under 10 need approval from the nurse in charge. One attendant may stay overnight in private rooms.', owner: 'Front office', updated: '{{today-40}}' },
  { title: 'Needle injury', text: 'Wash the area with soap and water at once. Do not squeeze it. Tell the nurse in charge and report to the emergency department within one hour. Fill in the injury form the same day.', owner: 'Infection control', updated: '{{today-12}}' },
  { title: 'Leave requests', text: 'Ask for planned leave at least 14 days ahead. Your department head approves it. For sick leave, call the duty manager before your shift starts.', owner: 'HR', updated: '{{today-90}}' },
  { title: 'Lost property', text: 'Hand found items to the front desk with the place and time. Items are kept for 60 days. Valuables go to the security office with two signatures.', owner: 'Security', updated: '{{today-21}}' }] },
css: `#chat{min-height:240px}.ask{display:flex;gap:8px;position:sticky;bottom:0;background:var(--bg);padding:10px 0}.ask input{flex:1}`,
html: `<main class="app"><h1>Ask the handbook</h1><p class="muted">Answers come only from hospital policy.</p><div class="tabs"><button data-tab="ask" class="on">Ask</button><button data-tab="pol">Policies</button></div><section id="ask"><div id="chat"></div><form class="ask" id="f"><input id="q" aria-label="Your question" placeholder="Type a question"><button class="primary">Ask</button></form></section><section id="pol" hidden></section></main>`,
js: `const $ = id => document.getElementById(id), tries = ['Can a child visit their grandmother?', 'I pricked my finger with a needle', 'How early must I ask for leave?'];
$('chat').innerHTML = '<div class="bubble">Hello ' + ui.esc(tulu.me.name) + '. What do you need to know?</div><div class="choices" id="tries">' + tries.map(t => '<button data-q="' + ui.esc(t) + '">' + ui.esc(t) + '</button>').join('') + '</div>';
const say = (t, me) => { const b = document.createElement('div'); b.className = 'bubble' + (me ? ' me' : ''); b.textContent = t; $('chat').append(b); b.scrollIntoView({ block: 'nearest' }); return b; };
async function ask(q) { q = q.trim(); if (!q) return; $('tries')?.remove(); say(q, true); const b = say('Looking through the policies…'); try { const p = await tulu.list('policies'); b.textContent = await tulu.ask(q, p.map(x => ({ title: x.title, text: x.text }))); } catch (e) { b.textContent = e.message; } }
async function policies() { const p = await tulu.list('policies', { sort: 'title' }); $('pol').innerHTML = (tulu.can('create', 'policies') ? '<p><button class="primary" data-edit="">Add a policy</button></p>' : '') + (p.map(x => '<div class="card"><h3>' + ui.esc(x.title) + '</h3><p>' + ui.esc(x.text) + '</p><div class="wrap"><span class="badge">' + ui.esc(x.owner) + '</span><span class="muted small">Updated ' + ui.date(x.updated) + '</span>' + (tulu.can('update', 'policies') ? '<button data-edit="' + ui.esc(x.id) + '">Edit</button>' : '') + '</div></div>').join('') || '<div class="empty">No policies yet.</div>'); }
async function edit(id) { const x = id ? await tulu.get('policies', id) : { title: '', text: '', owner: '' }, s = ui.sheet(id ? 'Edit policy' : 'Add a policy', '<form><label for="t">Title</label><input id="t" required value="' + ui.esc(x.title) + '"><label for="b">What staff should do</label><textarea id="b" rows="6" required>' + ui.esc(x.text) + '</textarea><label for="o">Owner</label><input id="o" value="' + ui.esc(x.owner) + '"><p></p><button class="primary">Save</button></form>');
  s.el.querySelector('form').onsubmit = async e => { e.preventDefault(); const d = { title: $('t').value.trim(), text: $('b').value.trim(), owner: $('o').value.trim(), updated: tulu.today }; id ? await tulu.update('policies', id, d) : await tulu.create('policies', d); s.close(); ui.toast('Saved'); policies(); }; }
document.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.q) ask(b.dataset.q); if ('edit' in b.dataset) edit(b.dataset.edit); if (b.dataset.tab) { document.querySelectorAll('.tabs button').forEach(x => x.classList.toggle('on', x === b)); $('ask').hidden = b.dataset.tab !== 'ask'; $('pol').hidden = b.dataset.tab === 'ask'; if (b.dataset.tab === 'pol') policies(); } });
$('f').onsubmit = e => { e.preventDefault(); ask($('q').value); $('q').value = ''; };` } });

// Staff only, no patient records: the kind of tool a hospital can use first
S.push({ id: 'sample-repairs', request: 'Nurses report something broken on their ward. Maintenance fixes it. Show how long repairs take.',
manifest: { name: 'Repairs', tagline: 'Report it. Track it. Fixed.', kind: 'ward', device: 'desktop', purpose: 'Staff report a fault. Maintenance fixes it.',
  screens: [{ name: 'Report', what: 'Nurses and the front desk report a fault and see its progress' }, { name: 'Jobs', what: 'Maintenance takes and closes jobs, oldest first' }, { name: 'Overview', what: 'Leadership sees open jobs, time taken and cost' }],
  rules: ['Faults marked “stops work” come first, then the oldest', 'A nurse sees only their own ward', 'Only leadership and maintenance see the cost'], notIncluded: ['Patient details'],
  jobs: [{ role: 'nurse', does: 'Report a fault', needs: ['create repairs'] }, { role: 'frontdesk', does: 'Report a fault in public areas', needs: ['create repairs'] }, { role: 'support', does: 'Fix it and close the job', needs: ['update repairs'] }, { role: 'manager', does: 'See what is slow and what it costs', needs: ['read repairs'] }],
  outcome: { label: 'Average time to fix', how: 'hours', collection: 'repairs', from: 'askedAt', to: 'doneAt', goal: 24, better: 'down' }, next: ['Add a photo of the fault', 'Show repairs by type'],
  collections: [{ name: 'repairs', label: 'Repair requests', byWard: true, fields: F('what', 'place', 'ward', 'stopsWork', 'status', 'cost', 'askedBy', 'askedAt', 'startedAt', 'doneAt', 'takenBy') }],
  grants: { nurse: { repairs: ['read', 'create'] }, frontdesk: { repairs: ['read', 'create'] }, support: { repairs: ['read', 'update'] }, manager: { repairs: ['read'] } }, hide: { nurse: { repairs: ['cost'] }, frontdesk: { repairs: ['cost'] } } },
code: { seed: { repairs: [
  { what: 'Oxygen outlet hisses', place: 'Bed 307', ward: 'Ward 3', stopsWork: true, status: 'Open', cost: '', askedBy: 'Sister Anjali Thomas', askedAt: '{{now-50m}}', startedAt: '', doneAt: '', takenBy: '' },
  { what: 'Air conditioner not cooling', place: 'Nurses’ station', ward: 'Ward 3', stopsWork: false, status: 'Started', cost: '', askedBy: 'Sister Anjali Thomas', askedAt: '{{now-20h}}', startedAt: '{{now-3h}}', doneAt: '', takenBy: 'Ravi Teja' },
  { what: 'Bed wheel lock broken', place: 'Bed 108', ward: 'Ward 1', stopsWork: false, status: 'Open', cost: '', askedBy: 'Sister Mary Lobo', askedAt: '{{now-26h}}', startedAt: '', doneAt: '', takenBy: '' },
  { what: 'Light flickers', place: 'Corridor', ward: 'Ward 2', stopsWork: false, status: 'Open', cost: '', askedBy: 'Sister Pooja Yadav', askedAt: '{{now-5h}}', startedAt: '', doneAt: '', takenBy: '' },
  { what: 'Call bell dead', place: 'Bed 311', ward: 'Ward 3', stopsWork: false, status: 'Done', cost: 450, askedBy: 'Sister Anjali Thomas', askedAt: '{{now-3d}}', startedAt: '{{now-70h}}', doneAt: '{{now-64h}}', takenBy: 'Ravi Teja' },
  { what: 'Tap leaks', place: 'Ward kitchen', ward: 'Ward 4', stopsWork: false, status: 'Done', cost: 1200, askedBy: 'Sister Rukhsana Ali', askedAt: '{{now-5d}}', startedAt: '{{now-90h}}', doneAt: '{{now-78h}}', takenBy: 'Ravi Teja' },
  { what: 'Suction pump weak', place: 'High dependency', ward: 'Ward 1', stopsWork: true, status: 'Done', cost: 6800, askedBy: 'Sister Mary Lobo', askedAt: '{{now-6d}}', startedAt: '{{now-142h}}', doneAt: '{{now-133h}}', takenBy: 'Ravi Teja' }] },
css: `.job{border-left:5px solid var(--line)}.job.stop{border-left-color:var(--bad)}.job h3{font-size:17px}.check{display:flex;align-items:center;font-weight:400;font-size:15px}`,
html: `<main class="app" id="root"></main>`,
js: `const root = document.getElementById('root'), now = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); }, hours = j => (new Date(j.doneAt) - new Date(j.askedAt)) / 36e5;
const tone = { Open: 'warn', Started: 'info', Done: 'ok' }, word = { Open: 'Waiting', Started: 'Being fixed', Done: 'Fixed' };
const order = l => l.sort((a, b) => (b.stopsWork === true) - (a.stopsWork === true) || (a.askedAt > b.askedAt ? 1 : -1));
const card = (j, btn) => '<div class="card job ' + (j.stopsWork && j.status !== 'Done' ? 'stop' : '') + '"><div class="top" style="margin:0"><div><h3>' + ui.esc(j.what) + '</h3><span class="muted">' + ui.esc(j.place) + ', ' + ui.esc(j.ward) + '. ' + ui.ago(j.status === 'Done' ? j.doneAt : j.askedAt) + '</span></div><div class="wrap">' + (j.stopsWork && j.status !== 'Done' ? '<span class="badge bad">Stops work</span>' : '') + (btn || '<span class="badge ' + tone[j.status] + '">' + word[j.status] + '</span>') + '</div></div></div>';
async function report() {
  const all = await tulu.list('repairs'), open = order(all.filter(j => j.status !== 'Done')), done = all.filter(j => j.status === 'Done').slice(0, 3);
  root.innerHTML = '<div class="top"><h1>' + ui.esc(tulu.me.ward || 'Repairs') + '</h1><button class="primary" id="new">Report a fault</button></div>' + (open.map(j => card(j)).join('') || '<div class="empty">Nothing is broken.</div>') + (done.length ? '<h2>Fixed</h2>' + done.map(j => card(j)).join('') : '');
}
async function fix() {
  const all = await tulu.list('repairs'), open = order(all.filter(j => j.status !== 'Done'));
  root.innerHTML = '<div class="top"><h1>' + open.length + (open.length === 1 ? ' job' : ' jobs') + ' to fix</h1></div>' + (open.map(j => card(j, j.status === 'Open' ? '<button class="primary" data-start="' + ui.esc(j.id) + '">Start</button>' : '<button class="primary" data-done="' + ui.esc(j.id) + '">Mark fixed</button>')).join('') || '<div class="empty">All done.</div>');
}
async function overview() {
  const all = await tulu.list('repairs'), done = all.filter(j => j.status === 'Done'), open = order(all.filter(j => j.status !== 'Done')), wards = [...new Set(all.map(j => j.ward))].sort(), avg = l => Math.round(l.reduce((a, j) => a + hours(j), 0) / (l.length || 1));
  root.innerHTML = '<h1>Repairs</h1><div class="grid"><div class="card stat"><b>' + open.length + '</b><span>open now</span></div><div class="card stat"><b>' + avg(done) + ' h</b><span>average time to fix</span></div><div class="card stat"><b>' + ui.money(done.reduce((a, j) => a + (+j.cost || 0), 0)) + '</b><span>spent</span></div></div><div class="grid two"><div class="card"><h2>Open by ward</h2><div id="w"></div></div><div class="card"><h2>Hours to fix, by ward</h2><div id="h"></div></div></div><h2>Open</h2>' + open.map(j => card(j)).join('');
  ui.bars(root.querySelector('#w'), wards.map(w => ({ label: w, value: open.filter(j => j.ward === w).length })).filter(r => r.value)); ui.bars(root.querySelector('#h'), wards.map(w => ({ label: w, value: avg(done.filter(j => j.ward === w)) })).filter(r => r.value));
}
const draw = () => ({ support: fix, manager: overview })[tulu.me.role]?.() ?? report();
root.addEventListener('click', async e => {
  const b = e.target.closest('button'), d = b?.dataset; if (!b) return;
  if (b.id === 'new') { const s = ui.sheet('Report a fault', '<form><label for="what">What is broken?</label><input id="what" required maxlength="80"><label for="place">Where?</label><input id="place" required maxlength="60" placeholder="Bed 307"><label class="check"><input type="checkbox" id="stop">This stops work</label><p></p><button class="primary wide">Send to maintenance</button></form>'); s.el.querySelector('form').onsubmit = async e => { e.preventDefault(); const q = id => s.el.querySelector(id); await tulu.create('repairs', { what: q('#what').value.trim(), place: q('#place').value.trim(), ward: tulu.me.ward || 'Front office', stopsWork: q('#stop').checked, status: 'Open', askedBy: tulu.me.name, askedAt: now(), startedAt: '', doneAt: '', takenBy: '' }); s.close(); ui.toast('Maintenance has it'); draw(); }; return; }
  if (d.start) { await tulu.update('repairs', d.start, { status: 'Started', startedAt: now(), takenBy: tulu.me.name }); return draw(); }
  if (d.done) { const s = ui.sheet('Mark fixed', '<form><label for="cost">Cost in rupees, if any</label><input id="cost" inputmode="numeric" maxlength="8"><p></p><button class="primary wide">Mark fixed</button></form>'); s.el.querySelector('form').onsubmit = async e => { e.preventDefault(); await tulu.update('repairs', d.done, { status: 'Done', doneAt: now(), cost: Number(s.el.querySelector('#cost').value.replace(/[^0-9]/g, '')) || 0 }); s.close(); ui.toast('Fixed. The ward can see it.'); draw(); }; }
});
tulu.onChange(draw); await draw();` } });

// Four start out live, approved by made-up staff. Repairs also has an update waiting, so the approver has something to judge
const APPROVED = { 'sample-repairs': ['Nandini Shah', 'Leadership', '', 'repairs'], 'sample-recovery': ['Nandini Shah', 'Leadership', 'Dr Kavita Rao', 'recovery'], 'sample-opd': ['Nandini Shah', 'Leadership', '', 'outpatients'], 'sample-beds': ['Nandini Shah', 'Leadership', '', 'beds'] };
const OWNER = { 'sample-repairs': 'Maintenance', 'sample-recovery': 'Orthopaedics', 'sample-opd': 'Administration', 'sample-beds': 'Nursing', 'sample-policy': 'Front office' }, FIRST = { 'sample-opd': 'manager', 'sample-beds': 'nurse', 'sample-policy': 'nurse', 'sample-repairs': 'nurse' };
// Who to show first for a role, where the first person on the staff list is not the right one
const PERSON = { 'sample-repairs': { support: 'S23' } };
function live(a) {
  const l = APPROVED[a.id]; if (!l) return a; const m = structuredClone(a.manifest), code = structuredClone(a.code);
  if (a.id === 'sample-repairs') { delete m.grants.frontdesk; m.hide = {}; m.jobs = m.jobs.filter(j => j.role !== 'frontdesk'); m.screens[0].what = 'Nurses report a fault and see its progress'; m.rules[2] = 'Everyone who uses the tool sees the cost'; a.version = 2; a.versions = [{ v: 1, manifest: m, code, checks: null }]; a.chat.push({ t: 'user', text: 'Let the front desk report faults too, and hide the cost from both' }, { t: 'note', text: 'Changed by Tulu AI.' }); }
  a.live = { v: 1, manifest: structuredClone(m), code, slug: l[3], by: l[0], pos: l[1], clin: l[2], at: a.at }; return a;
}
Tulu.SAMPLES = () => S.map(s => live({ ...structuredClone(s), manifest: Tulu.cleanManifest(s.manifest), sample: true, first: FIRST[s.id], people: PERSON[s.id] ?? {}, version: 1, versions: [], live: null, owner: OWNER[s.id], chat: [{ t: 'user', text: s.request }, { t: 'built', text: s.manifest.purpose }], at: '2026-12-27T00:00:00.000Z' }));
}
