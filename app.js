(async () => {
  const $ = id => document.getElementById(id);
  const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
  // The note writes 番茄/蕃茄 and 滷/魯 both ways, so search treats them as the same.
  const same = s => s.toLowerCase().replaceAll('蕃', '番').replaceAll('魯', '滷');
  const day = d => d.replaceAll('-', '/');
  let data;
  try {
    const r = await fetch('recipes.json');
    if (!r.ok) throw new Error(r.status);
    data = await r.json();
  } catch (e) {
    $('none').textContent = '食譜沒有載入成功，請重新整理再試一次。';
    $('none').hidden = false;
    return;
  }
  const dishes = data.dishes;
  const dates = [...new Set(dishes.map(d => d.date))];
  $('count').textContent = dishes.length + ' 道菜，' + day(dates[0]) + ' 到 ' + day(dates.at(-1));

  const cards = dishes.map(d => {
    const pic = d.cover
      ? el('img', { className: 'pic', src: d.cover, alt: '', loading: 'lazy', decoding: 'async' })
      : el('span', { className: 'pic blank', textContent: '沒有照片' });
    const li = el('li', {}, el('a', { className: 'card', href: '#' + d.slug }, pic,
      el('span', { className: 'cap' }, el('b', { textContent: d.name }), el('small', { textContent: day(d.date) }))));
    $('grid').append(li);
    return li;
  });

  let date = '';
  const filter = () => {
    const q = same($('q').value.trim());
    let n = 0;
    dishes.forEach((d, i) => {
      const ok = (!date || d.date === date) && same(d.name + d.text).includes(q);
      cards[i].hidden = !ok;
      if (ok) n++;
    });
    $('none').hidden = n > 0;
  };
  for (const v of ['', ...dates]) {
    const b = el('button', { type: 'button', textContent: v ? day(v) : '全部' });
    b.setAttribute('aria-pressed', v === date);
    b.onclick = () => {
      date = v;
      for (const x of $('pills').children) x.setAttribute('aria-pressed', x === b);
      filter();
    };
    $('pills').append(b);
  }
  $('q').oninput = filter;
  data.wishlist.forEach(w => $('wish').append(el('li', { textContent: w })));

  const R = $('recipe'), B = $('box'), S = $('strip');
  let open = null, opener = null, fromHome = false, shots = [], at = 0, shotBtn = null;

  // Hash is #dish or #dish/3 for photo 3, so the phone's back button closes photo, then recipe.
  const route = () => {
    const [slug, n] = decodeURIComponent(location.hash.slice(1)).split('/');
    const d = dishes.find(x => x.slug === slug) || null;
    if (d !== open) d ? showRecipe(d) : hideRecipe();
    const i = d && n ? +n - 1 : -1;
    if (d && d.photos[i]) { if (B.hidden) showBox(i); } else hideBox();
  };
  const showRecipe = d => {
    open = d;
    const back = el('button', { type: 'button', textContent: '← 回到所有食譜' });
    back.onclick = closeRecipe;
    const body = el('article', { className: 'in' }, el('h2', { id: 'r-name', textContent: d.name }), el('time', { textContent: day(d.date), dateTime: d.date }), el('div', { className: 'text', textContent: d.text }));
    for (const v of d.videos) {
      const x = el('video', { controls: true, playsInline: true, preload: 'metadata', poster: v.poster, src: v.src });
      x.setAttribute('aria-label', d.name + ' 影片');
      body.append(x);
    }
    if (d.photos.length) {
      const g = el('div', { className: 'shots' });
      d.photos.forEach((p, i) => {
        const b = el('button', { type: 'button' }, el('img', { src: p.thumb, alt: d.name + ' 照片 ' + (i + 1), loading: 'lazy', decoding: 'async' }));
        b.onclick = () => { shotBtn = b; boxPushed = true; location.hash = d.slug + '/' + (i + 1); };
        g.append(b);
      });
      body.append(g);
    }
    R.replaceChildren(el('div', { className: 'bar' }, back), body);
    R.hidden = false;
    R.scrollTop = 0;
    $('home').inert = true;
    document.body.classList.add('lock');
    document.title = d.name + '｜阿嬤的食譜';
    R.focus();
  };
  const hideRecipe = () => {
    open = null;
    R.hidden = true;
    R.replaceChildren();
    $('home').inert = false;
    document.body.classList.remove('lock');
    document.title = '阿嬤的食譜';
    if (opener) opener.focus({ preventScroll: true });
    fromHome = false;
  };
  const closeRecipe = () => {
    if (fromHome) history.back();
    else { history.replaceState(null, '', location.pathname + location.search); route(); }
  };
  $('grid').onclick = e => { const a = e.target.closest('a'); if (a) { opener = a; fromHome = true; } };

  let boxPushed = false;
  const mark = i => {
    at = i;
    $('pos').textContent = i + 1 + ' / ' + shots.length;
    $('bp').disabled = i === 0;
    $('bn').disabled = i === shots.length - 1;
    for (const k of [i - 1, i, i + 1]) { const m = S.children[k]?.firstChild; if (m && !m.src) m.src = m.dataset.src; }
  };
  const showBox = i => {
    shots = open.photos;
    S.replaceChildren(...shots.map((p, k) => {
      const m = el('img', { alt: open.name + ' 照片 ' + (k + 1), width: p.w, height: p.h });
      m.dataset.src = p.src;
      return el('div', {}, m);
    }));
    B.hidden = false;
    R.inert = true;
    S.scrollLeft = i * S.clientWidth;
    mark(i);
    B.focus();
  };
  const hideBox = () => {
    if (B.hidden) return;
    B.hidden = true;
    S.replaceChildren();
    R.inert = false;
    boxPushed = false;
    if (open && shotBtn) shotBtn.focus({ preventScroll: true });
  };
  const closeBox = () => {
    if (boxPushed) history.back();
    else { history.replaceState(null, '', '#' + open.slug); route(); }
  };
  const go = k => { if (shots[at + k]) S.scrollTo({ left: (at + k) * S.clientWidth, behavior: 'smooth' }); };
  S.onscroll = () => { const i = Math.round(S.scrollLeft / S.clientWidth); if (i !== at && shots[i]) mark(i); };
  $('bp').onclick = () => go(-1);
  $('bn').onclick = () => go(1);
  $('bx').onclick = closeBox;
  addEventListener('resize', () => { if (!B.hidden) S.scrollLeft = at * S.clientWidth; });
  addEventListener('keydown', e => {
    if (!B.hidden) {
      if (e.key === 'Escape') closeBox();
      if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
      if (e.key === 'ArrowRight') { e.preventDefault(); go(1); }
    } else if (open && e.key === 'Escape') closeRecipe();
  });
  addEventListener('hashchange', route);
  addEventListener('popstate', route);
  route();
})();
