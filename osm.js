// Turns OpenStreetMap data into map layers.
// Reads: .osm XML (openstreetmap.org Export), OSM/Overpass JSON, and GeoJSON (Overpass Turbo export).
(function (root) {
  const ent = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
  const dec = s => s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, e) =>
    e[0] === '#' ? String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)) : (ent[e] ?? m));
  const attrs = s => { const o = {}; s.replace(/([\w:-]+)="([^"]*)"/g, (m, k, v) => { o[k] = dec(v); }); return o; };

  function parseXML(text) {
    const nodes = new Map(), ways = [], rels = [];
    const re = /<(\/?)(node|way|relation|nd|tag|member|bounds)\b([^>]*?)(\/?)>/g;
    let cur = null, m;
    while ((m = re.exec(text))) {
      const [, close, name, a, self] = m;
      if (close) { cur = null; continue; }
      const at = attrs(a);
      if (name === 'node') {
        nodes.set(at.id, [+at.lon, +at.lat]);
        cur = self ? null : { type: 'node', id: at.id, tags: {} };
      } else if (name === 'way') {
        cur = { type: 'way', id: at.id, tags: {}, refs: [] };
        ways.push(cur); if (self) cur = null;
      } else if (name === 'relation') {
        cur = { type: 'relation', id: at.id, tags: {}, members: [] };
        rels.push(cur); if (self) cur = null;
      } else if (name === 'nd' && cur && cur.refs) cur.refs.push(at.ref);
      else if (name === 'member' && cur && cur.members) cur.members.push({ type: at.type, ref: at.ref, role: at.role || '' });
      else if (name === 'tag' && cur) cur.tags[at.k] = at.v;
    }
    return { nodes, ways, rels };
  }

  function parseJSON(obj) {
    const nodes = new Map(), ways = [], rels = [];
    for (const e of obj.elements || []) {
      const id = String(e.id);
      if (e.type === 'node') nodes.set(id, [e.lon, e.lat]);
      else if (e.type === 'way') {
        const w = { type: 'way', id, tags: e.tags || {}, refs: (e.nodes || []).map(String) };
        if (e.geometry) w.geom = e.geometry.map(p => p && [p.lon, p.lat]).filter(Boolean);
        ways.push(w);
      } else if (e.type === 'relation') {
        rels.push({ type: 'relation', id, tags: e.tags || {}, members: (e.members || []).map(x => ({ type: x.type, ref: String(x.ref), role: x.role || '', geom: x.geometry && x.geometry.map(p => p && [p.lon, p.lat]).filter(Boolean) })) });
      }
    }
    return { nodes, ways, rels };
  }

  const closed = c => c.length > 3 && c[0][0] === c[c.length - 1][0] && c[0][1] === c[c.length - 1][1];

  // Join open way pieces into closed rings (for multipolygon relations).
  function rings(parts) {
    const out = [], open = parts.filter(p => p.length > 1).map(p => p.slice());
    while (open.length) {
      let r = open.shift(), guard = 0;
      while (!closed(r) && guard++ < 500) {
        const end = r[r.length - 1], i = open.findIndex(p => same(p[0], end) || same(p[p.length - 1], end));
        if (i < 0) break;
        const p = open.splice(i, 1)[0];
        r = r.concat((same(p[0], end) ? p : p.reverse()).slice(1));
      }
      if (closed(r)) out.push(r);
    }
    return out;
  }
  const same = (a, b) => a && b && a[0] === b[0] && a[1] === b[1];

  const kind = t => {
    if (t.building || t['building:part']) return 'building';
    if (t.highway) return 'road';
    if (t.natural === 'water' || t.water || t.waterway === 'riverbank' || t.landuse === 'reservoir' || t.landuse === 'basin') return 'water';
    if (t.leisure === 'park' || t.leisure === 'garden' || t.leisure === 'pitch' || t.landuse === 'grass' || t.landuse === 'forest' || t.landuse === 'meadow' || t.landuse === 'farmland' || t.natural === 'wood' || t.natural === 'scrub' || t.landuse === 'orchard' || t.landuse === 'recreation_ground') return 'green';
    if (t.barrier === 'wall' || t.barrier === 'fence') return 'wall';
    if (t.landuse === 'residential' || t.landuse === 'commercial' || t.landuse === 'retail') return 'area';
    return null;
  };

  function toFeatures(d) {
    const feats = [];
    const coords = w => w.geom || w.refs.map(r => d.nodes.get(r)).filter(Boolean);
    const wayById = new Map(d.ways.map(w => [w.id, w]));
    for (const w of d.ways) {
      const k = kind(w.tags); if (!k) continue;
      const c = coords(w); if (c.length < 2) continue;
      const poly = k !== 'road' && k !== 'wall' && closed(c);
      if ((k === 'building' || k === 'water' || k === 'green' || k === 'area') && !poly) continue;
      feats.push({ type: 'Feature', properties: Object.assign({ _k: k, _id: 'way/' + w.id }, w.tags), geometry: poly ? { type: 'Polygon', coordinates: [c] } : { type: 'LineString', coordinates: c } });
    }
    for (const r of d.rels) {
      const k = kind(r.tags); if (!k || k === 'road' || k === 'wall') continue;
      if (r.tags.type !== 'multipolygon' && r.tags.type !== 'building') continue;
      const part = role => r.members.filter(m => m.type === 'way' && m.role === role).map(m => m.geom || (wayById.get(m.ref) ? coords(wayById.get(m.ref)) : [])).filter(c => c.length);
      const outer = rings(part('outer')), inner = rings(part('inner'));
      if (!outer.length) continue;
      const polys = outer.map(o => [o]);
      // Put each hole in the first outer ring; good enough for building courtyards.
      if (inner.length) polys[0].push(...inner);
      feats.push({ type: 'Feature', properties: Object.assign({ _k: k, _id: 'relation/' + r.id }, r.tags), geometry: polys.length === 1 ? { type: 'Polygon', coordinates: polys[0] } : { type: 'MultiPolygon', coordinates: polys } });
    }
    return feats;
  }

  function fromGeoJSON(g) {
    const list = g.type === 'FeatureCollection' ? g.features : g.type === 'Feature' ? [g] : [];
    const out = [];
    for (const f of list) {
      if (!f || !f.geometry) continue;
      let p = f.properties || {};
      if (p.tags && typeof p.tags === 'object') p = Object.assign({}, p.tags, { '@id': p.type && p.id ? p.type + '/' + p.id : p['@id'] });
      const k = kind(p); if (!k) continue;
      const t = f.geometry.type;
      if ((k === 'building' || k === 'water' || k === 'green' || k === 'area') && t !== 'Polygon' && t !== 'MultiPolygon') continue;
      if ((k === 'road' || k === 'wall') && !/LineString|Polygon/.test(t)) continue;
      const id = String(p['@id'] || f.id || '');
      out.push({ type: 'Feature', properties: Object.assign({}, p, { _k: k, _id: id }), geometry: f.geometry });
    }
    return out;
  }

  function parse(text) {
    const s = text.trimStart();
    let feats;
    if (s[0] === '<') feats = toFeatures(parseXML(s));
    else {
      const j = JSON.parse(s);
      feats = j.elements ? toFeatures(parseJSON(j)) : fromGeoJSON(j);
    }
    return feats;
  }

  root.OSM = { parse };
  if (typeof module !== 'undefined') module.exports = root.OSM;
})(typeof window !== 'undefined' ? window : globalThis);
