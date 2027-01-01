{
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const HOME_RE = /highland\s*gree/i;
const CENTER = [77.706, 12.889]; // roughly Sarjapur Road near Chikkanayakanahalli

// ---------- colours ----------
const isDark = () => {
  const t = document.documentElement.dataset.theme;
  return t ? t === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
};
const pal = () => false
  ? { bg: '#1b1f23', area: '#22272c', green: '#24382a', water: '#1d3550', road: '#59616a', major: '#8a939c', casing: '#101316', wall: '#7c858e', bld: '#d9dde1', home: '#9cc1ff', sel: '#6aa2ff', sale: '#ff8a57', rent: '#6aa2ff', both: '#c98bff', none: '#4a5158' }
  : { bg: '#D6D1C4', area: '#D0CABC', green: '#A9CF8F', water: '#7CB6DE', road: '#FFFFFF', major: '#F6D46F', casing: '#B4AC9B', wall: '#8F8879', bld: '#FFFFFF', home: '#D6E4F0', sel: '#2A2B2E', sale: '#C2693E', rent: '#2F5D8A', both: '#7A5A7E', none: '#C9C3B6' };

// ---------- helpers ----------
function hash(s) { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
function rng(seed) { let a = seed || 1; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const num = v => { const n = parseFloat(String(v ?? '').replace(',', '.')); return isFinite(n) ? n : null; };

function ringsOf(g) { return g.type === 'Polygon' ? [g.coordinates[0]] : g.type === 'MultiPolygon' ? g.coordinates.map(p => p[0]) : g.type === 'LineString' ? [g.coordinates] : []; }
function bbox(g) {
  let a = [Infinity, Infinity, -Infinity, -Infinity];
  for (const r of ringsOf(g)) for (const [x, y] of r) { if (x < a[0]) a[0] = x; if (y < a[1]) a[1] = y; if (x > a[2]) a[2] = x; if (y > a[3]) a[3] = y; }
  return a;
}
function inside(pt, ring) {
  let c = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if ((yi > pt[1]) !== (yj > pt[1]) && pt[0] < (xj - xi) * (pt[1] - yi) / (yj - yi) + xi) c = !c;
  }
  return c;
}
function areaM2(ring) {
  const k = 111320, lat = ring[0][1] * Math.PI / 180; let s = 0;
  for (let i = 0; i < ring.length - 1; i++) s += (ring[i][0] * ring[i + 1][1] - ring[i + 1][0] * ring[i][1]);
  return Math.abs(s / 2) * k * k * Math.cos(lat);
}

const TYPE = { apartments: 'Apartment block', residential: 'Residential building', house: 'House', detached: 'House', semidetached_house: 'Semi-detached house', terrace: 'Row houses', commercial: 'Commercial building', retail: 'Shops', office: 'Office', industrial: 'Industrial', warehouse: 'Warehouse', school: 'School', college: 'College', university: 'University', hospital: 'Hospital', temple: 'Temple', church: 'Church', mosque: 'Mosque', religious: 'Place of worship', hotel: 'Hotel', garage: 'Garage', garages: 'Garages', roof: 'Roof or shelter', construction: 'Under construction', dormitory: 'Dormitory', civic: 'Civic building', public: 'Public building', yes: 'Building' };
const DEFAULT_LEVELS = { apartments: 8, residential: 4, commercial: 3, office: 4, retail: 2, hotel: 5, hospital: 4, school: 3, college: 3, university: 3, dormitory: 4, industrial: 2, warehouse: 2, garage: 1, garages: 1, roof: 1, house: 2, detached: 2, terrace: 2, semidetached_house: 2 };
const RESIDENTIAL = new Set(['apartments', 'residential', 'house', 'detached', 'semidetached_house', 'terrace', 'dormitory']);

// ---------- prepare features ----------
let NAMES = [], BASE = false, fileFeats = [], fileBox = null, live = new Map(), DATA = null, byId = new Map(), HOME = null, listingMode = false, selId = '', ME = null, pickMe = false;

function prepare(features, label, demo, keep) {
  byId = new Map(); HOME = null;
  const homes = [];
  for (const f of features) {
    const p = f.properties;
    if (!p._id) p._id = 'f' + byId.size;
    p._bb = bbox(f.geometry);
    byId.set(p._id, f);
    if (p.name && HOME_RE.test(p.name) && p._k !== 'road') homes.push(f);
  }
  HOME = homes.find(f => f.properties._k === 'area') || homes.find(f => f.properties._k === 'building') || homes[0] || null;
  const homeRings = HOME && HOME.properties._k !== 'building' ? ringsOf(HOME.geometry) : [];
  let nB = 0, nR = 0;
  for (const f of features) {
    const p = f.properties;
    if (p._k === 'road') nR++;
    if (p._k !== 'building') continue;
    nB++;
    const type = p['building:part'] && p['building:part'] !== 'yes' ? p['building:part'] : (p.building || 'yes');
    let lv = num(p['building:levels']), h = num(p.height), est = false;
    if (h == null && lv == null) { lv = DEFAULT_LEVELS[type] ?? 2; est = true; }
    if (lv == null) lv = Math.max(1, Math.round(h / 3.2));
    if (h == null) h = lv * 3.2;
    const minLv = num(p['building:min_level']);
    p._lv = lv; p._h = h; p._b = num(p.min_height) ?? (minLv != null ? minLv * 3.2 : 0); p._est = est;
    p._type = TYPE[type] || type.replace(/_/g, ' ').replace(/^./, c => c.toUpperCase());
    const c = [(p._bb[0] + p._bb[2]) / 2, (p._bb[1] + p._bb[3]) / 2];
    p._home = HOME === f || homeRings.some(r => inside(c, r)) ? 1 : 0;
    // Sample listings: made up, repeatable per building. Replace with real listings later.
    const resi = RESIDENTIAL.has(type) || (type === 'yes' && lv >= 3);
    p._u = 0; p._sale = 0; p._rent = 0; p.L = 'none';
    if (resi) {
      const r = rng(hash(p._id)), fp = ringsOf(f.geometry)[0], a = fp ? areaM2(fp) : 200;
      const per = type === 'house' || type === 'detached' || a < 160 ? 0 : Math.max(2, Math.min(8, Math.round(a / 110)));
      const rate = r() < 0.45 ? 0 : 0.02 + 0.1 * r(), split = r();
      const floors = [];
      for (let i = 0; i < Math.min(lv, 60); i++) {
        const units = [];
        const n = per || (i === 0 ? 1 : 0);
        for (let u = 0; u < n; u++) { const x = r(); units.push(x < rate * split ? 'sale' : x < rate ? 'rent' : 'taken'); }
        floors.push(units);
      }
      p._floors = floors;
      for (const fl of floors) for (const u of fl) { p._u++; if (u === 'sale') p._sale++; if (u === 'rent') p._rent++; }
      p.L = p._sale && p._rent ? 'both' : p._sale ? 'sale' : p._rent ? 'rent' : 'none';
    }
  }
  if (HOME) HOME.properties._home = 1;
  DATA = { type: 'FeatureCollection', features };
  // MapLibre can't carry arrays in properties reliably; keep floors only in byId.
  const out = { type: 'FeatureCollection', features: features.map(f => ({ type: 'Feature', geometry: f.geometry, properties: Object.fromEntries(Object.entries(f.properties).filter(([k, v]) => typeof v !== 'object')) })) };
  $('stat').textContent = fileFeats.length ? `${nB.toLocaleString()} buildings, ${nR.toLocaleString()} roads${label ? ' from ' + label : ''}` : `${nB.toLocaleString()} buildings in view`;
  if (!keep) $('banner').hidden = !demo;
  $('banner').textContent = 'Demo layout: made-up buildings to try the controls. Load an OpenStreetMap export to see real Sarjapur.';
  $('bHome').hidden = !HOME;
  const names = [...new Set(features.filter(f => f.properties.name && f.properties._k !== 'road').map(f => f.properties.name))].sort();
  NAMES = names;
  return out;
}

// ---------- map ----------
const map = new maplibregl.Map({
  container: 'map',
  style: { version: 8, sources: {}, layers: [{ id: 'bg', type: 'background', paint: { 'background-color': pal().bg } }] },
  minZoom: 10, maxBounds: [[77.25, 12.65], [77.95, 13.30]], // Bengaluru and its edges
  center: CENTER, zoom: 15.6, pitch: 58, bearing: -25, maxPitch: 78,
  attributionControl: { compact: true, customAttribution: '<a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a> © <a href="https://www.openmaptiles.org/" target="_blank" rel="noopener">OpenMapTiles</a> Data © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>' }
});
map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'bottom-left');
map.addControl(new maplibregl.ScaleControl({ unit: 'metric' }), 'bottom-left');

// My location: a blue dot that follows you, with the direction you face
const geo = new maplibregl.GeolocateControl({ positionOptions: { enableHighAccuracy: true, timeout: 15000 }, trackUserLocation: true, showUserHeading: true, showAccuracyCircle: true, fitBoundsOptions: { maxZoom: 17 } });
map.addControl(geo, 'bottom-right');
geo.on('error', e => hint(e.code === 1 ? 'Location is blocked. Allow it for this site in your browser settings.' : 'Couldn\'t get your location. Check that location is on, then try again.', 6000));
geo.on('outofmaxbounds', () => hint('You are outside Bengaluru, which this map doesn\'t cover yet.', 6000));

const W = (a, b) => ['interpolate', ['exponential', 1.6], ['zoom'], 13, a, 19, b];
const RW = [[['motorway', 'trunk', 'primary', 'motorway_link', 'trunk_link', 'primary_link'], 2.5, 30], [['secondary', 'secondary_link'], 2, 24], [['tertiary', 'tertiary_link'], 1.5, 18], [['residential', 'unclassified', 'living_street', 'road'], 1, 13], [['service'], 0.5, 8]];
const widthAt = (i, k) => ['match', ['get', 'highway'], ...RW.flatMap(r => [r[0], r[i] * k]), (i === 1 ? 0.4 : 4) * k];
const roadWidth = k => ['interpolate', ['exponential', 1.6], ['zoom'], 13, widthAt(1, k), 19, widthAt(2, k)];
const MAJOR = ['motorway', 'trunk', 'primary', 'secondary', 'motorway_link', 'trunk_link', 'primary_link', 'secondary_link'];
const PATHS = ['footway', 'path', 'cycleway', 'steps', 'pedestrian', 'track', 'bridleway', 'corridor'];

function bldColor() {
  const c = pal();
  if (ME) return ['case', ['==', ['get', '_id'], selId], c.sel, ['in', ['get', '_id'], ['literal', ME.ids]], ['match', ['get', 'L'], 'sale', c.sale, 'rent', c.rent, 'both', c.both, c.none], c.none];
  if (listingMode) return ['case', ['==', ['get', '_id'], selId], c.sel, ['match', ['get', 'L'], 'sale', c.sale, 'rent', c.rent, 'both', c.both, c.none]];
  return ['case', ['==', ['get', '_id'], selId], c.sel, ['==', ['get', '_home'], 1], c.home, c.bld];
}

function addLayers() {
  const c = pal();
  const add = l => map.addLayer(l, firstLabel());
  add({ id: 'u-area', type: 'fill', source: 'osm', filter: ['==', ['get', '_k'], 'area'], paint: { 'fill-color': c.area } });
  add({ id: 'u-green', type: 'fill', source: 'osm', filter: ['==', ['get', '_k'], 'green'], paint: { 'fill-color': c.green } });
  add({ id: 'u-water', type: 'fill', source: 'osm', filter: ['==', ['get', '_k'], 'water'], paint: { 'fill-color': c.water } });
  add({ id: 'u-home-line', type: 'line', source: 'osm', filter: ['all', ['==', ['get', '_k'], 'area'], ['has', 'name']], paint: { 'line-color': c.sel, 'line-width': 2, 'line-dasharray': [2, 2], 'line-opacity': ['case', ['==', ['get', '_home'], 1], 0.9, ['==', ['get', '_id'], selId], 0.9, 0] } });
  const roads = ['all', ['==', ['get', '_k'], 'road'], ['!', ['in', ['get', 'highway'], ['literal', PATHS]]]];
  add({ id: 'u-road-case', type: 'line', source: 'osm', filter: roads, layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': c.casing, 'line-width': roadWidth(1.18) } });
  add({ id: 'u-road', type: 'line', source: 'osm', filter: roads, layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': ['case', ['in', ['get', 'highway'], ['literal', MAJOR]], c.major, c.road], 'line-width': roadWidth(1) } });
  add({ id: 'u-path', type: 'line', source: 'osm', filter: ['all', ['==', ['get', '_k'], 'road'], ['in', ['get', 'highway'], ['literal', PATHS]]], paint: { 'line-color': c.wall, 'line-width': 1.2, 'line-dasharray': [2, 1.5] } });
  add({ id: 'u-wall', type: 'line', source: 'osm', filter: ['==', ['get', '_k'], 'wall'], paint: { 'line-color': c.wall, 'line-width': W(0.5, 3) } });
  add({ id: 'u-bld', type: 'fill-extrusion', source: 'osm', filter: ['==', ['get', '_k'], 'building'], paint: { 'fill-extrusion-color': bldColor(), 'fill-extrusion-height': ['+', ['get', '_h'], ['case', ['==', ['get', '_live'], 1], 0.4, 0]], 'fill-extrusion-base': ['get', '_b'], 'fill-extrusion-opacity': 0.96, 'fill-extrusion-vertical-gradient': true } });
}

function firstLabel() { const l = map.getStyle().layers.find(x => x.type === 'symbol'); return l ? l.id : undefined; }

// Which buildings our own layer draws: file buildings always; base-map buildings only when they carry news
function overlayFilter() {
  const any = ['any', ['!=', ['get', '_live'], 1], ['==', ['get', '_id'], selId]];
  if (ME) any.push(['in', ['get', '_id'], ['literal', ME.ids]]);
  if (listingMode) any.push(['!=', ['get', 'L'], 'none']);
  return ['all', ['==', ['get', '_k'], 'building'], any];
}
function baseHide() {
  const ids = [];
  const take = id => { const m = /^live\/b(\d+)$/.exec(id || ''); if (m) ids.push(+m[1]); };
  take(selId);
  if (ME) ME.ids.forEach(take);
  if (listingMode && DATA) for (const f of DATA.features) if (f.properties._live && f.properties.L !== 'none') take(f.properties._id);
  return ids.length ? ['!', ['in', ['id'], ['literal', ids]]] : true;
}

function recolor() {
  const c = pal();
  if (map.getLayer('bg')) map.setPaintProperty('bg', 'background-color', c.bg);
  if (!map.getLayer('u-bld')) return;
  map.setPaintProperty('u-area', 'fill-color', c.area);
  map.setPaintProperty('u-green', 'fill-color', c.green);
  map.setPaintProperty('u-water', 'fill-color', c.water);
  map.setPaintProperty('u-road-case', 'line-color', c.casing);
  map.setPaintProperty('u-road', 'line-color', ['case', ['in', ['get', 'highway'], ['literal', MAJOR]], c.major, c.road]);
  map.setPaintProperty('u-path', 'line-color', c.wall);
  map.setPaintProperty('u-wall', 'line-color', c.wall);
  map.setPaintProperty('u-home-line', 'line-color', c.sel);
  map.setPaintProperty('u-home-line', 'line-opacity', ['case', ['==', ['get', '_home'], 1], 0.9, ['==', ['get', '_id'], selId], 0.9, 0]);
  map.setPaintProperty('u-bld', 'fill-extrusion-color', bldColor());
  map.setFilter('u-bld', overlayFilter());
  if (map.getLayer('bld-base')) map.setFilter('bld-base', baseHide());
  if (map.getLayer('me-dot')) { map.setPaintProperty('me-ring', 'fill-color', c.sel); map.setPaintProperty('me-edge', 'line-color', c.sel); map.setPaintProperty('me-dot', 'circle-color', c.sel); }
}
new MutationObserver(recolor).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', recolor);

// ---------- base map: OpenFreeMap (free, no key), the whole area in one go ----------
const BASE_URL = 'https://tiles.openfreemap.org/styles/positron';
let BSRC = 'openmaptiles';
let ready = new Promise(r => map.on('load', r)).then(async () => {
  try {
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 10000);
    const res = await fetch(BASE_URL, { signal: ctl.signal }); clearTimeout(t);
    if (!res.ok) throw new Error(res.status);
    const st = await res.json();
    for (const l of st.layers) {
      if (l['source-layer'] === 'building') {
        BSRC = l.source;
        // keep the layer (so its data stays queryable) but draw our own 3D buildings instead
        l.paint = Object.assign({}, l.paint, l.type === 'fill' ? { 'fill-opacity': 0 } : l.type === 'fill-extrusion' ? { 'fill-extrusion-opacity': 0 } : {});
        if (l.type === 'line') l.paint['line-opacity'] = 0;
      }
    }
    paper(st);
    await new Promise(ok => { const t = setTimeout(ok, 15000); map.once('style.load', () => { clearTimeout(t); ok(); }); map.setStyle(st); });
    BASE = true;
    const lbl = firstLabel();
    map.addLayer({ id: 'bld-base', type: 'fill-extrusion', source: BSRC, 'source-layer': 'building', minzoom: 13,
      paint: { 'fill-extrusion-color': '#FFFFFF', 'fill-extrusion-height': ['max', ['coalesce', ['get', 'render_height'], 0], 4], 'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0],
        'fill-extrusion-opacity': ['interpolate', ['linear'], ['zoom'], 13, 0, 14, 0.95], 'fill-extrusion-vertical-gradient': true } }, lbl);
    map.setLight({ anchor: 'map', position: [1.5, 210, 45], intensity: 0.7, color: '#ffffff' });
    addGob();
    addHeights();
    addNames();
  } catch (e) {
    console.warn('Base map unavailable', e);
  }
  map.on('idle', harvestSoon);
});

// ---------- extra building outlines: Google Open Buildings (CC BY 4.0 / ODbL), heights estimated ----------
const GOB_URL = 'https://data.source.coop/cholmes/google-open-buildings/google-open-buildings.pmtiles';
const GOB_H = ['step', ['to-number', ['coalesce', ['get', 'area_in_meters'], ['get', 'area'], 0]], 6, 120, 9, 400, 15, 900, 30];
function addGob() {
  try {
    if (!self.pmtiles) return;
    if (!addGob.p) { addGob.p = new pmtiles.Protocol(); maplibregl.addProtocol('pmtiles', addGob.p.tile); }
    map.addSource('gob', { type: 'vector', url: 'pmtiles://' + GOB_URL, attribution: 'Buildings: <a href="https://sites.research.google/open-buildings/" target="_blank" rel="noopener">Google Open Buildings</a>' });
    map.addLayer({ id: 'gob-3d', type: 'fill-extrusion', source: 'gob', 'source-layer': 'buildings', minzoom: 14,
      paint: { 'fill-extrusion-color': '#FFFFFF', 'fill-extrusion-height': GOB_H, 'fill-extrusion-base': 0,
        'fill-extrusion-opacity': ['interpolate', ['linear'], ['zoom'], 14, 0, 14.6, 0.92], 'fill-extrusion-vertical-gradient': true } }, 'bld-base');
  } catch (e) { console.warn('Extra buildings unavailable', e); }
}

// ---------- real heights: sarjapur-heights.geojson made by the Colab notebook, if it's in the repo ----------
let HGT = null;
async function addHeights() {
  try {
    const r = await fetch('sarjapur-heights.geojson', { cache: 'no-cache' });
    if (!r.ok) return;
    const gj = await r.json();
    if (!gj || !gj.features || !gj.features.length) return;
    HGT = { box: gj.bbox || null };
    gj.features.forEach((f, i) => { f.properties._hid = i; });
    map.addSource('hgt', { type: 'geojson', data: gj, attribution: 'Heights: Google Open Buildings 2.5D' });
    map.addLayer({ id: 'hgt-3d', type: 'fill-extrusion', source: 'hgt', minzoom: 13,
      paint: { 'fill-extrusion-color': '#FBFAF6', 'fill-extrusion-height': ['get', 'h'], 'fill-extrusion-base': 0,
        'fill-extrusion-opacity': ['interpolate', ['linear'], ['zoom'], 13, 0, 14, 0.95], 'fill-extrusion-vertical-gradient': true } }, 'bld-base');
    // inside the area with real heights, the estimated outlines would only double up
    const sync = () => {
      if (!map.getLayer('gob-3d') || !HGT.box) return;
      const c = map.getCenter(), b = HGT.box, inside = c.lng > b[0] && c.lng < b[2] && c.lat > b[1] && c.lat < b[3];
      const want = inside || !$('bGob').classList.contains('on') ? 'none' : 'visible';
      if (map.getLayoutProperty('gob-3d', 'visibility') !== want) map.setLayoutProperty('gob-3d', 'visibility', want);
    };
    HGT.sync = sync; map.on('moveend', sync); sync();
    $('ver').textContent += ' · real heights loaded';
  } catch (e) { console.warn('No real heights file', e); }
}

// ---------- names of places and buildings from OpenStreetMap ----------
function labelFont() {
  const l = map.getStyle().layers.find(x => x.type === 'symbol' && x.layout && x.layout['text-font']);
  return l ? l.layout['text-font'] : ['Noto Sans Regular'];
}
const NAME = ['coalesce', ['get', 'name:en'], ['get', 'name_en'], ['get', 'name']];
function addNames() {
  try {
    const font = labelFont();
    map.addLayer({ id: 'poi-names', type: 'symbol', source: BSRC, 'source-layer': 'poi', minzoom: 14.5,
      filter: ['has', 'name'],
      layout: { 'text-field': NAME, 'text-font': font, 'text-size': ['interpolate', ['linear'], ['zoom'], 15, 11, 18, 14],
        'text-max-width': 8, 'text-line-height': 1.15, 'symbol-sort-key': ['coalesce', ['get', 'rank'], 99], 'text-padding': 4 },
      paint: { 'text-color': '#2E2C28', 'text-halo-color': '#F4F1EA', 'text-halo-width': 1.6, 'text-halo-blur': 0.3,
        'text-opacity': ['interpolate', ['linear'], ['zoom'], 14.5, 0, 15.2, 1] } });
  } catch (e) { console.warn('No place names', e); }
}
function addOwnNames() {
  if (!map.getSource('osm') || map.getLayer('u-names')) return;
  try {
    map.addLayer({ id: 'u-names', type: 'symbol', source: 'osm', minzoom: 14,
      filter: ['all', ['has', 'name'], ['in', ['get', '_k'], ['literal', ['building', 'area']]]],
      layout: { 'text-field': ['get', 'name'], 'text-font': labelFont(), 'text-size': ['interpolate', ['linear'], ['zoom'], 14, 11, 18, 15],
        'text-max-width': 9, 'text-padding': 4, 'text-allow-overlap': false },
      paint: { 'text-color': '#1F3F5E', 'text-halo-color': '#F4F1EA', 'text-halo-width': 1.8 } });
  } catch (e) { console.warn('No own names', e); }
}

// Recolour the base map's own layers into the paper palette
function paper(st) {
  // Sunlit model, high contrast: every kind of place has its own clear colour
  const P = { bg: '#D6D1C4', land: '#D0CABC', green: '#A9CF8F', water: '#7CB6DE', road: '#FFFFFF', minorCase: '#B4AC9B',
    major: '#F6D46F', majorCase: '#C9A347', moto: '#F0AE63', motoCase: '#C4823A', path: '#D3CCBD', rail: '#ABA393',
    text: '#2E2C28', wtext: '#1D5985', halo: '#F4F1EA', bound: '#9A9283' };
  for (const l of st.layers) {
    const sl = l['source-layer'] || '', id = l.id || '', p = l.paint = l.paint || {};
    if (l.type === 'background') p['background-color'] = P.bg;
    else if (l.type === 'fill' && sl === 'water') { p['fill-color'] = P.water; p['fill-opacity'] = 1; }
    else if (l.type === 'fill' && (sl === 'park' || /park|wood|grass|forest|scrub|wetland/.test(id))) { p['fill-color'] = P.green; p['fill-opacity'] = 1; }
    else if (l.type === 'fill' && (sl === 'landcover' || sl === 'landuse')) { p['fill-color'] = P.land; p['fill-opacity'] = 1; }
    else if (l.type === 'line' && (sl === 'water' || sl === 'waterway')) p['line-color'] = P.water;
    else if (l.type === 'line' && sl === 'transportation') {
      const cas = /casing|outline/.test(id);
      p['line-color'] = /rail|transit/.test(id) ? P.rail : /path|pier/.test(id) ? P.path
        : /motorway/.test(id) ? (cas ? P.motoCase : P.moto) : /major/.test(id) ? (cas ? P.majorCase : P.major) : (cas ? P.minorCase : P.road);
      if (!/rail|transit|path|pier/.test(id)) p['line-opacity'] = 1;
    }
    else if (l.type === 'line' && sl === 'boundary') p['line-color'] = P.bound;
    else if (l.type === 'symbol') {
      p['text-color'] = /water/.test(id) || /water/.test(sl) ? P.wtext : P.text;
      p['text-halo-color'] = P.halo; p['text-halo-width'] = 1.6; p['text-halo-blur'] = 0.3;
    }
  }
  // give the minor streets an edge so they stand out from the land
  const i = st.layers.findIndex(l => l.id === 'highway_minor');
  if (i >= 0) { const m = st.layers[i]; st.layers.splice(i, 0, Object.assign({}, m, { id: 'highway_minor_edge', paint: Object.assign({}, m.paint, { 'line-color': P.minorCase, 'line-width': ['interpolate', ['exponential', 1.6], ['zoom'], 13, 1.6, 18, 16] }) })); m.paint['line-width'] = ['interpolate', ['exponential', 1.6], ['zoom'], 13, 0.8, 18, 13]; }
}

// Turn the base map's building footprints in view into clickable buildings.
let harvestT = 0;
function harvestSoon() { clearTimeout(harvestT); harvestT = setTimeout(harvest, 150); }
function harvest() {
  if (!BASE || map.getZoom() < 14) return false;
  let raw;
  try { raw = map.querySourceFeatures(BSRC, { sourceLayer: 'building' }); } catch (e) { return false; }
  const groups = new Map();
  for (const f of raw) {
    const g = f.geometry; if (!g || (g.type !== 'Polygon' && g.type !== 'MultiPolygon')) continue;
    const bb = bbox(g), c = [(bb[0] + bb[2]) / 2, (bb[1] + bb[3]) / 2];
    if (fileBox && c[0] > fileBox[0] && c[0] < fileBox[2] && c[1] > fileBox[1] && c[1] < fileBox[3]) continue;
    const key = f.id != null ? 'b' + f.id : 'c' + c[0].toFixed(5) + ',' + c[1].toFixed(5);
    const polys = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
    const grp = groups.get(key);
    if (grp) { for (const p of polys) if (!grp.seen.has(JSON.stringify(p[0][0]))) { grp.seen.add(JSON.stringify(p[0][0])); grp.polys.push(p); } }
    else groups.set(key, { p: f.properties || {}, polys: polys.slice(), seen: new Set(polys.map(p => JSON.stringify(p[0][0]))) });
  }
  let added = 0;
  for (const [key, g] of groups) {
    const old = live.get(key);
    if (old && old.n >= g.polys.length) continue;
    const h = num(g.p.render_height), lv = h != null && h > 6 ? Math.max(1, Math.round(h / 3.2)) : null;
    const props = { _k: 'building', _id: 'live/' + key, building: 'yes', _live: 1 };
    if (lv) props['building:levels'] = String(lv);
    if (num(g.p.render_min_height)) props.min_height = String(g.p.render_min_height);
    live.set(key, { n: g.polys.length, f: { type: 'Feature', properties: props, geometry: g.polys.length === 1 ? { type: 'Polygon', coordinates: g.polys[0] } : { type: 'MultiPolygon', coordinates: g.polys } } });
    added++;
  }
  // keep memory bounded: drop the buildings farthest from the view
  if (live.size > 25000) {
    const c = map.getCenter(), arr = [...live.entries()].map(([k, v]) => { const b = bbox(v.f.geometry); return [k, dist([c.lng, c.lat], [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2])]; }).sort((a, b) => b[1] - a[1]);
    for (const [k] of arr.slice(0, live.size - 20000)) live.delete(k);
  }
  if (added) refresh();
  return added > 0;
}

// Rebuild the map data from the loaded file plus the base map's buildings, keeping the current state.
function refresh() {
  const feats = fileFeats.concat([...live.values()].map(v => v.f));
  const gj = prepare(feats, fileFeats.length ? fileLabel : 'the base map', false, true);
  if (map.getSource('osm')) map.getSource('osm').setData(gj);
  else { map.addSource('osm', { type: 'geojson', data: gj }); addLayers(); addOwnNames(); map.setLight({ anchor: 'map', position: [1.5, 210, 45], intensity: 0.7, color: '#ffffff' }); }
  recolor();
  if (ME) { computeNear(); recolor(); if (!$('panel').hidden && !selId) nearList(); }
}
let fileLabel = '';

async function show(features, label, demo) {
  await ready;
  fileFeats = features; fileLabel = label;
  fileBox = features.length ? features.reduce((a, f) => { const x = bbox(f.geometry); return [Math.min(a[0], x[0]), Math.min(a[1], x[1]), Math.max(a[2], x[2]), Math.max(a[3], x[3])]; }, [Infinity, Infinity, -Infinity, -Infinity]) : null;
  if (fileBox) for (const [k, v] of live) { const b = bbox(v.f.geometry), c = [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]; if (c[0] > fileBox[0] && c[0] < fileBox[2] && c[1] > fileBox[1] && c[1] < fileBox[3]) live.delete(k); }
  clearMe();
  const gj = prepare(features.concat([...live.values()].map(v => v.f)), label, demo);
  if (map.getSource('osm')) map.getSource('osm').setData(gj);
  else { map.addSource('osm', { type: 'geojson', data: gj }); addLayers(); addOwnNames(); }
  map.setLight({ anchor: 'map', position: [1.5, 210, 45], intensity: 0.7, color: '#ffffff' });
  recolor();
  closePanel();
  $('start').hidden = true;
  $('bClose').hidden = false;
  if (HOME) goTo(HOME, false);
  else {
    const b = features.reduce((a, f) => { const x = f.properties._bb; return [Math.min(a[0], x[0]), Math.min(a[1], x[1]), Math.max(a[2], x[2]), Math.max(a[3], x[3])]; }, [Infinity, Infinity, -Infinity, -Infinity]);
    if (isFinite(b[0])) map.fitBounds([[b[0], b[1]], [b[2], b[3]]], { padding: 60, bearing: -25, duration: 0 });
  }
}

function goTo(f, select = true) {
  const b = f.properties._bb;
  map.fitBounds([[b[0], b[1]], [b[2], b[3]]], { padding: { top: 90, bottom: 60, left: 60, right: innerWidth > 700 && select ? 420 : 60 }, maxZoom: 18, bearing: map.getBearing(), duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 900 });
  if (select) pick(f);
}

// ---------- details panel ----------
function closePanel() { $('panel').hidden = true; document.body.classList.remove('side'); selId = ''; if (map.getLayer('u-bld')) recolor(); }

function pick(f) {
  const p = f.properties;
  selId = p._id; recolor();
  const cc = mid(p);
  const osmLink = /^(way|relation|node)\/\d+$/.test(p._id) ? `<a href="https://www.openstreetmap.org/${esc(p._id)}" target="_blank" rel="noopener">View or edit on OpenStreetMap</a>`
    : p._live ? `<a href="https://www.openstreetmap.org/query?lat=${cc[1].toFixed(6)}&lon=${cc[0].toFixed(6)}" target="_blank" rel="noopener">Find this building on OpenStreetMap</a>` : '<span class="tag">Demo building</span>';
  const addr = [p['addr:housenumber'], p['addr:street'], p['addr:suburb'] || p['addr:place'], p['addr:city'], p['addr:postcode']].filter(Boolean).join(', ');
  const rows = [];
  const add = (k, v) => { if (v != null && v !== '') rows.push(`<dt>${k}</dt><dd>${esc(v)}</dd>`); };
  let html;
  if (p._k === 'building') {
    add('Floors', p._gob ? `${p._lv} (estimated from the outline size)` : p._est ? `${p._lv} (estimated, not in OpenStreetMap yet)` : p._lv);
    if (p._gob) add('Outline', 'Google Open Buildings');
    if (p._real) add('Height source', 'Google Open Buildings 2.5D, 2023');
    add('Height', `${Math.round(p._h)} m${p._est || p.height == null ? ' (from floors)' : ''}`);
    add('Block or number', p.ref || p['addr:housenumber'] || p['addr:unit']);
    add('Address', addr);
    add('Part of', p._home && HOME && HOME !== f ? HOME.properties.name : null);
    add('Operator', p.operator);
    add('Start date', p.start_date);
    let lst = '';
    if (p._floors) {
      const fl = p._floors, shown = fl.length > 30 ? fl.slice(0, 30) : fl;
      lst = `<h3 style="margin-top:20px;font-size:18px">Listings</h3>
        <div class="sample">Sample data, made up for layout. Real listings come later.</div>
        <div class="counts"><div><b>${p._u}</b><small>Units</small></div><div><b style="color:var(--sale)">${p._sale}</b><small>For sale</small></div><div><b style="color:var(--rent)">${p._rent}</b><small>For rent</small></div></div>
        <div class="floors">${shown.map((us, i) => `<div class="fl"><span>Floor ${i === 0 ? 'G' : i}</span><div class="units">${us.map(u => `<i class="u ${u === 'taken' ? '' : u}" title="${u === 'taken' ? 'Occupied' : u === 'sale' ? 'For sale' : 'For rent'}"></i>`).join('')}</div><span>${us.filter(u => u !== 'taken').length || ''}</span></div>`).join('')}</div>
        ${fl.length > 30 ? `<div class="sub">Showing the first 30 of ${fl.length} floors.</div>` : ''}
        <div class="key"><span><i style="background:var(--sale)"></i>For sale</span><span><i style="background:var(--rent)"></i>For rent</span><span><i style="background:var(--line)"></i>Occupied</span></div>`;
    } else lst = `<p class="sub" style="margin-top:16px">No sample listings for this kind of building.</p>`;
    html = `<h2>${esc(p.name || p._type)}</h2><div class="sub">${esc(p.name ? p._type : 'No name in OpenStreetMap yet')}</div><dl>${rows.join('')}</dl>${lst}<p style="margin-top:18px;font-size:14px">${osmLink}</p>`;
  } else {
    add('Kind', p.landuse || p.leisure || p.natural || p._k);
    add('Address', addr);
    const inner = [...byId.values()].filter(x => x.properties._k === 'building' && x.properties._home && p === HOME?.properties);
    if (inner.length) add('Buildings inside', inner.length);
    html = `<h2>${esc(p.name || 'Area')}</h2><dl>${rows.join('')}</dl><p style="font-size:14px">${osmLink}</p>`;
  }
  $('panel').innerHTML = `<button class="x" aria-label="Close details">✕</button>${ME ? '<button class="back">Back to nearby list</button>' : ''}${html}`;
  $('panel').querySelector('.x').onclick = closePanel;
  const bk = $('panel').querySelector('.back'); if (bk) bk.onclick = () => nearList();
  $('panel').hidden = false; document.body.classList.add('side');
}

map.on('click', e => {
  if (pickMe) { pickMe = false; map.getCanvas().style.cursor = ''; setMe([e.lngLat.lng, e.lngLat.lat], null, 'where you tapped'); return; }
  const pl = placesOn && map.getLayer('pl-dot') && map.queryRenderedFeatures([[e.point.x - 10, e.point.y - 10], [e.point.x + 10, e.point.y + 10]], { layers: ['pl-dot'] })[0];
  if (pl) { showPlace(PLACES[pl.properties.i]); return; }
  const baseHit = map.getLayer('bld-base') && !(map.getLayer('u-bld') && map.queryRenderedFeatures(e.point, { layers: ['u-bld'] }).length) ? map.queryRenderedFeatures(e.point, { layers: ['bld-base'] })[0] : null;
  if (baseHit) { const f = liveFor(baseHit); if (f) { pick(f); return; } }
  const gobHit = !baseHit && map.getLayer('gob-3d') && map.getLayoutProperty('gob-3d', 'visibility') !== 'none' && !(map.getLayer('u-bld') && map.queryRenderedFeatures(e.point, { layers: ['u-bld'] }).length) ? map.queryRenderedFeatures(e.point, { layers: ['gob-3d'] })[0] : null;
  if (gobHit) { const f = gobFor(gobHit); if (f) { pick(f); return; } }
  const hHit = !baseHit && !gobHit && map.getLayer('hgt-3d') && !(map.getLayer('u-bld') && map.queryRenderedFeatures(e.point, { layers: ['u-bld'] }).length) ? map.queryRenderedFeatures(e.point, { layers: ['hgt-3d'] })[0] : null;
  if (hHit) { const f = hgtFor(hHit); if (f) { pick(f); return; } }
  if (!map.getLayer('u-bld')) { if (ME) nearList(); else closePanel(); return; }
  const hit = map.queryRenderedFeatures(e.point, { layers: ['u-bld'] })[0] || map.queryRenderedFeatures(e.point, { layers: ['u-area', 'u-green'] }).find(f => f.properties.name);
  if (hit && byId.get(hit.properties._id)) pick(byId.get(hit.properties._id)); else if (ME) nearList(); else closePanel();
});
function hgtFor(bf) {
  const k = 'h' + bf.properties._hid;
  if (!live.has(k)) {
    const h = num(bf.properties.h) || 6;
    live.set(k, { n: 1, f: { type: 'Feature', properties: { _k: 'building', _id: 'live/' + k, building: 'yes', _live: 1, _real: 1, height: String(h), 'building:levels': String(Math.max(1, Math.round(h / 3.2))) }, geometry: bf.geometry } });
    refresh();
  }
  return byId.get('live/' + k) || null;
}
function gobFor(bf) {
  const b = bbox(bf.geometry), k = 'g' + ((b[0] + b[2]) / 2).toFixed(5) + ',' + ((b[1] + b[3]) / 2).toFixed(5);
  if (!live.has(k)) {
    const a = num(bf.properties && (bf.properties.area_in_meters ?? bf.properties.area)) || 0;
    const h = a >= 900 ? 30 : a >= 400 ? 15 : a >= 120 ? 9 : 6;
    live.set(k, { n: 1, f: { type: 'Feature', properties: { _k: 'building', _id: 'live/' + k, building: 'yes', _live: 1, _gob: 1, 'building:levels': String(Math.max(1, Math.round(h / 3.2))) }, geometry: bf.geometry } });
    refresh();
  }
  return byId.get('live/' + k) || null;
}
// Find (or make) our record for a base-map building that was tapped
function liveFor(bf) {
  const key = () => { if (bf.id != null) return 'b' + bf.id; const b = bbox(bf.geometry); return 'c' + ((b[0] + b[2]) / 2).toFixed(5) + ',' + ((b[1] + b[3]) / 2).toFixed(5); };
  const k = key();
  if (!live.has(k)) { const z = map.getZoom(); if (z >= 14) harvest(); }
  if (!live.has(k)) {
    const h = num(bf.properties && bf.properties.render_height), lv = h != null && h > 6 ? Math.max(1, Math.round(h / 3.2)) : null;
    const props = { _k: 'building', _id: 'live/' + k, building: 'yes', _live: 1 };
    if (lv) props['building:levels'] = String(lv);
    live.set(k, { n: 1, f: { type: 'Feature', properties: props, geometry: bf.geometry } });
    refresh();
  }
  return byId.get('live/' + k) || null;
}
const tip = $('tip');
map.on('mousemove', e => {
  const L = ['u-bld', 'bld-base', 'gob-3d', 'hgt-3d'].filter(id => map.getLayer(id));
  if (!L.length) return;
  const f = map.queryRenderedFeatures(e.point, { layers: L })[0];
  map.getCanvas().style.cursor = f ? 'pointer' : '';
  if (f) { const p = f.properties, lv = p._lv || (num(p.render_height) > 6 ? Math.round(p.render_height / 3.2) : 2); tip.textContent = `${p.name || p._type || 'Building'} · ${lv} floor${lv == 1 ? '' : 's'}`; tip.style.left = e.originalEvent.clientX + 12 + 'px'; tip.style.top = e.originalEvent.clientY + 12 + 'px'; tip.hidden = false; }
  else tip.hidden = true;
});
map.on('mouseout', () => { tip.hidden = true; });

// ---------- controls ----------
$('b3d').onclick = () => {
  const on = map.getPitch() < 5;
  map.easeTo({ pitch: on ? 58 : 0, bearing: on ? -25 : 0, duration: 700 });
  $('b3d').classList.toggle('on', on); $('b3d').setAttribute('aria-pressed', on);
};
map.on('pitchend', () => { const on = map.getPitch() >= 5; $('b3d').classList.toggle('on', on); $('b3d').setAttribute('aria-pressed', on); });
$('bList').onclick = () => {
  listingMode = !listingMode;
  $('bList').classList.toggle('on', listingMode); $('bList').setAttribute('aria-pressed', listingMode);
  if (listingMode && map.getZoom() >= 14) harvest();
  if (map.getLayer('u-bld')) recolor();
};
$('bHome').onclick = () => { sheet(false); HOME && goTo(HOME); };
$('bGob').onclick = () => {
  const on = !$('bGob').classList.contains('on');
  $('bGob').classList.toggle('on', on); $('bGob').setAttribute('aria-pressed', on);
  if (map.getLayer('gob-3d')) map.setLayoutProperty('gob-3d', 'visibility', on ? 'visible' : 'none');
  if (HGT && HGT.sync) HGT.sync();
};
const sheet = open => { $('sheet').hidden = !open; $('bLayers').classList.toggle('on', open); $('bLayers').setAttribute('aria-expanded', open); };
$('bLayers').onclick = () => sheet($('sheet').hidden);
addEventListener('keydown', e => { if (e.key === 'Escape') { sheet(false); $('results').hidden = true; } });
map.on('movestart', () => sheet(false));
// ---------- search: your named buildings first, then places in Bengaluru ----------
const R = $('results');
function showResults(list) {
  R.innerHTML = list.map((r, i) => `<button type="button" data-i="${i}">${esc(r.t)}<small>${esc(r.s)}</small></button>`).join('');
  R.hidden = !list.length;
  R.querySelectorAll('button').forEach(b => b.onclick = () => { const r = list[+b.dataset.i]; R.hidden = true; $('q').blur(); r.go(); });
}
$('q').addEventListener('input', () => {
  const v = $('q').value.trim().toLowerCase();
  if (v.length < 2) { R.hidden = true; return; }
  const hits = NAMES.filter(n => n.toLowerCase().includes(v)).slice(0, 5).map(n => ({ t: n, s: 'On your map', go: () => { const f = DATA.features.find(x => x.properties.name === n); if (f) goTo(f); } }));
  showResults(hits.concat(placeHits(v, 5)));
});
$('search').addEventListener('submit', async e => {
  e.preventDefault();
  const v = $('q').value.trim(); if (!v) return;
  const mine = NAMES.filter(n => n.toLowerCase().includes(v.toLowerCase())).slice(0, 3).map(n => ({ t: n, s: 'On your map', go: () => { const f = DATA.features.find(x => x.properties.name === n); if (f) goTo(f); } }));
  mine.push(...placeHits(v, 4));
  showResults(mine.concat([{ t: 'Searching places…', s: 'Bengaluru', go: () => { } }]));
  let places = [];
  try {
    const u = 'https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&countrycodes=in&bounded=1&viewbox=77.25,13.30,77.95,12.65&q=' + encodeURIComponent(v);
    const r = await fetch(u, { headers: { 'Accept-Language': 'en' } });
    if (r.ok) places = (await r.json()).map(p => ({ t: p.name || p.display_name.split(',')[0], s: p.display_name.split(',').slice(1, 3).join(',').trim(), go: () => {
      const b = p.boundingbox ? p.boundingbox.map(Number) : null;
      if (b) map.fitBounds([[b[2], b[0]], [b[3], b[1]]], { padding: 80, maxZoom: 17, bearing: map.getBearing(), duration: 900 });
      else map.flyTo({ center: [+p.lon, +p.lat], zoom: 16 });
    } }));
  } catch (err) { }
  showResults(mine.concat(places.length ? places : [{ t: 'No places found', s: 'Try another spelling', go: () => { } }]));
});
document.addEventListener('pointerdown', e => { if (!$('top').contains(e.target)) R.hidden = true; });
$('bLoad').onclick = () => { sheet(false); $('start').hidden = false; $('bClose').hidden = !BASE && !fileFeats.length; $('msg').textContent = ''; $('bFile').focus(); };
$('bClose').onclick = () => { $('start').hidden = true; };
$('bFile').onclick = () => $('file').click();
$('file').onchange = () => { const f = $('file').files[0]; if (f) readFile(f); $('file').value = ''; };
$('bDemo').onclick = () => show(demo(), 'the demo layout', true);
const drop = $('drop');
['dragenter', 'dragover'].forEach(t => addEventListener(t, e => { e.preventDefault(); drop.classList.add('over'); }));
['dragleave', 'drop'].forEach(t => addEventListener(t, e => { e.preventDefault(); if (t === 'drop' || e.target === document.documentElement) drop.classList.remove('over'); }));
addEventListener('drop', e => { const f = e.dataTransfer?.files?.[0]; if (f) readFile(f); });

async function readFile(file) {
  const msg = $('msg');
  $('start').hidden = false;
  msg.textContent = `Reading ${file.name} (${(file.size / 1048576).toFixed(1)} MB)…`;
  try {
    const text = await file.text();
    await new Promise(r => setTimeout(r, 20));
    const feats = OSM.parse(text);
    if (!feats.some(f => f.properties._k === 'building' || f.properties._k === 'road')) { msg.textContent = 'No buildings or roads found in that file. Try an export from openstreetmap.org.'; return; }
    save({ name: file.name, features: feats });
    await show(feats, file.name, false);
  } catch (err) {
    msg.textContent = 'Could not read that file: ' + (err && err.message || err);
  }
}


// ---------- near me: buildings with vacancies around the person ----------
const RADII = [500, 1000, 2000];
let radius = 1000;
const hint = (t, ms) => { const h = $('hint'); h.textContent = t; h.hidden = !t; clearTimeout(hint.t); if (t && ms) hint.t = setTimeout(() => { h.hidden = true; }, ms); };
function dist(a, b) { const R = 6371000, r = Math.PI / 180, dLa = (b[1] - a[1]) * r, dLo = (b[0] - a[0]) * r; const x = Math.sin(dLa / 2) ** 2 + Math.cos(a[1] * r) * Math.cos(b[1] * r) * Math.sin(dLo / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(x)); }
function circle(c, m) { const ky = 1 / 111320, kx = ky / Math.cos(c[1] * Math.PI / 180), pts = []; for (let i = 0; i <= 64; i++) { const t = i / 64 * 2 * Math.PI; pts.push([c[0] + Math.cos(t) * m * kx, c[1] + Math.sin(t) * m * ky]); } return { type: 'Polygon', coordinates: [pts] }; }
const mid = p => [(p._bb[0] + p._bb[2]) / 2, (p._bb[1] + p._bb[3]) / 2];

function locate() {
  hint('Finding your location…');
  const fallback = () => { pickMe = true; map.getCanvas().style.cursor = 'crosshair'; hint('Couldn\'t get your location here, so tap the map where you are.'); };
  if (!navigator.geolocation) return fallback();
  let done = false;
  const t = setTimeout(() => { if (!done) { done = true; fallback(); } }, 30000);
  try {
    navigator.geolocation.getCurrentPosition(
      pos => { if (done) return; done = true; clearTimeout(t); setMe([pos.coords.longitude, pos.coords.latitude], pos.coords.accuracy, 'your location'); },
      () => { if (done) return; done = true; clearTimeout(t); fallback(); },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 });
  } catch (e) { done = true; clearTimeout(t); fallback(); }
}

function setMe(c, acc, how) {
  ME = { c, acc, how, ids: [], list: [] };
  hint('');
  computeNear();
  const gj = { type: 'FeatureCollection', features: [{ type: 'Feature', properties: { k: 'ring' }, geometry: circle(c, radius) }, { type: 'Feature', properties: { k: 'dot' }, geometry: { type: 'Point', coordinates: c } }] };
  const col = pal().sel;
  if (map.getSource('me')) map.getSource('me').setData(gj);
  else {
    map.addSource('me', { type: 'geojson', data: gj });
    map.addLayer({ id: 'me-ring', type: 'fill', source: 'me', filter: ['==', ['get', 'k'], 'ring'], paint: { 'fill-color': col, 'fill-opacity': 0.08 } }, 'u-bld');
    map.addLayer({ id: 'me-edge', type: 'line', source: 'me', filter: ['==', ['get', 'k'], 'ring'], paint: { 'line-color': col, 'line-width': 2, 'line-dasharray': [3, 2] } }, 'u-bld');
    map.addLayer({ id: 'me-dot', type: 'circle', source: 'me', filter: ['==', ['get', 'k'], 'dot'], paint: { 'circle-color': col, 'circle-radius': 8, 'circle-stroke-color': '#ffffff', 'circle-stroke-width': 3 } });
  }
  recolor();
  const b = circle(c, radius).coordinates[0].reduce((a, p) => [Math.min(a[0], p[0]), Math.min(a[1], p[1]), Math.max(a[2], p[0]), Math.max(a[3], p[1])], [Infinity, Infinity, -Infinity, -Infinity]);
  map.fitBounds([[b[0], b[1]], [b[2], b[3]]], { padding: { top: 90, bottom: 40, left: 40, right: innerWidth > 700 ? 420 : 40 }, bearing: map.getBearing(), duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 900 });
  $('bNear').textContent = 'Clear location';
  nearList();
  map.once('idle', () => { harvest(); if (ME) { computeNear(); recolor(); if (!selId) nearList(); } });
}

function computeNear() {
  const list = [];
  for (const f of (DATA ? DATA.features : [])) {
    const p = f.properties;
    if (p._k !== 'building' || !(p._sale || p._rent)) continue;
    const d = dist(ME.c, mid(p));
    if (d <= radius) list.push({ f, d });
  }
  list.sort((a, b) => a.d - b.d);
  ME.list = list; ME.ids = list.map(x => x.f.properties._id);
}

function nearList() {
  if (!ME) return;
  selId = ''; recolor();
  const L = ME.list, sale = L.reduce((s, x) => s + x.f.properties._sale, 0), rent = L.reduce((s, x) => s + x.f.properties._rent, 0);
  const all = (DATA ? DATA.features : []).filter(f => f.properties._k === 'building' && dist(ME.c, mid(f.properties)) <= radius).length;
  const fmt = d => d < 1000 ? Math.round(d / 10) * 10 + ' m' : (d / 1000).toFixed(1) + ' km';
  const far = !L.length && !all ? '<p class="sub">No buildings from the loaded map are inside this circle. You may be outside the area you loaded, so try a bigger distance or tap the map instead.</p>' : '';
  $('panel').innerHTML = `<button class="x" aria-label="Close">✕</button>
    <h2>${L.length} building${L.length === 1 ? '' : 's'} with vacancies</h2>
    <div class="sub">Within ${fmt(radius)} of ${esc(ME.how)}${ME.acc ? ' (accurate to about ' + fmt(ME.acc) + ')' : ''}</div>
    <div class="sample">Sample data, made up for layout. Real listings come later.</div>
    <div class="chips">${RADII.map(r => `<button data-r="${r}" class="${r === radius ? 'on' : ''}" aria-pressed="${r === radius}">${fmt(r)}</button>`).join('')}<button data-move>Move my spot</button></div>
    <div class="counts"><div><b style="color:var(--sale)">${sale}</b><small>For sale</small></div><div><b style="color:var(--rent)">${rent}</b><small>For rent</small></div><div><b>${all}</b><small>Buildings nearby</small></div></div>
    ${far}
    <ul class="near">${L.slice(0, 100).map((x, i) => { const p = x.f.properties; return `<li><button data-i="${i}"><b>${esc(p.name || p._type)}</b><em>${fmt(x.d)}</em><small>${p._sale ? p._sale + ' for sale' : ''}${p._sale && p._rent ? ' · ' : ''}${p._rent ? p._rent + ' for rent' : ''} · ${p._lv} floors</small></button></li>`; }).join('')}</ul>
    ${L.length > 100 ? `<p class="sub">Showing the nearest 100 of ${L.length}.</p>` : ''}`;
  const P = $('panel');
  P.querySelector('.x').onclick = () => clearMe(true);
  P.querySelectorAll('[data-r]').forEach(b => b.onclick = () => { radius = +b.dataset.r; setMe(ME.c, ME.acc, ME.how); });
  P.querySelector('[data-move]').onclick = () => { pickMe = true; map.getCanvas().style.cursor = 'crosshair'; hint('Tap the map where you are.'); };
  P.querySelectorAll('[data-i]').forEach(b => b.onclick = () => goTo(L[+b.dataset.i].f));
  P.hidden = false; document.body.classList.add('side');
}

function clearMe(close) {
  ME = null; pickMe = false; hint('');
  for (const id of ['me-dot', 'me-edge', 'me-ring']) if (map.getLayer(id)) map.removeLayer(id);
  if (map.getSource('me')) map.removeSource('me');
  $('bNear').textContent = 'Near me';
  if (close) closePanel(); else if (map.getLayer('u-bld')) recolor();
}
$('bNear').onclick = () => ME ? clearMe(true) : locate();

// ---------- keep the last file in this browser ----------
function db() { return new Promise((res, rej) => { const r = indexedDB.open('sarjapur3d', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); }
async function save(v) { try { const d = await db(); d.transaction('kv', 'readwrite').objectStore('kv').put(JSON.stringify(v), 'last'); } catch (e) { } }
async function load() { try { const d = await db(); return await new Promise(res => { const q = d.transaction('kv').objectStore('kv').get('last'); q.onsuccess = () => res(q.result ? JSON.parse(q.result) : null); q.onerror = () => res(null); }); } catch (e) { return null; } }

// ---------- demo layout (made up) ----------
function demo() {
  const [lon0, lat0] = CENTER, ky = 1 / 111320, kx = 1 / (111320 * Math.cos(lat0 * Math.PI / 180));
  const P = (x, y) => [lon0 + x * kx, lat0 + y * ky];
  const rect = (x, y, w, h, rot = 0) => {
    const c = Math.cos(rot), s = Math.sin(rot), pts = [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2], [-w / 2, -h / 2]];
    return { type: 'Polygon', coordinates: [pts.map(([a, b]) => P(x + a * c - b * s, y + a * s + b * c))] };
  };
  const F = (g, props, id) => ({ type: 'Feature', geometry: g, properties: Object.assign({ _id: 'demo/' + id }, props) });
  const line = pts => ({ type: 'LineString', coordinates: pts.map(([x, y]) => P(x, y)) });
  const out = [];
  out.push(F(line([[-600, -120], [600, -160]]), { _k: 'road', highway: 'primary', name: 'Demo Main Road' }, 'r1'));
  out.push(F(line([[-250, -600], [-230, 500]]), { _k: 'road', highway: 'secondary', name: 'Demo Cross Road' }, 'r2'));
  out.push(F(line([[-100, -130], [-100, 260], [320, 260], [320, -145]]), { _k: 'road', highway: 'service' }, 'r3'));
  out.push(F(line([[-100, 80], [320, 80]]), { _k: 'road', highway: 'service' }, 'r4'));
  out.push(F(line([[-230, 380], [500, 360]]), { _k: 'road', highway: 'residential' }, 'r5'));
  out.push(F(line([[-600, 40], [-245, 40]]), { _k: 'road', highway: 'residential' }, 'r6'));
  out.push(F(rect(110, 70, 470, 390), { _k: 'area', landuse: 'residential', name: 'Demo Greens (sample society)' }, 'a1'));
  out.push(F(rect(110, 170, 120, 60), { _k: 'green', leisure: 'park', name: 'Demo park' }, 'g1'));
  out.push(F(line([[-125, -125], [-125, 265], [345, 265], [345, -135]]), { _k: 'wall', barrier: 'wall' }, 'w1'));
  const blocks = 'ABCDEFGHI';
  let i = 0;
  for (const [x, y] of [[-40, 20], [60, 20], [160, 20], [260, 20], [-40, 140], [260, 140], [-40, 220], [160, 220], [260, 220]]) {
    out.push(F(rect(x, y, 44, 22, 0), { _k: 'building', building: 'apartments', 'building:levels': String(12 + (i * 5) % 8), name: 'Block ' + blocks[i], ref: blocks[i] }, 'b' + i)); i++;
  }
  out.push(F(rect(60, 140, 50, 30), { _k: 'building', building: 'yes', 'building:levels': '2', name: 'Demo clubhouse' }, 'club'));
  for (let k = 0; k < 7; k++) out.push(F(rect(-560 + k * 45, -60, 28, 20), { _k: 'building', building: 'house', 'building:levels': '2' }, 'v' + k));
  for (let k = 0; k < 5; k++) out.push(F(rect(-200 + k * 70, -190, 50, 24), { _k: 'building', building: 'commercial', 'building:levels': String(3 + (k % 2)) }, 'c' + k));
  for (let k = 0; k < 10; k++) out.push(F(rect(-200 + (k % 5) * 80, 440 + Math.floor(k / 5) * 60, 30, 18, 0.2), { _k: 'building', building: 'residential', 'building:levels': String(3 + (k % 3)) }, 'h' + k));
  return out;
}

// ---------- shops and places (from OpenStreetMap) ----------
let PLACES = [], popup = null, placesOn = true;
function showPlace(p) {
  const [name, cat, lat, lon] = p;
  if (popup) popup.remove();
  popup = new maplibregl.Popup({ offset: 10 }).setLngLat([lon, lat])
    .setHTML(`<b>${esc(name)}</b>${cat ? '<br>' + esc(cat) : ''}<br><a href="https://www.google.com/maps?q=${+lat},${+lon}" target="_blank" rel="noopener">Open in Google Maps</a>`).addTo(map);
}
function goPlace(p) { map.flyTo({ center: [p[3], p[2]], zoom: 17.5 }); showPlace(p); }
(async () => {
  try { const r = await fetch('places.json'); if (!r.ok) return; PLACES = await r.json(); } catch (e) { return; }
  await ready;
  map.addSource('places', { type: 'geojson', data: { type: 'FeatureCollection', features: PLACES.map((p, i) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [p[3], p[2]] }, properties: { i, name: p[0] } })) } });
  map.addLayer({ id: 'pl-dot', type: 'circle', source: 'places', minzoom: 13.5, paint: { 'circle-color': '#B4532A', 'circle-radius': ['interpolate', ['linear'], ['zoom'], 14, 3, 18, 7], 'circle-stroke-color': '#ffffff', 'circle-stroke-width': 1.5 } });
  if (map.getStyle().glyphs) map.addLayer({ id: 'pl-name', type: 'symbol', source: 'places', minzoom: 15,
    layout: { 'text-field': ['get', 'name'], 'text-font': labelFont(), 'text-size': 12, 'text-offset': [0, 0.8], 'text-anchor': 'top', 'text-max-width': 9 },
    paint: { 'text-color': '#7A3417', 'text-halo-color': '#F4F1EA', 'text-halo-width': 1.6 } });
})();
$('bPlaces').onclick = () => {
  placesOn = !placesOn;
  $('bPlaces').classList.toggle('on', placesOn); $('bPlaces').setAttribute('aria-pressed', placesOn);
  for (const id of ['pl-dot', 'pl-name']) if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', placesOn ? 'visible' : 'none');
  if (!placesOn && popup) popup.remove();
};
const placeHits = (v, n) => PLACES.filter(p => p[0].toLowerCase().includes(v.toLowerCase())).slice(0, n).map(p => ({ t: p[0], s: p[1] || 'Shop or place', go: () => goPlace(p) }));

// ---------- start ----------
(async () => {
  let baked = null;
  try { const r = await fetch('sarjapur.geojson'); if (r.ok) baked = await r.json(); } catch (e) { }
  const last = await load();
  if (last && last.features && last.features.length) return show(last.features, last.name, false);
  if (baked) return show(OSM.parse(JSON.stringify(baked)), 'OpenStreetMap', false);
  await ready;
  if (!BASE) { $('start').hidden = false; return; }
  $('stat').textContent = 'Zoom in to see buildings';
  map.once('idle', () => harvest());
})();
}
