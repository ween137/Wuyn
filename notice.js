// رسائل الإدارة: تظهر كنافذة منبثقة للمستخدم (تنبيه/تحذير) ولا تُغلق إلا بزر «حسناً»
const CFG = () => window.WEIN_CONFIG || {};
const token = () => { try { for (const k of Object.keys(localStorage)) if (/^sb-.*-auth-token$/.test(k)) { const v = JSON.parse(localStorage.getItem(k)); return v?.access_token || v?.currentSession?.access_token || null; } } catch { } return null; };
const rpc = async (name, body = {}) => {
  const t = token(); if (!t) return null;
  const r = await fetch(`${CFG().SUPABASE_URL}/rest/v1/rpc/${name}`, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: CFG().SUPABASE_ANON_KEY, Authorization: 'Bearer ' + t }, body: JSON.stringify(body) });
  return r.ok ? r.json().catch(() => null) : null;
};
const L = { info: ['📢', 'رسالة من الإدارة', '#f5b942'], warn: ['⚠️', 'تنبيه من الإدارة', '#f59e0b'], alert: ['🚫', 'تحذير من الإدارة', '#ef4444'] };
const shown = new Set(); let busy = false;
function show(m) {
  return new Promise(res => {
    const [ic, title, col] = L[m.level] || L.info;
    const o = document.createElement('div'); o.setAttribute('role', 'alertdialog'); o.setAttribute('aria-modal', 'true');
    o.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.72);display:flex;align-items:center;justify-content:center;padding:20px;direction:rtl;font-family:Tajawal,system-ui,sans-serif';
    const c = document.createElement('div');
    c.style.cssText = `background:#111;color:#fff;border:1px solid ${col};border-radius:20px;padding:22px 20px;max-width:380px;width:100%;text-align:center;box-shadow:0 20px 60px rgba(0,0,0,.6)`;
    const i = document.createElement('div'); i.style.cssText = 'font-size:42px;margin-bottom:6px'; i.textContent = ic;
    const h = document.createElement('div'); h.style.cssText = `font-size:19px;font-weight:800;color:${col};margin-bottom:10px`; h.textContent = title;
    const p = document.createElement('div'); p.style.cssText = 'font-size:16px;line-height:1.8;white-space:pre-wrap;margin-bottom:18px'; p.textContent = m.body;
    const b = document.createElement('button'); b.textContent = 'حسناً'; b.style.cssText = `width:100%;padding:14px;border:0;border-radius:14px;background:${col};color:#1a1200;font:800 17px Tajawal,system-ui,sans-serif;cursor:pointer`;
    b.onclick = () => { o.remove(); res(); };
    c.append(i, h, p, b); o.append(c); document.body.append(o);
  });
}
async function poll() {
  if (busy || document.hidden || !token()) return; busy = true;
  try {
    const list = await rpc('my_messages');
    for (const m of Array.isArray(list) ? list : []) {
      if (shown.has(m.id)) continue; shown.add(m.id);
      await show(m); await rpc('ack_message', { p_id: m.id });
    }
  } catch { } finally { busy = false; }
}
setTimeout(poll, 3000); setInterval(poll, 20000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) poll(); });
addEventListener('focus', poll);
