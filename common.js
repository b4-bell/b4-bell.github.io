// أدوات مشتركة بين صفحة الموقع وصفحة الرفع
const SUBJECTS = { math: ['رياضيات', '#CDBDF0'], science: ['علوم', '#F6C445'], other: ['عام', '#FFFBEF'] };
const GRADES = { 1: ['الصف الأول', '#58BCCB'], 2: ['الصف الثاني', '#E49341'], 3: ['الصف الثالث', '#D55658'], 4: ['الصف الرابع', '#A3C555'],
  0: ['كل الصفوف', 'linear-gradient(to left,#58BCCB 25%,#E49341 25% 50%,#D55658 50% 75%,#A3C555 75%)'] };
const TERMS = { 1: ['الفصل ١'], 2: ['الفصل ٢'], 0: ['عام للفصلين'] };
const KINDS = [
  [/^pdf$/, 'PDF', '#D55658'], [/^(pptx?|ppsx|key)$/, 'عرض', '#E49341'], [/^(docx?|rtf|txt|pages)$/, 'نص', '#58BCCB'],
  [/^(xlsx?|csv|numbers)$/, 'جدول', '#A3C555'], [/^(png|jpe?g|webp|gif|heic)$/, 'صورة', '#CDBDF0'],
  [/^(mp4|mov|webm|m4v)$/, 'فيديو', '#CDBDF0'], [/^(mp3|m4a|wav)$/, 'صوت', '#58BCCB'], [/^(zip|rar|7z)$/, 'مجلد', '#F6C445'],
];
const KEY = 'b4bell-key'; // وجوده يعني جهاز الإدارة
const isCode = c => /^[a-z0-9][a-z0-9-]{1,49}$/.test(c || '');
const statsBase = c => `https://${c}.goatcounter.com`;
const statId = f => f.path.replace(/^files\//, '').replace(/\.[^.]+$/, '');
const extOf = n => (/\.([a-z0-9]{1,8})$/i.exec(n || '')?.[1] || '').toLowerCase();
const kindOf = n => KINDS.find(k => k[0].test(extOf(n))) || [0, 'ملف', '#F6C445'];
const num = (n, o) => new Intl.NumberFormat('ar-EG', o).format(n);
const sizeText = b => b < 1048576 ? num(Math.max(1, Math.round(b / 1024))) + ' ك.ب' : num(b / 1048576, { maximumFractionDigits: 1 }) + ' م.ب';
function el(tag, props = {}, ...kids) { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; }
// اسم الملف عند التنزيل: العنوان + الامتداد
const saveName = f => f.title.replace(/[\\/:*?"<>|]+/g, ' ').trim() + '.' + extOf(f.path);
