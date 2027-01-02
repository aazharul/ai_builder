// The hospital's look, set once. Every screen and every tool follows it.
// To ship a branded copy, replace DEFAULT in that copy. Do not put a customer's logo in this public repository.
{
const DEFAULT = window.TULU_BRAND ?? { name: 'City Hospital', logo: '', color: '#7a2b45', page: 'https://claude.ai/artifact/8dtCSau2qQGDPkh9U2y93o' };
const TULU = `<svg width="30" height="30" viewBox="0 0 32 32" fill="none" aria-hidden="true"><circle cx="16" cy="16" r="12" pathLength="100" stroke-dasharray="88.89 11.11" transform="rotate(-25 16 16)" stroke="currentColor" stroke-width="3"/><circle cx="24.49" cy="7.51" r="2.4" fill="currentColor"/><path d="M14 9H17V20H20.5V23H14Z" fill="currentColor"/><rect x="11" y="12" width="9.5" height="3" fill="currentColor"/></svg>`;
const get = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set = (k, v) => { try { v ? localStorage.setItem(k, JSON.stringify(v)) : localStorage.removeItem(k); return true; } catch { return false; } };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const own = get('tulu.brand') ?? {}, brand = { ...DEFAULT, name: get('tulu.hospital') || DEFAULT.name, ...own };
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), lum = h => { const [r, g, b] = rgb(h).map(x => (x /= 255) <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; };
const onWhite = h => 1.05 / (lum(h) + .05), mix = (h, to, k) => '#' + rgb(h).map(x => Math.round(x + (to - x) * k).toString(16).padStart(2, '0')).join('');
// White text must stay readable on the hospital's colour, so a pale one is darkened until it is
const solid = h => { if (!/^#[0-9a-f]{6}$/i.test(h)) h = DEFAULT.color; while (onWhite(h) < 4.5) h = mix(h, 0, .08); return h; };
const bright = h => { while (lum(h) < .24) h = mix(h, 255, .1); return h; };
function paint() {
  brand.solid = solid(brand.color); const s = document.documentElement.style; s.setProperty('--brand', brand.solid); s.setProperty('--brand-night', bright(brand.solid));
  const a = document.querySelector('.logo'); if (a) a.innerHTML = Tulu.brandMark() + `<span>${esc(brand.name)}</span>`; document.title = brand.name + ' tools';
}
// Claude's own features, when this page really runs inside Claude. A file preview can have a window.claude that offers nothing
const inClaude = typeof window.claude?.use === 'function';
// If a script stops before the first screen is drawn, say so instead of "Opening…" for ever
addEventListener('error', () => { const b = document.querySelector('#view > .boot'); if (b) b.innerHTML = '<b>This preview cannot run the page.</b><br>Download the file, then open it in Chrome or Edge.'; });
window.Tulu = {
  inClaude, use: async name => { try { return inClaude ? await window.claude.use(name) ?? null : null; } catch { return null; } },
  brand, brandMark: () => brand.logo ? `<img src="${esc(brand.logo)}" alt="" height="44">` : TULU,
  setBrand(x) { const b = { name: x.name, color: x.color, logo: x.logo }; Object.assign(brand, b); paint(); return set('tulu.brand', b); },
  clearBrand() { set('tulu.brand', null); set('tulu.hospital', null); for (const k of ['name', 'color', 'logo']) brand[k] = DEFAULT[k]; paint(); },
  town: i => (brand.towns ?? ['Pune', 'Mumbai', 'Nashik', 'Satara', 'Thane'])[i]
};
paint();
}
