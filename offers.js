// تبويب «العروض والخصومات» للزبون (بديل الدليل). المحتوى من جدول العروض الذي يديره الأدمن + خصومات النظام المعلنة.
import { esc, money } from './utils.js';
import { ic } from './icons.js';

export async function renderOffers(pane, { db }) {
  pane.innerHTML = `<div class="page ofr"><h2 class="ph">العروض والخصومات</h2><div class="spin mid"></div></div>`;
  let list = [], promo = null;
  try { list = (await (window.wnOffers ? window.wnOffers() : db.rpc('ads_active').then(r => r.data))) || []; } catch { }
  try { const { data } = await db.rpc('public_promos'); promo = data; } catch { }
  if (!pane.isConnected) return;
  const sys = [];
  if (promo?.first_ride_discount > 0) sys.push(['gift', 'خصم أول رحلة', `${money(promo.first_ride_discount)} على أول طلب لك`]);
  if (promo?.referral_credit > 0) sys.push(['users', 'ادعُ صديقاً', `رصيد ${money(promo.referral_credit)} لك عند أول رحلة له (من حسابي ← الإحالة)`]);
  pane.innerHTML = `<div class="page ofr"><h2 class="ph">العروض والخصومات</h2>
    ${sys.map(([i, t, d]) => `<div class="ofr-sys">${ic(i, 24)}<div><b>${t}</b><small>${esc(d)}</small></div></div>`).join('')}
    ${list.length ? list.map(a => `<article class="ofr-card ${a.link ? 'lnk' : ''}" data-id="${a.id}" data-l="${esc(a.link || '')}">${a.image ? `<img src="${esc(a.image)}" alt="" loading="lazy">` : `<div class="ofr-ph">${ic('percent', 40)}</div>`}
      <div class="ofr-b"><b>${esc(a.title)}</b>${a.body ? `<p>${esc(a.body)}</p>` : ''}${a.link ? `<span class="ofr-go">${esc(a.link_label || 'افتح العرض')}</span>` : ''}</div></article>`).join('')
      : `<div class="empty-st">${ic('percent', 44)}<h3>لا توجد عروض الآن</h3><p class="muted">تابعنا، نضيف عروضاً وخصومات باستمرار.</p></div>`}</div>`;
  pane.querySelectorAll('.ofr-card.lnk').forEach(c => c.onclick = () => { const l = c.dataset.l; if (!/^(https:\/\/|tel:)/i.test(l)) return; window.wnOfferClick?.(+c.dataset.id); window.open(l, '_blank', 'noopener'); });
}
