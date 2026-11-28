// تحديث «وين؟» الكبير: الشعار، قائمة الخدمات، شريط العروض، إدارة العروض، الإعدادات، السيارات التزيينية، واجهة المحلات
// ملف مستقل: يضيف نفسه إلى التطبيق دون تعديل بقية الملفات.
import { esc, toast, toggleTheme } from './utils.js';
import { openLegal } from './legal.js';
import { ic as _ic } from './icons.js';
import { servicesCfg } from './remote.js';
import { openEditor } from './editor.js';

try { if (!document.getElementById('plus-css')) { const l = document.createElement('link'); l.id = 'plus-css'; l.rel = 'stylesheet'; l.href = '/plus.css'; document.head.appendChild(l); } } catch { }

/* ---------- أدوات ---------- */
const ic = (n, s = 22) => _ic(n, s, 'pl-ic');
const lget = (k, d = '') => { try { return localStorage.getItem(k) ?? d; } catch { return d; } };
const lset = (k, v) => { try { localStorage.setItem(k, v); } catch { } };
function token() { try { const k = Object.keys(localStorage).find(k => /^sb-.*-auth-token$/.test(k)); if (!k) return null; const j = JSON.parse(localStorage.getItem(k)); return j?.access_token || j?.currentSession?.access_token || null; } catch { return null; } }
async function rpc(name, args = {}) {
  const C = window.WEIN_CONFIG || {}; const t = token();
  const r = await fetch(`${C.SUPABASE_URL}/rest/v1/rpc/${name}`, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: C.SUPABASE_ANON_KEY, Authorization: 'Bearer ' + (t || C.SUPABASE_ANON_KEY) }, body: JSON.stringify(args) });
  const j = await r.json().catch(() => null);
  if (!r.ok) throw new Error(j?.message || 'تعذّر تنفيذ الطلب');
  return j;
}
function layer(title, right = '') {
  const el = document.createElement('div'); el.className = 'overlay pl';
  el.innerHTML = `<header class="top"><button class="icon-btn" data-x aria-label="رجوع">${ic('back')}</button><div class="ttl">${esc(title)}</div>${right || '<span style="width:40px"></span>'}</header><div class="pl-body"></div>`;
  document.body.appendChild(el); el.querySelector('[data-x]').onclick = () => el.remove();
  return { el, body: el.querySelector('.pl-body'), close: () => el.remove(), alive: () => el.isConnected };
}
const buzz = () => { try { if (S.get('vib') !== '0') navigator.vibrate?.(12); } catch { } };

/* ---------- الإعدادات (محفوظة على الجهاز) ---------- */
const S = {
  d: (() => { try { return JSON.parse(lget('wn-set', '{}')) || {}; } catch { return {}; } })(),
  get(k) { return this.d[k] ?? ({ size: '1', cars: '1', vib: '1', motion: '1', ads: '1', dvk: 'taxi', sound: '1', hc: '0', wt: '0', bigtap: '0', lite: '0' })[k]; },
  set(k, v) { this.d[k] = v; lset('wn-set', JSON.stringify(this.d)); applySettings(); },
};
function applySettings() {
  const h = document.documentElement; h.dataset.size = S.get('size');
  const lite = S.get('lite') === '1';
  h.classList.toggle('pl-nomotion', S.get('motion') === '0' || lite);
  h.classList.toggle('pl-hc', S.get('hc') === '1'); h.classList.toggle('pl-bold', S.get('wt') === '1'); h.classList.toggle('pl-bigtap', S.get('bigtap') === '1');
  const th = S.get('theme');
  if (th === 'auto') { const dark = matchMedia('(prefers-color-scheme: dark)').matches; document.body.classList.toggle('dark', dark); lset('ween-theme', dark ? 'dark' : 'light'); }
  carsToggle();
}

/* ---------- الشعار والأيقونات ---------- */
function brandInit() {
  const head = document.head;
  const setLink = (rel, href, extra = {}) => { let l = head.querySelector(`link[rel="${rel}"]`); if (!l) { l = document.createElement('link'); l.rel = rel; head.appendChild(l); } l.href = href; Object.entries(extra).forEach(([k, v]) => l.setAttribute(k, v)); };
  setLink('manifest', '/wein.webmanifest'); setLink('icon', '/favicon-32.png', { type: 'image/png' }); setLink('apple-touch-icon', '/icon-180.png');
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', '#000000');
}
function swapLogos(root = document) {
  root.querySelectorAll?.('.auth-logo:not(.pl-done),.logo:not(.pl-done),.splash .logo:not(.pl-done)').forEach(e => {
    if (e.querySelector('img')) return; e.classList.add('pl-done'); e.innerHTML = '<img class="pl-logo" src="/logo-w.png" alt="وين" draggable="false">';
    if (!e.classList.contains('auth-logo')) e.classList.add('pl-hdr-logo');
  });
}

/* ---------- الإعلانات: شريط في الأعلى ---------- */
const AD = { list: [], i: 0, timer: null, closed: false };
/* العروض: تُخزّن 60 ثانية في الجلسة لتخفيف الحمل (تبويب العروض والشريط يتشاركانها) */
async function adsData(force) {
  try { const c = JSON.parse(sessionStorage.getItem('wn-ads') || 'null'); if (!force && c && Date.now() - c.t < 60000) return c.d; } catch { }
  let d = []; try { d = (await rpc('ads_active')) || []; } catch { }
  try { sessionStorage.setItem('wn-ads', JSON.stringify({ t: Date.now(), d })); } catch { }
  return d;
}
window.wnOffers = () => adsData(false);
window.wnOfferClick = id => rpc('ads_click', { p_id: id }).catch(() => { });
async function loadAds() {
  AD.list = await adsData(true);
  AD.i = 0; drawAd();
}
function drawAd() {
  let bar = document.querySelector('.pl-ad');
  const host = document.querySelector('.shell .body'); const cust = !!document.querySelector('#sheet');
  if (!AD.list.length || AD.closed || !host || !cust || S.get('ads') === '0') { bar?.remove(); clearInterval(AD.timer); AD.timer = null; return; }
  if (!bar) { bar = document.createElement('div'); bar.className = 'pl-ad'; host.appendChild(bar); }
  const a = AD.list[AD.i % AD.list.length];
  bar.innerHTML = `${a.image ? `<img src="${esc(a.image)}" alt="">` : `<span class="pl-ad-i">${ic('mega', 24)}</span>`}<div class="pl-ad-t"><b>${esc(a.title)}</b>${a.body ? `<small>${esc(a.body)}</small>` : ''}</div>${a.link ? `<span class="pl-ad-go">${esc(a.link_label || 'افتح')}</span>` : ''}<button class="pl-ad-x" aria-label="إغلاق">${ic('x', 16)}</button>${AD.list.length > 1 ? `<div class="pl-ad-d">${AD.list.map((_, i) => `<i class="${i === AD.i % AD.list.length ? 'on' : ''}"></i>`).join('')}</div>` : ''}`;
  bar.onclick = e => {
    if (e.target.closest('.pl-ad-x')) { AD.closed = true; drawAd(); return; }
    if (a.link) { rpc('ads_click', { p_id: a.id }).catch(() => { }); window.open(a.link, '_blank', 'noopener'); }
  };
  bar.classList.toggle('link', !!a.link);
  if (!AD.timer && AD.list.length > 1) AD.timer = setInterval(() => { AD.i++; drawAd(); }, 6000);
}

/* ---------- إدارة العروض (للأدمن) ---------- */
let isAdmin = null;
async function checkAdmin() { if (isAdmin !== null || !token()) return; isAdmin = false; try { await rpc('admin_ads'); isAdmin = true; } catch { isAdmin = false; } window.WN_IS_ADMIN = isAdmin; if (isAdmin) ensureFab(); }
function fileToJpeg(file) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file), im = new Image();
    im.onload = () => {
      URL.revokeObjectURL(url); const LIM = 280000; let w = Math.min(960, im.width), out = '';
      for (let step = 0; step < 6; step++) {
        const h = Math.round(im.height * w / im.width), c = document.createElement('canvas'); c.width = w; c.height = h;
        const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.drawImage(im, 0, 0, w, h);
        for (let q = .82; q >= .4; q -= .14) { out = c.toDataURL('image/jpeg', q); if (out.length <= LIM) return res(out); }
        w = Math.round(w * .8);
      }
      rej(new Error('الصورة كبيرة جداً، اختر صورة أبسط'));
    };
    im.onerror = () => rej(new Error('تعذّر قراءة الصورة')); im.src = url;
  });
}
function openAdsAdmin() {
  if (document.querySelector('.overlay.pl-ads')) return;
  const L = layer('العروض والخصومات', `<button class="icon-btn" id="add" aria-label="إعلان جديد">${ic('plus')}</button>`); L.el.classList.add('pl-ads');
  let list = [];
  const draw = () => {
    try { sessionStorage.removeItem('wn-ads'); } catch { }
    L.body.innerHTML = list.length ? list.map(a => `<div class="pl-card pl-adm ${a.running ? '' : 'off'}">${a.image ? `<img src="${esc(a.image)}" alt="">` : ''}<div class="g"><b>${esc(a.title)}</b><small>${esc(a.body || '')}</small>
      <small class="m">${a.running ? 'يعمل الآن' : (a.active ? 'منتهٍ' : 'متوقف')} · نقرات: ${a.clicks ?? 0} · ينتهي: ${a.ends_at ? new Date(a.ends_at).toLocaleDateString('ar') : '—'}</small></div>
      <div class="pl-row"><button class="btn light" data-e="${a.id}">تعديل</button><button class="btn light" data-t="${a.id}">${a.active ? 'إيقاف' : 'تشغيل'}</button><button class="btn light" data-a="${a.id}">أرشفة</button></div></div>`).join('') : '<div class="pl-empty">لا توجد عروض بعد.<br>اضغط + لإضافة أول عرض.</div>';
    L.body.querySelectorAll('[data-e]').forEach(b => b.onclick = () => form(list.find(x => x.id == b.dataset.e)));
    L.body.querySelectorAll('[data-t]').forEach(b => b.onclick = async () => { const a = list.find(x => x.id == b.dataset.t); try { await rpc('admin_set_ad', { p_id: a.id, p_active: !a.active, p_archive: false }); load(); } catch (e) { toast(e.message, 'err'); } });
    L.body.querySelectorAll('[data-a]').forEach(b => b.onclick = async () => { if (!confirm('أرشفة هذا الإعلان؟ سيختفي من القائمة.')) return; try { await rpc('admin_set_ad', { p_id: +b.dataset.a, p_active: false, p_archive: true }); load(); } catch (e) { toast(e.message, 'err'); } });
  };
  async function load() { try { list = (await rpc('admin_ads')) || []; draw(); loadAds(); } catch (e) { L.body.innerHTML = `<div class="pl-empty">${esc(e.message)}</div>`; } }
  function form(a) {
    const F = layer(a ? 'تعديل عرض' : 'عرض جديد'); let img = a?.image || '';
    F.body.innerHTML = `<form class="pl-form"><div class="pl-pic" id="pic">${img ? `<img src="${esc(img)}">` : ic('image', 36) + '<span>اضغط لاختيار صورة</span>'}</div><input type="file" accept="image/*" id="file" hidden>
      <label><span>العنوان</span><input name="t" maxlength="60" required value="${esc(a?.title || '')}" placeholder="مثال: خصم 20% على التوصيل"></label>
      <label><span>الوصف (اختياري)</span><textarea name="b" maxlength="140" rows="2" placeholder="سطر قصير يظهر تحت العنوان">${esc(a?.body || '')}</textarea></label>
      <label><span>رابط عند الضغط (اختياري)</span><input name="l" dir="ltr" inputmode="url" placeholder="https://..." value="${esc(a?.link || '')}"></label>
      <label><span>نص الزر</span><input name="lb" maxlength="20" placeholder="افتح" value="${esc(a?.link_label || '')}"></label>
      <div class="pl-row2"><label><span>المدة (أيام)</span><input name="d" type="number" min="1" max="365" value="7" inputmode="numeric"></label><label><span>الترتيب</span><input name="s" type="number" value="${a?.sort ?? 0}" inputmode="numeric"></label></div>
      <label class="pl-chk"><input type="checkbox" name="ac" ${a ? (a.active ? 'checked' : '') : 'checked'}> يعمل مباشرة</label>
      <p class="auth-msg" id="msg"></p><button class="btn full big" type="submit">حفظ العرض</button></form>`;
    const f = F.body.querySelector('form'), msg = F.body.querySelector('#msg');
    F.body.querySelector('#pic').onclick = () => F.body.querySelector('#file').click();
    F.body.querySelector('#file').onchange = async e => { const file = e.target.files[0]; if (!file) return; try { img = await fileToJpeg(file); F.body.querySelector('#pic').innerHTML = `<img src="${img}">`; msg.textContent = ''; } catch (x) { msg.textContent = x.message; msg.className = 'auth-msg err show'; } };
    f.onsubmit = async ev => {
      ev.preventDefault(); const btn = f.querySelector('[type=submit]'); btn.disabled = true;
      let link = f.l.value.trim(); if (link && !/^https:\/\//i.test(link)) link = 'https://' + link;
      try { await rpc('admin_save_ad', { p_id: a?.id ?? null, p_title: f.t.value.trim(), p_body: f.b.value.trim() || null, p_image: img || null, p_link: link || null, p_label: f.lb.value.trim() || null, p_days: Math.max(1, parseInt(f.d.value) || 7), p_active: f.ac.checked, p_sort: parseInt(f.s.value) || 0 }); toast('تم حفظ العرض', 'ok'); F.close(); load(); }
      catch (x) { msg.textContent = x.message; msg.className = 'auth-msg err show'; btn.disabled = false; }
    };
  }
  L.el.querySelector('#add').onclick = () => form(null);
  load();
}
window.openAdsAdmin = openAdsAdmin;
function ensureFab() {
  if (!isAdmin || document.querySelector('.pl-fab')) return;
  const b = document.createElement('button'); b.className = 'pl-fab'; b.setAttribute('aria-label', 'العروض'); b.innerHTML = ic('mega', 24); b.onclick = openAdsAdmin; document.body.appendChild(b);
}

/* ---------- واجهة المحلات ---------- */
function openShop() {
  if (document.querySelector('.overlay.pl-shop')) return;
  const L = layer('المحلات والشحن'); L.el.classList.add('pl-shop');
  const draw = () => {
    const name = lget('cargo-shop'), pick = lget('cargo-pick'), ph = lget('wn-shop-phone');
    L.body.innerHTML = `<div class="pl-hero">${ic('shop', 40)}<h2>${name ? esc(name) : 'محلّك على «وين؟»'}</h2><p>أرسل بضاعة محلّك إلى أي مدينة، واستلم رمزاً للمستلم، واتابع شحناتك.</p></div>
      <button class="btn full big" id="ship">${ic('truck', 20)} شحن بضاعة جديدة</button>
      <button class="btn light full" id="mine">${ic('box', 20)} شحناتي وحالتها</button>
      <button class="btn light full" id="dlv">${ic('car', 20)} توصيل طلب داخل يبرود</button>
      <form class="pl-form pl-card" id="pf"><b>بيانات محلّك (تُحفظ على جهازك وتُملأ تلقائياً)</b>
        <label><span>اسم المحل</span><input name="n" maxlength="60" value="${esc(name)}" placeholder="مثال: ملابس الأمل"></label>
        <label><span>هاتف المحل</span><input name="p" dir="ltr" inputmode="tel" value="${esc(ph)}" placeholder="09xxxxxxxx"></label>
        <label><span>عنوان الاستلام (من أين يأخذ السائق البضاعة)</span><input name="a" maxlength="120" value="${esc(pick)}" placeholder="الشارع، قرب…"></label>
        <button class="btn light full" type="submit">حفظ بيانات المحل</button></form>
      <div class="pl-tips"><b>كيف يعمل؟</b><ol><li>اضغط «شحن بضاعة جديدة» واختر الرحلة.</li><li>اكتب بيانات المستلم والوزن.</li><li>تحصل على رمز تسليم ترسله للمستلم عبر واتساب.</li><li>الدفع نقداً عند التسليم.</li></ol></div>`;
    L.body.querySelector('#ship').onclick = () => { L.close(); window.openCargo?.(); };
    L.body.querySelector('#mine').onclick = () => { L.close(); window.openCargo?.(); setTimeout(() => document.querySelector('.cg-main [data-t=mine]')?.click(), 60); };
    L.body.querySelector('#dlv').onclick = () => { L.close(); document.querySelector('[data-act=start][data-kind=delivery]')?.click(); };
    L.body.querySelector('#pf').onsubmit = e => { e.preventDefault(); const f = e.target; lset('cargo-shop', f.n.value.trim()); lset('wn-shop-phone', f.p.value.trim()); lset('cargo-pick', f.a.value.trim()); toast('تم حفظ بيانات المحل', 'ok'); draw(); };
  };
  draw();
}
window.openShop = openShop;

/* ---------- قائمة الخدمات (الرئيسية) ---------- */
const SERVICES = {
  taxi: ['car', 'اطلب سيارة', 'تنقّل داخل يبرود', () => document.querySelector('[data-act=start][data-kind=taxi]')?.click()],
  dlv: ['zap', 'توصيل طلب', 'متور أو سيارة أو شاحنة', () => document.querySelector('[data-act=start][data-kind=delivery]')?.click()],
  cargo: ['truck', 'شحن البضائع', 'شاحنات بين المدن', () => window.openCargo?.()],
  bus: ['bus', 'حجز باص', 'رحلات بين المدن', () => window.openBuses?.()],
  shop: ['shop', 'المحلات', 'شحن بضاعة محلّك', () => openShop()],
  offers: ['percent', 'العروض', 'خصومات وعروض', () => window.wnTab?.('offers')],
};
function svcList() {
  let l = servicesCfg().filter(x => x.on && SERVICES[x.id]).map(x => [x.id, ...SERVICES[x.id].slice(0, 3).map((v, i) => i === 1 && x.label ? x.label : i === 2 && x.sub ? x.sub : v), SERVICES[x.id][3]]);
  if (S.get('dvk') === 'delivery' && !(window.WN_REMOTE?.services?.order)) { const i = l.findIndex(x => x[0] === 'dlv'); if (i > 0) l = [l[i], ...l.filter((_, j) => j !== i)]; }
  return l;
}
function hubHtml() {
  return `<div class="pl-hub"><div class="pl-hub-h"><b>الخدمات</b><small>اختر ما تحتاجه</small></div>` + svcList().map(s => `<button class="pl-svc" data-s="${s[0]}"><span class="pl-svc-i">${ic(s[1], 26)}</span><span class="g"><b>${esc(s[2])}</b><small>${esc(s[3])}</small></span><span class="pl-svc-a">${ic('back', 18)}</span></button>`).join('') + `</div>`;
}
/* customer.js يرسم القائمة بنفسه داخل الورقة (بلا وميض)، وplus.js يستدعي الدالتين فقط */
window.plHubHtml = hubHtml;
window.plService = k => { buzz(); SERVICES[k]?.[3](); };
function hubInit() {
  const sheet = document.querySelector('#sheet'); if (!sheet) return;
  const svc = sheet.querySelector('.svc'); if (!svc) return;
  if (sheet.querySelector('.pl-hub')) { svc.classList.add('pl-hidden'); return; }
  /* احتياط فقط: إن لم يرسمها customer.js */
  svc.insertAdjacentHTML('afterend', hubHtml());
  svc.classList.add('pl-hidden');
  sheet.querySelector('.pl-hub').onclick = e => { const b = e.target.closest('[data-s]'); if (b) window.plService(b.dataset.s); };
}

/* ---------- شاشة الإعدادات ---------- */
function openSettings() {
  if (document.querySelector('.overlay.pl-set')) return;
  const L = layer('الإعدادات'); L.el.classList.add('pl-set');
  const seg = (k, opts) => `<div class="pl-seg" data-k="${k}">${opts.map(([v, l]) => `<button data-v="${v}" class="${String(S.get(k)) === v ? 'on' : ''}">${l}</button>`).join('')}</div>`;
  const sw = (k, ico, t, d) => `<div class="pl-opt">${ic(ico, 22)}<span class="g"><b>${t}</b><small>${d}</small></span><label class="pl-sw"><input type="checkbox" data-sw="${k}" ${S.get(k) !== '0' ? 'checked' : ''}><i></i></label></div>`;
  const sup = (window.WN_REMOTE?.support?.phone || '+963933712979').replace(/[^\d+]/g, '');
  L.body.innerHTML = `
    <h4 class="pl-sec">المظهر</h4>
    <div class="pl-card"><div class="pl-opt">${ic('moon', 22)}<span class="g"><b>المظهر</b><small>فاتح، ليلي، أو حسب الجهاز</small></span></div>${seg('theme', [['light', 'فاتح'], ['dark', 'ليلي'], ['auto', 'تلقائي']])}
      <div class="pl-opt">${ic('text', 22)}<span class="g"><b>حجم الخط</b><small>كبّر النصوص لتسهيل القراءة</small></span></div>${seg('size', [['0', 'صغير'], ['1', 'عادي'], ['2', 'كبير'], ['3', 'كبير جداً']])}
      ${sw('motion', 'zap', 'الحركات والانتقالات', 'أوقفها لتوفير البطارية')}</div>
    <h4 class="pl-sec">الخريطة والطلبات</h4>
    <div class="pl-card">${sw('cars', 'car', 'سيارات تزيينية على الخريطة', 'للجمال فقط، وليست سيارات حقيقية')}
      <div class="pl-opt">${ic('pin', 22)}<span class="g"><b>الخدمة المفضّلة</b><small>أي خدمة تظهر أولاً</small></span></div>${seg('dvk', [['taxi', 'سيارة'], ['delivery', 'توصيل']])}
      ${sw('vib', 'vib', 'الاهتزاز عند اللمس', 'ردّ فعل خفيف عند الضغط على الأزرار')}
      ${sw('ads', 'percent', 'شريط العروض', 'عروض وخصومات التطبيق في أعلى الشاشة')}</div>
    <h4 class="pl-sec">الصوت والسهولة</h4>
    <div class="pl-card">${sw('sound', 'sound', 'أصوات التنبيه', 'نغمة عند وصول رسالة أو طلب')}
      ${sw('hc', 'contrast', 'تباين عالٍ', 'ألوان أوضح وحدود أقوى للقراءة')}
      ${sw('wt', 'text', 'خط عريض', 'نصوص أثقل لسهولة القراءة')}
      ${sw('bigtap', 'target', 'أزرار كبيرة', 'مساحة لمس أوسع للأزرار')}
      ${sw('lite', 'battery', 'وضع التوفير', 'يوقف الحركات والسيارات التزيينية ويقلّل التحديث وبيانات الإنترنت')}</div>
    <h4 class="pl-sec">الإشعارات والتثبيت</h4>
    <div class="pl-card"><button class="pl-opt btn-like" id="notif">${ic('bell', 22)}<span class="g"><b>تفعيل الإشعارات</b><small id="ns">${'Notification' in window ? (Notification.permission === 'granted' ? 'مفعّلة' : Notification.permission === 'denied' ? 'محظورة من إعدادات المتصفح' : 'اضغط للسماح') : 'غير مدعومة على هذا الجهاز'}</small></span></button>
      <button class="pl-opt btn-like" id="inst">${ic('down', 22)}<span class="g"><b>تثبيت التطبيق على الشاشة الرئيسية</b><small>يعمل كتطبيق كامل</small></span></button></div>
    <h4 class="pl-sec">الخدمات</h4>
    <div class="pl-card"><button class="pl-opt btn-like" data-go="shop">${ic('shop', 22)}<span class="g"><b>واجهة المحلات</b><small>شحن بضاعة محلّك</small></span></button>
      <button class="pl-opt btn-like" data-go="cargo">${ic('truck', 22)}<span class="g"><b>شحناتي</b><small>تتبّع شحناتك</small></span></button>
      <button class="pl-opt btn-like" data-go="bus">${ic('bus', 22)}<span class="g"><b>حجوزات الباصات</b><small>ابحث واحجز مقعدك</small></span></button>
      ${isAdmin ? `<button class="pl-opt btn-like" data-go="ads">${ic('percent', 22)}<span class="g"><b>إدارة العروض</b><small>للأدمن فقط</small></span></button><button class="pl-opt btn-like" data-go="editor">${ic('sliders', 22)}<span class="g"><b>محرّر التطبيق</b><small>تحكّم كامل: الخدمات، النصوص، المظهر، الصيانة</small></span></button>` : ''}</div>
    <h4 class="pl-sec">القانونية</h4>
    <div class="pl-card"><button class="pl-opt btn-like" data-lg="terms">${ic('info', 22)}<span class="g"><b>الشروط والأحكام</b></span></button>
      <button class="pl-opt btn-like" data-lg="privacy">${ic('eye', 22)}<span class="g"><b>سياسة الخصوصية</b></span></button>
      <button class="pl-opt btn-like" data-lg="aup">${ic('check', 22)}<span class="g"><b>الاستخدام المقبول</b></span></button></div>
    <h4 class="pl-sec">الدعم والبيانات</h4>
    <div class="pl-card"><a class="pl-opt btn-like" href="tel:${esc(sup)}">${ic('phone', 22)}<span class="g"><b>اتصل بالدعم</b><small dir="ltr">${esc(sup)}</small></span></a>
      <a class="pl-opt btn-like" href="https://wa.me/${esc(sup.replace(/\D/g, ''))}" target="_blank" rel="noopener">${ic('chat', 22)}<span class="g"><b>راسل الدعم واتساب</b><small>للشكاوى والاقتراحات</small></span></a>
      <button class="pl-opt btn-like" id="share">${ic('share', 22)}<span class="g"><b>شارك التطبيق</b><small>أرسله لأصدقائك</small></span></button>
      <button class="pl-opt btn-like" id="refresh">${ic('zap', 22)}<span class="g"><b>تحديث التطبيق</b><small>مسح الذاكرة المؤقتة وجلب أحدث نسخة</small></span></button>
      <button class="pl-opt btn-like" id="reset">${ic('trash', 22)}<span class="g"><b>إعادة الإعدادات</b><small>يرجع كل شيء كما كان (لا يحذف حسابك)</small></span></button></div>
    <p class="pl-ver">«وين؟» · يبرود · الإصدار 5</p>`;
  L.body.querySelectorAll('.pl-seg').forEach(g => g.onclick = e => {
    const b = e.target.closest('button'); if (!b) return; buzz(); const k = g.dataset.k, v = b.dataset.v;
    g.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
    if (k === 'theme') { if (v === 'auto') S.set('theme', 'auto'); else { S.set('theme', v); const d = document.body.classList.contains('dark'); if ((v === 'dark') !== d) toggleTheme(); } } else S.set(k, v);
  });
  L.body.querySelectorAll('[data-sw]').forEach(i => i.onchange = () => { S.set(i.dataset.sw, i.checked ? '1' : '0'); if (i.dataset.sw === 'ads') drawAd(); if (i.dataset.sw === 'lite') { carsToggle(); } });
  L.body.querySelectorAll('[data-lg]').forEach(b => b.onclick = () => openLegal(b.dataset.lg));
  L.body.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { L.close(); ({ shop: openShop, cargo: () => window.openCargo?.(), bus: () => window.openBuses?.(), ads: openAdsAdmin, editor: openEditor })[b.dataset.go](); });
  L.body.querySelector('#notif').onclick = async () => { if (!('Notification' in window)) return; try { const r = await Notification.requestPermission(); L.body.querySelector('#ns').textContent = r === 'granted' ? 'مفعّلة' : 'لم يتم السماح'; } catch { } };
  L.body.querySelector('#inst').onclick = async () => { if (deferred) { deferred.prompt(); deferred = null; } else toast('من قائمة المتصفح اختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية»', 'ok'); };
  L.body.querySelector('#share').onclick = async () => { const d = { title: 'وين؟', text: 'جرّب تطبيق «وين؟» للتكسي والتوصيل والشحن', url: location.origin }; try { if (navigator.share) await navigator.share(d); else { await navigator.clipboard.writeText(d.url); toast('تم نسخ رابط التطبيق', 'ok'); } } catch { } };
  L.body.querySelector('#refresh').onclick = async () => { try { (await navigator.serviceWorker?.getRegistrations?.())?.forEach(r => r.unregister()); (await caches?.keys?.())?.forEach(k => caches.delete(k)); } catch { } toast('جارٍ التحديث…', 'ok'); setTimeout(() => location.reload(), 600); };
  L.body.querySelector('#reset').onclick = () => { if (!confirm('إعادة كل الإعدادات؟')) return; try { localStorage.removeItem('wn-set'); } catch { } S.d = {}; applySettings(); L.close(); toast('تمت إعادة الإعدادات', 'ok'); };
}
window.openSettings = openSettings;
let deferred = null; addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; });

function injectSettingsRow() {
  const menu = document.querySelector('.menu'); if (!menu || menu.querySelector('.pl-menu-row')) return;
  const b = document.createElement('button'); b.className = 'menu-row pl-menu-row'; b.innerHTML = `${ic('gear', 22)}<span class="grow">الإعدادات</span>`; b.onclick = openSettings; menu.prepend(b);
}

/* ---------- سيارات تزيينية على الخريطة ---------- */
let LMap = null, cars = [], carTimer = null, carsBusy = false;
(function trapLeaflet() {
  const hook = L => { try { L.Map.addInitHook(function () { LMap = this; setTimeout(carsInit, 400); }); } catch { } };
  if (window.L?.Map) { hook(window.L); return; }
  let val; try {
    Object.defineProperty(window, 'L', { configurable: true, get: () => val, set: v => { val = v; if (v?.Map) hook(v); } });
  } catch { }
})();
const CAR_SVG = '<svg viewBox="0 0 24 40" width="22" height="36"><rect x="3" y="2" width="18" height="36" rx="7" fill="#111" stroke="#fff" stroke-width="1.6"/><rect x="6" y="9" width="12" height="7" rx="2" fill="#9fb4c7"/><rect x="6" y="25" width="12" height="5" rx="2" fill="#9fb4c7"/><rect x="8" y="4" width="8" height="2" rx="1" fill="#c9a24a"/></svg>';
async function carsInit() {
  if (carsBusy || !LMap || !window.L || cars.length || S.get('cars') === '0' || S.get('lite') === '1') return; carsBusy = true;
  try {
    const c = LMap.getCenter(); let dir = [];
    try { dir = (await rpc('directory_v2', { p_lat: c.lat, p_lng: c.lng })) || []; } catch { }
    let offices = dir.filter(x => x.role === 'office');
    if (!offices.length) offices = [{ name: 'مكتب تكسي يبرود', state: 'live' }, { name: 'مكتب الأمين', state: 'offline' }, { name: 'مكتب النور', state: 'live' }];
    const n = Math.min(7, Math.max(4, offices.length)); const base = [33.9675, 36.6575];
    for (let i = 0; i < n; i++) {
      const o = offices[i % offices.length];
      const car = { o, lat: base[0] + (Math.random() - .5) * .014, lng: base[1] + (Math.random() - .5) * .016, h: Math.random() * 360, v: .00002 + Math.random() * .00002 };
      car.m = L.marker([car.lat, car.lng], { icon: L.divIcon({ className: 'pl-car', html: `<div class="pl-car-i">${CAR_SVG}</div>`, iconSize: [22, 36], iconAnchor: [11, 18] }), zIndexOffset: -500, keyboard: false }).addTo(LMap);
      car.m.on('click', () => {
        const open = car.o.state === 'live';
        L.popup({ closeButton: false, className: 'pl-pop', offset: [0, -14] }).setLatLng([car.lat, car.lng]).setContent(`<div class="pl-pop-i"><b>${esc(car.o.name || 'مكتب')}</b><span class="pl-st ${open ? 'ok' : 'bad'}">${open ? 'مفتوح' : 'مغلق'}</span><small>تمثيل توضيحي</small></div>`).openOn(LMap);
      });
      cars.push(car);
    }
    clearInterval(carTimer); carTimer = setInterval(stepCars, 140);
  } finally { carsBusy = false; }
}
function stepCars() {
  if (!LMap || !LMap._container?.isConnected) { clearInterval(carTimer); carTimer = null; cars.forEach(c => c.m.remove()); cars = []; LMap = null; return; }
  const base = [33.9675, 36.6575];
  for (const c of cars) {
    if (Math.random() < .04) c.h += (Math.random() - .5) * 110;
    const dx = c.lat - base[0], dy = c.lng - base[1];
    if (Math.hypot(dx * 1.1, dy) > .011) { const back = Math.atan2(-dx, -dy) * 180 / Math.PI; c.h = back; }
    const r = c.h * Math.PI / 180; c.lat += Math.cos(r) * c.v; c.lng += Math.sin(r) * c.v * 1.15;
    c.m.setLatLng([c.lat, c.lng]); const el = c.m.getElement()?.firstChild; if (el) el.style.transform = `rotate(${180 - c.h}deg)`;
  }
}
function carsToggle() {
  const on = S.get('cars') !== '0' && S.get('lite') !== '1';
  cars.forEach(c => { const el = c.m.getElement(); if (el) el.style.display = on ? '' : 'none'; });
  if (on && LMap && !cars.length) carsInit();
}

/* ---------- المراقب ---------- */
let t0 = 0;
function tick() { clearTimeout(t0); t0 = setTimeout(() => { swapLogos(); hubInit(); injectSettingsRow(); if (!AD.loaded && document.querySelector('#sheet')) { AD.loaded = true; loadAds(); } else if (document.querySelector('#sheet') && !document.querySelector('.pl-ad') && AD.list.length && !AD.closed) drawAd(); checkAdmin(); }, 120); }
brandInit(); applySettings();
new MutationObserver(tick).observe(document.documentElement, { childList: true, subtree: true });
tick();
document.addEventListener('click', e => { if (e.target.closest('button,.btn')) buzz(); }, true);
