// Draws a building from a short "recipe" (written by AI from a photo, or by hand). Used by the map and by the photo studio.
// Local axes: x along the front, y up, front wall faces +z. Metres.
const RECIPE_CODES = { w: 'window', W: 'wide window', b: 'balcony with door', g: 'full glass', s: 'shop shutter', o: 'open shop front', p: 'open parking', d: 'door', '.': 'blank wall' };
function cleanRecipe(r) {
  r = r && typeof r === 'object' ? r : {};
  const num = (v, a, b, d) => { v = Number(v); return Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d; };
  const hex = (v, d) => /^#[0-9a-f]{6}$/i.test(v) ? v : d;
  const one = (v, list, d) => list.includes(v) ? v : d;
  const floors = Math.round(num(r.floors, 1, 40, 3)), bays = Math.round(num(r.bays, 1, 10, 3));
  const row = (v, d) => { const a = (Array.isArray(v) ? v : typeof v === 'string' ? [...v] : []).map(c => c in RECIPE_CODES ? c : '.'); if (!a.length) return d; while (a.length < bays) a.push(a[a.length - 1]); return a.slice(0, bays); };
  const typical = row(r.typicalRow, Array(bays).fill('w')), rows = [];
  for (let f = 0; f < floors; f++) rows.push(f === 0 ? row(r.groundRow, typical) : f === floors - 1 && floors > 1 ? row(r.topRow, typical) : typical);
  for (const o of Array.isArray(r.otherRows) ? r.otherRows.slice(0, 40) : []) { const f = Math.round(Number(o && o.floor)); if (f >= 0 && f < floors) rows[f] = row(o.row, typical); }
  const wall = hex(r.wall, '#E9DFCB'), list = v => Array.isArray(v) ? v : [];
  return {
    summary: String(r.summary || '').slice(0, 240), unsure: list(r.unsure).slice(0, 4).map(x => String(x).slice(0, 90)),
    floors, bays, rows, wall, sideWall: hex(r.sideWall, wall), trim: hex(r.trim, '#F7F4EE'), glass: hex(r.glass, '#3C4E5F'),
    bayColors: Array.from({ length: bays }, (_, i) => hex(list(r.bayColors)[i], '')), band: hex(r.band, ''), fins: hex(r.fins, ''),
    groundColor: hex(r.groundColor, ''), shade: !!r.shade,
    balcony: one(r.balcony, ['glass', 'grille', 'solid'], 'grille'), balconyColor: hex(r.balconyColor, '#4A4F55'),
    roof: one(r.roof, ['flat', 'sloped', 'sheet'], 'flat'), roofColor: hex(r.roofColor, '#A9553B'),
    top: list(r.top).filter(x => ['tank', 'stairroom', 'solar', 'terrace'].includes(x)).slice(0, 4),
    sign: r.sign && r.sign.text ? { text: String(r.sign.text).slice(0, 28), color: hex(r.sign.color, '#FFFFFF'), bg: hex(r.sign.bg, '#B3282D') } : null,
    compound: hex(r.compound, ''), trees: Math.round(num(r.trees, 0, 4, 0)), sides: one(r.sides, ['windows', 'blank'], 'windows'),
    width: num(r.width, 4, 90, Math.max(7, bays * 3.6)), depth: num(r.depth, 4, 90, 11)
  };
}
// the cleaned form back to the short form, for links and for asking the AI to correct it
function packRecipe(c) {
  const { rows, ...o } = c; const typical = rows[Math.min(1, rows.length - 1)];
  const same = (a, b) => a.join('') === b.join('');
  return { ...o, groundRow: rows[0].join(''), typicalRow: typical.join(''), topRow: rows[rows.length - 1].join(''),
    otherRows: rows.map((r, f) => ({ floor: f, row: r.join('') })).filter((x, f) => f > 0 && f < rows.length - 1 && !same(rows[f], typical)) };
}
const floorTops = c => { const g = c.rows[0].some(x => x === 's' || x === 'o') ? 3.7 : 3.1, a = [0, g]; for (let f = 1; f < c.floors; f++) a.push(a[f] + 3.1); return a; }; // floor levels, then the roof

function makeBuilding(THREE, c, W = c.width, D = c.depth) {
  const group = new THREE.Group(), lots = {}, M4 = new THREE.Matrix4(), base = new THREE.Matrix4();
  const put = (color, m) => (lots[color] || (lots[color] = [])).push(m);
  const box = (x, y, z, w, h, d, color) => { if (w > 0 && h > 0 && d > 0) put(color, new THREE.Matrix4().makeScale(w, h, d).setPosition(x, y + h / 2, z)); };
  const Y = floorTops(c), H = Y[c.floors], parking = c.rows[0].some(x => x === 'p');
  const y0 = parking ? Y[1] : 0;
  // body: front skin in the wall colour, the rest in the side colour
  box(0, y0, 0, W, H - y0, D, c.sideWall); box(0, y0, D / 2, W, H - y0, .08, c.wall);
  if (c.groundColor && !parking) { box(0, 0, 0, W + .06, Y[1], D + .12, c.groundColor); }
  if (parking) {
    box(0, 0, -D * .3, W * .9, Y[1], D * .35, '#6E747A');
    for (let i = 0; i <= c.bays; i++) for (const z of [D / 2 - .3, 0, -D / 2 + .3]) box(-W / 2 + .25 + (W - .5) * i / c.bays, 0, z, .45, Y[1], .45, c.trim);
  }
  // one wall: s picks the side; u along it, out = distance from the wall
  const wall = (len, turn, half, rows, front) => {
    const n = rows[0].length, bw = len / n; base.makeRotationY(turn);
    const at = (u, y, out, w, h, d, color) => { if (w > 0 && h > 0) put(color, new THREE.Matrix4().multiplyMatrices(base, M4.makeScale(w, h, d).setPosition(u, y + h / 2, half + out))); };
    const win = (u, y, w, h) => {
      at(u, y - .08, .07, w + .18, h + .16, .08, c.trim); at(u, y, .1, w, h, .08, c.glass);
      const k = Math.max(1, Math.round(w / .9)); for (let i = 1; i < k; i++) at(u - w / 2 + w * i / k, y, .13, .06, h, .06, c.trim);
      if (c.shade) at(u, y + h + .12, .36, w + .5, .09, .6, c.trim);
    };
    if (front) c.bayColors.forEach((col, i) => { if (col) at(-len / 2 + bw * (i + .5), y0, .05, bw, H - y0, .07, col); });
    for (let f = 0; f < c.floors; f++) {
      const y = Y[f], fh = Y[f + 1] - y;
      if (c.band && f) at(0, y - .12, .1, len + .12, .26, .22, c.band);
      rows[f].forEach((code, i) => {
        const u = -len / 2 + bw * (i + .5);
        if (code === 'w') win(u, y + .95, Math.min(1.7, bw * .5), 1.35);
        else if (code === 'W') win(u, y + .8, bw * .74, 1.55);
        else if (code === 'd') { at(u, y, .07, 1.25, 2.3, .1, c.trim); at(u, y, .11, 1.02, 2.18, .1, '#6B4A33'); }
        else if (code === 'g') { at(u, y + .15, .08, bw * .95, fh - .3, .08, c.glass); for (let k = 0; k <= 3; k++) at(u - bw * .475 + bw * .95 * k / 3, y + .15, .12, .07, fh - .3, .08, c.trim); at(u, y + fh * .5, .12, bw * .95, .07, .08, c.trim); }
        else if (code === 's') { at(u, y, .08, bw * .86, 2.7, .08, '#8E979F'); for (let k = 1; k < 9; k++) at(u, y + k * .3, .12, bw * .86, .05, .05, '#747D85'); if (!(front && c.sign)) at(u, y + 2.8, .2, bw * .9, .62, .2, c.trim); }
        else if (code === 'o') { at(u, y + .1, .07, bw * .88, 2.55, .08, '#2C343B'); at(u, y + .1, .12, bw * .88, .5, .06, c.trim); at(u, y + 2.45, .6, bw * .96, .1, 1.1, c.roofColor); if (!(front && c.sign)) at(u, y + 2.8, .2, bw * .9, .62, .2, c.trim); }
        else if (code === 'b') {
          const w = bw * .9, out = 1.25, r = c.balconyColor;
          at(u, y + .05, .08, w * .72, 2.25, .08, c.glass); at(u, y + .05, .12, .07, 2.25, .06, c.trim); at(u, y + 2.3, .1, w * .76, .1, .1, c.trim);
          at(u, y - .1, out / 2, w, .17, out, c.trim);
          if (c.balcony === 'solid') { at(u, y + .07, out - .05, w, .95, .1, r); for (const s of [-1, 1]) at(u + s * (w / 2 - .05), y + .07, out / 2, .1, .95, out, r); }
          else {
            at(u, y + 1, out - .05, w, .07, .08, c.balcony === 'glass' ? c.trim : r); for (const s of [-1, 1]) at(u + s * (w / 2 - .04), y + 1, out / 2, .07, .07, out, c.balcony === 'glass' ? c.trim : r);
            if (c.balcony === 'glass') { at(u, y + .1, out - .05, w - .1, .86, .04, '#A9C7D6'); for (const s of [-1, 1]) at(u + s * (w / 2 - .04), y + .1, out / 2, .04, .86, out - .1, '#A9C7D6'); }
            else { const k = Math.min(14, Math.round(w / .32)); for (let q = 0; q <= k; q++) at(u - w / 2 + .04 + (w - .08) * q / k, y + .07, out - .05, .045, .95, .045, r); for (const s of [-1, 1]) for (let q = 1; q < 4; q++) at(u + s * (w / 2 - .04), y + .07, out * q / 4, .045, .95, .045, r); at(u, y + .5, out - .05, w, .045, .045, r); }
          }
        }
      });
    }
    if (c.fins && front) for (let i = 0; i <= n; i++) at(-len / 2 + bw * i, y0, .35, .32, H - y0 + .9, .8, c.fins);
  };
  wall(W, 0, D / 2, c.rows, true);
  const plain = n => c.rows.map((r, f) => Array(n).fill(c.sides === 'blank' || (f === 0 && (parking || r.some(x => x === 's' || x === 'o'))) ? '.' : 'w'));
  const ns = Math.max(1, Math.round(D / 4.6));
  wall(D, Math.PI / 2, W / 2, plain(ns)); wall(D, -Math.PI / 2, W / 2, plain(ns)); wall(W, Math.PI, D / 2, plain(Math.max(1, Math.round(W / 4))));
  // roof
  if (c.roof === 'sloped') {
    const o = .6, h = Math.min(4, D * .28), s = new THREE.Shape([new THREE.Vector2(-D / 2 - o, 0), new THREE.Vector2(D / 2 + o, 0), new THREE.Vector2(0, h)]);
    const g = new THREE.ExtrudeGeometry(s, { depth: W + o * 2, bevelEnabled: false }); g.translate(0, 0, -W / 2 - o); g.rotateY(Math.PI / 2);
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: c.roofColor, side: THREE.DoubleSide })); m.position.y = H; m.frustumCulled = false; group.add(m);
  } else {
    box(0, H, 0, W - .2, .06, D - .2, '#C9CCCE');
    for (const s of [-1, 1]) { box(0, H, s * (D / 2 - .1), W, .95, .2, s > 0 ? c.wall : c.sideWall); box(s * (W / 2 - .1), H, 0, .2, .95, D, c.sideWall); box(0, H + .95, s * (D / 2 - .1), W + .1, .1, .32, c.trim); box(s * (W / 2 - .1), H + .95, 0, .32, .1, D + .1, c.trim); }
    if (c.roof === 'sheet') { for (const a of [-1, 1]) for (const b of [-1, 1]) box(a * W * .42, H, b * D * .4, .14, 2.7, .14, '#6D747B'); box(0, H + 2.7, 0, W * .96, .12, D * .92, c.roofColor); }
    const sw = Math.min(4, W * .35), sd = Math.min(4, D * .35);
    if (c.top.includes('stairroom')) { box(-W * .24, H, -D * .22, sw, 2.7, sd, c.sideWall); box(-W * .24, H + 2.7, -D * .22, sw + .4, .16, sd + .4, c.trim); }
    if (c.top.includes('tank')) { const ty = c.top.includes('stairroom') ? H + 2.86 : H + .9; box(-W * .24, ty, -D * .22, 1.5, 1.35, 1.5, '#23272B'); box(-W * .24, ty + 1.35, -D * .22, .7, .2, .7, '#23272B'); }
    if (c.top.includes('solar')) for (let k = 0; k < 3; k++) box(W * .12 + k * 1.7 - 1.2, H + .7, D * .05, 1.5, .1, 2.4, '#1D3557');
    if (c.top.includes('terrace')) { box(W * .2, H, D * .2, W * .3, .5, .6, '#4E8B57'); box(W * .32, H, -D * .1, .6, .6, D * .3, '#5C9A63'); }
  }
  // signboard
  if (c.sign && typeof document !== 'undefined') {
    const k = document.createElement('canvas'); k.width = 1024; k.height = 160; const x = k.getContext('2d');
    x.fillStyle = c.sign.bg; x.fillRect(0, 0, 1024, 160); x.fillStyle = c.sign.color; x.textAlign = 'center'; x.textBaseline = 'middle';
    let fs = 110; do { x.font = `700 ${fs}px Manrope, Inter, sans-serif`; fs -= 6; } while (x.measureText(c.sign.text).width > 960 && fs > 30); x.fillText(c.sign.text, 512, 84);
    const tx = new THREE.CanvasTexture(k); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4;
    const w = Math.min(W * .94, 14), h = Math.min(1.15, w * .156), over = c.floors > 1 && c.rows[1].includes('b'), y = Math.min(H - .7, over ? Y[1] - .2 - h / 2 : Y[1] - .25), out = D / 2 + (over ? 1.2 : 0); // in front of first-floor balconies
    box(0, y - h / 2, out + .22, w + .1, h + .1, .2, c.sign.bg);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tx })); m.position.set(0, y, out + .34); m.frustumCulled = false; group.add(m);
  }
  // compound wall with a gate, and trees
  if (c.compound) {
    const z = D / 2 + 2.6, g = Math.min(4, W * .4); for (const s of [-1, 1]) { const w = (W + 1.6 - g) / 2; box(s * (g / 2 + w / 2), 0, z, w, 1.5, .22, c.compound); box(s * (W / 2 + .8), 0, .1 + D * .25, .22, 1.5, D / 2 + 5, c.compound); box(s * g / 2, 0, z, .45, 1.9, .45, c.trim); }
    for (let k = 1; k < 12; k++) box(-g / 2 + g * k / 12, .1, z, .07, 1.35, .07, '#33383D'); box(0, 1.3, z, g, .08, .1, '#33383D'); box(0, .3, z, g, .08, .1, '#33383D');
  }
  const leaf = new THREE.IcosahedronGeometry(1, 1);
  for (let i = 0; i < c.trees; i++) { const x = (i % 2 ? 1 : -1) * (W / 2 + 1.6 - Math.floor(i / 2) * 2), z = D / 2 + 1.4 - Math.floor(i / 2) * D * .6; box(x, 0, z, .3, 2.4, .3, '#6B5240'); for (const [a, b, e, r] of [[0, 3.3, 0, 1.3], [.7, 2.8, .4, .9], [-.6, 2.9, -.3, 1]]) { const m = new THREE.Mesh(leaf, new THREE.MeshLambertMaterial({ color: i % 2 ? 0x5f9a5c : 0x6fa867 })); m.position.set(x + a, b, z + e); m.scale.setScalar(r); m.frustumCulled = false; group.add(m); } }
  const unit = new THREE.BoxGeometry(1, 1, 1);
  for (const color in lots) { const a = lots[color], m = new THREE.InstancedMesh(unit, new THREE.MeshLambertMaterial({ color }), a.length); a.forEach((q, i) => m.setMatrixAt(i, q)); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; group.add(m); }
  group.userData = { height: H, levels: Y };
  return group;
}
