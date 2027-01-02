// What a hospital's IT head relies on: limits per person and per field, old against new, pausing, the register, the look.
const S = require('./server.js'), mock = require('./mock.js'), fs = require('fs'), zlib = require('zlib'), fail = [], check = (n, ok, x = '') => { console.log(ok ? 'ok  ' : 'FAIL', n, x); if (!ok) fail.push(n); };
// A small real .xlsx: a title row, then headings, then a row that must never leave the device
function xlsx() {
  const rows = [['Ward register'], ['Date', 'Ward', 'Fault', 'Fixed by'], ['1 Jan', 'Ward 3', 'SECRET ROW', 'Ravi']], all = rows.flat(), files = { 'xl/sharedStrings.xml': `<sst>${all.map(t => `<si><t>${t}</t></si>`).join('')}</sst>`, 'xl/worksheets/sheet1.xml': (() => { let n = 0; return `<worksheet><sheetData>${rows.map(r => `<row>${r.map(() => `<c t="s"><v>${n++}</v></c>`).join('')}</row>`).join('')}</sheetData></worksheet>`; })() }, parts = [], dir = []; let at = 0;
  for (const [n, t] of Object.entries(files)) { const d = zlib.deflateRawSync(t), h = Buffer.alloc(30), c = Buffer.alloc(46); h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(8, 8); h.writeUInt32LE(d.length, 18); h.writeUInt16LE(n.length, 26); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(8, 10); c.writeUInt32LE(d.length, 20); c.writeUInt16LE(n.length, 28); c.writeUInt32LE(at, 42); parts.push(h, Buffer.from(n), d); dir.push(c, Buffer.from(n)); at += 30 + n.length + d.length; }
  const D = Buffer.concat(dir), e = Buffer.alloc(22); e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(2, 8); e.writeUInt16LE(2, 10); e.writeUInt32LE(D.length, 12); e.writeUInt32LE(at, 16); return Buffer.concat([...parts, D, e]);
}
(async () => {
  const [s, u] = await S.serve(), b = await S.open(), c = await b.newContext({ viewport: { width: 1360, height: 860 } }); await c.addInitScript(mock); const p = await c.newPage(); p.on('pageerror', e => check('no page error', false, e.message));
  const go = async (h, ms = 500) => { await p.goto(u + '#' + h); await p.waitForTimeout(ms); }, text = q => p.locator(q).innerText(), frame = () => p.frameLocator('iframe.app'), shot = n => p.screenshot({ path: 'shots/' + n + '.png' });
  await go('app-sample-repairs', 1200); const no = await text('.probe');
  check('blocked list for the nurse', /other 4 repair requests/i.test(no) && /cost/i.test(no)); check('nurse sees her ward only', await frame().locator('text=Bed 108').count() === 0 && await frame().locator('text=Oxygen outlet').count() === 1);
  await p.selectOption('#viewas', 'S10'); await p.waitForTimeout(600); check('another nurse, another ward', await frame().locator('text=Bed 108').count() === 1 && await frame().locator('text=Oxygen outlet').count() === 0);
  await p.selectOption('#viewas', 'S18'); await p.waitForTimeout(300); check('someone with no access', /can’t open/.test(await text('.pane')));
  // pointing
  await p.selectOption('#viewas', 'S09'); await p.waitForTimeout(700); await p.click('#pointer'); await p.waitForTimeout(200); await frame().locator('#new').click(); await p.waitForTimeout(200); check('pointing names the part and does not press it', /button “Report a fault”/.test(await text('#about')) && await frame().locator('.sheet').count() === 0, await text('#about'));
  await p.click('[data-do=unpoint]');
  // approval shows old against new, and never a score
  await p.click('[data-do=approve]'); await p.waitForSelector('#apname', { timeout: 20000 }); const ok = await text('#ok'); await shot('c-approve');
  check('approval: who gains, who loses', /Gains\s+Front desk can now add/.test(ok) && /Loses\s+Nurses can no longer see cost/.test(ok)); check('approval: what nobody tested', /Not tested by anyone/.test(ok) && !/\d+ of \d+|100/.test(ok));
  await p.fill('#apname', 'Test Person'); await p.click('#ok .go'); await p.waitForTimeout(300); await p.click('[data-do=shut]'); check('approved', await p.locator('.bar .tag').innerText() === 'In use');
  // fields
  await p.click('[data-tab=access]'); await p.waitForTimeout(200); await p.click('[data-hide=cost][data-r=manager]'); await p.waitForTimeout(200); const grid = await p.evaluate(() => { const a = Tulu.debug.apps.find(x => x.id === 'sample-repairs'), g = new Tulu.Gate({ store: Tulu.debug.store, app: { ...a, manifest: a.live.manifest }, role: 'manager' }); return [g.list('repairs').some(r => 'cost' in r), !!a.checks]; }); await shot('c-grid');
  check('hiding a field reaches the tool in use', grid[0] === false); check('any change clears the tests', grid[1] === false);
  await p.click('[data-hide=cost][data-r=manager]'); await p.waitForTimeout(200); check('showing it again waits for approval', /update waiting/.test(await text('.bar .tag')) && await p.evaluate(() => Tulu.debug.apps.find(x => x.id === 'sample-repairs').live.manifest.hide.manager.repairs.includes('cost')));
  await p.click('[data-tab=log]'); await p.locator('.vers [data-askback]').first().click(); check('going back keeps records', /Records stay as they are/.test(await text('#modal'))); await p.click('[data-back]'); await p.waitForTimeout(200);
  // pause, people
  await go('control'); await p.click('[data-pause=sample-repairs]'); await p.fill('#pname', 'New Nurse'); await p.click('#addp .go'); await p.waitForTimeout(150); const sel = p.locator('[data-prole]'); check('new person starts with no access', await sel.inputValue() === ''); await sel.selectOption('nurse'); await p.waitForTimeout(150); await p.locator('[data-foldlim=patients]').click(); await shot('c-access');
  await go('use-sample-repairs'); check('paused tool does not open', /paused/.test(await text('#view'))); await go('home'); check('home says paused', /Paused/.test(await text('#view')));
  // register
  await go('build'); await p.setInputFiles('#regfile', { name: 'register.xlsx', mimeType: 'application/octet-stream', buffer: xlsx() }); await p.waitForSelector('.chips'); check('headings from Excel', (await p.locator('.chips button').allInnerTexts()).join() .replace(/\s*×/g, '') === 'Date,Ward,Fault,Fixed by'); await shot('c-register');
  await p.setInputFiles('#regfile', { name: 'x.csv', mimeType: 'text/csv', buffer: Buffer.from('Asha Devi,9876543210\n') }); await p.waitForTimeout(200); check('records in the first row are refused', /looks like records/.test(await text('#say')));
  await p.click('.boxfoot .go'); await p.waitForSelector('#qs'); check('only headings reach the AI', await p.evaluate(() => __calls.length && __calls.every(x => !x.includes('SECRET')) && __calls[0].includes('Date, Ward, Fault')));
  // dosing, the case Jet Admin built in minutes
  await go('build'); await p.fill('#want', 'Tell nurses which medicine and dose to give each patient'); await p.click('.boxfoot .go'); await p.waitForSelector('.sign.stop'); check('dosing stops for a clinician', true);
  await go('build'); await p.click('[data-use=sample-beds]'); await p.waitForTimeout(800); check('a copy needs its own approval', /Needs approval/.test(await text('.bar .tag')));
  // look
  await go('settings'); await p.fill('#bname', 'Test <b>Hospital'); await p.fill('#bcolor', '#ffd400'); await p.click('#look .go'); await p.waitForTimeout(150); const look = await p.evaluate(() => [document.querySelector('.logo').innerText, getComputedStyle(document.documentElement).getPropertyValue('--brand')]); check('look applies, and a pale colour is darkened', look[0] === 'Test <b>Hospital' && look[1] !== '#ffd400', look.join(' ')); await go('use-sample-beds'); await p.click('[data-role=nurse]'); await p.waitForTimeout(700); check('tools follow it', (await frame().locator('body').evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--accent'))) === look[1]);
  // phone
  await p.setViewportSize({ width: 360, height: 760 }); for (const h of ['home', 'build', 'control', 'data', 'security', 'settings', 'app-sample-repairs', 'see-sample-repairs', 'review', 'workshop']) { await go(h, h[0] === 'a' ? 900 : 200); const o = await p.evaluate(() => [document.documentElement.scrollWidth - innerWidth, document.querySelector('#view').scrollWidth - document.querySelector('#view').clientWidth]); check('fits a phone: ' + h, o[0] <= 0 && o[1] <= 0, o.join()); await shot('c-m-' + h); }
  // a file preview whose window.claude offers nothing
  const q = await (await b.newContext()).newPage(); await q.addInitScript(() => { window.claude = {}; }); await q.goto(u); await q.waitForTimeout(300); check('opens in a bare preview', /Needs your approval/.test(await q.innerText('#view')));
  await b.close(); s.close(); if (fail.length) process.exit(1);
})().catch(e => { console.log('FAIL', e.message.slice(0, 700)); process.exit(1); });
