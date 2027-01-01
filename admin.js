{
  const $ = id => document.getElementById(id), MAX = 95 * 1048576, PART = 20 * 1048576, SITE = 950 * 1048576; // حدود GitHub: ١٠٠ م.ب للملف و١ ج.ب للموقع
  // عنوان GitHub Pages: owner.github.io/repo أو owner.github.io
  const owner = location.hostname.split('.')[0], repo = location.pathname.split('/').filter(p => p && !p.endsWith('.html'))[0] || location.hostname;
  const api = `https://api.github.com/repos/${owner}/${repo}`;
  let key = '', branch = 'main', files = [], stats = '', counts = {}, picked = [], busy = false;
  try { key = localStorage.getItem(KEY) || ''; } catch {}
  $('repo').textContent = repo;
  $('mk').href = `https://github.com/settings/personal-access-tokens/new?name=b4bell-upload&description=Website+upload&target_name=${owner}&expires_in=366&contents=write`;

  function msg(t, bad) { $('msg').textContent = t; $('msg').className = 'msg' + (bad ? ' bad' : ''); $('msg').hidden = !t; if (t && bad) $('msg').scrollIntoView({ block: 'nearest' }); }
  async function gh(path, method = 'GET', body) {
    const r = await fetch(api + path, { method, cache: 'no-store', body: body && JSON.stringify(body),
      headers: { Authorization: 'Bearer ' + key, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' } });
    if (!r.ok) throw Object.assign(new Error('GitHub ' + r.status), { status: r.status });
    return r.json();
  }
  const why = e => e.status === 401 ? 'المفتاح غير صحيح أو انتهت مدته.' : e.status === 403 || e.status === 404 ? 'المفتاح لا يملك صلاحية الكتابة على مستودع الموقع.'
    : e.status ? `تعذّر الحفظ (${e.message}).` : 'تعذّر الاتصال. يُرجى التحقق من الإنترنت.';
  const b64 = blob => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1] || ''); r.onerror = no; r.readAsDataURL(blob); });

  async function readDoc(ref) {
    const f = await gh('/contents/files.json?ref=' + ref);
    return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(f.content.replace(/\s/g, '')), c => c.charCodeAt(0))));
  }
  // كل حفظ عملية واحدة: الملفات مع القائمة معًا، فلا تظهر قائمة ناقصة
  // entries: مصفوفة، أو دالة تحسبها من أحدث قائمة
  async function save(change, entries, note) {
    for (let i = 0; ; i++) {
      const head = (await gh('/git/ref/heads/' + branch)).object.sha, base = (await gh('/git/commits/' + head)).tree.sha;
      const now = await readDoc(head), next = change(now), put = typeof entries === 'function' ? entries(now.files) : entries;
      const tree = await gh('/git/trees', 'POST', { base_tree: base, tree: [...put, { path: 'files.json', mode: '100644', type: 'blob', content: JSON.stringify(next, null, 1) + '\n' }] });
      const c = await gh('/git/commits', 'POST', { message: note, tree: tree.sha, parents: [head] });
      try { await gh('/git/refs/heads/' + branch, 'PATCH', { sha: c.sha }); files = next.files; stats = next.stats || ''; return; }
      catch (e) { if (i > 1 || (e.status !== 422 && e.status !== 409)) throw e; } // تغيّر المستودع أثناء الحفظ: إعادة المحاولة
    }
  }
  // تعديل قائمة الملفات فقط مع بقاء باقي الإعدادات
  const onFiles = fn => doc => ({ ...doc, files: fn(doc.files) });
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
    work('جارٍ الرفع…', big ? 'تم الرفع. الملفات الكبيرة تُجهَّز تلقائيًا، وتظهر للزوار خلال ٣ إلى ٥ دقائق تقريبًا، ثم يظهر الغلاف تلقائيًا.' : 'تم الرفع. يظهر الملف للزوار خلال دقيقة أو دقيقتين، ثم يظهر غلافه تلقائيًا.', async () => {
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
      await save(onFiles(old => [...fresh, ...old]), entries, 'Add files'); picked = []; picks();
    }); };

  const partPath = (id, n) => `parts/${id}/${String(n).padStart(2, '0')}`;
  // ما يُحذف من المستودع لهذا الملف، سواء اكتمل تجميعه أم لا
  const gone = path => now => {
    const f = now.find(x => x.path === path); if (!f) return [];
    const id = path.slice(6).replace(/\.[^.]+$/, '');
    return [...(f.pending ? Array.from({ length: f.pending }, (_, n) => partPath(id, n)) : [path]), ...(f.cover ? [f.cover] : [])].map(p => ({ path: p, mode: '100644', type: 'blob', sha: null }));
  };
  function rows() {
    board();
    $('used').textContent = `المساحة المستخدمة: ${sizeText(files.reduce((n, f) => n + f.size, 0))} من ${sizeText(SITE)}`;
    $('rows').replaceChildren(...(files.length ? files.map((f, i) => {
      const ed = el('button', { className: 'btn line', textContent: 'تعديل' }), rm = el('button', { className: 'btn line', textContent: 'حذف' });
      const row = el('div', { className: 'row' }, el('div', {}, f.title, el('small', { textContent: `${(SUBJECTS[f.subject] || SUBJECTS.other)[0]} · ${f.term === undefined ? 'بدون فصل' : TERMS[f.term][0]} · ${(GRADES[f.grade] || GRADES[0])[0]} · ${sizeText(f.size)}` + (f.pending ? ' · قيد التجهيز' : '') + (counts[f.path] === undefined ? '' : ` · التنزيلات: ${num(counts[f.path])}`) })), ed, rm);
      rm.onclick = () => { if (rm.dataset.sure) return work('جارٍ الحذف…', 'تم الحذف. يختفي الملف من الموقع خلال دقيقة أو دقيقتين.', () => save(onFiles(old => old.filter(x => x.path !== f.path)), gone(f.path), 'Remove file'));
        rm.dataset.sure = 1; rm.textContent = 'تأكيد الحذف'; };
      ed.onclick = () => { const d = { ...f }, form = el('form', { className: 'pick' }, ...fields(d, 'e' + i), el('br'), el('button', { className: 'btn', textContent: 'حفظ التعديل' }));
        form.onsubmit = e => { e.preventDefault(); d.title = d.title.trim(); work('جارٍ الحفظ…', 'تم حفظ التعديل.', () => save(onFiles(old => old.map(x => x.path === f.path ? { ...x, title: d.title, subject: d.subject, grade: d.grade, term: d.term } : x)), [], 'Edit file')); };
        row.replaceWith(form); };
      return row;
    }) : [el('p', { textContent: 'لا توجد ملفات بعد.' })]));
  }
  // ---------- الأقسام
  function tab() {
    const now = ['stats', 'upload', 'files'].find(t => '#' + t === location.hash) || 'stats';
    for (const a of $('tabs').children) a.toggleAttribute('aria-current', a.hash === '#' + now);
    for (const t of ['stats', 'upload', 'files']) $('p-' + t).hidden = t !== now;
  }
  addEventListener('hashchange', tab);

  // ---------- الإحصائيات
  const DAY = 864e5, iso = t => new Date(t).toISOString().slice(0, 10); // أيام GoatCounter بتوقيت UTC
  async function count(path, start) {
    // GoatCounter يحفظ الرد نفسه حتى ٤ ساعات، فلا تظهر الزيارة الجديدة فورًا
    const r = await fetch(`${statsBase(stats)}/counter/${encodeURIComponent('/' + path)}.json` + (start ? '?start=' + start : ''));
    if (r.status === 404) return 0; // لا توجد زيارات في هذه المدة
    if (!r.ok) throw new Error(r.status);
    return +(await r.json()).count.replace(/\D/g, '') || 0;
  }
  async function pool(jobs, size = 4) { // ٤ طلبات معًا كحد أقصى
    const out = []; let i = 0;
    await Promise.all(Array.from({ length: size }, async () => { while (i < jobs.length) { const n = i++; out[n] = await jobs[n](); } }));
    return out;
  }
  let run = 0;
  async function loadStats() {
    const me = ++run;
    $('setup').hidden = !!stats; $('charts').hidden = !stats; $('code').value = stats;
    if (!stats) return;
    $('sErr').hidden = true; $('sNote').textContent = 'جارٍ تحميل الأرقام…';
    try {
      const today = Date.parse(iso(Date.now())), days = Array.from({ length: 14 }, (_, i) => today - (13 - i) * DAY), starts = [...days.map(iso), iso(today - 29 * DAY), ''];
      const ready = files.filter(f => !f.pending);
      const got = await pool([...['home', 'downloads'].flatMap(p => starts.map(s => () => count(p, s))), ...ready.map(f => () => count('dl/' + statId(f)))]);
      if (me !== run) return;
      ['home', 'downloads'].forEach((p, k) => {
        const since = got.slice(k * 16, k * 16 + 16), daily = days.map((d, i) => ({ d, n: Math.max(0, since[i] - (i < 13 ? since[i + 1] : 0)) }));
        panel(p, { all: since[15], today: since[13], week: since[7], month: since[14] }, daily);
      });
      counts = Object.fromEntries(ready.map((f, i) => [f.path, got[32 + i]]));
      $('sNote').textContent = 'الأرقام تقريبية: الشخص الواحد يُحسب مرة كل ٨ ساعات تقريبًا، وبعض المتصفحات تمنع العدّ. زياراتك من هذا الجهاز لا تُحسب. الأرقام الجديدة قد تتأخر حتى ٤ ساعات، واليوم يبدأ ٤ صباحًا بتوقيت عُمان.';
      if (!busy && !document.querySelector('#rows form')) rows(); else board();
    } catch { if (me === run) { $('sNote').textContent = ''; $('sErr').hidden = false; } }
  }
  const dayName = (t, o) => new Intl.DateTimeFormat('ar-EG', { timeZone: 'UTC', ...o }).format(t);
  function panel(id, k, daily) {
    const box = $('c-' + id), top = Math.max(1, ...daily.map(x => x.n)), noun = id === 'home' ? 'زيارات' : 'تنزيلات';
    const bars = daily.map(x => {
      const label = `${dayName(x.d, { weekday: 'long', day: 'numeric', month: 'long' })}، ${noun}: ${num(x.n)}`;
      const b = el('i'); b.style.height = x.n ? Math.max(2, x.n / top * 100) + '%' : '0';
      const li = el('li', { tabIndex: 0 }, el('span', { className: 'plot' }, b), el('em', { textContent: dayName(x.d, { day: 'numeric' }) }));
      li.setAttribute('aria-label', label); li.dataset.tip = label; return li;
    });
    box.querySelector('.kpi').replaceChildren(el('strong', { textContent: num(k.all) }), el('span', { textContent: 'منذ البداية' }));
    box.querySelector('dl').replaceChildren(...[['اليوم', k.today], ['٧ أيام', k.week], ['٣٠ يومًا', k.month]].map(([t, n]) => el('div', {}, el('dt', { textContent: t }), el('dd', { textContent: num(n) }))));
    box.querySelector('ol').replaceChildren(...bars);
    box.querySelector('.max').textContent = `آخر ١٤ يومًا، أعلى يوم: ${num(Math.max(...daily.map(x => x.n)))}`;
  }
  // ما في الموقع: يعمل حتى قبل تفعيل العدّ
  function board() {
    const ranked = files.filter(f => counts[f.path] > 0).sort((a, b) => counts[b.path] - counts[a.path]).slice(0, 5), top = ranked.length ? counts[ranked[0].path] : 1;
    $('topBox').hidden = !stats;
    $('top').replaceChildren(...(ranked.length ? ranked.map(f => { const b = el('i'); b.style.width = counts[f.path] / top * 100 + '%';
      return el('li', {}, el('span', { textContent: f.title }), el('b', { textContent: num(counts[f.path]) }), el('div', {}, b)); }) : [el('li', { textContent: 'لا توجد تنزيلات محسوبة بعد.' })]));
    const cell = (s, t, g) => files.filter(f => f.subject === s && (f.term || 0) === t && (+f.grade === g || +f.grade === 0)).length;
    $('map').replaceChildren(...[1, 2, 3, 4].map(g => el('tr', {}, el('th', { scope: 'row', textContent: GRADES[g][0] }),
      ...['math', 'science'].flatMap(s => [1, 2, 0].map(t => { const n = cell(s, t, g); return el('td', { textContent: num(n), className: n ? '' : 'zero' }); })))));
    const used = files.reduce((n, f) => n + f.size, 0);
    $('meter').style.width = Math.min(100, used / SITE * 100) + '%';
    $('sum').textContent = `عدد الملفات: ${num(files.length)} · المساحة: ${sizeText(used)} من ${sizeText(SITE)}`;
  }
  for (const t of ['pointerover', 'focusin']) $('charts').addEventListener(t, e => {
    const li = e.target.closest('[data-tip]'); $('tip').hidden = !li; if (!li) return;
    $('tip').textContent = li.dataset.tip; const r = li.getBoundingClientRect(), w = $('tip').offsetWidth;
    $('tip').style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + 'px'; $('tip').style.top = r.top - $('tip').offsetHeight - 6 + 'px';
  });
  for (const t of ['pointerleave', 'focusout']) $('charts').addEventListener(t, () => $('tip').hidden = true);
  addEventListener('scroll', () => $('tip').hidden = true, { passive: true });
  $('again').onclick = loadStats;
  $('change').onclick = () => { $('setup').hidden = false; $('code').focus(); };
  $('statF').onsubmit = async e => {
    e.preventDefault();
    const code = $('code').value.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\.goatcounter\.com.*$/, '');
    if (!isCode(code)) return msg('اسم الحساب يتكون من حروف إنجليزية صغيرة وأرقام وشرطة فقط.', true);
    const old = stats; stats = code; msg('جارٍ التحقق من حساب الإحصائيات…');
    try { await count('home'); } catch { stats = old; return msg('لم يصل الموقع إلى الحساب. يلزم التحقق من الاسم، ومن تفعيل خيار Allow adding visitor counts وحفظه.', true); }
    stats = old;
    await work('جارٍ الحفظ…', 'تم تفعيل الإحصائيات. يبدأ العدّ للزوار خلال دقيقة أو دقيقتين.', () => save(doc => ({ ...doc, stats: code }), [], 'Set statistics account'));
    loadStats();
  };
  async function open() {
    const r = await gh(''); if (!r.permissions?.push) throw Object.assign(new Error(), { status: 403 });
    branch = r.default_branch; ({ files, stats = '' } = await readDoc(branch));
    $('login').hidden = true; $('panel').hidden = false; tab(); rows(); loadStats();
  }
  async function login(k) {
    key = k.replace(/[^\x21-\x7e]/g, ''); msg('جارٍ التحقق…'); // المسافات والأسطر الزائدة عند اللصق
    if (!/^(github_pat|gh[a-z])_/.test(key)) { key = ''; return msg('المنسوخ ليس المفتاح. يبدأ المفتاح بـ github_pat', true); }
    try { await open(); try { localStorage.setItem(KEY, key); } catch {} $('key').value = ''; msg(''); } catch (x) { key = ''; msg(why(x), true); }
  }
  $('keyF').onsubmit = e => { e.preventDefault(); login($('key').value); };
  $('paste').hidden = !navigator.clipboard?.readText;
  $('paste').onclick = async () => { let t; try { t = await navigator.clipboard.readText(); } catch { return msg('لم يسمح المتصفح باللصق. يمكن اللصق في الخانة يدويًا.', true); } login(t); };

  // الجهاز الجديد: الرابط من رمز QR ثم الرقم
  const code = location.hash.startsWith(LINK) ? location.hash.slice(LINK.length) : '';
  if (code) history.replaceState(null, '', location.pathname);
  if (code && !key) { $('pinF').hidden = false; $('byKey').hidden = true; }
  $('pinF').onsubmit = async e => { e.preventDefault(); msg('جارٍ التحقق…'); let k;
    try { k = await openKey(code, digits($('pin').value)); } catch { return msg('الرقم غير صحيح. يُرجى كتابته كما يظهر بجانب الرمز.', true); } login(k); };
  // الجهاز المفعّل: عرض الرمز والرقم
  let shut;
  $('link').onclick = async () => {
    $('link').disabled = true;
    try {
      const s = await sealKey(key), q = qrcode(0, 'L'); q.addData(location.origin + location.pathname + LINK + s.code); q.make();
      $('qr').innerHTML = q.createSvgTag({ cellSize: 4, margin: 16, scalable: true }); $('pinShow').textContent = s.pin; $('copy').textContent = 'نسخ المفتاح';
      $('pair').showModal(); clearTimeout(shut); shut = setTimeout(() => $('pair').close(), 180000);
    } finally { $('link').disabled = false; }
  };
  $('pair').onclose = () => { $('qr').replaceChildren(); $('pinShow').textContent = ''; };
  $('copy').onclick = async () => { try { await navigator.clipboard.writeText(key); $('copy').textContent = 'تم النسخ'; } catch { $('copy').textContent = 'تعذّر النسخ'; } };
  $('out').onclick = () => { try { localStorage.removeItem(KEY); } catch {} location.reload(); };
  if (key) open().catch(x => msg(why(x), true));
}
