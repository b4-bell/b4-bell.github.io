{
  const $ = id => document.getElementById(id);
  // أيقونة اللوحة تظهر فقط في المتصفح المحفوظ فيه مفتاح الإدارة
  try { $('mine').hidden = !localStorage.getItem(KEY); } catch {}
  let files = [], preview = false, grade = '', subject = '', term = '';
  // توحيد الحروف حتى يجد البحث «الأعداد» عند كتابة «الاعداد»
  const norm = s => s.toLowerCase().replace(/[\u064B-\u0652\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي');

  function icon(name) {
    const [, label, color] = kindOf(name), t = document.createElement('template');
    t.innerHTML = `<svg viewBox="0 0 110 128" aria-hidden="true"><path d="M8 128V18A12 12 0 0 1 20 6h52l30 30v92z" fill="#fff" stroke="#0B4F52" stroke-width="5"/><path d="M72 6v22a8 8 0 0 0 8 8h22z" fill="${color}" stroke="#0B4F52" stroke-width="5" stroke-linejoin="round"/><rect x="22" y="54" width="66" height="32" rx="9" fill="#0B4F52"/><text x="55" y="77" text-anchor="middle" fill="#FFFBEF" font-size="20" font-weight="700" font-family="inherit">${label}</text><path d="M24 102h62M40 116h46" stroke="${color}" stroke-width="7" stroke-linecap="round"/></svg>`;
    return t.content;
  }
  function card(f) {
    const s = SUBJECTS[f.subject] || SUBJECTS.other, g = GRADES[f.grade] || GRADES[0];
    const a = el('a', { className: 'btn', href: f.path, download: saveName(f) });
    a.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11M7 11l5 5 5-5M4 20h16"/></svg>تنزيل';
    a.setAttribute('aria-label', 'تنزيل ' + f.title);
    a.addEventListener('click', () => { hit('/dl/' + statId(f), f.title); hit('/downloads', 'كل التنزيلات'); });
    if (preview) a.onclick = e => { e.preventDefault(); say('هذا ملف تجريبي. التنزيل يعمل بعد نشر الموقع.'); };
    // الغلاف من الملف نفسه (covers.mjs)، وأيقونة النوع لما ليس له غلاف
    const pic = el('div', { className: 'pic' });
    if (/^covers\/[a-z0-9-]+\.jpg$/.test(f.cover || '')) {
      const img = el('img', { alt: '', loading: 'lazy', decoding: 'async', src: f.cover });
      img.onerror = () => { pic.classList.remove('cover'); pic.replaceChildren(icon(f.path)); };
      pic.classList.add('cover'); pic.append(img);
    } else pic.append(icon(f.path));
    pic.onclick = () => a.click();
    const li = el('li', { className: 'card' }, pic, el('div', { className: 'strip' }),
      el('div', { className: 'in' }, el('h5', { textContent: f.title }), el('p', { textContent: `${g[0]} · ${kindOf(f.path)[1]} · ${sizeText(f.size)}` }), a));
    li.style.setProperty('--c', s[1]); li.style.setProperty('--s', g[1]);
    return li;
  }
  // الإحصائيات: GoatCounter، بدون كوكيز وبدون ملفات خارجية في الصفحة. زيارات جهاز الإدارة لا تُحسب.
  let stats = '';
  function hit(path, title) {
    try { if (!isCode(stats) || navigator.webdriver || localStorage.getItem(KEY)) return; } catch {}
    const q = new URLSearchParams({ p: path, t: title, r: document.referrer, s: [screen.width, screen.height, devicePixelRatio || 1].join(), rnd: Math.random().toString(36).slice(2, 7) });
    const url = statsBase(stats) + '/count?' + q;
    try { if (navigator.sendBeacon(url)) return; } catch {}
    new Image().src = url;
  }
  let timer;
  function say(t) { $('say').textContent = t; $('say').hidden = false; clearTimeout(timer); timer = setTimeout(() => $('say').hidden = true, 4000); }
  // «قريبًا» على كل صف ليس له ملف. ملف «كل الصفوف» يُحسب لكل صف لأنه يظهر فيه.
  const hasFiles = g => files.some(f => +f.grade === 0 || String(f.grade) === g);
  function soon() {
    for (const b of $('grades').querySelectorAll('button')) {
      b.querySelector('small')?.remove();
      if (b.dataset.v && !hasFiles(b.dataset.v)) b.append(el('small', { textContent: 'قريبًا' }));
    }
  }
  const termOf = f => +f.term || 0;
  function draw() {
    const q = norm($('q').value.trim());
    const show = files.filter(f => (!grade || +f.grade === 0 || String(f.grade) === grade) && (!subject || f.subject === subject)
      && (!term || !termOf(f) || String(termOf(f)) === term) && norm(f.title).includes(q));
    // قسم لكل مادة، وداخله الفصل ١ والفصل ٢. الفصل الفارغ يظهر «قريبًا» إلا أثناء البحث.
    const sections = Object.entries(SUBJECTS).filter(([k]) => !subject || k === subject).map(([k, [name, color]]) => {
      const mine = show.filter(f => (SUBJECTS[f.subject] ? f.subject : 'other') === k);
      if (!mine.length && (q || k === 'other')) return '';
      const terms = ['1', '2', '0'].filter(t => !term || t === term || t === '0').map(t => {
        const here = mine.filter(f => String(termOf(f)) === t);
        if (!here.length && (q || t === '0' || k === 'other')) return '';
        const h = el('h4', { textContent: t === '0' ? 'ملفات عامة' : TERMS[t][0] });
        if (!here.length) h.append(el('small', { textContent: 'قريبًا' }));
        return el('div', { className: 'term' }, h, here.length ? el('ul', {}, ...here.map(card)) : '');
      });
      const box = el('section', { className: 'subject' }, el('h3', { textContent: name }), ...terms);
      box.style.setProperty('--c', color);
      return box;
    });
    $('list').replaceChildren(...(show.length ? sections : []));
    const wait = grade ? !hasFiles(grade) : !files.length;
    $('empty').hidden = show.length > 0;
    $('emptyT').textContent = !wait ? 'لا توجد ملفات بهذا الاختيار' : grade ? `ملفات ${GRADES[grade][0]} قريبًا` : 'الملفات قريبًا';
    $('emptyP').textContent = !wait ? 'يمكن تغيير الصف أو المادة أو الفصل أو كلمة البحث.' : 'كل ملف جديد سيظهر هنا جاهزًا للتنزيل المجاني.';
  }
  function group(id, set) {
    $(id).onclick = e => { const b = e.target.closest('button'); if (!b) return;
      for (const x of $(id).querySelectorAll('button')) x.setAttribute('aria-pressed', x === b);
      set(b.dataset.v); draw(); };
  }
  group('grades', v => grade = v); group('subjects', v => subject = v); group('terms', v => term = v);
  $('q').oninput = draw;
  fetch('files.json', { cache: 'no-cache' }).then(r => { if (!r.ok) throw r.status; return r.json(); }).then(d => {
    preview = !!d.preview; $('note').hidden = !preview; files = d.files.filter(f => !f.pending); soon(); draw();
    if (!preview) { stats = d.stats; hit('/home', document.title); }
  }).catch(() => { $('empty').hidden = false; $('emptyT').textContent = 'تعذّر تحميل قائمة الملفات'; $('emptyP').textContent = 'يمكن تحديث الصفحة والمحاولة مرة أخرى.'; });
}
