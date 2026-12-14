// صفحة التحميل: زر التثبيت من المتصفح (PWA) + إخفاء زر الـAPK إن لم يكن الملف موجوداً
const pwa = document.getElementById('pwa'), apk = document.getElementById('apk');
let ev = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); ev = e; pwa.hidden = false; });
pwa.addEventListener('click', async () => { if (!ev) return; ev.prompt(); try { await ev.userChoice; } catch { } ev = null; pwa.hidden = true; });
if (/iphone|ipad|ipod/i.test(navigator.userAgent)) { document.getElementById('ios').style.display = 'block'; apk.style.display = 'none'; }
fetch('ween.app.apk', { method: 'HEAD' }).then(r => {
  const t = r.headers.get('content-type') || '';
  if (!r.ok || /text\/html/.test(t)) { apk.removeAttribute('download'); apk.textContent = '🌐 فتح التطبيق'; apk.href = '/'; }
}).catch(() => { });
