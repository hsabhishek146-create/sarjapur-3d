// The neighbourhood in plain grey, drawn from OpenStreetMap outlines (city.json) in place of Google's own blocks,
// so there is only one set of buildings and a listed place can take over its block.
function makeCity(THREE, d, origin, KX, KY) {
  const ox = (d.lon - origin.lng) * KX, oy = (d.lat - origin.lat) * KY, sx = KX / d.kx / 5, B = [], pos = [], nor = [], col = [], idx = [];
  const roof = new THREE.Color('#ECEDF2'), high = new THREE.Color('#DFE0E8'), low = new THREE.Color('#C6C8D3');
  const push = (x, y, z, n, c) => { pos.push(x, y, z); nor.push(...n); col.push(c.r, c.g, c.b); return pos.length / 3 - 1; };
  for (const b of d.b) {
    const h = b[0] / 10, ring = []; for (let i = 1; i < b.length; i += 2) ring.push(new THREE.Vector2(ox + b[i] * sx, oy + b[i + 1] / 5));
    const start = idx.length, n = ring.length;
    ring.forEach((p, i) => { const q = ring[(i + 1) % n], l = p.distanceTo(q); if (l < .05) return; const m = [(q.y - p.y) / l, -(q.x - p.x) / l, 0];
      const a = push(p.x, p.y, 0, m, low), e = push(q.x, q.y, 0, m, low), f = push(q.x, q.y, h, m, high), g = push(p.x, p.y, h, m, high); idx.push(a, e, f, a, f, g); });
    const base = pos.length / 3; ring.forEach(p => push(p.x, p.y, h, [0, 0, 1], roof));
    for (const t of THREE.ShapeUtils.triangulateShape(ring, [])) idx.push(base + t[0], base + t[1], base + t[2]);
    B.push({ ring, start, end: idx.length, x: ring.reduce((s, p) => s + p.x, 0) / n, y: ring.reduce((s, p) => s + p.y, 0) / n });
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.setIndex(idx);
  const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })); mesh.frustumCulled = false;
  const X = B.map(b => b.x), Y = B.map(b => b.y), edge = { x0: Math.min(...X) - 20, x1: Math.max(...X) + 20, y0: Math.min(...Y) - 20, y1: Math.max(...Y) + 20 };
  // a sheet just above the ground that repaints only what stands higher than it: Google's blocks
  const wipe = new THREE.Mesh(new THREE.PlaneGeometry(edge.x1 - edge.x0, edge.y1 - edge.y0), new THREE.MeshBasicMaterial({ color: '#F7F7F7', depthFunc: THREE.GreaterDepth, side: THREE.DoubleSide }));
  wipe.position.set((edge.x0 + edge.x1) / 2, (edge.y0 + edge.y1) / 2, .5); wipe.renderOrder = -9000; wipe.frustumCulled = false;
  const group = new THREE.Group(); group.add(wipe, mesh);
  const inside = (x, y, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i].y > y) !== (r[j].y > y) && x < (r[j].x - r[i].x) * (y - r[i].y) / (r[j].y - r[i].y) + r[i].x) c = !c; return c; };
  return {
    group, wipe, has: (x, y) => x > edge.x0 && x < edge.x1 && y > edge.y0 && y < edge.y1,
    // spots: [{x, y, w, d, turn, more}] where something else stands; the grey buildings there are left out
    clear(spots) {
      const gone = B.filter(b => spots.some(s => {
        const dx = b.x - s.x, dy = b.y - s.y; if (Math.hypot(dx, dy) > 120) return false;
        const a = s.turn * Math.PI / 180, cs = Math.cos(a), sn = Math.sin(a), loc = (x, y) => { const e = x - s.x, z = -(y - s.y); return [Math.abs(e * cs - z * sn), Math.abs(e * sn + z * cs)]; };
        const near = (x, y, m) => { const [u, v] = loc(x, y); return u < s.w / 2 + m && v < s.d / 2 + m; };
        return near(b.x, b.y, s.more) || b.ring.some(p => near(p.x, p.y, s.more - 1)) || inside(s.x, s.y, b.ring);
      })).sort((a, b) => a.start - b.start);
      const keep = []; let at = 0; for (const b of gone) { for (let i = at; i < b.start; i++) keep.push(idx[i]); at = b.end; } for (let i = at; i < idx.length; i++) keep.push(idx[i]);
      geo.setIndex(keep); return gone.length;
    }
  };
}
