{
  const $ = id => document.getElementById(id);
  let files = [], preview = false, grade = '', subject = '';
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
    if (preview) a.onclick = e => { e.preventDefault(); say('هذا ملف تجريبي. التنزيل يعمل بعد نشر الموقع.'); };
    const li = el('li', { className: 'card' }, el('div', { className: 'pic' }, icon(f.path)), el('div', { className: 'strip' }),
      el('div', { className: 'in' }, el('h3', { textContent: f.title }), el('p', { textContent: `${s[0]} · ${g[0]} · ${sizeText(f.size)}` }), a));
    li.style.setProperty('--c', s[1]); li.style.setProperty('--s', g[1]);
    return li;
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
  function draw() {
    const q = norm($('q').value.trim());
    const show = files.filter(f => (!grade || +f.grade === 0 || String(f.grade) === grade) && (!subject || f.subject === subject) && norm(f.title).includes(q));
    $('list').replaceChildren(...show.map(card));
    $('empty').hidden = show.length > 0;
    const wait = grade ? !hasFiles(grade) : !files.length;
    $('emptyT').textContent = !wait ? 'لا توجد ملفات بهذا الاختيار' : grade ? `ملفات ${GRADES[grade][0]} قريبًا` : 'الملفات قريبًا';
    $('emptyP').textContent = !wait ? 'يمكن تغيير الصف أو المادة أو كلمة البحث.' : 'كل ملف جديد سيظهر هنا جاهزًا للتنزيل المجاني.';
  }
  function group(id, set) {
    $(id).onclick = e => { const b = e.target.closest('button'); if (!b) return;
      for (const x of $(id).querySelectorAll('button')) x.setAttribute('aria-pressed', x === b);
      set(b.dataset.v); draw(); };
  }
  group('grades', v => grade = v); group('subjects', v => subject = v);
  $('q').oninput = draw;
  fetch('files.json', { cache: 'no-cache' }).then(r => { if (!r.ok) throw r.status; return r.json(); }).then(d => {
    preview = !!d.preview; $('note').hidden = !preview; files = d.files; soon(); draw();
  }).catch(() => { $('empty').hidden = false; $('emptyT').textContent = 'تعذّر تحميل قائمة الملفات'; $('emptyP').textContent = 'يمكن تحديث الصفحة والمحاولة مرة أخرى.'; });
}
