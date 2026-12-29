// زر التثبيت: نافذة المتصفح مباشرة حيث تتوفر، وإلا خطوات قصيرة تناسب الجهاز
{
  const $ = id => document.getElementById(id), ua = navigator.userAgent;
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  const inApp = /Instagram|FBAN|FBAV|Snapchat|TikTok|musical_ly/i.test(ua), android = /Android/.test(ua);
  const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  let ask = null;
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  $('install').hidden = installed;
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e; });
  addEventListener('appinstalled', () => { ask = null; $('install').hidden = true; if ($('how').open) $('how').close(); });
  const steps = () => inApp ? ['فتح قائمة الصفحة (النقاط الثلاث)', `اختيار «الفتح في ${ios ? 'Safari' : 'Chrome'}» أو «المتصفح الخارجي»`, 'الضغط على «تثبيت على الجهاز» من هناك']
    : ios ? ['الضغط على زر المشاركة في المتصفح (مربع يخرج منه سهم)', 'اختيار «إضافة إلى الشاشة الرئيسية»', 'الضغط على «إضافة»']
    : android ? ['فتح قائمة المتصفح (النقاط الثلاث)', 'اختيار «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية»']
    : /Macintosh/.test(ua) && /Safari/.test(ua) && !/Chrome|Chromium/.test(ua) ? ['فتح قائمة «ملف» في Safari', 'اختيار «إضافة إلى Dock»']
    : /Firefox/.test(ua) ? ['فتح الموقع في Chrome أو Edge', 'الضغط على «تثبيت على الجهاز» من هناك']
    : ['فتح قائمة المتصفح (النقاط الثلاث)', 'اختيار تثبيت الموقع كتطبيق. إذا كان مثبتًا من قبل، يظهر خيار فتحه'];
  $('install').onclick = async () => {
    if (ask) { const e = ask; ask = null; e.prompt(); await e.userChoice; return; }
    $('steps').replaceChildren(...steps().map(t => el('li', { textContent: t })));
    $('how').showModal();
  };
  // التطبيق المثبت على الآيفون لا يقرأ مفتاح Safari ولا يعرض شريط العنوان: خمس ضغطات على الشعار تفتح صفحة الدخول (المفتاح مطلوب فيها)
  if (installed) document.querySelector('.qabl').addEventListener('click', e => { if (e.detail === 5) location.href = 'admin.html'; });
  $('how').onclick = e => { if (e.target === $('how')) $('how').close(); };
}
