export const roleNames = { customer: 'زبون', driver: 'سائق', motor: 'متور توصيل', truck: 'سائق شاحنة', office: 'مكتب تكسي', admin: 'مدير النظام' };
export const sizeNames = { small: 'صغير', medium: 'متوسط', large: 'كبير' };
const dNames = { searching: 'نبحث عن مندوب', accepted: 'تم قبول الطلب', on_the_way: 'المندوب في الطريق للاستلام', arrived: 'المندوب عند الاستلام', started: 'في الطريق للتسليم', completed: 'تم التسليم', cancelled: 'ملغى', no_driver: 'لم يرد أحد' };
export const stName = (s, kind) => (kind === 'delivery' ? dNames[s] : statusNames[s]) || s;
export const statusNames = {
  searching: 'نبحث عن سيارة', accepted: 'تم قبول الطلب', on_the_way: 'السيارة في الطريق إليك',
  arrived: 'وصلت السيارة', started: 'الرحلة جارية', completed: 'اكتملت الرحلة',
  cancelled: 'ملغاة', no_driver: 'لم يرد أحد',
};
export const vehicleNames = { economy: 'اقتصادي', comfort: 'مريح', motor: 'متور', car: 'سيارة', truck: 'شاحنة' };
// تفضيلات الجهاز (من شاشة الإعدادات). القيمة '0' = معطّل
export const pref = (k, d = '1') => { try { return (JSON.parse(localStorage.getItem('wn-set') || '{}') || {})[k] ?? d; } catch { return d; } };
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function toast(s, kind = '') {
  const t = document.querySelector('#toast'); if (!t) return;
  t.textContent = s; t.className = 'show ' + kind;
  clearTimeout(toast.timer); toast.timer = setTimeout(() => { t.className = ''; }, 3800);
}
export function setTheme() {
  let dark = false; try { dark = localStorage.getItem('ween-theme') === 'dark'; } catch {}
  document.body.classList.toggle('dark', dark);
}
export function toggleTheme() {
  const dark = !document.body.classList.contains('dark');
  document.body.classList.toggle('dark', dark);
  try { localStorage.setItem('ween-theme', dark ? 'dark' : 'light'); } catch {}
}
// أرقام عربية/فارسية -> لاتينية
export const latin = s => String(s ?? '').replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d));
export const money = n => (n == null ? '—' : Number(n).toLocaleString('en-US') + ' ل.س');
export const fmtTime = d => new Date(d).toLocaleTimeString('ar', { hour: '2-digit', minute: '2-digit' });
export const fmtDate = d => new Date(d).toLocaleDateString('ar', { day: 'numeric', month: 'short' });
export const fmtKm = m => m == null ? '—' : (m < 1000 ? Math.round(m) + ' م' : (m / 1000).toFixed(1) + ' كم');
export const ago = d => { const s = Math.max(0, (Date.now() - new Date(d)) / 1000); return s < 60 ? 'الآن' : s < 3600 ? 'منذ ' + Math.floor(s / 60) + ' د' : 'منذ ' + Math.floor(s / 3600) + ' س'; };
export const debounce = (f, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => f(...a), ms); }; };
export function hav(a, b, c, d) { const R = 6371000, r = x => x * Math.PI / 180, dl = r(c - a), dg = r(d - b); const h = Math.sin(dl / 2) ** 2 + Math.cos(r(a)) * Math.cos(r(c)) * Math.sin(dg / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); }

// رسائل الأخطاء بالعربية
export function errMsg(e) {
  const m = String(e?.message || e || '');
  if (m === 'rate_limited') return 'محاولات كثيرة. انتظر قليلاً ثم حاول مجدداً.';
  if (m === 'location_required') return 'فعّل الموقع أولاً ليتمكن الزبون من تتبعك.';
  if (m === 'pickup_too_far') return 'نقطة الانطلاق بعيدة أكثر من 500 م عن موقعك الحالي. حرّك الدبوس قرب موقعك.';
  if (m === 'device_required') return 'تعذّر التحقق من جهازك. أعد تحميل التطبيق وحاول مجدداً.';
  if (m === 'mock_location') return 'تم رصد موقع وهمي. عطّل تطبيقات تغيير الموقع ثم حاول مجدداً.';
  if (/^account_restricted/.test(m)) { const mn = +m.split(':')[1]; return mn ? 'حسابك مقيّد مؤقتاً بسبب إلغاءات متكررة. حاول بعد ' + (mn >= 60 ? Math.ceil(mn / 60) + ' ساعة' : mn + ' دقيقة') + '.' : 'تم تقييد هذا الحساب. تواصل مع الدعم.'; }
  if (/^price_too_low:/.test(m)) return 'السعر أقل من الحد الأدنى المسموح (' + Number(m.split(':')[1]).toLocaleString('en') + ' ل.س).';
  if (/^price_too_high:/.test(m)) return 'السعر أعلى من الحد الأقصى المسموح (' + Number(m.split(':')[1]).toLocaleString('en') + ' ل.س).';
  if (m === 'price_not_set') return 'سعر هذه الخدمة غير مضبوط بعد. تواصل مع الإدارة.';
  if (m === 'pin_required') return 'أدخل رمز البدء الذي يظهر على شاشة الزبون.';
  if (m === 'pin_locked') return 'تجاوزت عدد المحاولات. اطلب من الزبون مراجعة الدعم.';
  if (/Failed to fetch|NetworkError|Load failed/i.test(m)) return 'لا يوجد اتصال بالإنترنت.';
  if (/[؀-ۿ]/.test(m)) return m;
  if (/JWT|expired/i.test(m)) return 'انتهت الجلسة. سجّل الدخول مجدداً.';
  return 'حدث خطأ غير متوقع. حاول مرة أخرى.';
}
// عمليات بأمان: تعطّل الزر أثناء التنفيذ
export async function busy(btn, fn) {
  if (btn) { if (btn.disabled) return; btn.disabled = true; btn.classList.add('loading'); }
  try { return await fn(); } finally { if (btn && btn.isConnected) { btn.disabled = false; btn.classList.remove('loading'); } }
}

// نغمة قصيرة عند وصول طلب (تحتاج لمسة سابقة من المستخدم حتى يسمح المتصفح)
let _ac; document.addEventListener('pointerdown', () => { try { _ac ||= new (window.AudioContext || window.webkitAudioContext)(); _ac.resume?.(); } catch {} }, { once: false, passive: true });
export function beep() {
  try { if (!_ac || pref('sound') === '0') return; const t = _ac.currentTime; [0, .18].forEach((d, i) => { const o = _ac.createOscillator(), g = _ac.createGain(); o.frequency.value = i ? 988 : 784; g.gain.setValueAtTime(.0001, t + d); g.gain.exponentialRampToValueAtTime(.25, t + d + .02); g.gain.exponentialRampToValueAtTime(.0001, t + d + .16); o.connect(g).connect(_ac.destination); o.start(t + d); o.stop(t + d + .17); }); if (pref('vib') !== '0') navigator.vibrate?.([200, 100, 200]); } catch {}
}

// إشعارات المتصفح (تعمل عندما تكون الصفحة مفتوحة في الخلفية)
export const canNotify = () => 'Notification' in window;
export const notifyState = () => !canNotify() ? 'unsupported' : Notification.permission;
export async function askNotify() { if (!canNotify()) return 'unsupported'; try { return await Notification.requestPermission(); } catch { return 'denied'; } }
export async function notify(title, body = '', tag = 'wein') {
  try {
    if (!canNotify() || Notification.permission !== 'granted' || !document.hidden) return;
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg?.showNotification) reg.showNotification(title, { body, tag, icon: 'assets/logo.svg', badge: 'assets/logo.svg', vibrate: [200, 100, 200], dir: 'rtl', lang: 'ar' }); else new Notification(title, { body, tag });
  } catch { }
}
