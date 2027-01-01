// يصنع غلاف كل ملف من محتواه: الصفحة أو الشريحة الأولى، أو الصورة نفسها، أو لقطة من الفيديو. يعمل داخل GitHub Actions.
// «node covers.mjs need» يطبع الأدوات اللازمة للملفات التي بلا غلاف، والأمر دون إضافة يصنع الأغلفة.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const DIR = 'covers', list = JSON.parse(readFileSync('files.json', 'utf8'));
const OFFICE = /\.(pptx?|ppsx|docx?|rtf|txt|xlsx?|csv|od[tps])$/, IMAGE = /\.(png|jpe?g|webp|gif|heic|bmp|tiff?)$/, VIDEO = /\.(mp4|mov|webm|m4v|avi|mkv)$/, APPLE = /\.(pages|key|numbers)$/;
const kinds = [[/\.pdf$/, []], [OFFICE, ['libreoffice-core', 'libreoffice-impress', 'libreoffice-writer', 'libreoffice-calc', 'fonts-noto-core', 'fonts-hosny-amiri', 'fonts-crosextra-carlito', 'fonts-crosextra-caladea', 'fonts-liberation']],
  [IMAGE, []], [VIDEO, ['ffmpeg']], [APPLE, ['unzip']]];
const coverOf = f => f.path.replace(/^files\//, DIR + '/').replace(/\.[^.]+$/, '.jpg');
const todo = list.files.filter(f => !f.pending && /^files\/[a-z0-9-]+\.[a-z0-9]+$/.test(f.path) && kinds.some(([x]) => x.test(f.path)) && existsSync(f.path) && !(f.cover && existsSync(f.cover)));

if (process.argv[2] === 'need') {
  if (todo.length) console.log([...new Set(['poppler-utils', 'imagemagick', ...todo.flatMap(f => kinds.find(([x]) => x.test(f.path))[1])])].join(' '));
  process.exit();
}

const run = (cmd, args) => execFileSync(cmd, args, { timeout: 180000, stdio: ['ignore', 'pipe', 'inherit'], maxBuffer: 1 << 28 });
// مقاس موحّد: ٧٢٠ بكسل لأطول ضلع أفقي و٩٦٠ رأسيًا، دون قص ودون تكبير
const shrink = (src, out) => run('convert', [src + '[0]', '-auto-orient', '-background', 'white', '-alpha', 'remove', '-resize', '720x960>', '-strip', '-interlace', 'Plane', '-sampling-factor', '4:2:0', '-quality', '82', 'jpg:' + out]);
function page(pdf, out, tmp) {
  run('pdftoppm', ['-f', '1', '-l', '1', '-singlefile', '-cropbox', '-png', '-scale-to', '1440', pdf, join(tmp, 'page')]);
  shrink(join(tmp, 'page.png'), out);
}
mkdirSync(DIR, { recursive: true });
for (const f of todo) {
  const tmp = mkdtempSync(join(tmpdir(), 'cover-')), out = coverOf(f);
  try {
    if (/\.pdf$/.test(f.path)) page(f.path, out, tmp);
    else if (IMAGE.test(f.path)) shrink(f.path, out);
    else if (VIDEO.test(f.path)) {
      const shot = join(tmp, 'shot.png'); // بعد ثانية، لأن أول لقطة كثيرًا ما تكون فارغة
      for (const at of ['1', '0']) { run('ffmpeg', ['-v', 'error', '-y', '-ss', at, '-i', f.path, '-frames:v', '1', shot]); if (existsSync(shot)) break; }
      shrink(shot, out);
    } else if (APPLE.test(f.path)) { const p = join(tmp, 'preview.jpg'); writeFileSync(p, run('unzip', ['-p', f.path, 'preview.jpg'])); shrink(p, out); }
    else {
      run('soffice', ['-env:UserInstallation=file://' + join(tmp, 'profile'), '--headless', '--convert-to', 'pdf', '--outdir', tmp, f.path]);
      page(join(tmp, f.path.replace(/^files\//, '').replace(/\.[^.]+$/, '.pdf')), out, tmp);
    }
    if (!statSync(out).size) throw new Error('empty cover');
    f.cover = out; console.log('cover', out);
  } catch (e) { rmSync(out, { force: true }); console.log('::warning::no cover for ' + f.path + ': ' + e.message.split('\n')[0]); } // تبقى أيقونة النوع في البطاقة
  finally { rmSync(tmp, { recursive: true, force: true }); }
}
const used = new Set(list.files.map(f => f.cover));
for (const n of readdirSync(DIR)) if (!used.has(`${DIR}/${n}`)) rmSync(`${DIR}/${n}`); // أغلفة ملفات حُذفت
writeFileSync('files.json', JSON.stringify(list, null, 1) + '\n');
