// Your own AI key, for the version of this page that runs outside Claude.
// The key lives inside this block only: in memory, and in this browser's storage. It is never put on Tulu, in an app, in the log or in synced data.
// The page calls the provider directly. There is no Tulu server in between.
{
const PROVIDERS = {
  openai:     { name: 'OpenAI (ChatGPT)', short: 'OpenAI', url: 'https://api.openai.com/v1', keys: 'https://platform.openai.com/api-keys', models: ['gpt-6.2-sol', 'gpt-6.3-astra', 'gpt-6.1-terra', 'gpt-6-luna'], keep: /^gpt-\d[\w.]*(-(astra|sol|terra|luna|mini|pro))?$/, note: 'A ChatGPT subscription does not include one. API use is billed separately.' },
  gemini:     { name: 'Google Gemini', short: 'Google', url: 'https://generativelanguage.googleapis.com/v1beta/openai', keys: 'https://aistudio.google.com/apikey', models: ['gemini-3.8-flash'], keep: /^gemini-(?!.*(image|embedding|tts|audio|live|omni|robotics|computer))/ },
  anthropic:  { name: 'Anthropic (Claude)', short: 'Anthropic', url: 'https://api.anthropic.com/v1', keys: 'https://platform.claude.com/settings/keys', models: ['claude-opus-5-6', 'claude-sonnet-5-6'], keep: /^claude-/ },
  openrouter: { name: 'OpenRouter (most other AIs)', short: 'OpenRouter', url: 'https://openrouter.ai/api/v1', keys: 'https://openrouter.ai/settings/keys', models: [], keep: /./ },
  other:      { name: 'Another provider', short: 'your provider', url: '', models: [], keep: /./, note: 'It must accept OpenAI-style requests, and calls from a web page.' },
};
const SLOT = 'tulu.ai-key', on = !window.claude;
const read = () => { for (const s of [() => sessionStorage, () => localStorage]) try { const c = JSON.parse(s().getItem(SLOT)); if (c && PROVIDERS[c.p] && c.key && c.model) return c; } catch {} return null; };
const forget = () => { conn = null; for (const s of [() => sessionStorage, () => localStorage]) try { s().removeItem(SLOT); } catch {} };
const keep = (c, stay) => { forget(); conn = { ...c, stay }; try { (stay ? localStorage : sessionStorage).setItem(SLOT, JSON.stringify(conn)); } catch {} };
let conn = on ? read() : null;

const problem = say => ({ code: 'own', say }), who = c => PROVIDERS[c.p].short;
const headers = c => ({ 'content-type': 'application/json', ...(c.p === 'anthropic' ? { 'x-api-key': c.key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' } : { authorization: 'Bearer ' + c.key }) });
async function call(c, path, init = {}) {
  try { return await fetch(c.url + path, { ...init, headers: { ...headers(c), ...init.headers }, credentials: 'omit', referrerPolicy: 'no-referrer' }); }
  catch (e) { if (e?.name === 'AbortError') throw { code: 'cancelled' }; throw problem(`Could not reach ${who(c)}. Check your connection. Some providers do not accept calls from a web page.`); }
}
// The provider's own words can repeat part of the key, so they are read here and never shown or logged
function explain(c, status, err) {
  const what = `${err?.code ?? ''} ${err?.type ?? ''} ${err?.message ?? ''}`.toLowerCase();
  if (/insufficient_quota|credit|billing|spend|budget/.test(what) || status === 402) return problem(`${who(c)} says this account has no credit left, or has reached its spending limit.`);
  if (status === 401 || /api.key.not.valid|invalid.api.key|invalid_api_key/.test(what)) return problem(`${who(c)} did not accept this key. Check it and connect again.`);
  if (status === 403) return problem(`This key is not allowed to use ${c.model || 'this service'}.`);
  if (status === 404) return problem(`${who(c)} does not offer ${c.model || 'this address'} to this key. Choose another model.`);
  if (status === 429) return problem(`${who(c)} is limiting this key. Wait a minute, then try again.`);
  if (status >= 500) return problem(`${who(c)} is busy. Try again in a few minutes.`);
  return problem(`${who(c)} could not run this with ${c.model}. Try another model.`);
}
const fault = async r => { try { const j = await r.json(); return (Array.isArray(j) ? j[0] : j)?.error ?? {}; } catch { return {}; } };

// Checks the key by asking which models it can use. That costs nothing.
async function models(c) {
  const p = PROVIDERS[c.p], r = await call(c, '/models' + (c.p === 'anthropic' ? '?limit=100' : ''));
  if (!r.ok) { const e = await fault(r); if ([401, 403].includes(r.status) && /scope|permission/i.test(e.message ?? '') && p.models.length) return p.models; throw explain({ ...c, model: '' }, r.status, e); }
  // OpenRouter lists its models to anyone, so the key needs its own check
  if (c.p === 'openrouter') { const k = await call(c, '/key').catch(() => null); if (k?.status === 401) throw explain({ ...c, model: '' }, 401, {}); }
  const j = await r.json().catch(() => ({})), ids = (j.data ?? []).map(m => String(m.id ?? '').replace(/^models\//, '')).filter(m => p.keep.test(m)), best = p.models.filter(m => ids.includes(m));
  return [...best, ...ids.filter(m => !best.includes(m)).sort()];
}

async function* events(body) {
  const rd = body.getReader(), dec = new TextDecoder(); let buf = '';
  try { for (;;) { const { done, value } = await rd.read(); buf += done ? '\n' : dec.decode(value, { stream: true }); const lines = buf.split(/\r?\n/); buf = lines.pop(); for (const l of lines) if (l.startsWith('data:')) { const d = l.slice(5).trim(); if (d === '[DONE]') return; if (d) try { yield JSON.parse(d); } catch {} } if (done) return; } }
  finally { rd.cancel().catch(() => {}); }
}
async function ask(prompt, { signal, onText, effort = 'medium' } = {}) {
  if (!conn) throw problem('Connect an AI on the Build screen first.');
  const c = conn, claude = c.p === 'anthropic', body = { model: c.model, messages: [{ role: 'user', content: prompt }], stream: true };
  if (claude) { body.max_tokens = 32000; if (/^claude-(opus|sonnet)-5-6$/.test(c.model)) Object.assign(body, { output_config: { effort }, fallbacks: 'default' }); }
  else if (c.p === 'openai' && /^gpt-[6-9]/.test(c.model)) body.reasoning_effort = effort;
  let r, e;
  for (let n = 0; n < 3; n++) {
    r = await call(c, claude ? '/messages' : '/chat/completions', { method: 'POST', signal, body: JSON.stringify(body), headers: body.fallbacks ? { 'anthropic-beta': 'server-side-fallback-2026-07-01' } : {} }); if (r.ok) break;
    e = await fault(r); const m = `${e.param ?? ''} ${e.message ?? ''}`;
    // Some accounts and models do not take these two settings. Try once more without them.
    if (r.status === 400 && body.reasoning_effort && /reasoning/i.test(m)) delete body.reasoning_effort; else if (r.status === 400 && body.stream && !claude && /stream/i.test(m)) body.stream = false; else throw explain(c, r.status, e);
  }
  if (!r.ok) throw explain(c, r.status, e);
  let text = '', end = '';
  const add = t => { if (t) { text += t; onText?.({ text }); } };
  try {
    if (!body.stream) { const x = (await r.json()).choices?.[0]; add(x?.message?.content); end = x?.message?.refusal ? 'refusal' : x?.finish_reason ?? 'stop'; }
    else for await (const x of events(r.body)) {
      if (x.error) throw explain(c, Number(x.error.status ?? x.error.code) || 500, x.error);
      if (claude) { if (x.delta?.type === 'text_delta') add(x.delta.text); end = x.delta?.stop_reason ?? end; }
      else { const o = x.choices?.[0]; add(o?.delta?.content); if (o?.delta?.refusal) end = 'refusal'; else if (o?.finish_reason && end !== 'refusal') end = o.finish_reason; }
    }
  } catch (x) { if (signal?.aborted) throw { code: 'cancelled' }; throw x?.say ? x : problem(`The connection to ${who(c)} dropped. Try again.`); }
  if (signal?.aborted) throw { code: 'cancelled' };
  if (end === 'refusal' || end === 'content_filter') throw problem(`${who(c)} declined this request. Try wording it differently.`);
  if (!end) throw problem(`The connection to ${who(c)} dropped. Try again.`);
  return { text, truncated: end === 'length' || end === 'max_tokens' };
}

/* ---------- the connect window ---------- */
const esc = s => String(s ?? '').replace(/[&<>"']/g, x => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[x]));
const label = () => conn ? `${who(conn) === 'your provider' ? '' : who(conn) + ' '}${conn.model}`.trim() : '';
// page: true shows it as part of the Settings screen instead of a pop-up
function open(box, done, page) {
  const now = conn, draw = (p, err = '') => {
    const x = PROVIDERS[p], mine = now?.p === p;
    box.innerHTML = `<form id="ai" autocomplete="off"><h2>${now ? page ? 'Change your AI' : 'Your AI' : 'Connect your AI'}</h2>
      <label>Provider<select id="ai-p">${Object.entries(PROVIDERS).map(([k, v]) => `<option value="${k}"${k === p ? ' selected' : ''}>${v.name}</option>`).join('')}</select></label>
      ${p === 'other' ? `<label>API address<input id="ai-url" type="url" inputmode="url" placeholder="https://…/v1" value="${esc(mine ? now.url : '')}" required></label>` : ''}
      <label>API key<input id="ai-key" type="password" autocomplete="off" spellcheck="false" autocapitalize="off" ${mine ? 'placeholder="Saved. Leave empty to keep it."' : 'required'}></label>
      ${x.keys || x.note ? `<p class="small soft">${x.keys ? `<a href="${x.keys}" target="_blank" rel="noopener noreferrer">Get a key</a>. ` : ''}${x.note ?? ''}</p>` : ''}
      <label class="tick"><input id="ai-stay" type="checkbox"${now?.stay ? ' checked' : ''}><span>Remember on this device</span></label>
      <p class="small soft">Your key stays in this browser. Unless you tick the box, it is gone when you close the tab. It goes only to ${esc(x.short)}, with what you type. That account pays.</p>
      <p class="fail" id="ai-err" role="alert">${esc(err)}</p>
      <div class="acts"><button class="go">${mine ? 'Check and continue' : 'Connect'}</button>${page ? '' : '<button type="button" id="ai-shut">Cancel</button>'}${now ? '<button type="button" id="ai-off">Remove key</button>' : ''}</div></form>`;
    const f = box.firstChild, $ = s => f.querySelector(s); if (!page) (p === 'other' ? $('#ai-url') : $('#ai-key')).focus();
    $('#ai-p').onchange = e => draw(e.target.value); if (!page) $('#ai-shut').onclick = () => { box.innerHTML = ''; }; if (now) $('#ai-off').onclick = () => { forget(); box.innerHTML = ''; done(false); };
    f.addEventListener('submit', async e => {
      e.preventDefault(); e.stopPropagation(); const go = $('.go'), key = $('#ai-key').value.trim() || (mine ? now.key : ''), url = (p === 'other' ? $('#ai-url').value.trim() : x.url).replace(/\/+(chat\/completions\/?)?$/, ''), stay = $('#ai-stay').checked;
      if (!/^[\x21-\x7e]+$/.test(key)) return $('#ai-err').textContent = 'That key has a space or an odd character in it.';
      if (!/^https:\/\//.test(url) && !/^http:\/\/(localhost|127\.0\.0\.1)[:/]/.test(url)) return $('#ai-err').textContent = 'The address must start with https://';
      if (mine && p === 'other' && url !== now.url && !$('#ai-key').value.trim()) return $('#ai-err').textContent = 'Enter the key for this new address.';
      go.disabled = true; go.textContent = 'Checking the key…'; const c = { p, key, url }; let list;
      try { list = await models(c); } catch (x) { if (!f.isConnected) return; go.disabled = false; go.textContent = 'Connect'; return $('#ai-err').textContent = x.say ?? 'That did not work. Try again.'; }
      if (f.isConnected) choose(c, list, stay);
    });
  }, choose = (c, list, stay) => {
    const was = now?.p === c.p && list.includes(now.model) ? now.model : list[0] ?? '', few = list.length && list.length <= 60;
    box.innerHTML = `<form id="ai"><h2>${esc(who(c)).replace(/^your/, 'Your')} is ready</h2><label>Model${few ? `<select id="ai-m">${list.map(m => `<option${m === was ? ' selected' : ''}>${esc(m)}</option>`).join('')}</select>` : `<input id="ai-m" list="ai-ms" required autocomplete="off" spellcheck="false" placeholder="${list.length ? 'Start typing a name' : 'Model name'}" value="${esc(now?.p === c.p ? now.model : '')}"><datalist id="ai-ms">${list.map(m => `<option value="${esc(m)}">`).join('')}</datalist>`}</label><p class="small soft">Larger models write better tools and cost more.</p><div class="acts"><button class="go">Use this</button></div></form>`;
    const f = box.firstChild; f.querySelector('#ai-m').focus();
    f.addEventListener('submit', e => { e.preventDefault(); e.stopPropagation(); const model = f.querySelector('#ai-m').value.trim(); if (!model) return; keep({ ...c, model }, stay); box.innerHTML = ''; done(true); });
  };
  draw(now?.p ?? 'openai');
}
Tulu.llm = { on, ready: () => !!conn, label, ask, open };
}
