// Flats for sale and rent inside the DSR towers. Data: listings.json ("sample": true shows the sample labels;
// "phone": WhatsApp number with country code, digits only, e.g. "919900000000").
function wireFlats({ panel, badges, msg, onOpen, goTo, dsr }) {
  const mk = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; if (tag === 'button') e.type = 'button'; e.append(...kids); return e; };
  const s = { tower: null, floor: null, deal: 'all', flat: null };
  let data = null, model = dsr || null, boxes = {};
  const rupees = n => '₹' + n.toLocaleString('en-IN');
  const price = f => f.deal === 'rent' ? rupees(f.price) + '/month' : f.price >= 1e7 ? '₹' + (f.price / 1e7).toFixed(2) + ' Cr' : '₹' + Math.round(f.price / 1e5) + ' lakh';
  const id = f => f.tower + '-' + f.flat;
  const match = (f, skipFloor) => (!s.tower || f.tower === s.tower) && (skipFloor || !s.floor || f.floor === s.floor) && (s.deal === 'all' || f.deal === s.deal);
  const sample = () => data.sample ? mk('span', 'sampletag', 'Sample') : '';
  const isOpen = () => !panel.hidden;
  const paint = () => { if (model) model.band(s.tower, isOpen() ? (s.flat ? s.flat.floor : s.floor) : null); };

  function chips(list, now, pick, label) {
    const box = mk('div', 'chips plain'); box.setAttribute('role', 'group'); box.setAttribute('aria-label', label);
    for (const [value, text, off] of list) {
      const b = mk('button', value === now ? 'on' : '', text); b.setAttribute('aria-pressed', value === now);
      if (off) b.classList.add('none');
      b.onclick = () => pick(value); box.append(b);
    }
    return box;
  }
  function draw() {
    if (!data) { panel.replaceChildren(mk('div', 'row', 'Loading flats…')); return; }
    const keep = [...panel.querySelectorAll('.chips')].map(c => c.scrollLeft);
    if (s.flat) detail(); else list();
    [...panel.querySelectorAll('.chips')].forEach((c, i) => { c.scrollLeft = keep[i] || 0; const on = c.querySelector('.on'); if (on && (on.offsetLeft + on.offsetWidth > c.scrollLeft + c.clientWidth + c.offsetLeft || on.offsetLeft - c.offsetLeft < c.scrollLeft)) c.scrollLeft = on.offsetLeft - c.offsetLeft - c.clientWidth / 2; });
    paint();
  }
  function head(title, sub, back) {
    const h = mk('div', 'fhead'), t = mk('div', 'ftitle', mk('b', '', title), mk('small', '', sub)), x = mk('button', 'fx', '✕');
    x.setAttribute('aria-label', 'Close'); x.onclick = close;
    if (back) { const b = mk('button', 'fx', '‹'); b.setAttribute('aria-label', 'Back to the list'); b.onclick = back; h.append(b); }
    h.append(t, sample(), x); return h;
  }
  function list() {
    const towers = [...new Set(data.flats.map(f => f.tower))], flats = data.flats.filter(f => match(f));
    const n = d => flats.filter(f => f.deal === d).length;
    const body = mk('div', 'fbody');
    for (const f of flats) {
      const r = mk('button', 'row', mk('span', '', `${f.tower}-${f.flat} · ${f.bhk} BHK`, mk('small', '', `Floor ${f.floor} · ${f.sqft.toLocaleString('en-IN')} sq ft · ${f.facing}`)),
        mk('span', 'fprice', price(f), mk('small', f.deal, f.deal === 'rent' ? 'For rent' : 'For sale')));
      r.onclick = () => openFlat(f); body.append(r);
    }
    if (!flats.length) body.append(mk('div', 'row', 'No flats match. Try another floor or tower.'));
    const parts = [head(s.tower ? 'Tower ' + s.tower : data.project, `${n('sale')} for sale · ${n('rent')} for rent${s.floor ? ' on floor ' + s.floor : ''}`),
      chips([[null, 'All towers'], ...towers.map(t => [t, t])], s.tower, t => { s.tower = t; s.floor = null; draw(); if (t) show(); }, 'Tower')];
    if (s.tower) parts.push(chips([[null, 'All floors'], ...Array.from({ length: data.floors }, (_, i) => data.floors - i).map(f => [f, String(f), !data.flats.some(x => x.floor === f && match(x, true))])], s.floor, f => { s.floor = f; draw(); }, 'Floor'));
    parts.push(chips([['all', 'Sale and rent'], ['sale', 'For sale'], ['rent', 'For rent']], s.deal, d => { s.deal = d; draw(); }, 'Sale or rent'), body);
    panel.replaceChildren(...parts);
  }
  function detail() {
    const f = s.flat, dl = mk('dl', 'facts');
    for (const [k, v] of [['Size', f.sqft.toLocaleString('en-IN') + ' sq ft'], ['Floor', `${f.floor} of ${data.floors}`], ['Facing', f.facing], ['Furnishing', f.furnishing],
      [f.deal === 'sale' ? 'Per sq ft' : '', f.deal === 'sale' ? rupees(Math.round(f.price / f.sqft)) : '']]) if (v) dl.append(mk('dt', '', k), mk('dd', '', v));
    const link = location.origin + location.pathname + '#flat=' + id(f);
    const text = `Hi, I'm interested in flat ${id(f)} at ${data.project} (${f.bhk} BHK, floor ${f.floor}, ${price(f)}, for ${f.deal}).${data.sample ? ' [Sample listing]' : ''} ${link}`;
    const wa = mk('a', 'ask', 'Enquire on WhatsApp'); wa.href = `https://wa.me/${data.phone || ''}?text=${encodeURIComponent(text)}`; wa.target = '_blank'; wa.rel = 'noopener';
    const row = mk('div', 'fask', wa);
    if (data.phone) { const c = mk('a', 'call', 'Call'); c.href = 'tel:+' + data.phone; row.append(c); }
    const copy = mk('button', 'call', 'Copy link');
    copy.onclick = () => { const ok = () => { copy.textContent = 'Copied'; }; if (navigator.clipboard) navigator.clipboard.writeText(link).then(ok, () => msg(link)); else msg(link); };
    row.append(copy);
    panel.replaceChildren(head(`${id(f)} · ${f.bhk} BHK`, f.deal === 'rent' ? 'For rent' : 'For sale', () => { s.flat = null; draw(); }),
      mk('div', 'fbody', mk('div', 'bigprice', price(f)), dl, data.sample ? mk('p', 'fnote', 'Sample listing to show how this works. The flat, size and price are not real.') : '', row));
  }
  const show = () => { if (model && s.tower) goTo(model.where(s.tower)); };
  const reveal = () => { if (!isOpen()) { onOpen(); panel.hidden = false; } draw(); };
  function openFlat(f) { s.flat = f; const moved = s.tower !== f.tower; s.tower = f.tower; reveal(); if (moved) show(); }
  // first tap opens a tower; tapping that tower again picks the floor under the finger
  function openTower(name, floor) {
    const again = isOpen() && s.tower === name && !s.flat;
    s.floor = again && floor ? floor : null; s.tower = name || null; s.flat = null;
    reveal(); if (!again) show();
  }
  function close() { panel.hidden = true; paint(); }

  // small counts floating above each tower; clashing ones are hidden
  function frame(tops) {
    if (!data) return;
    const W = badges.clientWidth, H = badges.clientHeight, used = [];
    const order = [...tops].sort((a, b) => (b.name === s.tower) - (a.name === s.tower) || a.y - b.y);
    const seen = new Set();
    for (const t of order) {
      const x = (t.x + 1) / 2 * W, y = (1 - t.y) / 2 * H;
      if (!t.ahead || x < 0 || x > W || y < 20 || y > H) continue;
      if (used.some(([a, b]) => Math.abs(a - x) < 84 && Math.abs(b - y) < 30)) continue;
      used.push([x, y]); seen.add(t.name);
      const b = boxes[t.name], to = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%)`;
      if (b.style.transform !== to) b.style.transform = to;
      b.classList.toggle('on', isOpen() && s.tower === t.name);
    }
    for (const n in boxes) if (boxes[n].hidden === seen.has(n)) boxes[n].hidden = !seen.has(n);
  }
  function makeBadges() {
    for (const t of new Set(data.flats.map(f => f.tower))) {
      const n = d => data.flats.filter(f => f.tower === t && f.deal === d).length;
      const b = mk('button', 'badge', mk('b', '', t), mk('i', 'sale', String(n('sale'))), mk('i', 'rent', String(n('rent'))));
      b.setAttribute('aria-label', `Tower ${t}: ${n('sale')} for sale, ${n('rent')} for rent`); b.hidden = true;
      b.onclick = () => openTower(t); boxes[t] = b; badges.append(b);
    }
  }
  const fromLink = () => { const m = /^#flat=(.+)$/.exec(location.hash), f = m && data.flats.find(x => id(x) === decodeURIComponent(m[1])); if (f) openFlat(f); };
  fetch('listings.json', { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(d => { data = d; makeBadges(); fromLink(); if (isOpen()) draw(); addEventListener('hashchange', fromLink); })
    .catch(e => { console.warn(e); panel.replaceChildren(mk('div', 'row', 'The flats could not load. Refresh the page.')); });
  return { openTower, close, isOpen, model(m) { model = m; m.onframe(frame); if (s.tower && isOpen()) show(); paint(); } };
}
