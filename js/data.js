// How hospital data arrives: sources, file import, patient matching, and where every record came from.
// Everything here is ordinary code. No step sends a patient record to an AI.
{
const { day, stamp } = Tulu, ago = m => new Date(Date.now() - m * 6e4).toISOString();
const SOURCES = {
  his: { name: 'Hospital system', what: 'Patients, staff, beds and visits', cols: ['patients', 'staff', 'departments', 'beds', 'appointments'] },
  convertai: { name: 'convertAI', what: 'Bookings from WhatsApp and the website', cols: ['appointments'], every: 0 },
  lab: { name: 'Lab system', what: 'Test results', cols: ['lab_results'], every: 60 },
  billing: { name: 'Billing file', what: 'Bills, uploaded daily', cols: ['bills'], every: 1440 },
  abha: { name: 'ABHA scan', what: 'Patients who scan your QR code', cols: ['patients'], every: 0 }
};
// What a hospital system can realistically offer, and what each way costs you
const WAYS = {
  api: { name: 'It has an API', every: 5, fresh: 'about 5 minutes old', good: 'The cleanest option.', bad: 'May cost extra or be read-only.', ask: ['Which records can be read, and which can be written, one by one?', 'Is there a test copy we can connect to first?', 'What does live access cost, and who signs for it?', 'How many requests a minute are allowed?'] },
  hl7: { name: 'It sends HL7 messages', every: 0, fresh: 'as it happens', good: 'Arrives as it happens.', bad: 'Messages can arrive late or twice.', ask: ['Which messages can you send: admissions, orders, results?', 'Can you resend messages from a day we missed?', 'Which custom fields does this hospital use?', 'Who watches the connection on your side?'] },
  copy: { name: 'A read-only copy of its database', every: 15, fresh: 'about 15 minutes old', good: 'Works with older systems.', bad: 'Can break when the vendor updates.', ask: ['Does our contract allow a read-only copy?', 'Which tables hold patients, visits, beds and bills?', 'How will you tell us before those tables change?', 'Can the copy leave out records we do not need?'] },
  file: { name: 'It can only export files', every: 1440, fresh: 'up to a day old', good: 'Needs no vendor.', bad: 'Too slow for live ward tools.', ask: ['Can the export run by itself every night?', 'Can the column names stay the same every time?', 'Can it include the hospital’s patient number?', 'Who gets told when an export fails?'] }
};
const freshSources = () => ({ his: { on: true, way: 'copy', down: '' }, convertai: { on: true }, lab: { on: true }, billing: { on: true, at: ago(2 * 1440 + 190) }, abha: { on: false } });

function prepare(store) {
  if (store.sources) return store;
  const p = store.core.patients, phoneOf = id => p.find(x => x.id === id).phone;
  return Object.assign(store, { sources: freshSources(), links: {}, imports: [], n: 0, pending: [
    { id: 'm1', src: 'convertai', at: ago(34), why: 'Same phone number, different name. Families often share a phone.', withId: 'P014', rec: { name: 'Saroj ' + p[13].name.split(' ').pop(), age: 58, sex: 'F', phone: phoneOf('P014'), city: p[13].city }, visit: { date: day(2), time: '11:30' } },
    { id: 'm2', src: 'lab', at: ago(71), why: 'Same age and nearly the same name, but a different phone number.', withId: 'P021', rec: { name: slip(p[20].name), age: p[20].age, sex: p[20].sex, phone: '+91 55500 40721', city: p[20].city } }] });
}
const slip = n => n.replace(/([a-z])\1?([a-z]+)$/, (m, a, b) => a + a + b);

// How old is each source right now?
function state(store, id) {
  const s = store.sources[id], d = SOURCES[id], every = id === 'his' ? WAYS[s.way].every : d.every; if (!s.on) return { on: false, text: 'Not connected', tone: 'soft', every };
  const at = s.down || s.at || ago(id === 'his' || id === 'lab' ? every ? Math.min((Date.now() / 6e4) % every, every) : 0 : 0), mins = Math.round((Date.now() - new Date(at)) / 6e4), late = mins > (every || 5) * 1.5;
  return { on: true, at, mins, every, down: !!s.down, late: !!s.down || late, tone: s.down ? 'fail' : late ? 'review' : 'pass', text: s.down ? `Not answering for ${span(mins)}` : late ? `${span(mins)} old, a new one is due` : mins < 1 ? 'Up to date' : `${span(mins)} old` };
}
const span = m => m < 60 ? `${Math.max(1, m)} min` : m < 2880 ? `${Math.round(m / 60)} hours` : `${Math.round(m / 1440)} days`;
const from = (store, col) => Object.keys(SOURCES).filter(id => store.sources[id].on && SOURCES[id].cols.includes(col) && !(id === 'abha' && !store.sources.abha.used)).map(id => ({ id, name: SOURCES[id].name, ...state(store, id) }));

/* ---------- matching a person ---------- */
const letters = s => String(s || '').toLowerCase().replace(/^(mr|mrs|ms|smt|shri|dr)\.?\s+/, '').replace(/[^a-z\s]/g, ' ').trim().split(/\s+/).sort().join(' ');
const digits = s => String(s || '').replace(/\D/g, '').slice(-10);
function alike(a, b) { a = letters(a); b = letters(b); if (!a || !b) return 0; const d = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { let p = d[0]; d[0] = i; for (let j = 1; j <= b.length; j++) { const t = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, p + (a[i - 1] !== b[j - 1])); p = t; } } return 1 - d[b.length] / Math.max(a.length, b.length); }
function match(store, r) {
  let maybe = null;
  for (const p of store.core.patients) {
    const phone = digits(r.phone).length === 10 && digits(r.phone) === digits(p.phone), n = alike(r.name, p.name), age = !r.age || !p.age ? null : Math.abs(r.age - p.age) <= 1, sex = !r.sex || !p.sex || r.sex === p.sex;
    if (phone && n === 1 && age && sex) return { kind: 'same', withId: p.id, why: 'Name, phone and age all agree.' };
    if (phone) maybe = { kind: 'maybe', withId: p.id, why: n > .8 ? 'Same phone and nearly the same name, but not all details agree.' : 'Same phone number, different name. Families often share a phone.' };
    else if (!maybe && n >= .86 && age && sex) maybe = { kind: 'maybe', withId: p.id, why: digits(r.phone) ? (n === 1 ? 'Same name and age, but a different phone number.' : 'Nearly the same name and the same age, but a different phone number.') : 'Same name and age, and no phone number to confirm it.' };
  }
  return maybe || { kind: 'new' };
}
const nextId = store => 'P' + String(Math.max(...store.core.patients.map(p => +p.id.slice(1) || 0)) + 1).padStart(3, '0');
function addPatient(store, r, src, batch) {
  const doc = store.core.staff.find(s => s.id === r.doctorId), p = { id: nextId(store), name: r.name, age: r.age || '', sex: r.sex || '', phone: r.phone || '', city: r.city || '', language: '', department: doc?.department || r.department || 'General medicine', condition: r.condition || '', allergies: 'None recorded', payer: r.payer || 'Self-pay', status: 'Outpatient', ward: '', bedId: '', doctorId: r.doctorId || '', admittedOn: '', expectedDischarge: '', consentMessages: false, consentMarketing: false, _src: src, _at: new Date().toISOString(), _batch: batch || '' };
  store.core.patients.push(p); return p;
}
function addVisit(store, p, v, src, batch) { if (!v?.date) return; store.core.appointments.push({ id: 'X' + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36), patientId: p.id, doctorId: v.doctorId || p.doctorId || '', department: p.department, date: v.date, time: v.time || '10:00', type: 'New visit', status: 'Booked', source: src === 'convertai' ? 'WhatsApp' : 'Walk-in', waitMinutes: 0, _src: src, _at: new Date().toISOString(), _batch: batch || '' }); }
function settle(store, id, same) {
  const i = store.pending.findIndex(x => x.id === id); if (i < 0) return null; const [m] = store.pending.splice(i, 1);
  const p = same ? store.core.patients.find(x => x.id === m.withId) : addPatient(store, m.rec, m.src, m.batch); if (p) addVisit(store, p, m.visit, m.src, m.batch); return p;
}
// Everything that arrives goes through here, whichever door it uses
function arrive(store, src, rec, visit, batch) {
  const m = match(store, rec);
  if (m.kind === 'maybe') { store.pending.unshift({ id: 'm' + Date.now().toString(36) + store.pending.length, src, at: new Date().toISOString(), why: m.why, withId: m.withId, rec, visit, batch }); return { ...m, text: `${rec.name} may already be on record. You decide.` }; }
  const p = m.kind === 'same' ? store.core.patients.find(x => x.id === m.withId) : addPatient(store, rec, src, batch); addVisit(store, p, visit, src, batch); return { ...m, p };
}

/* ---------- try-it events, one for each source ---------- */
const NEW = [['Harpreet Gill', 47, 'F', 0], ['Thomas Varghese', 66, 'M', 4], ['Ayesha Siddiqui', 33, 'F', 1], ['Balaji Raman', 58, 'M', 0], ['Kamala Hegde', 71, 'F', 3], ['Devendra Rathod', 39, 'M', 2]].map(x => [...x.slice(0, 3), Tulu.town(x[3])]);
const person = store => { const i = store.n++, [name, age, sex, city] = NEW[i % NEW.length]; return { name, age: age + Math.floor(i / NEW.length), sex, city, phone: '+91 55500 ' + (70000 + i * 13) }; };
const EVENTS = {
  his: ['Admit a test patient', store => { const bed = store.core.beds.find(b => b.status === 'Free'); if (!bed) return { text: 'No bed is free. Finish a cleaning job in Bed ready first.' }; const dep = { 'Ward 1': 'General medicine', 'Ward 2': 'Paediatrics', 'Ward 3': 'Orthopaedics', 'Ward 4': 'Maternity' }[bed.ward], r = person(store), p = addPatient(store, { ...r, department: dep, doctorId: store.core.staff.find(s => s.role === 'doctor' && s.department === dep)?.id }, 'his'); Object.assign(p, { status: 'Inpatient', ward: bed.ward, bedId: bed.id, admittedOn: day(0), expectedDischarge: day(3) }); Object.assign(bed, { status: 'Occupied', patientId: p.id, since: stamp() }); return { text: `${p.name} was admitted to bed ${bed.id} in ${bed.ward}. Now in every tool that shows beds.` }; }],
  convertai: ['Book a test visit', store => { const k = store.n % 2, known = store.core.patients[(store.n * 7) % 12 + 12], r = k ? person(store) : { name: known.name, age: known.age, sex: known.sex, phone: known.phone, city: known.city }; if (!k) store.n++; const a = arrive(store, 'convertai', r, { date: day(1), time: '09:45', doctorId: known.doctorId }); return { text: a.text || `${a.p.name} booked for tomorrow on WhatsApp. ${a.kind === 'same' ? 'Tulu linked it to the record on file.' : 'Tulu made a new record.'}` }; }],
  abha: ['Scan as a test patient', store => { const k = store.n % 2, known = store.core.patients[(store.n * 5) % 20 + 20], r = k ? { ...person(store), phone: '', city: '' } : { name: known.name, age: known.age, sex: known.sex }; if (!k) store.n++; store.sources.abha.used = true; const a = arrive(store, 'abha', r); return { text: a.text || `${a.p.name} is registered from the scan. No typing.` }; }],
  billing: ['Use today’s sample file', store => { let paid = 0; store.core.bills.forEach((b, i) => { if (b.status !== 'Paid' && i % 4 === 0) { b.status = 'Paid'; paid++; } b._at = new Date().toISOString(); }); store.sources.billing.at = new Date().toISOString(); return { text: paid ? `Bills are up to date. ${paid} changed to paid.` : 'Bills are up to date. Nothing had changed.' }; }]
};

/* ---------- file import ---------- */
const TARGETS = { skip: ['Do not bring in'], name: ['Patient name', 'identity'], phone: ['Phone number', 'identity'], agesex: ['Age and sex together'], age: ['Age'], sex: ['Sex'], city: ['Town or city'], doctor: ['Doctor'], visit: ['Next visit date'], payer: ['Who pays'], condition: ['Health condition', 'clinical'] };
const GUESS = [['skip', /aadha+r|pan\b|passport|address|email|father|husband|guardian|remark|note|comment/i], ['agesex', /age.*(sex|gender)|(sex|gender).*age/i], ['phone', /mob|phone|contact|cell|whats/i], ['doctor', /doc|dr\b|cons|physician/i], ['visit', /next|follow|appoint|appt|visit/i], ['payer', /pay|tpa|insur|scheme|category/i], ['age', /\bage\b/i], ['sex', /sex|gender|m\/f/i], ['city', /town|city|place|village|district/i], ['condition', /diagnos|condition|complaint|disease/i], ['name', /name|patient/i]];
const guess = h => GUESS.find(([, re]) => re.test(h))?.[0] ?? 'skip';
const WHYSKIP = h => /aadha+r|pan\b|passport/i.test(h) ? 'Government ID. Tulu leaves it out unless the hospital has a reason to keep it.' : /remark|note|comment/i.test(h) ? 'Free text can hide health details, so it stays out.' : '';
function sampleFile(store) {
  const p = store.core.patients, d = store.core.staff.filter(s => s.role === 'doctor'), dmy = n => day(n).split('-').reverse().join('/'), up = n => n.split(' ').reverse().join(', ').toUpperCase(), ph = x => digits(x), row = (n, a, s, t, c, doc, v, pay, note, i) => ['SN/' + (4410 + i), n, `${a}/${s}`, t, c, doc, v, pay, note, 'XXXX XXXX ' + (1200 + i * 37)];
  const a = p[1], b = p[24], c = p[33], e = p[40], f = p[17], out = [];
  const add = (...x) => out.push(row(...x, out.length));
  add(up(a.name), a.age, a.sex, ph(a.phone), a.city, 'Dr K Rao', dmy(4), 'TPA', 'knee f/u');
  add(b.name, b.age, b.sex, ph(b.phone), b.city, d[1].name, dmy(2), 'Cash', '');
  add('Meghna Kulkarni', 29, 'F', '5550081001', Tulu.town(0), d[2].name, dmy(1), 'Cash', '');
  add('Smt. Radhabai ' + c.name.split(' ').pop(), 68, 'F', ph(c.phone), c.city, d[1].name, dmy(3), 'PMJAY', 'comes with son');
  add('Jatin Solanki', 44, 'M', '55500 81003', Tulu.town(3), 'Dr Sana Qureshi', dmy(5), 'TPA', '');
  add(slip(e.name), e.age, e.sex, '5550081044', e.city, d[4].name, dmy(6), 'Cash', '');
  add('Irfan Pathan', 52, 'M', '555008', Tulu.town(0), d[1].name, dmy(2), 'Cash', 'mobile cut off');
  add('Usha Kale', 63, 'F', '5550081006', Tulu.town(0), 'Dr Bhatt (visiting)', dmy(3), 'TPA', '');
  add('', 37, 'M', '5550081007', Tulu.town(4), d[0].name, dmy(3), 'Cash', '');
  add('Nitin Wagh', 35, 'M', '5550081008', Tulu.town(2), d[4].name, '31/02/2027', 'Cash', '');
  add(f.name, f.age, f.sex, '5550081099', f.city, d[0].name, dmy(5), 'Cash', '');
  add('Shabnam Ansari', 41, 'F', '5550081010', Tulu.town(1), d[3].name, dmy(6), 'TPA', '');
  return { name: 'Branch registrations.csv', heads: ['Regn No', 'Pt Name', 'Age/Sex', 'Mob No.', 'Town', 'Cons. Doctor', 'Next Visit', 'Payer Type', 'Remarks', 'Aadhaar No'], rows: out, own: false };
}
// The headings of the register a team uses today, from CSV or Excel. Read on this device. Rows go nowhere
async function unzip(file, want) {
  const b = new Uint8Array(await file.arrayBuffer()), v = new DataView(b.buffer), out = {}; let e = b.length - 22; while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) throw new Error('That Excel file could not be opened.');
  for (let i = 0, p = v.getUint32(e + 16, true), n = v.getUint16(e + 10, true); i < n; i++) { const how = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true), nl = v.getUint16(p + 28, true), at = v.getUint32(p + 42, true), name = new TextDecoder().decode(b.subarray(p + 46, p + 46 + nl));
    if (want.test(name)) { const s = at + 30 + v.getUint16(at + 26, true) + v.getUint16(at + 28, true), raw = b.slice(s, s + size); out[name] = await new Response(how ? new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw')) : raw).text(); }
    p += 46 + nl + v.getUint16(p + 30, true) + v.getUint16(p + 32, true); }
  return out;
}
async function heads(file) {
  if (file.size > 15e6) throw new Error('That file is over 15 MB. Save just the first few rows and try again.'); let h = [];
  if (/\.xlsx$/i.test(file.name)) {
    const z = await unzip(file, /^xl\/(sharedStrings|worksheets\/sheet\d+)\.xml$/), xml = t => new DOMParser().parseFromString(t ?? '<x/>', 'text/xml'), S = [...xml(z['xl/sharedStrings.xml']).getElementsByTagName('si')].map(x => [...x.getElementsByTagName('t')].map(t => t.textContent).join('')), first = Object.keys(z).filter(k => /sheet\d/.test(k)).sort((a, b) => a.match(/\d+/) - b.match(/\d+/))[0];
    for (const r of [...xml(z[first]).getElementsByTagName('row')].slice(0, 12)) { const c = [...r.getElementsByTagName('c')].map(x => ({ n: !['s', 'inlineStr', 'str'].includes(x.getAttribute('t')), t: x.getAttribute('t') === 's' ? S[x.textContent] : x.textContent })).filter(x => x.t?.trim()); if (c.length < 2) continue; if (c.some(x => x.n)) break; h = c.map(x => x.t); break; }
  } else if (/\.(csv|tsv|txt)$/i.test(file.name)) {
    const line = (await file.slice(0, 6000).text()).replace(/^\ufeff/, '').split(/\r?\n/)[0], sep = [',', '\t', ';', '|'].sort((a, b) => line.split(b).length - line.split(a).length)[0]; h = line.split(sep).map(x => x.replace(/^\s*"|"\s*$/g, ''));
  } else throw new Error('Use an Excel (.xlsx) or CSV file.');
  h = [...new Set(h.map(x => x.replace(/\s+/g, ' ').trim().slice(0, 40)).filter(Boolean))].slice(0, 30);
  if (h.length < 2) throw new Error('No column headings found. Put them in the first row.');
  if (h.some(x => /\d{4,}|@/.test(x))) throw new Error('The first row looks like records, not headings. Nothing was used.');
  return h;
}
// For someone's own file, only the first line is read. The rows shown are made up to fit those columns.
async function ownFile(store, file) {
  if (!/\.(csv|tsv|txt)$/i.test(file.name)) throw new Error('Save the sheet as a CSV file first, then choose it again.');
  const line = (await file.slice(0, 6000).text()).replace(/^\ufeff/, '').split(/\r?\n/)[0], sep = [',', '\t', ';', '|'].sort((a, b) => line.split(b).length - line.split(a).length)[0];
  const heads = (line.match(new RegExp(`("([^"]|"")*"|[^${sep === '|' ? '\\|' : sep}]*)(${sep === '|' ? '\\|' : sep}|$)`, 'g')) || []).map(x => x.replace(new RegExp(`[${sep === '|' ? '\\|' : sep}]$`), '').replace(/^"|"$/g, '').trim()).filter(Boolean).slice(0, 30);
  if (heads.length < 2) throw new Error('Tulu could not find column names on the first line of that file.');
  if (heads.some(h => digits(h).length >= 8)) throw new Error('The first line looks like patient details, not column names. Nothing was read past it.');
  const s = sampleFile(store), at = { name: 1, agesex: 2, phone: 3, city: 4, doctor: 5, visit: 6, payer: 7 }, used = new Set();
  const cols = heads.map(h => { let g = guess(h); if (used.has(g)) g = 'skip'; used.add(g); return g; });
  return { name: 'your file', heads: heads.map(h => h.slice(0, 40)), rows: s.rows.map(r => cols.map(g => g === 'age' ? r[2].split('/')[0] : g === 'sex' ? r[2].split('/')[1] : g in at ? r[at[g]] : 'not read')), own: true };
}
const autoMap = f => { const used = new Set(); return f.heads.map(h => { const g = guess(h); if (g === 'skip' || used.has(g)) return 'skip'; used.add(g); return g; }); };
const title = n => (n.includes(',') ? n.split(',').reverse().join(' ') : n).replace(/^\s*(smt|shri|mr|mrs|ms)\.?\s+/i, '').trim().toLowerCase().replace(/\b[a-z]/g, c => c.toUpperCase());
function readRow(store, raw, map) {
  const r = {}, notes = [], v = {}; map.forEach((t, i) => { if (t !== 'skip') v[t] = String(raw[i] ?? '').trim(); });
  r.name = title(v.name || ''); if (v.agesex) { const m = v.agesex.match(/(\d+)\D*([MFmf])/); if (m) { r.age = +m[1]; r.sex = m[2].toUpperCase(); } } if (v.age) r.age = parseInt(v.age) || ''; if (v.sex) r.sex = v.sex[0]?.toUpperCase();
  if (r.age > 115) { r.age = ''; notes.push('The age is not possible, so it was left blank.'); }
  if (v.phone) { const d = digits(v.phone); if (d.length === 10) r.phone = `+91 ${d.slice(0, 5)} ${d.slice(5)}`; else notes.push('The phone number is incomplete, so it was left blank.'); }
  r.city = v.city || ''; r.condition = v.condition || ''; if (v.payer) r.payer = /tpa|insur/i.test(v.payer) ? 'Insurance' : /pmjay|ayushman|scheme|govt/i.test(v.payer) ? 'Government scheme' : 'Self-pay';
  if (v.doctor) { const bare = x => x.replace(/^dr\.?\s*/i, ''), d = store.core.staff.filter(s => s.role === 'doctor').map(s => { const [f, l] = [bare(s.name).split(' ')[0], bare(s.name).split(' ').pop()], q = bare(v.doctor).split(/\s+/); return [s, alike(bare(s.name), bare(v.doctor)) === 1 ? 1 : q.at(-1)?.toLowerCase() === l.toLowerCase() && q[0]?.[0]?.toLowerCase() === f[0].toLowerCase() && q[0].length <= 2 ? .9 : 0]; }).sort((x, y) => y[1] - x[1])[0]; if (d?.[1] >= .9) { r.doctorId = d[0].id; if (d[1] < 1) notes.push(`Read “${v.doctor}” as ${d[0].name}.`); } else notes.push(`${v.doctor} is not on the staff list, so no doctor was set.`); }
  let visit = null; if (v.visit) { const m = v.visit.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})$/), t = m && new Date(+m[3], m[2] - 1, +m[1]); if (t && t.getDate() === +m[1] && t.getMonth() === m[2] - 1) visit = { date: `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`, time: '10:00', doctorId: r.doctorId }; else notes.push(`${v.visit} is not a real date, so no visit was made.`); }
  return { r, visit, notes, drop: r.name ? '' : 'No patient name, so this row stays out.' };
}
const readFile = (store, f, map) => f.rows.map((raw, i) => { const x = readRow(store, raw, map); return { ...x, i, m: x.drop ? null : match(store, x.r) }; });
function commit(store, f, rows, choice) {
  const id = 'i' + Date.now().toString(36), n = { added: 0, linked: 0, asked: 0, out: 0, visits: 0 };
  for (const x of rows) { if (x.drop) { n.out++; continue; } const c = x.m.kind === 'maybe' ? choice[x.i] || 'later' : x.m.kind;
    if (c === 'later') { store.pending.unshift({ id: id + x.i, src: 'file', at: new Date().toISOString(), why: x.m.why, withId: x.m.withId, rec: x.r, visit: x.visit, batch: id }); n.asked++; continue; }
    const p = c === 'same' ? store.core.patients.find(q => q.id === x.m.withId) : addPatient(store, x.r, 'file', id); c === 'same' ? n.linked++ : n.added++; if (x.visit) { addVisit(store, p, x.visit, 'file', id); n.visits++; } }
  const rec = { id, name: f.name, at: new Date().toISOString(), ...n }; store.imports.unshift(rec); return rec;
}
function undoImport(store, id) { store.core.patients = store.core.patients.filter(p => p._batch !== id); store.core.appointments = store.core.appointments.filter(a => a._batch !== id); store.pending = store.pending.filter(p => p.batch !== id); store.imports = store.imports.filter(i => i.id !== id); }

// Before an in-app assistant sees anything, patient names and numbers are swapped for stand-ins and swapped back after
function hideNames(store, text) {
  const back = []; for (const p of store.core.patients) for (const x of [p.name, p.phone]) if (x && text.includes(x)) { const t = `[Patient ${p.id}${x === p.phone ? ' phone' : ''}]`; text = text.split(x).join(t); back.push([t, x]); }
  return { text, restore: t => back.reduce((s, [k, v]) => s.split(k).join(v), t) };
}
Tulu.data = { heads, SOURCES, WAYS, TARGETS, EVENTS, WHYSKIP, prepare, state, from, match, settle, sampleFile, ownFile, autoMap, readFile, commit, undoImport, hideNames, span };
}
