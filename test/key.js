// Building with a visitor's own key. The provider is faked, so no real key or money is used.
const S = require('./server.js'), mock = require('./mock.js'), KEY = 'sk-test-SECRET-123', fail = [], check = (n, ok, x = '') => { console.log(ok ? 'ok  ' : 'FAIL', n, x); if (!ok) fail.push(n); };
(async () => {
  const [s, u] = await S.serve(), b = await S.open(), c = await b.newContext({ viewport: { width: 1360, height: 860 } }), logs = [], sent = [], out = []; let mode = '';
  const answers = await b.newPage(); await answers.addInitScript(mock); await answers.goto('about:blank'); await answers.evaluate(`(${mock})()`);
  const reply = p => answers.evaluate(async p => { const s = await window.claude.use('sample'); return /You are the (first|second) step/.test(p) ? JSON.stringify(await s.json(p)) : (await s(p)).text; }, p);
  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
  await c.route(x => !x.href.startsWith(u) && x.protocol === 'https:', async r => {
    const q = r.request(), h = q.headers(), url = q.url(); if (/fonts\./.test(url)) return r.abort(); out.push([url, h, q.postData() ?? '']);
    if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors });
    const json = (status, x) => r.fulfill({ status, headers: cors, contentType: 'application/json', body: JSON.stringify(x) }), key = h['x-api-key'] ?? h.authorization?.slice(7);
    if (key !== KEY) return json(401, { error: { code: 'invalid_api_key', message: 'Incorrect API key provided: ' + key } });
    if (url.includes('/models')) return json(200, { data: ['gpt-6-luna', 'gpt-image-2.6-flare', 'gpt-6.2-sol', 'claude-opus-5-6', 'text-embedding-9'].map(id => ({ id })) });
    if (mode === 'quota') return json(429, { error: { code: 'insufficient_quota', message: 'You exceeded your current quota' } });
    const body = JSON.parse(q.postData()); sent.push(body); if (mode === 'nostream' && body.stream) return json(400, { error: { param: 'stream', message: 'Your organization must be verified to stream this model.' } });
    const t = await reply(body.messages[0].content), claude = url.includes('anthropic'); if (!body.stream) return json(200, { choices: [{ message: { content: t }, finish_reason: 'stop' }] });
    const bits = t.match(/[\s\S]{1,300}/g), ev = claude ? [...bits.map(x => ({ type: 'content_block_delta', delta: { type: 'text_delta', text: x } })), { type: 'message_delta', delta: { stop_reason: 'end_turn' } }] : [...bits.map(x => ({ choices: [{ delta: { content: x } }] })), ...(mode === 'cut' ? [] : [{ choices: [{ delta: {}, finish_reason: 'stop' }] }])];
    return r.fulfill({ status: 200, headers: cors, contentType: 'text/event-stream', body: ev.map(e => `data: ${JSON.stringify(e)}\n\n`).join('') + (mode === 'cut' || claude ? '' : 'data: [DONE]\n\n') });
  });
  const p = await c.newPage(); p.on('pageerror', e => check('no page error', false, e.message)); p.on('console', m => logs.push(m.text()));
  const shot = n => p.screenshot({ path: 'shots/' + n + '.png' }), errText = () => p.locator('.step .fail').last().innerText();
  await p.goto(u + '#build'); await p.click('[data-try="0"]'); await p.click('.box .go'); await p.waitForSelector('#ai'); await shot('k-connect');
  check('OpenAI is the first choice', await p.inputValue('#ai-p') === 'openai');
  await p.fill('#ai-key', 'sk-wrong'); await p.click('#ai .go'); await p.waitForFunction(() => document.querySelector('#ai-err').textContent); check('wrong key is refused', /did not accept/.test(await p.innerText('#ai-err')) && !/sk-/.test(await p.innerText('#ai-err')));
  await p.fill('#ai-key', KEY); await p.click('#ai .go'); await p.waitForSelector('#ai-m'); check('models', true, await p.locator('#ai-m option').allInnerTexts()); await shot('k-model');
  await p.click('#ai .go'); await p.waitForSelector('#qs'); check('carries on by itself after connecting', true); await p.click('#qs .go'); await p.waitForSelector('[data-do=build]'); await p.click('[data-do=build]'); await p.waitForSelector('iframe.app', { timeout: 30000 }); await p.waitForTimeout(500); await shot('k-built');
  check('app built with the chosen model', sent.every(x => x.model === 'gpt-6.2-sol') && sent.length >= 4, sent.map(x => x.reasoning_effort).join());
  const inside = await p.frames().find(f => f !== p.mainFrame()).evaluate(() => { const o = []; for (const f of [() => sessionStorage.length, () => localStorage.length, () => parent.document.title, () => parent.Tulu]) try { f(); o.push('open'); } catch { o.push('shut'); } return o; }); check('built app cannot reach the key', inside.every(x => x === 'shut'), inside.join());
  await p.waitForTimeout(500); const kept = await p.evaluate(() => [JSON.stringify(sessionStorage), JSON.stringify(localStorage), JSON.stringify(Tulu, (k, v) => typeof v === 'function' ? String(v) : v), document.documentElement.outerHTML]);
  check('key is only in this tab', kept[0].includes(KEY) && !kept.slice(1).some(x => x.includes(KEY)) && !p.url().includes(KEY)); check('key is not in the console', !logs.some(x => x.includes(KEY)));
  check('key goes only to OpenAI, never in an address or a prompt', out.every(([x, , d]) => x.startsWith('https://api.openai.com/') && !x.includes(KEY) && !d.includes(KEY)));
  mode = 'nostream'; await p.click('[data-idea]'); await p.waitForSelector('[data-do=keep]:visible', { timeout: 25000 }); check('works when the account may not stream', sent.at(-1).stream === false); await p.click('[data-do=keep]:visible');
  const ask = t => p.fill('#more', t).then(() => p.press('#more', 'Enter'));
  mode = 'quota'; await ask('Show the newest first'); await p.waitForSelector('.step .fail'); check('no credit', /no credit/.test(await errText()), await errText()); await shot('k-error');
  mode = 'cut'; await p.click('[data-do=retry]'); await p.waitForFunction(() => /dropped/.test(document.querySelector('.step .fail')?.textContent)); check('cut-off answer is not used', true); mode = '';
  // Another provider, remembered on this device, then removed
  await p.click('[data-do=ai]'); await p.selectOption('#ai-p', 'anthropic'); await p.fill('#ai-key', KEY); await p.check('#ai-stay'); await p.click('#ai .go'); await p.waitForSelector('#ai-m'); await p.click('#ai .go'); const n = out.length; await p.click('[data-do=retry]'); await p.waitForSelector('[data-do=keep]:visible', { timeout: 25000 });
  check('Claude key works too', out.slice(n).every(([x]) => x.startsWith('https://api.anthropic.com/'))); const p2 = await c.newPage(); await p2.goto(u + '#build'); check('remembered in a new tab', /claude-opus-5-6/.test(await p2.innerText('[data-do=ai]')), await p2.innerText('[data-do=ai]'));
  await p2.click('[data-do=ai]'); await p2.setViewportSize({ width: 390, height: 800 }); await p2.screenshot({ path: 'shots/k-phone.png' }); await p2.click('#ai-off'); check('removed everywhere', !(await p2.evaluate(() => JSON.stringify(localStorage) + JSON.stringify(sessionStorage))).includes(KEY)); check('asks again', /Connect/.test(await p2.innerText('[data-do=ai]')));
  // Settings screen
  await p2.setViewportSize({ width: 1360, height: 860 }); await p2.click('nav a[href="#settings"]'); await p2.waitForSelector('#ai'); await p2.screenshot({ path: 'shots/k-settings.png' }); await p2.fill('#ai-key', KEY); await p2.click('#ai .go'); await p2.waitForSelector('#ai-m'); await p2.selectOption('#ai-m', 'gpt-6-luna'); await p2.click('#ai .go'); await p2.waitForSelector('#ai-off'); check('connected in Settings', /gpt-6-luna/.test(await p2.innerText('#view'))); await p2.screenshot({ path: 'shots/k-settings2.png' });
  await p2.setViewportSize({ width: 390, height: 800 }); check('fits a phone', await p2.evaluate(() => document.documentElement.scrollWidth <= 390)); await p2.screenshot({ path: 'shots/k-settings-phone.png' });
  await p2.goto(u + '#build'); check('Build uses it', /gpt-6-luna/.test(await p2.innerText('[data-do=ai]'))); await p2.goto(u + '#settings'); await p2.click('#ai-off'); await p2.waitForFunction(() => !document.querySelector('#ai-off')); check('removed in Settings', /No AI connected/.test(await p2.innerText('#view')));
  await b.close(); s.close(); if (fail.length) process.exit(1);
})().catch(e => { console.log('FAIL', e.message.slice(0, 600)); process.exit(1); });
