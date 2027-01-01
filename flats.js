// Flats for sale and rent inside the DSR towers. Data: listings.json ("sample": true shows the sample labels;
// "phone": WhatsApp number with country code, digits only, e.g. "919900000000").
function wireFlats({ panel, badges, msg, onOpen, goTo, dsr, quiet }) {
  const mk = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; if (tag === 'button') e.type = 'button'; e.append(...kids); return e; };
  const s = { tower: null, floor: null, deal: 'all', flat: null };
  let data = null, model = dsr || null, boxes = {};
  const rupees = n => '₹' + n.toLocaleString('en-IN');
  const price = f => f.deal === 'rent' ? rupees(f.price) + '/month' : f.price >= 1e7 ? '₹' + (f.price / 1e7).toFixed(2) + ' Cr' : '₹' + Math.round(f.price / 1e5) + ' lakh';
  const id = f => f.tower + '-' + f.flat;
  const match = (f, skipFloor) => (!s.tower || f.tower === s.tower) && (skipFloor || !s.floor || f.floor === s.floor) && (s.deal === 'all' || f.deal === s.deal);
  const isOpen = () => !panel.hidden;
  const paint = () => { if (model) model.band(s.tower, isOpen() ? (s.flat ? s.flat.floor : s.floor) : null); };

  const svg = d => { const t = document.createElement('template'); t.innerHTML = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`; return t.content; };
  function select(label, now, options, pick) {
    const e = mk('select'); e.setAttribute('aria-label', label);
    for (const [v, t] of options) e.append(new Option(t, v == null ? '' : v, false, v === now));
    e.onchange = () => pick(e.value); return e;
  }
  function draw() {
    if (!data) { panel.replaceChildren(mk('div', 'row', 'Loading flats…')); return; }
    if (s.flat) detail(); else list();
    paint();
  }
  function head(title, sub, back) {
    const h = mk('div', 'fhead'), t = mk('div', 'ftitle', mk('b', '', title), mk('small', '', ...[sub].flat())), x = mk('button', 'fx', svg('M6 6l12 12M18 6 6 18'));
    x.setAttribute('aria-label', 'Close'); x.onclick = close;
    if (back) { const b = mk('button', 'fx', svg('m14.5 6-6 6 6 6')); b.setAttribute('aria-label', 'Back to the list'); b.onclick = back; h.append(b); }
    h.append(t, x); return h;
  }
  function list() {
    const towers = [...new Set(data.flats.map(f => f.tower))], flats = data.flats.filter(f => match(f));
    const n = d => flats.filter(f => f.deal === d).length;
    const body = mk('div', 'fbody');
    for (const f of flats) {
      const r = mk('button', 'row', mk('span', '', `${f.bhk} BHK · ${f.sqft.toLocaleString('en-IN')} sq ft`, mk('small', '', `${f.tower}, floor ${f.floor} · ${f.facing.split('-').map(w => w[0].toUpperCase()).join('')} facing`)),
        mk('span', 'fprice', price(f), mk('small', f.deal, f.deal === 'rent' ? 'For rent' : 'For sale')));
      r.onclick = () => openFlat(f); body.append(r);
    }
    if (!flats.length) body.append(mk('div', 'row', 'No flats match. Try another floor or tower.'));
    const seg = mk('div', 'seg'); seg.setAttribute('role', 'group'); seg.setAttribute('aria-label', 'Sale or rent');
    for (const [v, t] of [['all', 'All'], ['sale', 'Buy'], ['rent', 'Rent']]) { const b = mk('button', s.deal === v ? 'on' : '', t); b.setAttribute('aria-pressed', s.deal === v); b.onclick = () => { s.deal = v; draw(); }; seg.append(b); }
    const per = f => data.flats.filter(x => x.floor === f && match(x, true)).length;
    const filters = mk('div', 'filters', select('Tower', s.tower, [[null, 'All towers'], ...towers.map(t => [t, 'Tower ' + t])], t => { s.tower = t || null; s.floor = null; draw(); show(); }),
      select('Floor', s.floor, [[null, 'Any floor'], ...Array.from({ length: data.floors }, (_, i) => data.floors - i).map(f => [f, `Floor ${f}` + (per(f) ? ` (${per(f)})` : ' (none)')])], f => { s.floor = +f || null; draw(); }), seg);
    const counts = [mk('span', 'sale', n('sale') + ' for sale'), ' · ', mk('span', 'rent', n('rent') + ' for rent'), data.sample ? ' · Sample data' : ''];
    const parts = [head(s.tower ? 'Tower ' + s.tower : data.project, counts), filters, body];
    panel.replaceChildren(...parts);
  }
  function detail() {
    const f = s.flat, dl = mk('dl', 'facts');
    for (const [k, v] of [['Size', f.sqft.toLocaleString('en-IN') + ' sq ft'], ['Floor', `${f.floor} of ${data.floors}`], ['Facing', f.facing], ['Furnishing', f.furnishing],
      [f.deal === 'sale' ? 'Per sq ft' : '', f.deal === 'sale' ? rupees(Math.round(f.price / f.sqft)) : '']]) if (v) dl.append(mk('div', '', mk('dt', '', k), mk('dd', '', v)));
    const link = location.origin + location.pathname + '#flat=' + id(f);
    const text = `Hi, I'm interested in flat ${id(f)} at ${data.project} (${f.bhk} BHK, floor ${f.floor}, ${price(f)}, for ${f.deal}).${data.sample ? ' [Sample listing]' : ''} ${link}`;
    const wa = mk('a', 'ask', 'Enquire on WhatsApp'); wa.href = `https://wa.me/${data.phone || ''}?text=${encodeURIComponent(text)}`; wa.target = '_blank'; wa.rel = 'noopener';
    const row = mk('div', 'fask', wa);
    if (data.phone) { const c = mk('a', 'call', 'Call'); c.href = 'tel:+' + data.phone; row.append(c); }
    const copy = mk('button', 'call', 'Copy link');
    copy.onclick = () => { const ok = () => { copy.textContent = 'Copied'; }; if (navigator.clipboard) navigator.clipboard.writeText(link).then(ok, () => msg(link)); else msg(link); };
    row.append(copy);
    panel.replaceChildren(head(`${id(f)} · ${f.bhk} BHK`, [mk('span', f.deal, f.deal === 'rent' ? 'For rent' : 'For sale'), data.sample ? ' · Sample data' : ''], () => { s.flat = null; draw(); }),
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
    if (quiet()) tops = [];
    const W = badges.clientWidth, H = badges.clientHeight, used = [];
    const order = [...tops].sort((a, b) => (b.name === s.tower) - (a.name === s.tower) || a.y - b.y);
    const seen = new Set();
    for (const t of order) {
      const x = (t.x + 1) / 2 * W, top = (1 - t.y) / 2 * H, y = top > -120 ? Math.max(top, 36) : top; // keep the label on screen while the tower is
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
