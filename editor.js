// محرّر الأدمن المتقدم: يتحكم المدير بالخدمات والنصوص والمظهر والإعلان العام والصيانة والعناصر المخفية، دون إعادة نشر.
import { esc, toast } from './utils.js';
import { ic } from './icons.js';
import { rpc, apply, refresh, okColor, okSel, cleanCss, servicesCfg, DEFAULT_ORDER } from './remote.js';

const NAMES = { taxi: ['اطلب سيارة', 'تنقّل داخل يبرود'], dlv: ['توصيل طلب', 'متور أو سيارة أو شاحنة'], cargo: ['شحن البضائع', 'شاحنات بين المدن'], bus: ['حجز باص', 'رحلات بين المدن'], shop: ['المحلات', 'شحن بضاعة محلّك'], offers: ['العروض', 'خصومات وعروض'] };
const KEYS = ['services', 'theme', 'texts', 'notice', 'maintenance', 'support', 'hide'];

export function openEditor() {
  if (document.querySelector('.wn-ed')) return;
  const el = document.createElement('div'); el.className = 'overlay pl wn-ed';
  el.innerHTML = `<header class="top"><button class="icon-btn" data-x aria-label="رجوع">${ic('back')}</button><div class="ttl">محرّر التطبيق</div><span style="width:40px"></span></header>
    <nav class="ed-tabs"></nav><div class="pl-body ed-body"></div>
    <div class="ed-bar"><button class="btn light" data-pv>معاينة</button><button class="btn" data-save>حفظ ونشر للجميع</button></div>`;
  document.body.appendChild(el); el.querySelector('[data-x]').onclick = () => { el.remove(); apply(JSON.parse(localStorage.getItem('wn-cfg') || '{}').c || {}); };
  const body = el.querySelector('.ed-body');
  const C = JSON.parse(JSON.stringify(window.WN_REMOTE || {})); delete C._v;
  C.services ||= {}; C.theme ||= {}; C.texts ||= []; C.notice ||= {}; C.maintenance ||= {}; C.support ||= {}; C.hide ||= [];
  const dirty = new Set(); const mark = k => dirty.add(k);
  const TABS = [['svc', 'الخدمات', 'layers'], ['look', 'المظهر', 'palette'], ['txt', 'النصوص', 'text'], ['msg', 'الإعلان والصيانة', 'bellring'], ['adv', 'متقدم', 'sliders']];
  let tab = 'svc';
  const nav = el.querySelector('.ed-tabs');
  const drawTabs = () => { nav.innerHTML = TABS.map(([k, l, i]) => `<button class="${k === tab ? 'on' : ''}" data-t="${k}">${ic(i, 16)} ${l}</button>`).join(''); nav.querySelectorAll('button').forEach(b => b.onclick = () => { tab = b.dataset.t; draw(); }); };
  const sw = (k, on) => `<label class="pl-sw"><input type="checkbox" data-k="${k}" ${on ? 'checked' : ''}><i></i></label>`;

  function draw() {
    drawTabs();
    if (tab === 'svc') {
      const list = servicesCfg(); C.services.order = list.map(x => x.id);
      body.innerHTML = `<p class="pl-hint">اخفِ أو رتّب أو أعد تسمية خدمات الشاشة الرئيسية. «العروض» هي تبويب العروض والخصومات.</p>` + list.map((s, i) => `<div class="pl-card ed-row" data-id="${s.id}"><div class="ed-h"><b>${esc(NAMES[s.id][0])}</b><span class="ed-mv"><button data-up="${i}" aria-label="أعلى">${ic('back', 16)}</button><button data-dn="${i}" aria-label="أسفل">${ic('back', 16)}</button></span>${sw('on:' + s.id, s.on)}</div>
        <div class="pl-row2"><label><span>الاسم</span><input data-k="label:${s.id}" maxlength="30" value="${esc(s.label)}" placeholder="${esc(NAMES[s.id][0])}"></label><label><span>الوصف</span><input data-k="sub:${s.id}" maxlength="50" value="${esc(s.sub)}" placeholder="${esc(NAMES[s.id][1])}"></label></div></div>`).join('');
    } else if (tab === 'look') {
      const t = C.theme;
      body.innerHTML = `<div class="pl-card"><label class="ed-f"><span>لون التمييز</span><input type="color" data-k="accent" value="${okColor(t.accent) ? t.accent : '#06c167'}"></label>
        <label class="ed-f"><span>استدارة الزوايا: <b id="rv">${t.radius || 20}</b></span><input type="range" min="8" max="32" data-k="radius" value="${t.radius || 20}"></label>
        <button class="btn light" data-act="resetlook">إرجاع المظهر الافتراضي</button></div>
        <div class="pl-card"><b>CSS مخصص (لخبراء)</b><small class="muted">يُنقّى تلقائياً: يُمنع @import وurl() وسكربتات. يؤثر على كل المستخدمين.</small><textarea data-k="css" dir="ltr" rows="7" placeholder=".btn{letter-spacing:0}">${esc(t.css || '')}</textarea></div>`;
    } else if (tab === 'txt') {
      body.innerHTML = `<p class="pl-hint">استبدل أي نص يظهر في التطبيق بنص آخر (يعمل على كل الشاشات). اكتب النص كما يظهر تماماً.</p><div id="rows">${C.texts.map((r, i) => `<div class="pl-card ed-tr"><input data-a="${i}" maxlength="120" value="${esc(r[0])}" placeholder="النص الأصلي"><input data-b="${i}" maxlength="200" value="${esc(r[1])}" placeholder="النص الجديد"><button data-del="${i}" aria-label="حذف">${ic('trash', 18)}</button></div>`).join('')}</div><button class="btn light full" data-act="addtxt">${ic('plus', 18)} إضافة استبدال</button>`;
    } else if (tab === 'msg') {
      const n = C.notice, m = C.maintenance, s = C.support;
      body.innerHTML = `<div class="pl-card"><div class="ed-h"><b>شريط إعلان عام</b>${sw('n:on', n.on)}</div><label><span>النص</span><input data-k="n:text" maxlength="220" value="${esc(n.text || '')}" placeholder="مثال: خصم 20% اليوم على كل التوصيلات"></label>
        <div class="pl-seg" data-k="n:kind"><button data-v="info" class="${n.kind !== 'warn' ? 'on' : ''}">معلومة</button><button data-v="warn" class="${n.kind === 'warn' ? 'on' : ''}">تنبيه</button></div></div>
        <div class="pl-card"><div class="ed-h"><b>وضع الصيانة (يغلق واجهة الزبائن)</b>${sw('m:on', m.on)}</div><label><span>الرسالة</span><input data-k="m:text" maxlength="300" value="${esc(m.text || '')}" placeholder="نعود خلال ساعة"></label><small class="muted">إغلاق واجهة فقط؛ لا يمنع الطلبات من الخادم. المزوّدون والمدير غير متأثرين.</small></div>
        <div class="pl-card"><b>الدعم</b><label><span>رقم الدعم</span><input data-k="s:phone" dir="ltr" inputmode="tel" maxlength="20" value="${esc(s.phone || '')}" placeholder="+963933712979"></label></div>`;
    } else {
      body.innerHTML = `<div class="pl-card"><b>إخفاء عناصر (محدّد CSS، واحد في كل سطر)</b><small class="muted">مثال: .pl-ad أو [data-act=filter]</small><textarea data-k="hide" dir="ltr" rows="5">${esc(C.hide.join('\n'))}</textarea></div>
        <div class="pl-card"><b>سجل التغييرات</b><div id="log" class="muted">جارٍ التحميل…</div></div>
        <div class="pl-card"><b>إرجاع كل شيء للأصل</b><small class="muted">يحذف كل تخصيصات المحرّر من الخادم.</small><button class="btn light" data-act="resetall">إرجاع الإعدادات الافتراضية</button></div>`;
      rpc('admin_config_log').then(r => { const l = body.querySelector('#log'); if (l) l.innerHTML = (r || []).slice(0, 12).map(x => `<div class="ed-lg"><b>${esc(x.key)}</b> <span>${esc(x.by_name || '')} · ${new Date(x.at).toLocaleString('ar')}</span></div>`).join('') || 'لا تغييرات بعد'; }).catch(() => { });
    }
  }

  const val = e => e.type === 'checkbox' ? e.checked : e.value;
  const onChange = e => {
    const x = e.target; const k = x.dataset.k; if (!k) { if (x.dataset.a != null) { (C.texts[+x.dataset.a] ||= ['', ''])[0] = x.value; mark('texts'); } else if (x.dataset.b != null) { C.texts[+x.dataset.b][1] = x.value; mark('texts'); } return; }
    const [g, id] = k.split(':'); const v = val(x);
    if (g === 'on' || g === 'label' || g === 'sub') { (C.services[id] ||= {})[g] = v; mark('services'); }
    else if (g === 'n' || g === 'm' || g === 's') { const o = { n: C.notice, m: C.maintenance, s: C.support }[g]; o[id] = v; mark({ n: 'notice', m: 'maintenance', s: 'support' }[g]); }
    else if (k === 'accent' || k === 'radius' || k === 'css') { C.theme[k] = k === 'radius' ? +v : v; mark('theme'); if (k === 'radius') body.querySelector('#rv').textContent = v; }
    else if (k === 'hide') { C.hide = String(v).split('\n').map(s => s.trim()).filter(Boolean); mark('hide'); }
  };
  body.addEventListener('input', onChange); body.addEventListener('change', onChange);
  body.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.parentElement.dataset.k === 'n:kind') { C.notice.kind = b.dataset.v; mark('notice'); b.parentElement.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); return; }
    const mv = (i, d) => { const o = C.services.order; const j = i + d; if (j < 0 || j >= o.length) return; [o[i], o[j]] = [o[j], o[i]]; mark('services'); draw(); };
    if (b.dataset.up != null) return mv(+b.dataset.up, -1); if (b.dataset.dn != null) return mv(+b.dataset.dn, 1);
    if (b.dataset.del != null) { C.texts.splice(+b.dataset.del, 1); mark('texts'); return draw(); }
    if (b.dataset.act === 'addtxt') { if (C.texts.length >= 60) return toast('الحد الأقصى 60 استبدالاً', 'err'); C.texts.push(['', '']); mark('texts'); return draw(); }
    if (b.dataset.act === 'resetlook') { C.theme = {}; mark('theme'); return draw(); }
    if (b.dataset.act === 'resetall') { if (!confirm('حذف كل تخصيصات المحرّر؟')) return; b.disabled = true; Promise.all(KEYS.map(k => rpc('admin_reset_config', { p_key: k }).catch(() => { }))).then(() => refresh(true)).then(() => { toast('تمت الإعادة', 'ok'); el.remove(); }); }
  });
  const clean = () => { const o = JSON.parse(JSON.stringify(C)); o.texts = o.texts.filter(r => r[0]); o.hide = o.hide.filter(okSel); if (!okColor(o.theme.accent)) delete o.theme.accent; o.theme.css = cleanCss(o.theme.css); return o; };
  el.querySelector('[data-pv]').onclick = () => { apply(clean()); toast('معاينة على هذا الجهاز فقط (لم تُنشر)', 'ok'); };
  el.querySelector('[data-save]').onclick = async e => {
    const b = e.currentTarget; if (!dirty.size) return toast('لا تغييرات للحفظ'); const o = clean(); b.disabled = true;
    try {
      for (const k of dirty) await rpc('admin_set_config', { p_key: k, p_value: o[k] });
      dirty.clear(); await refresh(true); toast('تم النشر. تصل التغييرات للمستخدمين خلال دقائق', 'ok');
    } catch (x) { toast(x.message, 'err'); } finally { b.disabled = false; }
  };
  draw();
}
window.openEditor = openEditor;
