// The healthcare layer under every app: made-up hospital records, roles, hospital policy and the gate.
// Generated apps never touch this data directly. They ask the gate, and the gate decides.
{
const pad = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const day = n => { const d = new Date(); d.setDate(d.getDate() + n); return iso(d); };
const stamp = (d = new Date()) => `${iso(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`;

const ROLES = {
  patient:   { label: 'Patient', plural: 'Patients', who: 'Ramesh Iyer', id: 'P001', patientId: 'P001' },
  doctor:    { label: 'Doctor', plural: 'Doctors', who: 'Dr Kavita Rao', id: 'S01', department: 'Orthopaedics' },
  nurse:     { label: 'Nurse', plural: 'Nurses', who: 'Sister Anjali Thomas', id: 'S09', department: 'Orthopaedics', ward: 'Ward 3' },
  frontdesk: { label: 'Front desk', plural: 'Front desk', who: 'Imran Sheikh', id: 'S15', department: 'Front office' },
  billing:   { label: 'Billing', plural: 'Billing team', who: 'Lakshmi Menon', id: 'S18', department: 'Billing' },
  support:   { label: 'Support staff', plural: 'Support staff', who: 'Suresh Pawar', id: 'S20', department: 'Housekeeping' },
  manager:   { label: 'Leadership', plural: 'Hospital leadership', who: 'Nandini Shah', id: 'S24', department: 'Administration' }
};

// sensitivity: identity = says who the patient is, clinical = says something about their health
const SCHEMA = {
  patients: { label: 'Patients', fields: { id: '', name: 'identity', age: '', sex: '', phone: 'identity', city: '', language: '', department: '', condition: 'clinical', allergies: 'clinical', payer: '', status: '', ward: '', bedId: '', doctorId: '', admittedOn: '', expectedDischarge: '', consentMessages: '', consentMarketing: '' },
    note: "status is 'Inpatient', 'Outpatient' or 'Discharged'. Setting an inpatient to 'Discharged' also moves the bed to 'Cleaning' and takes the patient off it; ward, bedId, admittedOn and expectedDischarge are only set for inpatients; payer is 'Self-pay', 'Insurance' or 'Government scheme'" },
  staff: { label: 'Staff', fields: { id: '', name: '', role: '', department: '', ward: '', onShift: '' }, note: "role is one of doctor, nurse, frontdesk, billing, support, manager; onShift is true or false" },
  departments: { label: 'Departments', fields: { id: '', name: '', floor: '' } },
  beds: { label: 'Beds', fields: { id: '', ward: '', type: '', status: '', since: '', patientId: '' }, note: "status is 'Occupied', 'Free', 'Cleaning' or 'Repair'; since is a date and time" },
  appointments: { label: 'Appointments', fields: { id: '', patientId: '', doctorId: '', department: '', date: '', time: '', type: '', status: '', source: '', waitMinutes: '' }, note: "status is 'Booked', 'Completed', 'No-show' or 'Cancelled'; source is 'WhatsApp', 'Website', 'Phone' or 'Walk-in'; covers the last 28 days and the next 7" },
  bills: { label: 'Bills', fields: { id: '', patientId: '', department: '', date: '', amount: '', payer: '', status: '' }, note: "amount in rupees; status is 'Paid', 'Pending' or 'With insurer'" },
  lab_results: { label: 'Lab results', fields: { id: '', patientId: '', test: 'clinical', value: 'clinical', unit: '', range: 'clinical', date: '', status: '' }, note: "status is 'Ready' or 'In progress'" }
};
const PATIENT_LINKED = ['patients', 'appointments', 'bills', 'lab_results'];

// Hospital policy: the most any app can ever give a role. An app may give less, never more.
const R = ['read'], RCU = ['read', 'create', 'update'];
const open = { staff: { ops: R }, departments: { ops: R } };
const POLICY = {
  patient:   { ...open, patients: { ops: R }, appointments: { ops: RCU }, bills: { ops: R }, lab_results: { ops: R } },
  doctor:    { ...open, patients: { ops: R }, beds: { ops: R }, appointments: { ops: RCU }, lab_results: { ops: R } },
  nurse:     { ...open, bills: { ops: R, hide: ['amount', 'payer'] }, patients: { ops: ['read', 'update'], edit: ['status', 'expectedDischarge'] }, beds: { ops: ['read', 'update'] }, appointments: { ops: R }, lab_results: { ops: R } },
  frontdesk: { ...open, bills: { ops: R, hide: ['amount'] }, lab_results: { ops: R }, patients: { ops: ['read', 'update'], edit: ['phone', 'city', 'language', 'payer', 'consentMessages'] }, beds: { ops: R }, appointments: { ops: RCU } },
  billing:   { ...open, lab_results: { ops: R }, patients: { ops: R }, appointments: { ops: R }, bills: { ops: ['read', 'update'] } },
  support:   { ...open, beds: { ops: ['read', 'update'], hide: ['patientId'] } },
  manager:   { ...open, patients: { ops: R }, beds: { ops: R }, appointments: { ops: R }, bills: { ops: R } }
};
const CLEAR = { patient: ['identity', 'clinical'], doctor: ['identity', 'clinical'], nurse: ['identity', 'clinical'], frontdesk: ['identity'], billing: ['identity'], support: [], manager: [] };
const SCOPE = {
  patient: 'their own records only', doctor: 'patients in their department', nurse: 'patients on their ward',
  frontdesk: 'all patients, no clinical details', billing: 'all patients, no clinical details', support: 'no patient details', manager: 'records without names or clinical details'
};
const MAY_MESSAGE = ['doctor', 'nurse', 'frontdesk', 'billing'];

/* ---------- made-up hospital ---------- */
function seedHospital() {
  let s = 20261; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const pick = a => a[Math.floor(rnd() * a.length)], int = (a, b) => a + Math.floor(rnd() * (b - a + 1));
  const F = ['Asha', 'Priya', 'Sunita', 'Fatima', 'Meena', 'Divya', 'Rekha', 'Shalini', 'Zoya', 'Geeta', 'Leela', 'Nisha'];
  const M = ['Arjun', 'Vikram', 'Salim', 'Rohit', 'Joseph', 'Karthik', 'Manoj', 'Deepak', 'Harish', 'Naveen', 'Farhan', 'Gopal'];
  const L = ['Sharma', 'Nair', 'Khan', 'Reddy', 'Das', 'Patel', 'Kulkarni', 'Fernandes', 'Gupta', 'Bose', 'Pillai', 'Joshi', 'Verma'];
  const DEP = { Orthopaedics: ['Knee replacement', 'Hip fracture', 'Shoulder repair', 'Back pain'], Cardiology: ['High blood pressure', 'Chest pain', 'Heart failure'], Oncology: ['Breast cancer', 'Lymphoma', 'Follow-up after chemo'], Maternity: ['Pregnancy, third trimester', 'After delivery'], 'General medicine': ['Diabetes', 'Fever', 'Asthma'], Paediatrics: ['Asthma', 'Fever', 'Vaccination'] };
  const deps = Object.keys(DEP);
  const departments = deps.map((name, i) => ({ id: 'DP' + (i + 1), name, floor: i % 4 + 1 }));
  const docs = ['Dr Kavita Rao', 'Dr Arvind Mehta', 'Dr Sana Qureshi', 'Dr Joseph Mathew', 'Dr Neha Kapoor', 'Dr Vivek Rao', 'Dr Ritu Bansal', 'Dr Anil Desai'];
  const staff = docs.map((name, i) => ({ id: 'S' + pad(i + 1), name, role: 'doctor', department: deps[i % 6], ward: '', onShift: i % 4 !== 3 }));
  ['Anjali Thomas', 'Mary Lobo', 'Pooja Yadav', 'Rukhsana Ali', 'Jency Paul', 'Kiran Bala'].forEach((n, i) => staff.push({ id: 'S' + pad(i + 9), name: 'Sister ' + n, role: 'nurse', department: deps[i], ward: ['Ward 3', 'Ward 1', 'Ward 2', 'Ward 4', 'Ward 1', 'Ward 2'][i], onShift: i !== 4 }));
  [['Imran Sheikh', 'frontdesk', 'Front office'], ['Tara Joshi', 'frontdesk', 'Front office'], ['Paul Dsouza', 'frontdesk', 'Front office'], ['Lakshmi Menon', 'billing', 'Billing'], ['Ajay Rana', 'billing', 'Billing'], ['Suresh Pawar', 'support', 'Housekeeping'], ['Baby Kumari', 'support', 'Housekeeping'], ['Mohan Lal', 'support', 'Porters'], ['Ravi Teja', 'support', 'Maintenance'], ['Nandini Shah', 'manager', 'Administration']]
    .forEach(([name, role, department], i) => staff.push({ id: 'S' + (i + 15), name, role, department, ward: '', onShift: i % 5 !== 2 }));
  const WARD = { Orthopaedics: 'Ward 3', Cardiology: 'Ward 1', Oncology: 'Ward 2', Maternity: 'Ward 4', 'General medicine': 'Ward 1', Paediatrics: 'Ward 2' };
  const beds = [];
  for (let w = 1; w <= 4; w++) for (let b = 1; b <= 12; b++) beds.push({ id: `${w}${pad(b)}`, ward: 'Ward ' + w, type: b > 9 ? 'Private' : b > 7 ? 'High dependency' : 'General', status: 'Free', since: stamp(new Date(Date.now() - int(20, 400) * 6e4)), patientId: '' });
  beds.forEach(b => { if (b.id === '312' || b.id === '410') b.status = 'Cleaning'; });
  const patients = [];
  for (let i = 1; i <= 64; i++) {
    const own = i <= 12, dep = own ? 'Orthopaedics' : pick(deps), sex = i === 1 ? 'M' : rnd() < .52 ? 'F' : 'M', inp = own ? ![6, 8, 10, 12].includes(i) : rnd() < .42;
    const p = { id: 'P' + String(i).padStart(3, '0'), name: i === 1 ? 'Ramesh Iyer' : `${pick(sex === 'F' ? F : M)} ${pick(L)}`, age: i === 1 ? 61 : dep === 'Paediatrics' ? int(1, 14) : dep === 'Maternity' ? int(22, 38) : int(28, 82), sex: dep === 'Maternity' ? 'F' : sex, phone: '+91 55500 ' + String(10000 + i * 137), city: pick([0, 1, 2, 3, 4].map(Tulu.town)), language: i === 1 ? 'English' : pick(Tulu.brand.languages ?? ['Hindi', 'Marathi', 'English', 'Tamil']), department: dep, condition: i === 1 ? 'Knee replacement' : pick(DEP[dep]), allergies: rnd() < .22 ? pick(['Penicillin', 'Sulfa drugs', 'Latex']) : 'None recorded', payer: pick(['Self-pay', 'Insurance', 'Insurance', 'Government scheme']), status: 'Outpatient', ward: '', bedId: '', doctorId: own ? 'S01' : pick(staff.filter(d => d.role === 'doctor' && d.department === dep)).id, admittedOn: '', expectedDischarge: '', consentMessages: i === 1 || (i !== 3 && rnd() < .85), consentMarketing: rnd() < .4 };
    if (p.sex === 'F' && dep === 'Maternity') p.name = `${pick(F)} ${pick(L)}`;
    const bed = inp && beds.find(b => b.ward === WARD[dep] && b.status === 'Free');
    if (bed) { bed.status = 'Occupied'; bed.patientId = p.id; const a = int(1, 6); Object.assign(p, { status: 'Inpatient', ward: bed.ward, bedId: bed.id, admittedOn: day(-a), expectedDischarge: day(int(0, 4)) }); bed.since = day(-a) + 'T10:30'; }
    patients.push(p);
  }
  beds.filter(b => b.status === 'Free').forEach((b, i) => { if (i % 3 === 0) b.status = 'Cleaning'; else if (i % 7 === 1) b.status = 'Repair'; });
  const appointments = []; let n = 1;
  for (let d = -28; d <= 7; d++) {
    if (new Date(Date.now() + d * 864e5).getDay() === 0) continue;
    for (let k = 0, m = int(9, 15); k < m; k++) {
      const p = pick(patients), src = pick(['WhatsApp', 'WhatsApp', 'Website', 'Phone', 'Walk-in']), r = rnd(), done = d < 0;
      appointments.push({ id: 'A' + String(n++).padStart(4, '0'), patientId: p.id, doctorId: p.doctorId, department: p.department, date: day(d), time: `${pad(int(9, 16))}:${pick(['00', '15', '30', '45'])}`, type: pick(['New visit', 'Follow-up', 'Follow-up', 'Test review']), status: !done ? 'Booked' : r < (src === 'Phone' ? .24 : .12) ? 'No-show' : r < .2 ? 'Cancelled' : 'Completed', source: src, waitMinutes: done ? int(5, 30) + (p.department === 'Cardiology' ? int(10, 35) : 0) : 0 });
    }
  }
  appointments.push({ id: 'A' + String(n++).padStart(4, '0'), patientId: 'P001', doctorId: 'S01', department: 'Orthopaedics', date: day(3), time: '10:30', type: 'Follow-up', status: 'Booked', source: 'WhatsApp', waitMinutes: 0 });
  const bills = []; for (let i = 1; i <= 110; i++) { const p = i === 1 ? patients[0] : pick(patients); bills.push({ id: 'B' + String(i).padStart(4, '0'), patientId: p.id, department: p.department, date: day(-int(0, 27)), amount: int(8, 900) * 100, payer: p.payer, status: p.payer === 'Self-pay' ? pick(['Paid', 'Paid', 'Pending']) : pick(['Paid', 'With insurer', 'With insurer']) }); }
  const T = [['Haemoglobin', 'g/dL', '12–16', () => (int(90, 160) / 10).toFixed(1)], ['Creatinine', 'mg/dL', '0.6–1.3', () => (int(5, 21) / 10).toFixed(1)], ['Fasting glucose', 'mg/dL', '70–100', () => String(int(72, 190))], ['CRP', 'mg/L', 'below 5', () => String(int(1, 48))]];
  const lab_results = []; for (let i = 1; i <= 90; i++) { const t = pick(T), p = i < 5 ? patients[0] : pick(patients), st = rnd() < .85 ? 'Ready' : 'In progress'; lab_results.push({ id: 'L' + String(i).padStart(4, '0'), patientId: p.id, test: t[0], value: st === 'Ready' ? t[3]() : '', unit: t[1], range: t[2], date: day(-int(0, 14)), status: st }); }
  return { core: { patients, staff, departments, beds, appointments, bills, lab_results }, apps: {}, messages: [], made: day(0) };
}

/* ---------- manifest: what an app is allowed to do ---------- */
const OPS = ['read', 'create', 'update', 'delete'];
const word = (x, n = 200) => String(x ?? '').slice(0, n);
const list = x => Array.isArray(x) ? x : [];
function cleanManifest(m, trimmed = []) {
  m = m && typeof m === 'object' ? m : {};
  const out = { name: word(m.name, 60) || 'Untitled app', tagline: word(m.tagline, 140), kind: ['patient', 'dashboard', 'assistant', 'ward', 'desk'].includes(m.kind) ? m.kind : 'desk', device: m.device === 'phone' ? 'phone' : 'desktop', purpose: word(m.purpose, 500), screens: list(m.screens).slice(0, 8).map(s => ({ name: word(s?.name ?? s, 60), what: word(s?.what, 240) })), rules: list(m.rules).slice(0, 10).map(r => word(r, 260)), notIncluded: list(m.notIncluded).slice(0, 6).map(r => word(r, 260)), jobs: [], outcome: null, next: list(m.next).slice(0, 4).map(r => word(r, 110)).filter(Boolean), assistant: m.assistant ? word(m.assistant, 700) : '', messages: ['care', 'marketing'].includes(m.messages) ? m.messages : '', collections: [], grants: {}, hide: {} };
  for (const c of list(m.collections).slice(0, 8)) {
    const name = word(c?.name, 40); if (!/^[a-z][a-z0-9_]*$/i.test(name) || SCHEMA[name] || ['messages', 'constructor', 'prototype'].includes(name)) continue;
    const fields = {};
    for (const f of list(c.fields).slice(0, 24)) {
      const fn = word(f?.name ?? f, 40); if (!/^[a-z][a-zA-Z0-9_]*$/.test(fn) || fn === 'constructor') continue;
      let s = ['identity', 'clinical'].includes(f?.sensitivity) ? f.sensitivity : '';
      // Field names that sound like identity or health are treated as such, whatever the AI said
      if (!s && /patient_?name|phone|mobile|address|email|aadhaar|abha/i.test(fn)) s = 'identity';
      if (!s && /symptom|diagnos|condition|allerg|medicat|medicine|pain|vitals|temperature|bloodpressure|mood/i.test(fn)) s = 'clinical';
      fields[fn] = s;
    }
    out.collections.push({ name, label: word(c.label, 60) || name, fields, shared: !!c.shared && !('patientId' in fields), byWard: !!c.byWard && 'ward' in fields });
  }
  for (const role of Object.keys(ROLES)) {
    const g = m.grants?.[role]; if (!g || typeof g !== 'object') continue;
    const r = {};
    for (const [col, ops] of Object.entries(g)) {
      const mine = out.collections.find(c => c.name === col); if (!mine && !SCHEMA[col]) continue;
      const most = mine ? OPS : POLICY[role][col]?.ops ?? [];
      const ask = list(ops).filter(o => OPS.includes(o)), ok = ask.filter(o => most.includes(o));
      if (ok.length) r[col] = ok;
      if (ok.length < ask.length) trimmed.push(`${ROLES[role].label}: ${ask.filter(o => !ok.includes(o)).map(o => OPWORD[o]).join(', ')} ${labelOf(out, col).toLowerCase()}`);
    }
    out.grants[role] = r;
    // Single fields this tool keeps from a role, on top of what the hospital already hides
    for (const [col, fs] of Object.entries(m.hide?.[role] ?? {})) { const f = fieldsOf(out, col), x = f && list(fs).filter(k => typeof k === 'string' && Object.hasOwn(f, k)); if (x?.length) (out.hide[role] ??= {})[col] = [...new Set(x)]; }
  }
  // What each person must be able to do, with the access it takes. Checked before an app can go live.
  for (const j of list(m.jobs).slice(0, 10)) if (ROLES[j?.role]) out.jobs.push({ role: j.role, does: word(j.does, 140), needs: list(j.needs).slice(0, 6).map(n => String(n).trim().split(/\s+/)).filter(([o, c]) => OPS.includes(o) && c).map(([o, c]) => [o, word(c, 40)]).map(x => x.join(' ')) });
  const o = m.outcome, f = o && (SCHEMA[o.collection]?.fields ?? out.collections.find(c => c.name === o.collection)?.fields), has = k => k in f || k === 'createdAt', timed = ['minutes', 'hours'].includes(o?.how);
  if (f && (timed ? has(o.from) && has(o.to) : ['share', 'count'].includes(o.how) && has(o.field))) out.outcome = { label: word(o.label, 90), how: o.how, collection: o.collection, from: word(o.from, 40), to: word(o.to, 40), field: word(o.field, 40), equals: list(o.equals).slice(0, 6).map(x => word(x, 60)), within: o.within && has(o.within.field) ? { field: word(o.within.field, 40), equals: list(o.within.equals).slice(0, 6).map(x => word(x, 60)) } : null, goal: +o.goal || 0, better: o.better === 'down' ? 'down' : 'up' };
  return out;
}
const unmet = m => (m.jobs ?? []).flatMap(j => j.needs.filter(n => { const [o, c] = n.split(' '); return !m.grants[j.role]?.[c]?.includes(o); }).map(n => ({ ...j, n })));
// The result an app is judged by, worked out from its own records
function measure(store, app) {
  const o = app.manifest.outcome; if (!o) return null; let r = (SCHEMA[o.collection] ? store.core[o.collection] : store.apps[app.id]?.[o.collection]) ?? []; const is = (x, k, e) => !e.length || e.includes('*') ? x[k] !== '' && x[k] != null && x[k] !== false : e.includes(String(x[k]));
  if (o.within) r = r.filter(x => is(x, o.within.field, o.within.equals));
  if (o.how === 'minutes' || o.how === 'hours') { const v = r.filter(x => x[o.from] && x[o.to]).map(x => (new Date(x[o.to]) - new Date(x[o.from])) / 6e4).filter(x => x >= 0); const avg = v.reduce((a, b) => a + b, 0) / v.length / (o.how === 'hours' ? 60 : 1); return { value: v.length ? Math.round(avg) : null, unit: o.how === 'hours' ? ' h' : ' min', n: v.length }; }
  const hit = r.filter(x => is(x, o.field, o.equals)).length; return o.how === 'share' ? { value: r.length ? Math.round(hit / r.length * 100) : null, unit: '%', n: r.length } : { value: hit, unit: '', n: r.length };
}
const OPWORD = { read: 'see', create: 'add', update: 'change', delete: 'remove' };
const labelOf = (m, col) => SCHEMA[col]?.label ?? m.collections.find(c => c.name === col)?.label ?? col;
const appCol = (m, col) => m.collections.find(c => c.name === col);
const fieldsOf = (m, col) => Object.hasOwn(SCHEMA, col) ? SCHEMA[col].fields : appCol(m, col)?.fields;
const PLAIN = { patientId: 'Patient', doctorId: 'Doctor', bedId: 'Bed', admittedOn: 'Admitted on', expectedDischarge: 'Due to leave', consentMessages: 'Agreed to messages', consentMarketing: 'Agreed to promotions', payer: 'Who pays', condition: 'Health condition', city: 'Town', since: 'Since', source: 'Booked through', waitMinutes: 'Waiting time', value: 'Result', range: 'Normal range', onShift: 'On shift', askedAt: 'Asked at', startedAt: 'Started at', doneAt: 'Finished at', takenBy: 'Taken by', askedBy: 'Asked by' };
const fieldName = k => PLAIN[k] ?? k.replace(/_/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase().replace(/^./, x => x.toUpperCase());
// Why a role cannot see one field: the hospital's rule, this tool's rule, or '' when it can
const hiddenWhy = (m, role, col, k) => { const s = fieldsOf(m, col)?.[k]; return s && !CLEAR[role].includes(s) || POLICY[role][col]?.hide?.includes(k) ? 'hospital' : m.hide?.[role]?.[col]?.includes(k) ? 'tool' : ''; };
// Everyone who could open a tool: the made-up patient, then staff. A new person has no role, so no access
const people = store => [{ id: 'P001', name: ROLES.patient.who, role: 'patient', department: '', ward: '' }, ...store.core.staff];

/* ---------- the gate ---------- */
class Gate {
  constructor({ store, app, role, person, log }) { this.store = store; this.app = app; this.m = app.manifest; this.role = role; this.me = person && role !== 'patient' ? { ...ROLES[role], who: person.name, id: person.id, department: person.department, ward: person.ward } : ROLES[role]; this.log = log || (() => {}); }
  note(action, what, ok, why = '', n = null, rec = '') { this.log({ at: new Date().toISOString(), app: this.app.id, appName: this.m.name, who: this.me.who, role: this.role, action, what, ok, why, n, rec }); }
  // Lets the page pass a change on to the other screens that show this hospital
  told(col, row, gone = false) { Tulu.onWrite?.(this.store, this.app.id, col, row, gone); }
  rows(col) { return SCHEMA[col] ? this.store.core[col] : ((this.store.apps[this.app.id] ??= {})[col] ??= []); }
  why(op, col) {
    if (!this.m.grants[this.role]) return `${this.me.label} is not a user of this app`;
    if (SCHEMA[col]) { if (!POLICY[this.role][col]?.ops.includes(op)) return 'Hospital policy does not allow it for this role'; }
    else if (!appCol(this.m, col)) return 'This app has no such records';
    if (!this.m.grants[this.role][col]?.includes(op)) return 'This app does not give this role that access';
    return '';
  }
  mine() {
    const { role, me } = this;
    if (role === 'patient') return new Set([me.patientId]);
    if (role === 'doctor') return new Set(this.store.core.patients.filter(p => p.department === me.department).map(p => p.id));
    if (role === 'nurse') return new Set(this.store.core.patients.filter(p => p.ward === me.ward).map(p => p.id));
    return null;
  }
  inScope(col, row, mine = this.mine()) {
    if (!mine) return true;
    const c = appCol(this.m, col), pid = col === 'patients' ? row.id : row.patientId;
    if (c?.byWard && this.role === 'nurse') return row.ward === this.me.ward;
    if (PATIENT_LINKED.includes(col)) return mine.has(pid);
    if (c && 'patientId' in c.fields && (pid || this.role === 'patient')) return mine.has(pid);
    if (c && this.role === 'patient') return c.shared || row.createdBy === this.me.id;
    return true;
  }
  view(col, row) {
    const f = fieldsOf(this.m, col);
    const out = { id: row.id };
    for (const k in f) if (!hiddenWhy(this.m, this.role, col, k)) out[k] = row[k] ?? '';
    if (!SCHEMA[col]) { out.createdAt = row.createdAt ?? ''; out.createdBy = row.createdBy ?? ''; }
    return structuredClone(out);
  }
  list(col, q = {}) {
    const why = this.why('read', col); if (why) { this.note('see', col, false, why); return []; }
    const mine = this.mine(), w = q?.where ?? {};
    let r = this.rows(col).filter(x => this.inScope(col, x, mine)).map(x => this.view(col, x)).filter(x => Object.entries(w).every(([k, v]) => Array.isArray(v) ? v.includes(x[k]) : x[k] === v));
    if (q?.sort) { const d = String(q.sort).startsWith('-') ? -1 : 1, k = String(q.sort).replace(/^-/, ''); r.sort((a, b) => (a[k] > b[k] ? 1 : a[k] < b[k] ? -1 : 0) * d); }
    if (q?.limit) r = r.slice(0, +q.limit || 0);
    this.note('see', col, true, '', r.length); return r;
  }
  get(col, id) {
    const why = this.why('read', col), row = this.rows(col)?.find(x => x.id === id);
    if (why || (row && !this.inScope(col, row))) { this.note('see', col, false, why || 'Outside the records this person may see'); return null; }
    if (row) this.note('see', col, true, '', 1, id);
    return row ? this.view(col, row) : null;
  }
  fit(col, obj, edit) { const f = fieldsOf(this.m, col), out = {}; for (const k in obj ?? {}) if (k !== 'id' && k in f && (!edit || edit.includes(k)) && !hiddenWhy(this.m, this.role, col, k)) out[k] = typeof obj[k] === 'string' ? obj[k].slice(0, 2000) : obj[k]; return out; }
  deny(act, col, why) { this.note(act, col, false, why); throw new Error('Not allowed: ' + why); }
  create(col, obj) {
    const why = this.why('create', col); if (why) this.deny('add', col, why);
    const row = this.fit(col, obj), f = SCHEMA[col]?.fields ?? appCol(this.m, col).fields;
    if (this.role === 'patient' && 'patientId' in f) row.patientId = this.me.patientId; if (this.role === 'nurse' && appCol(this.m, col)?.byWard) row.ward = this.me.ward;
    if (row.patientId && !this.inScope(col, row)) this.deny('add', col, 'That patient is outside this person’s records');
    Object.assign(row, { id: 'N' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36), createdAt: stamp(), createdBy: this.me.id });
    this.rows(col).unshift(row); this.told(col, row); this.note('add', col, true, '', 1, row.id); return this.view(col, row);
  }
  update(col, id, patch) {
    const row = this.rows(col)?.find(x => x.id === id), why = this.why('update', col) || (!row ? 'Record not found' : !this.inScope(col, row) ? 'Outside the records this person may see' : '');
    if (why) this.deny('change', col, why);
    const limit = POLICY[this.role][col]?.edit, p = this.fit(col, patch, limit); if (limit && !Object.keys(p).length) this.deny('change', col, `This role may only change ${limit.join(', ')}`); if ('patientId' in p && !this.inScope(col, { ...row, ...p })) this.deny('change', col, 'That patient is outside this person’s records');
    if (col === 'patients' && p.status === 'Discharged' && row.status === 'Inpatient') { const b = this.store.core.beds.find(b => b.patientId === row.id); if (b) { Object.assign(b, { status: 'Cleaning', patientId: '', since: stamp() }); this.told('beds', b); } Object.assign(p, { ward: row.ward, bedId: '' }); }
    Object.assign(row, p); this.told(col, row); this.note('change', col, true, '', 1, id); return this.view(col, row);
  }
  remove(col, id) {
    const rows = this.rows(col), row = rows?.find(x => x.id === id), why = this.why('delete', col) || (!row ? 'Record not found' : !this.inScope(col, row) ? 'Outside the records this person may see' : '');
    if (why) this.deny('remove', col, why);
    rows.splice(rows.indexOf(row), 1); this.told(col, row, true); this.note('remove', col, true, '', 1, id); return true;
  }
  message(patientId, text, purpose = 'care') {
    const p = this.store.core.patients.find(x => x.id === patientId);
    const why = !this.m.messages ? 'This app was not approved to message patients' : !this.m.grants[this.role] || !MAY_MESSAGE.includes(this.role) ? 'This role may not message patients' : !p || !this.inScope('patients', p) ? 'Outside the patients this person may see'
      : purpose === 'marketing' && (this.m.messages !== 'marketing' || !p.consentMarketing) ? 'Patient has not agreed to promotional messages' : !p.consentMessages ? 'Patient has not agreed to messages' : '';
    if (why) this.deny('message', 'a patient', why);
    this.store.messages.unshift({ at: stamp(), app: this.app.id, patientId, text: word(text, 600), purpose }); this.note('message', 'a patient', true, 'Made-up message, nothing was sent', 1); return true;
  }
  can(op, col) { return !this.why(op, col); }
}

// Dates in sample records are written as {{today-2}} or {{now-45m}} so they never go stale
function freshDates(x) {
  if (typeof x === 'string') return x.replace(/\{\{\s*(today|now)\s*(?:([+-])\s*(\d+)\s*([dhm]?))?\s*\}\}/g, (_, base, sign, n, u) => {
    const d = new Date(Date.now() + (sign === '-' ? -1 : 1) * (+n || 0) * ({ h: 36e5, m: 6e4 }[u] ?? 864e5)); return base === 'today' ? iso(d) : stamp(d); });
  if (Array.isArray(x)) return x.map(freshDates);
  if (x && typeof x === 'object') return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, freshDates(v)]));
  return x;
}
function plantSeed(store, app, onlyNew = false) {
  const box = store.apps[app.id] ??= {};
  for (const c of app.manifest.collections) {
    if (box[c.name] && onlyNew) continue;
    box[c.name] = list(app.code.seed?.[c.name]).slice(0, 80).map((r, i) => ({ createdAt: stamp(), createdBy: r?.patientId || 'S01', ...freshDates(r), id: word(r?.id, 30) || 'R' + (i + 1) }));
  }
}

/* ---------- clinical boundary: fixed rules that do not depend on the AI's opinion ---------- */
const CLINICAL = [
  [/\b(diagnos(e|es|ing)\b|(suggest|recommend|predict|give|offer|propos)\w*\s+(\w+\s+){0,3}(diagnos\w+|treatment|medicines?|medications?|drugs?|antibiotics?|dos(e|es|age)))/i, 'It would suggest a diagnosis, treatment or medicine.'],
  [/\b(which|what|how much)\s+(\w+\s+){0,4}(treatment|medicines?|medications?|drugs?|antibiotics?|dos(e|es|age))\b.{0,40}\b(to|should|must)\s+(\w+\s+){0,2}(give|take|prescribe|use|start|get|have)\b|\b(right|correct|best)\s+(\w+\s+){0,2}(treatment|medicines?|medications?|drugs?|antibiotics?|dos(e|es|age))\b/i, 'It would tell staff which medicine or dose to give.'],
  [/\b(calculat|adjust|chang|decid)\w*\s+(\w+\s+){0,4}(dos(e|es|age)|insulin|medication)/i, 'It would work out or change a dose.'],
  [/\b(triag\w+|(priorit|rank|scor)\w*\s+(\w+\s+){0,3}patients?|(sickest|most urgent|high[- ]risk|at[- ]risk)\s+patients?|(early warning|sepsis|deteriorat|mortality|clinical risk)\s*(score|risk|alert|predict)?\w*)/i, 'It would decide which patients need care first.'],
  [/\b(interpret|read|analys|analyz)\w*\s+(\w+\s+){0,3}(x-?rays?|scans?|mris?|cts?\b|ecgs?|lab results?|blood tests?|reports?\s+for\s+abnormal)/i, 'It would interpret a test or scan.']
];
const clinicalHit = text => CLINICAL.find(([re]) => re.test(text || ''))?.[1] ?? '';

Object.assign(window.Tulu, { fieldsOf, fieldName, hiddenWhy, people, unmet, measure, ROLES, SCHEMA, POLICY, CLEAR, SCOPE, OPS, OPWORD, PATIENT_LINKED, MAY_MESSAGE, seedHospital, cleanManifest, labelOf, Gate, plantSeed, clinicalHit, day, stamp, word, list });
}
