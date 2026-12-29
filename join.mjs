// يجمع أجزاء كل ملف كبير ويزيل علامة pending من القائمة. يعمل داخل GitHub Actions فقط.
import { appendFileSync, existsSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
const list = JSON.parse(readFileSync('files.json', 'utf8'));
for (const f of list.files.filter(f => f.pending)) {
  const dir = f.path.replace(/^files\//, 'parts/').replace(/\.[^.]+$/, '');
  if (!/^parts\/[a-z0-9-]+$/.test(dir) || !/^files\/[a-z0-9-]+\.[a-z0-9]+$/.test(f.path) || !existsSync(dir)) continue;
  const parts = readdirSync(dir).sort();
  if (parts.length !== f.pending) throw new Error(`${dir}: ${parts.length} of ${f.pending} parts`);
  writeFileSync(f.path, '');
  for (const p of parts) appendFileSync(f.path, readFileSync(`${dir}/${p}`));
  if (statSync(f.path).size !== f.size) throw new Error(`${f.path}: wrong size`);
  delete f.pending;
}
rmSync('parts', { recursive: true, force: true });
writeFileSync('files.json', JSON.stringify(list, null, 1) + '\n');
