{
  const $ = id => document.getElementById(id), KEY = 'b4bell-key', MAX = 95 * 1048576, PART = 20 * 1048576, SITE = 950 * 1048576; // حدود GitHub: ١٠٠ م.ب للملف و١ ج.ب للموقع
  // عنوان GitHub Pages: owner.github.io/repo أو owner.github.io
  const owner = location.hostname.split('.')[0], repo = location.pathname.split('/').filter(p => p && !p.endsWith('.html'))[0] || location.hostname;
  const api = `https://api.github.com/repos/${owner}/${repo}`;
  let key = '', branch = 'main', files = [], picked = [], busy = false;
  try { key = localStorage.getItem(KEY) || ''; } catch {}
  $('repo').textContent = repo;
  $('mk').href = `https://github.com/settings/personal-access-tokens/new?name=b4bell-upload&description=Website+upload&target_name=${owner}&expires_in=366&contents=write`;

  function msg(t, bad) { $('msg').textContent = t; $('msg').className = 'msg' + (bad ? ' bad' : ''); $('msg').hidden = !t; }
  async function gh(path, method = 'GET', body) {
    const r = await fetch(api + path, { method, cache: 'no-store', body: body && JSON.stringify(body),
      headers: { Authorization: 'Bearer ' + key, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' } });
    if (!r.ok) throw Object.assign(new Error('GitHub ' + r.status), { status: r.status });
    return r.json();
  }
  const why = e => e.status === 401 ? 'المفتاح غير صحيح أو انتهت مدته.' : e.status === 403 || e.status === 404 ? 'المفتاح لا يملك صلاحية الكتابة على مستودع الموقع.'
    : e.status ? `تعذّر الحفظ (${e.message}).` : 'تعذّر الاتصال. يُرجى التحقق من الإنترنت.';
  const b64 = blob => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1] || ''); r.onerror = no; r.readAsDataURL(blob); });

  async function readList(ref) {
    const f = await gh('/contents/files.json?ref=' + ref);
    return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(f.content.replace(/\s/g, '')), c => c.charCodeAt(0)))).files;
  }
  // كل حفظ عملية واحدة: الملفات مع القائمة معًا، فلا تظهر قائمة ناقصة
  // entries: مصفوفة، أو دالة تحسبها من أحدث قائمة
  async function save(change, entries, note) {
    for (let i = 0; ; i++) {
      const head = (await gh('/git/ref/heads/' + branch)).object.sha, base = (await gh('/git/commits/' + head)).tree.sha;
      const now = await readList(head), next = change(now), put = typeof entries === 'function' ? entries(now) : entries;
      const tree = await gh('/git/trees', 'POST', { base_tree: base, tree: [...put, { path: 'files.json', mode: '100644', type: 'blob', content: JSON.stringify({ files: next }, null, 1) + '\n' }] });
      const c = await gh('/git/commits', 'POST', { message: note, tree: tree.sha, parents: [head] });
      try { await gh('/git/refs/heads/' + branch, 'PATCH', { sha: c.sha }); files = next; return; }
      catch (e) { if (i > 1 || (e.status !== 422 && e.status !== 409)) throw e; } // تغيّر المستودع أثناء الحفظ: إعادة المحاولة
    }
  }
  function lock(on) { busy = on; $('send').disabled = on || !picked.length; for (const e of document.querySelectorAll('#rows button,#pick,#picks input,#picks select,#picks button,#out')) e.disabled = on; }
  async function work(start, done, fn) {
    if (busy) return; lock(true); msg(start);
    try { await fn(); msg(done); } catch (e) { msg(why(e), true); } finally { rows(); lock(false); }
  }

  const options = (map, v) => Object.entries(map).map(([k, x]) => el('option', { value: k, textContent: x[0], selected: k === String(v) }));
  function fields(f, id) {
    const t = el('input', { id: id + 't', value: f.title, required: true, maxLength: 120 }), s = el('select', { id: id + 's' }, ...options(SUBJECTS, f.subject)), g = el('select', { id: id + 'g' }, ...options(GRADES, f.grade)),
      m = el('select', { id: id + 'm', required: true }, el('option', { value: '', textContent: 'اختيار الفصل', disabled: true, selected: f.term === undefined }), ...options(TERMS, f.term));
    t.oninput = () => f.title = t.value; s.onchange = () => f.subject = s.value; g.onchange = () => f.grade = +g.value; m.onchange = () => f.term = +m.value;
    return [el('label', { htmlFor: t.id, textContent: 'العنوان الظاهر في الموقع' }), t, el('div', { className: 'three' },
      el('div', {}, el('label', { htmlFor: s.id, textContent: 'المادة' }), s), el('div', {}, el('label', { htmlFor: m.id, textContent: 'الفصل' }), m), el('div', {}, el('label', { htmlFor: g.id, textContent: 'الصف' }), g))];
  }
  function picks() {
    $('picks').replaceChildren(...picked.map((p, i) => {
      const x = el('button', { type: 'button', className: 'btn line', textContent: 'استبعاد' }); x.onclick = () => { picked.splice(i, 1); picks(); };
      return el('div', { className: 'pick' }, el('div', { className: 'row' }, el('div', {}, el('bdi', { textContent: p.file.name }), el('small', { textContent: sizeText(p.file.size) })), x), ...fields(p, 'p' + i));
    }));
    $('send').disabled = busy || !picked.length;
  }
  function add(list) {
    const no = [];
    for (const file of list) {
      const x = extOf(file.name);
      if (file.size > MAX) no.push(`«${file.name}» أكبر من ٩٥ م.ب.`);
      else if (!file.size) no.push(`«${file.name}» فارغ.`);
      else if (!x || /^(x?html?|svg|m?js|xml|xsl)$/.test(x)) no.push(`«${file.name}» لا يُرفع بهذه الصيغة. يمكن ضغطه ZIP أولًا.`);
      else picked.push({ file, title: file.name.slice(0, -x.length - 1).replace(/_/g, ' '), subject: 'math', grade: 3 });
    }
    msg(no.join(' '), true); picks();
  }
  $('pick').onchange = e => { add(e.target.files); e.target.value = ''; };
  for (const t of ['dragover', 'dragleave', 'drop']) $('drop').addEventListener(t, e => { e.preventDefault(); $('drop').classList.toggle('over', t === 'dragover'); if (t === 'drop' && !busy) add(e.dataTransfer.files); });

  $('upF').onsubmit = e => { e.preventDefault(); if (!picked.length) return;
    const room = SITE - files.reduce((n, f) => n + f.size, 0);
    if (picked.reduce((n, p) => n + p.file.size, 0) > room) return msg(`المساحة المتبقية في الموقع ${sizeText(Math.max(0, room))}. يمكن حذف ملفات قديمة أولًا.`, true);
    const big = picked.some(p => p.file.size > PART);
    work('جارٍ الرفع…', big ? 'تم الرفع. الملفات الكبيرة تُجهَّز تلقائيًا، وتظهر للزوار خلال ٣ إلى ٥ دقائق تقريبًا.' : 'تم الرفع. يظهر الملف للزوار خلال دقيقة أو دقيقتين.', async () => {
      const entries = [], fresh = [], stamp = Date.now().toString(36);
      for (const [i, p] of picked.entries()) {
        const id = `${stamp}-${i + 1}`, path = `files/${id}.${extOf(p.file.name)}`, parts = Math.ceil(p.file.size / PART);
        for (let n = 0; n < parts; n++) {
          msg(`جارٍ رفع الملف ${num(i + 1)} من ${num(picked.length)}` + (parts > 1 ? `، اكتمل ${num(Math.round(n / parts * 100))}٪` : '') + '…');
          const blob = await gh('/git/blobs', 'POST', { content: await b64(p.file.slice(n * PART, (n + 1) * PART)), encoding: 'base64' });
          entries.push({ path: parts > 1 ? partPath(id, n) : path, mode: '100644', type: 'blob', sha: blob.sha });
        }
        const f = { path, title: p.title.trim(), subject: p.subject, grade: p.grade, term: p.term, size: p.file.size };
        if (parts > 1) f.pending = parts; // يجمعها join.mjs في GitHub ثم يزيل العلامة
        fresh.push(f);
      }
      await save(old => [...fresh, ...old], entries, 'Add files'); picked = []; picks();
    }); };

  const partPath = (id, n) => `parts/${id}/${String(n).padStart(2, '0')}`;
  // ما يُحذف من المستودع لهذا الملف، سواء اكتمل تجميعه أم لا
  const gone = path => now => {
    const f = now.find(x => x.path === path); if (!f) return [];
    const id = path.slice(6).replace(/\.[^.]+$/, '');
    return (f.pending ? Array.from({ length: f.pending }, (_, n) => partPath(id, n)) : [path]).map(p => ({ path: p, mode: '100644', type: 'blob', sha: null }));
  };
  function rows() {
    $('used').textContent = `المساحة المستخدمة: ${sizeText(files.reduce((n, f) => n + f.size, 0))} من ${sizeText(SITE)}`;
    $('rows').replaceChildren(...(files.length ? files.map((f, i) => {
      const ed = el('button', { className: 'btn line', textContent: 'تعديل' }), rm = el('button', { className: 'btn line', textContent: 'حذف' });
      const row = el('div', { className: 'row' }, el('div', {}, f.title, el('small', { textContent: `${(SUBJECTS[f.subject] || SUBJECTS.other)[0]} · ${f.term === undefined ? 'بدون فصل' : TERMS[f.term][0]} · ${(GRADES[f.grade] || GRADES[0])[0]} · ${sizeText(f.size)}` + (f.pending ? ' · قيد التجهيز' : '') })), ed, rm);
      rm.onclick = () => { if (rm.dataset.sure) return work('جارٍ الحذف…', 'تم الحذف. يختفي الملف من الموقع خلال دقيقة أو دقيقتين.', () => save(old => old.filter(x => x.path !== f.path), gone(f.path), 'Remove file'));
        rm.dataset.sure = 1; rm.textContent = 'تأكيد الحذف'; };
      ed.onclick = () => { const d = { ...f }, form = el('form', { className: 'pick' }, ...fields(d, 'e' + i), el('br'), el('button', { className: 'btn', textContent: 'حفظ التعديل' }));
        form.onsubmit = e => { e.preventDefault(); d.title = d.title.trim(); work('جارٍ الحفظ…', 'تم حفظ التعديل.', () => save(old => old.map(x => x.path === f.path ? { ...x, title: d.title, subject: d.subject, grade: d.grade, term: d.term } : x), [], 'Edit file')); };
        row.replaceWith(form); };
      return row;
    }) : [el('p', { textContent: 'لا توجد ملفات بعد.' })]));
  }
  async function open() {
    const r = await gh(''); if (!r.permissions?.push) throw Object.assign(new Error(), { status: 403 });
    branch = r.default_branch; files = await readList(branch);
    $('login').hidden = true; $('up').hidden = $('have').hidden = false; rows();
  }
  $('keyF').onsubmit = async e => { e.preventDefault(); key = $('key').value.trim(); msg('جارٍ التحقق…');
    try { await open(); try { localStorage.setItem(KEY, key); } catch {} $('key').value = ''; msg(''); } catch (x) { key = ''; msg(why(x), true); } };
  $('out').onclick = () => { try { localStorage.removeItem(KEY); } catch {} location.reload(); };
  if (key) open().catch(x => msg(why(x), true));
}
