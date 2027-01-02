// Places people list: shown as 3D buildings on the map. Kept on this device (localStorage) until there is a database;
// "Copy link" carries the whole listing, so it also opens on other phones.
const STUDIO = 'https://claude.ai/artifact/AbKhqtdHa5qtvCq1BsrrWC';
function wirePlaces({ map, panel, labels, msg, closeOthers, flyTo, topView, nearby, locate, flyToTop }) {
  const mk = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; if (tag === 'button') e.type = 'button'; e.append(...kids); return e; };
  const btn = (cls, text, f) => { const b = mk('button', cls, text); b.onclick = f; return b; };
  const rupees = n => '₹' + n.toLocaleString('en-IN');
  const price = l => !l.price ? 'Price on request' : l.deal === 'rent' ? rupees(l.price) + '/month' : l.price >= 1e7 ? '₹' + +(l.price / 1e7).toFixed(2) + ' Cr' : l.price >= 1e5 ? '₹' + +(l.price / 1e5).toFixed(1) + ' lakh' : rupees(l.price);
  const pack = o => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const unpack = s => JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))));
  const num = (v, a, b, d) => { v = Number(v); return Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d; };
  const clean = p => { // everything from a link or storage is checked before use
    const l = p.l || {}, at = p.at;
    return { id: String(p.id || Date.now().toString(36)).replace(/\W/g, '').slice(0, 20), r: cleanRecipe(p.r),
      l: { deal: l.deal === 'sale' ? 'sale' : 'rent', type: ['Home', 'Shop', 'Office', 'Whole building', 'Land'].includes(l.type) ? l.type : 'Home', floor: l.floor == null ? null : Math.round(num(l.floor, 0, 39, 0)), price: num(l.price, 0, 1e11, 0), size: num(l.size, 0, 1e7, 0), bhk: Math.round(num(l.bhk, 0, 9, 0)), phone: String(l.phone || '').replace(/\D/g, '').slice(0, 15), name: String(l.name || '').slice(0, 60), ai: !!l.ai },
      at: at && Number.isFinite(at.lat) && Number.isFinite(at.lng) ? { lat: num(at.lat, -85, 85, 0), lng: num(at.lng, -180, 180, 0), turn: num(at.turn, -720, 720, 0), w: num(at.w, 3, 120, 10), d: num(at.d, 3, 120, 10), clear: num(at.clear, 0, 40, 6) } : null, photo: /^data:image\/jpeg;base64,/.test(p.photo) ? p.photo : '' };
  };
  const KEY = 'romPlaces'; let list = [], THREE = null, dsr = null, draft = null, tapping = false, open = null, outlines = null, tags = {};
  try { list = (JSON.parse(localStorage.getItem(KEY)) || []).map(clean).filter(p => p.at); } catch (e) { }
  const store = () => { try { localStorage.setItem(KEY, JSON.stringify(list)); } catch (e) { msg('This phone could not save the listing.'); } };
  const title = p => p.l.name || (p.l.type === 'Home' && p.l.bhk ? p.l.bhk + ' BHK home' : p.l.type);
  const where = l => l.type === 'Land' ? '' : l.floor == null ? 'Whole building' : l.floor ? 'Floor ' + l.floor : 'Ground floor';

  // ---- drawing ----
  function build(p) {
    const g = new THREE.Group(), { w, d } = p.at, box = (x, y, z, a, b, c, color, o = 1) => { const m = new THREE.Mesh(new THREE.BoxGeometry(a, b, c), new THREE.MeshLambertMaterial({ color, transparent: o < 1, opacity: o })); m.position.set(x, y + b / 2, z); m.frustumCulled = false; g.add(m); return m; };
    let high = 2;
    box(0, .05, 0, w + 2.6, .25, d + 2.6, '#FFB300');
    if (p.l.type === 'Land') {
      box(0, .3, 0, w, .1, d, '#FFDB80');
      for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) if (a || b) box(a * w / 2, .3, b * d / 2, .35, 1.7, .35, '#F0A400');
      for (const y of [.9, 1.5]) for (const s of [-1, 1]) { box(0, y, s * d / 2, w, .12, .12, '#F0A400'); box(s * w / 2, y, 0, .12, .12, d, '#F0A400'); }
    } else {
      const b = makeBuilding(THREE, p.r, w, d); b.position.y = .2; g.add(b); high = b.userData.height;
      if (p.l.floor != null && p.l.floor < p.r.floors) { const Y = b.userData.levels, f = p.l.floor, y = .2 + Y[f], t = Y[f + 1] - Y[f], m = box(0, y + .05, 0, w + 3.2, t - .1, d + 3.2, '#FFB300', .16); for (const q of [y, y + t - .18]) for (const s of [-1, 1]) { box(0, q, s * (d / 2 + 1.6), w + 3.4, .2, .2, '#FFB300'); box(s * (w / 2 + 1.6), q, 0, .2, .2, d + 3.4, '#FFB300'); } m.material.depthWrite = false; m.renderOrder = 6; }
    }
    const pick = new THREE.Mesh(new THREE.BoxGeometry(w + 2, high + 3, d + 2), new THREE.MeshBasicMaterial()); pick.position.y = (high + 3) / 2; pick.visible = false; pick.name = 'place:' + p.id; g.add(pick);
    p.high = high + 4; return g;
  }
  function put(p, rise) {
    if (!dsr) return;
    const g = build(p); dsr.put(p.id, g, p.at);
    if (rise && !matchMedia('(prefers-reduced-motion:reduce)').matches) { const t0 = performance.now(); g.scale.y = .02; const step = now => { const k = Math.min(1, (now - t0) / 1100) - 1; g.scale.y = Math.max(.02, 1 + 2.5 * k ** 3 + 1.5 * k ** 2); if (k < 0) requestAnimationFrame(step); }; requestAnimationFrame(step); }
  }
  // labels above each listed place
  function frame(project) {
    const W = labels.clientWidth, H = labels.clientHeight, all = draft && draft.at ? [...list, draft] : list, seen = new Set();
    for (const p of all) {
      let b = tags[p.id]; if (!b) { b = tags[p.id] = btn('ptag', '', () => show(p)); labels.append(b); }
      const text = p === draft ? (p.l.type === 'Land' ? 'Your land' : 'Your building') : price(p.l); if (b.textContent !== text) b.textContent = text;
      const q = project(p.at, p.high || 10), x = (q.x + 1) / 2 * W, y = (1 - q.y) / 2 * H;
      b.hidden = !q.ahead || x < 0 || x > W || y < 10 || y > H || map.getZoom() < 13; if (!b.hidden) b.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%)`;
      b.classList.toggle('on', p === open); seen.add(p.id);
    }
    for (const id in tags) if (!seen.has(id)) { tags[id].remove(); delete tags[id]; }
  }

  // ---- panel ----
  const svg = d => { const t = document.createElement('template'); t.innerHTML = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="${d}"/></svg>`; return t.content; };
  const head = (t, s) => { const x = btn('fx', '', () => { const p = open; close(); if (p) flyTo(p.at, p.high || 10); }); x.append(svg('M6 6l12 12M18 6 6 18')); x.setAttribute('aria-label', 'Close'); return mk('div', 'fhead', mk('div', 'ftitle', mk('b', '', t), mk('small', '', s || '')), x); };
  const panelWith = (...k) => { closeOthers(); panel.replaceChildren(...k); panel.hidden = false; };
  function close() {
    if (draft && dsr) { dsr.take(draft.id); if (draft.old) { const p = draft; p.at = p.old; delete p.old; list.push(p); put(p); } } draft = null; tapping = false; open = null; panel.hidden = true; document.body.classList.remove('placing');
  }
  // start: two ways to make the building
  function start() {
    close(); const ai = mk('a', 'way ai', mk('b', '', 'Photo to 3D with AI'), mk('small', '', 'Upload a photo of the front. AI builds it in 3D.')); ai.href = STUDIO; ai.target = '_blank'; ai.rel = 'noopener';
    const hand = btn('way', '', form); hand.append(mk('b', '', 'Choose it myself'), mk('small', '', 'Pick floors and colours. Good for land too.'));
    panelWith(head('List your place', 'Free. People contact you directly.'), ai, hand);
  }
  const STYLES = {
    'Small apartment': { bays: 3, groundRow: 'p', typicalRow: 'bwb', balcony: 'grille', band: '#FFFFFF', top: ['stairroom', 'tank'] },
    'Shops below, homes above': { bays: 3, groundRow: 's', typicalRow: 'bwb', balcony: 'grille', shade: true, top: ['stairroom', 'tank'] },
    'Independent house': { bays: 3, groundRow: 'wdw', typicalRow: 'wbw', balcony: 'solid', balconyColor: '#FFFFFF', compound: '#EFE6D6', trees: 2, roof: 'flat', top: ['stairroom'] },
    'Modern apartment': { bays: 4, groundRow: 'p', typicalRow: 'bWWb', balcony: 'glass', bayColors: ['', '#7A5A48', '#7A5A48', ''], band: '#FFFFFF', top: ['solar', 'stairroom'] },
    'Office or commercial': { bays: 4, groundRow: 'o', typicalRow: 'g', glass: '#4C7FA3', trim: '#4B545C', fins: '#FFFFFF', top: ['solar'] }
  };
  function form() {
    const f = mk('form', 'pform'), field = (label, e) => mk('label', '', label, e), sel = (id, o) => { const e = mk('select'); e.name = id; for (const v of o) e.append(Array.isArray(v) ? new Option(v[0], v[1]) : new Option(v)); return e; };
    const inp = (id, type, ph) => { const e = mk('input'); e.name = id; e.type = type; if (ph) e.placeholder = ph; if (type === 'number') e.inputMode = 'numeric'; return e; };
    const col = inp('wall', 'color'); col.value = '#f2ddb6'; const fl = inp('floors', 'number'); fl.value = 3; fl.min = 1; fl.max = 40; const type = sel('type', ['Home', 'Shop', 'Office', 'Whole building', 'Land']);
    const only = [field('Building looks like', sel('style', Object.keys(STYLES))), field('Floors in building', fl), field('Wall colour', col), field('Floor to list', sel('floor', [['Ground floor', 0], ...Array.from({ length: 20 }, (_, i) => ['Floor ' + (i + 1), i + 1])]))];
    const go = mk('button', 'ask', 'Next: tap your building'); go.type = 'submit'; go.style.cssText = 'grid-column:1/-1;width:100%';
    f.append(field('Rent or sell', sel('deal', [['Rent', 'rent'], ['Sell', 'sale']])), field('What is it?', type), ...only, field('Price (₹)', inp('price', 'number', '25000')), field('Size (sq ft)', inp('size', 'number', '900')), field('Bedrooms', sel('bhk', [['Not a home', 0], ['1 BHK', 1], ['2 BHK', 2], ['3 BHK', 3], ['4 BHK', 4]])), field('WhatsApp number', inp('phone', 'tel', '98450 00000')), field('Name', inp('name', 'text', 'Sri Lakshmi Nilaya')), go);
    f.elements.bhk.value = 2; f.elements.floor.value = 1;
    type.onchange = () => { const land = type.value === 'Land', home = type.value === 'Home'; only.forEach(x => { x.hidden = land; }); only[3].hidden = land || type.value === 'Whole building'; f.elements.bhk.closest('label').hidden = !home; go.textContent = land ? 'Next: tap your land' : 'Next: tap your building'; };
    f.onsubmit = e => { e.preventDefault(); const v = Object.fromEntries(new FormData(f)), floors = num(v.floors, 1, 40, 3);
      place(clean({ r: { ...STYLES[v.style], floors, wall: v.wall, sideWall: v.wall }, l: { ...v, floor: ['Land', 'Whole building'].includes(v.type) ? null : Math.min(floors - 1, +v.floor), bhk: v.type === 'Home' ? v.bhk : 0 } })); };
    panelWith(head('Your place', 'You can check everything before saving.'), f);
  }
  // choosing the spot: flat map from above, so the tap lands on the right building
  function place(p) {
    close(); draft = p; ask(); loadOutlines().catch(() => { });
  }
  function ask() {
    tapping = true; document.body.classList.add('placing'); const land = draft.l.type === 'Land';
    const here = btn('call', 'Go to my location', async () => {
      const p = draft; here.disabled = true; here.textContent = 'Finding you…';
      try { const at = await locate(); if (draft !== p || !tapping) return; flyToTop(at); panel.querySelector('.ftitle b').textContent = draft.l.type === 'Land' ? 'Now tap your land' : 'Now tap your building'; here.disabled = false; here.textContent = 'Go to my location again'; if (at.off > 40) msg(`The blue dot can be up to ${Math.round(at.off)} m off. Tap the right building.`); }
      catch (e) { if (draft !== p) return; here.disabled = false; here.textContent = 'Go to my location'; msg(e && e.code === 1 ? 'Location is blocked. Allow it for this site in your browser settings, or tap the map.' : 'Could not find you. Move the map and tap the spot.'); }
    }); here.style.width = '100%';
    panelWith(head(land ? 'Where is your land?' : 'Where is your building?', 'Move the map and tap the exact spot.'), here); tapping = true; topView();
  }
  const loadOutlines = () => outlines || (outlines = fetch('outlines.json?v=1').then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).catch(e => { outlines = null; throw e; }));
  async function tapAt(ll) {
    if (!tapping || !draft) return false; tapping = false;
    let at = null;
    if (draft.l.type !== 'Land') try {
      const o = await loadOutlines(), X = (ll.lng - o.lon) * o.kx, Z = -(ll.lat - o.lat) * o.ky; let far = 5;
      for (const b of o.b) { const dx = X - b[0] / 2, dz = Z - b[1] / 2; if (Math.abs(dx) > 90 || Math.abs(dz) > 90) continue;
        const a = b[4] * Math.PI / 180, u = dx * Math.cos(a) - dz * Math.sin(a), v = dx * Math.sin(a) + dz * Math.cos(a), out = Math.hypot(Math.max(0, Math.abs(u) - b[2] / 20), Math.max(0, Math.abs(v) - b[3] / 20));
        if (out < far) { far = out; at = { lat: o.lat - b[1] / 2 / o.ky, lng: o.lon + b[0] / 2 / o.kx, turn: b[4], w: Math.max(4, b[2] / 10 + .8), d: Math.max(4, b[3] / 10 + .8), clear: 6 }; } }
    } catch (e) { console.warn(e); }
    if (!draft) return true;
    msg(''); const side = draft.l.type === 'Land' ? Math.min(60, Math.max(9, Math.sqrt((draft.l.size || 1200) * .0929))) : 0;
    draft.at = at || { clear: 6, lat: ll.lat, lng: ll.lng, turn: 0, w: side || draft.r.width, d: side || draft.r.depth }; draft.found = !!at; confirm(true); return true;
  }
  const redraw = rise => { dsr.take(draft.id); put(draft, rise); };
  function confirm(rise) {
    document.body.classList.remove('placing');
    const ch = f => () => { f(draft.at); redraw(false); }, move = (right, up) => ch(a => { const h = (map.getHeading() || 0) * Math.PI / 180, e = right * Math.cos(h) + up * Math.sin(h), n = up * Math.cos(h) - right * Math.sin(h); a.lat += n / 110540; a.lng += e / (111320 * Math.cos(a.lat * Math.PI / 180)); });
    const named = (b, label) => { b.setAttribute('aria-label', label); return b; }, size = k => ch(a => { a.w *= k; a.d *= k; });
    const tools = mk('div', 'ptools', named(btn('', '⟲', ch(a => { a.turn += 5; })), 'Turn left'), named(btn('', '↑', move(0, 1)), 'Move up'), named(btn('', '⟳', ch(a => { a.turn -= 5; })), 'Turn right'), btn('', 'Bigger', size(1.07)),
      named(btn('', '←', move(-1, 0)), 'Move left'), named(btn('', '↓', move(0, -1)), 'Move down'), named(btn('', '→', move(1, 0)), 'Move right'), btn('', 'Smaller', size(.935)),
      btn('', 'Wider', ch(a => { a.w += 1; })), btn('', 'Deeper', ch(a => { a.d += 1; })), btn('two', 'Change front', ch(a => { a.turn += 90; [a.w, a.d] = [a.d, a.w]; })),
      btn('two', 'Hide more grey', ch(a => { a.clear = Math.min(40, a.clear + 2); })), btn('two', 'Hide less grey', ch(a => { a.clear = Math.max(0, a.clear - 2); })));
    const save = btn('ask', 'Save listing', () => { const p = draft; draft = null; delete p.found; delete p.old; list.push(p); store(); show(p); });
    panelWith(head('Is this right?', 'Move it into place. Hide any grey that is left.'), tools, mk('div', 'fask', save, btn('call', 'Tap again', () => { dsr.take(draft.id); draft.at = null; ask(); })));
    redraw(rise); flyTo(draft.at, draft.high, true);
  }
  // one listing
  function show(p) {
    if (p === draft) return; if (draft) close(); open = p; const l = p.l, dl = mk('dl', 'facts');
    for (const [k, v] of [['Floor', where(l)], ['Size', l.size ? l.size.toLocaleString('en-IN') + ' sq ft' : ''], ['Bedrooms', l.bhk ? l.bhk + ' BHK' : ''], ['Building', l.type === 'Land' ? '' : p.r.floors + (p.r.floors > 1 ? ' floors' : ' floor')]]) if (v) dl.append(mk('div', '', mk('dt', '', k), mk('dd', '', v)));
    const link = location.origin + location.pathname + '#new=' + pack({ v: 1, id: p.id, r: packRecipe(p.r), l: p.l, at: p.at });
    const phone = l.phone.length === 10 ? '91' + l.phone : l.phone, wa = mk('a', 'ask', 'Message on WhatsApp'); wa.target = '_blank'; wa.rel = 'noopener'; wa.href = `https://wa.me/${phone}?text=${encodeURIComponent(`Enquiry via RentOnMaps: ${title(p)}, ${[where(l), price(l)].filter(Boolean).join(', ')}, for ${l.deal === 'rent' ? 'rent' : 'sale'}. Is it available?`)}`;
    const copy = btn('call', 'Copy link', () => { const ok = () => { copy.textContent = 'Copied'; }; if (navigator.clipboard) navigator.clipboard.writeText(link).then(ok, () => msg('Could not copy the link.')); });
    const pic = mk('input'); pic.type = 'file'; pic.accept = 'image/*'; pic.hidden = true; pic.onchange = async () => { try { const b = await createImageBitmap(pic.files[0], { imageOrientation: 'from-image' }), k = Math.min(1, 900 / Math.max(b.width, b.height)), c = document.createElement('canvas'); c.width = b.width * k; c.height = b.height * k; c.getContext('2d').drawImage(b, 0, 0, c.width, c.height); p.photo = c.toDataURL('image/jpeg', .72); store(); show(p); } catch (e) { msg('That photo could not be opened.'); } };
    const addPic = mk('label', 'call', p.photo ? 'Change photo' : 'Add photo', pic); let img = ''; if (p.photo) { img = mk('img', 'pphoto'); img.src = p.photo; img.alt = 'Photo of ' + title(p); }
    const gone = btn('call', 'Remove', () => { if (gone.dataset.sure) { dsr && dsr.take(p.id); list = list.filter(x => x !== p); store(); close(); } else { gone.dataset.sure = 1; gone.textContent = 'Tap again to remove'; } });
    panelWith(head(title(p), (l.deal === 'rent' ? 'For rent' : 'For sale') + ' · ' + l.type), mk('div', 'fbody', img, mk('div', 'bigprice', price(l)), dl, mk('div', 'fask', wa), mk('div', 'fask', btn('call wide', 'See what is around it', () => { const q = { ...p.at, name: title(p) }; close(); nearby(q); }), copy), mk('div', 'fask', btn('call', 'Adjust position', () => { list = list.filter(x => x !== p); open = null; p.old = { ...p.at }; draft = p; confirm(false); }), addPic, gone), mk('p', 'fnote', (l.type === 'Land' ? '' : l.ai ? '3D made by AI from a photo. A likeness, not to scale. ' : '3D is a simple illustration. ') + 'Not yet verified. Saved on this phone.')));
    open = p; flyTo(p.at, p.high || 10);
  }
  function fromLink() {
    const m = /^#new=([\w-]+)$/.exec(location.hash); if (!m) return; history.replaceState(null, '', location.pathname);
    let p; try { const raw = unpack(m[1]); p = clean(raw); } catch (e) { return msg('That listing link is not complete.'); }
    if (!p.at) return place(p);
    const old = list.find(x => x.id === p.id); if (old) return show(old); list.push(p); store(); put(p, true); show(p);
  }
  return {
    start, tapAt, close, isOpen: () => !panel.hidden, tapping: () => tapping, busy: () => !!draft, pick(name) { const p = list.find(x => 'place:' + x.id === name); if (p) show(p); return !!p; },
    ready(T, api) { THREE = T; dsr = api; api.onproject(frame); list.forEach(p => put(p)); fromLink(); addEventListener('hashchange', fromLink); }
  };
}
