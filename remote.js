// إعدادات التطبيق عن بُعد: يتحكم بها المدير من «محرّر الأدمن» ولا تحتاج إعادة نشر.
// - تُجلب مرة كل 5 دقائق كحدّ أقصى لكل جهاز (تخفيف الحمل)، وتُخزّن محلياً وتُطبَّق فوراً عند الفتح.
// - لا تضع هنا أي سر: القراءة مفتوحة للجميع. القيم تُعرض كنص فقط (لا HTML) ويُنقّى الـCSS.
const KEY = 'wn-cfg', TTL = 5 * 60 * 1000;
const lget = k => { try { return localStorage.getItem(k); } catch { return null; } };
const lset = (k, v) => { try { localStorage.setItem(k, v); } catch { } };

export function token() { try { const k = Object.keys(localStorage).find(k => /^sb-.*-auth-token$/.test(k)); if (!k) return null; const j = JSON.parse(localStorage.getItem(k)); return j?.access_token || j?.currentSession?.access_token || null; } catch { return null; } }
export async function rpc(name, args = {}) {
  const C = window.WEIN_CONFIG || {}; const t = token();
  const r = await fetch(`${C.SUPABASE_URL}/rest/v1/rpc/${name}`, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: C.SUPABASE_ANON_KEY, Authorization: 'Bearer ' + (t || C.SUPABASE_ANON_KEY) }, body: JSON.stringify(args) });
  const j = await r.json().catch(() => null);
  if (!r.ok) throw new Error(j?.message || 'تعذّر تنفيذ الطلب');
  return j;
}

/* ---------- تنقية ---------- */
export const cleanCss = s => String(s || '').slice(0, 8000).replace(/<\/?style[^>]*>/gi, '').replace(/@import[^;]*;?/gi, '').replace(/url\s*\(/gi, '(').replace(/expression\s*\(|javascript:|behavior\s*:|-moz-binding/gi, '');
export const okSel = s => typeof s === 'string' && s.length <= 80 && /^[\w\s#.\-\[\]=~"'*:>+(),^$|]+$/.test(s);
export const okColor = c => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c);

/* ---------- الحالة ---------- */
export const DEFAULT_ORDER = ['taxi', 'dlv', 'cargo', 'bus', 'shop', 'offers'];
let CFG = {}; try { CFG = JSON.parse(lget(KEY) || '{}')?.c || {}; } catch { CFG = {}; }
window.WN_REMOTE = CFG;

function styleEl(id) { let e = document.getElementById(id); if (!e) { e = document.createElement('style'); e.id = id; document.head.appendChild(e); } return e; }

export function apply(c = CFG) {
  window.WN_REMOTE = c;
  const th = c.theme || {}, root = document.documentElement;
  if (okColor(th.accent)) { root.style.setProperty('--accent', th.accent); root.style.setProperty('--gold', th.accent); } else { root.style.removeProperty('--accent'); root.style.removeProperty('--gold'); }
  const r = +th.radius; if (r >= 8 && r <= 32) { root.style.setProperty('--r', r + 'px'); root.style.setProperty('--pl-r', Math.round(r * .8) + 'px'); } else { root.style.removeProperty('--r'); root.style.removeProperty('--pl-r'); }
  const hide = (Array.isArray(c.hide) ? c.hide : []).filter(okSel).map(s => s + '{display:none!important}').join('\n');
  styleEl('wn-remote-css').textContent = cleanCss(th.css) + '\n' + hide;
  drawNotice(c.notice); drawMaint(c.maintenance); retext();
  window.dispatchEvent(new Event('wn-config'));
}

/* ---------- استبدال النصوص (نص عادي فقط) ---------- */
let rt = 0;
export function retext() {
  const T = (window.WN_REMOTE?.texts || []).filter(x => Array.isArray(x) && x[0] && typeof x[0] === 'string');
  if (!T.length) return;
  clearTimeout(rt); rt = setTimeout(() => {
    const root = document.getElementById('app') || document.body, w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let n; while ((n = w.nextNode())) {
      const p = n.parentElement; if (!p || /^(SCRIPT|STYLE|TEXTAREA|INPUT)$/.test(p.tagName) || p.closest('.wn-ed')) continue;
      let v = n.nodeValue, o = v; for (const [a, b] of T) if (v.includes(a)) v = v.split(a).join(String(b ?? '').slice(0, 200));
      if (v !== o) n.nodeValue = v;
    }
    root.querySelectorAll?.('[placeholder]').forEach(e => { let v = e.getAttribute('placeholder'), o = v; for (const [a, b] of T) if (v.includes(a)) v = v.split(a).join(String(b ?? '').slice(0, 200)); if (v !== o) e.setAttribute('placeholder', v); });
  }, 150);
}

/* ---------- شريط إعلان عام ---------- */
function drawNotice(n) {
  let el = document.querySelector('.wn-notice');
  const hash = n ? (n.text || '').length + ':' + (n.text || '').slice(0, 24) : '';
  let closed = false; try { closed = sessionStorage.getItem('wn-nc') === hash; } catch { }
  if (!n || !n.on || !n.text || closed) { el?.remove(); document.documentElement.style.removeProperty('--wn-nh'); return; }
  if (!el) { el = document.createElement('div'); el.className = 'wn-notice'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
  el.className = 'wn-notice ' + (n.kind === 'warn' ? 'warn' : '');
  el.textContent = ''; const s = document.createElement('span'); s.textContent = String(n.text).slice(0, 220); el.appendChild(s);
  const x = document.createElement('button'); x.type = 'button'; x.setAttribute('aria-label', 'إغلاق'); x.textContent = '×'; x.onclick = () => { try { sessionStorage.setItem('wn-nc', hash); } catch { } el.remove(); document.documentElement.style.removeProperty('--wn-nh'); }; el.appendChild(x);
  document.documentElement.style.setProperty('--wn-nh', el.offsetHeight + 'px');
}

/* ---------- وضع الصيانة: يُغلق واجهة الزبون فقط (المدير والمزوّدون والدخول غير متأثرين) ---------- */
function drawMaint(m) {
  const sheet = document.querySelector('#sheet'); let el = document.querySelector('.wn-maint');
  const on = !!(m && m.on) && !!sheet;
  if (!on) { el?.remove(); return; }
  if (!el) { el = document.createElement('div'); el.className = 'wn-maint'; document.body.appendChild(el); }
  el.textContent = ''; const h = document.createElement('b'); h.textContent = 'التطبيق في صيانة مؤقتة'; const p = document.createElement('p'); p.textContent = String(m.text || 'نعود قريباً. شكراً لصبرك.').slice(0, 300); el.append(h, p);
}
new MutationObserver(() => { const m = window.WN_REMOTE?.maintenance; if (m?.on && !document.querySelector('.wn-maint') && document.querySelector('#sheet')) drawMaint(m); else if (document.querySelector('.wn-maint') && !document.querySelector('#sheet')) document.querySelector('.wn-maint').remove(); retext(); }).observe(document.documentElement, { childList: true, subtree: true });

/* ---------- الجلب ---------- */
export async function refresh(force = false) {
  let meta = null; try { meta = JSON.parse(lget(KEY) || 'null'); } catch { }
  if (!force && meta && Date.now() - meta.t < TTL) return;
  try {
    const j = await rpc('app_config_get'); const { _v, ...c } = j || {};
    lset(KEY, JSON.stringify({ t: Date.now(), v: _v, c }));
    if (!meta || meta.v !== _v || force) { CFG = c; apply(c); }
  } catch { /* بلا شبكة: نبقى على آخر نسخة مخزّنة */ }
}

/* خدمات الرئيسية بعد تطبيق إعدادات المدير: [{id,on,label,sub}] بالترتيب */
export function servicesCfg() {
  const s = window.WN_REMOTE?.services || {}, ord = Array.isArray(s.order) ? s.order.filter(k => DEFAULT_ORDER.includes(k)) : [];
  const order = [...ord, ...DEFAULT_ORDER.filter(k => !ord.includes(k))];
  return order.map(id => ({ id, on: s[id]?.on !== false, label: typeof s[id]?.label === 'string' ? s[id].label.slice(0, 30) : '', sub: typeof s[id]?.sub === 'string' ? s[id].sub.slice(0, 50) : '' }));
}

apply(CFG);
refresh();
document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
