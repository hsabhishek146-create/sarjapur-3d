// The neighbourhood in plain grey, drawn from open building outlines (city.json: OpenStreetMap, Google Open Buildings,
// Microsoft, by way of Overture Maps). Google's own buildings are set to flat Footprints in the map style.
// A listed place takes over the block that stood there.
function makeCity(THREE, d, origin, KX, KY) {
  const ox = (d.lon - origin.lng) * KX, oy = (d.lat - origin.lat) * KY, sx = KX / d.kx / 5, B = [], SIZE = 400, tiles = new Map();
  const roof = new THREE.Color('#F3EEE4'), high = new THREE.Color('#E8E1D4'), low = new THREE.Color('#D3CABB');
  // one mesh per 400 m square, so only the squares near the view are drawn
  const tile = (x, y) => { const k = Math.floor(x / SIZE) + ',' + Math.floor(y / SIZE); let t = tiles.get(k); if (!t) tiles.set(k, t = { x: (Math.floor(x / SIZE) + .5) * SIZE, y: (Math.floor(y / SIZE) + .5) * SIZE, pos: [], nor: [], col: [], idx: [], gone: 0 }); return t; };
  const push = (t, x, y, z, n, c) => { t.pos.push(x, y, z); t.nor.push(n[0] * 127, n[1] * 127, n[2] * 127); t.col.push(c.r * 255, c.g * 255, c.b * 255); return t.pos.length / 3 - 1; };
  for (const b of d.b) {
    const h = b[0] / 10, ring = []; let u = 0, v = 0; // each corner is stored as the step from the one before
    for (let i = 1; i < b.length; i += 2) { u += b[i]; v += b[i + 1]; ring.push(new THREE.Vector2(ox + u * sx, oy + v / 5)); }
    const n = ring.length, x = ring.reduce((s, p) => s + p.x, 0) / n, y = ring.reduce((s, p) => s + p.y, 0) / n, t = tile(x, y), idx = t.idx, start = idx.length;
    ring.forEach((p, i) => { const q = ring[(i + 1) % n], l = p.distanceTo(q); if (l < .05) return; const m = [(q.y - p.y) / l, -(q.x - p.x) / l, 0];
      const a = push(t, p.x, p.y, 0, m, low), e = push(t, q.x, q.y, 0, m, low), f = push(t, q.x, q.y, h, m, high), g = push(t, p.x, p.y, h, m, high); idx.push(a, e, f, a, f, g); });
    const base = t.pos.length / 3; ring.forEach(p => push(t, p.x, p.y, h, [0, 0, 1], roof));
    for (const s of THREE.ShapeUtils.triangulateShape(ring, [])) idx.push(base + s[0], base + s[1], base + s[2]);
    B.push({ ring, t, start, end: idx.length, x, y });
  }
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), group = new THREE.Group();
  for (const t of tiles.values()) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(t.pos), 3)); geo.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(t.nor), 3, true)); geo.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(t.col), 3, true));
    t.pos = t.nor = t.col = null; geo.setIndex(t.idx); t.mesh = new THREE.Mesh(geo, mat); t.mesh.frustumCulled = false; group.add(t.mesh);
  }
  const X = B.map(b => b.x), Y = B.map(b => b.y), edge = { x0: Math.min(...X) - 20, x1: Math.max(...X) + 20, y0: Math.min(...Y) - 20, y1: Math.max(...Y) + 20 };
  const inside = (x, y, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i].y > y) !== (r[j].y > y) && x < (r[j].x - r[i].x) * (y - r[i].y) / (r[j].y - r[i].y) + r[i].x) c = !c; return c; };
  return {
    group,
    // show only the squares within reach of the view
    focus(x, y, reach) { for (const t of tiles.values()) t.mesh.visible = Math.hypot(t.x - x, t.y - y) < reach + SIZE * .7; },
    has: (x, y) => x > edge.x0 && x < edge.x1 && y > edge.y0 && y < edge.y1,
    // spots: [{x, y, w, d, turn, more}] where something else stands; the grey buildings there are left out
    clear(spots) {
      const gone = B.filter(b => spots.some(s => {
        const dx = b.x - s.x, dy = b.y - s.y; if (Math.hypot(dx, dy) > 120) return false;
        const a = s.turn * Math.PI / 180, cs = Math.cos(a), sn = Math.sin(a), loc = (x, y) => { const e = x - s.x, z = -(y - s.y); return [Math.abs(e * cs - z * sn), Math.abs(e * sn + z * cs)]; };
        const near = (x, y, m) => { const [u, v] = loc(x, y); return u < s.w / 2 + m && v < s.d / 2 + m; };
        return near(b.x, b.y, s.more) || b.ring.some(p => near(p.x, p.y, s.more - 1)) || inside(s.x, s.y, b.ring);
      })).sort((a, b) => a.start - b.start);
      for (const t of tiles.values()) {
        const out = gone.filter(b => b.t === t); if (!out.length && !t.gone) continue; // this square is unchanged
        const keep = []; let at = 0; for (const b of out) { for (let i = at; i < b.start; i++) keep.push(t.idx[i]); at = b.end; } for (let i = at; i < t.idx.length; i++) keep.push(t.idx[i]);
        t.gone = out.length; t.mesh.geometry.setIndex(keep);
      }
      return gone.length;
    }
  };
}
