// DSR Highland Greenz on the Google map: towers (footprints from OpenStreetMap, design from a resident's photo)
// and the entrance (from a resident's photo). All approximate. Units are metres, x east, z south of ORIGIN.
const DSR_NAMES = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2', 'C3', 'D'];
// Nudges made with the Align tool and then saved here: { name: [east m, north m, turn deg, size] }
const DSR_ALIGN = {};
function addDsrTowers(map, THREE) {
  const ORIGIN = { lat: 12.8963283, lng: 77.6960855 };
  const TOWERS = [[[-71.69,61.05],[-82.54,83.19],[-42.94,104.19],[-30.2,81.69]],[[-21.28,87.2],[-33.07,108.92],[8.11,129.93],[18.53,107.69]],[[-35.32,-12.8],[-46.36,11.22],[-5.49,30.51],[7.26,7.31]],[[14.68,14.74],[5.55,34.02],[67.99,64.22],[78.26,45.55]],[[-35.77,-100.51],[-47.33,-77.64],[-7.08,-58.77],[4.9,-80.49]],[[-10.36,-59.01],[-21.7,-36.47],[18.63,-16.44],[29.54,-39.91]],[[38.63,-31.72],[29.49,-12.07],[90.52,18.4],[98.42,-0.92]],[[-21.95,-134.68],[-30.82,-117.74],[12.31,-96.74],[21.09,-113.93]]];
  const KX = 111320 * Math.cos(ORIGIN.lat * Math.PI / 180), KY = 110540;
  const parts3={},place=new THREE.Matrix4();
  const dsrTower=(g,cx,cz)=>{
   let best=0,ux=1,uz=0;g.forEach(([x,z],i)=>{const [a,b]=g[(i+1)%g.length],l=Math.hypot(a-x,b-z);if(l>best){best=l;ux=(a-x)/l;uz=(b-z)/l}});
   const u=g.map(([x,z])=>(x-cx)*ux+(z-cz)*uz),v=g.map(([x,z])=>(z-cz)*ux-(x-cx)*uz),L=Math.max(...u)-Math.min(...u),D=Math.max(...v)-Math.min(...v);
   let turn=-Math.atan2(uz,ux);if(-.4*Math.sin(turn)+.9*Math.cos(turn)<0)turn+=Math.PI; // front faces south-south-west
   const n=L>58?5:3,STEP=11.6,width=n*STEP-1.6,back=-17,G=4,F=3,N=12,TOP=G+F*N;
   const base=new THREE.Matrix4().makeTranslation(cx,.1,cz).multiply(new THREE.Matrix4().makeRotationY(turn)).multiply(new THREE.Matrix4().makeScale(L/(width+3),1,D/20.35)).multiply(new THREE.Matrix4().makeTranslation(-width/2,0,8.5));
   let tf=[0,0,1,1];
   const bx=(x0,x1,y0,y1,z0,z1,c,cast=true)=>{const [px,pz,sx,sz]=tf,key=c+(cast?"s":"");
    place.makeScale(x1-x0,y1-y0,(z1-z0)*Math.abs(sz)).setPosition(px+sx*(x0+x1)/2,(y0+y1)/2,pz+sz*(z0+z1)/2);
    (parts3[key]||(parts3[key]={c,cast,list:[]})).list.push(base.clone().multiply(place))};
   const mirrored=(px,pz,sx,sz,draw)=>{tf=[px,pz,sx,sz];draw();tf=[0,0,1,1]};
   const WHITE=0xe9e3da,PEACH=0xc99f87,BROWN=0x9b6b5a,MAROON=0x6c4540,GLASS=0x34465a,TRIM=0xf6f4f0,RAIL=0xf4f2ee;
   const winZ=(x,y,z,w,h)=>{bx(x-w/2-.1,x+w/2+.1,y-.1,y+h+.1,z,z+.08,TRIM,false);bx(x-w/2,x+w/2,y,y+h,z,z+.12,GLASS,false);bx(x-.04,x+.04,y,y+h,z,z+.15,TRIM,false)};
   const winX=(x,y,z,w,h)=>{bx(x,x+.08,y-.1,y+h+.1,z-w/2-.1,z+w/2+.1,TRIM,false);bx(x,x+.12,y,y+h,z-w/2,z+w/2,GLASS,false)};
   const facade=(x,z)=>{const W=10;
    bx(x+.5,x+W-.5,G,TOP,z,z+.12,PEACH,false);bx(x+.7,x+3.9,G,TOP,z+.1,z+.2,MAROON,false);
    for(const fx of[x,x+W-.65])bx(fx,fx+.65,G-.5,TOP+3.6,z-.6,z+1.1,WHITE);
    bx(x,x+W,TOP+3,TOP+3.6,z-.6,z+1.1,WHITE);bx(x+.65,x+W-.65,TOP,TOP+.9,z-.3,z+.2,WHITE);
    for(let i=0;i<N;i++){const y=G+F*i,a=x+4.1,b=x+W-.65,f=z+1.65;
     bx(x+.65,x+4,y-.14,y+.14,z,z+.55,WHITE,false);winZ(x+2.45,y+.95,z+.18,1.5,1.45);
     bx(a,b,y-.18,y+.14,z,f,WHITE);bx(a,b,y+.14,y+.24,f-.12,f,PEACH,false);
     bx(a+.5,a+3,y+.14,y+2.45,z+.1,z+.2,GLASS,false);winZ(b-1,y+1,z+.12,.9,1.2);
     bx(a,b,y+1.18,y+1.27,f-.08,f,RAIL,false);
     for(let p=a+.05;p<b;p+=.55)bx(p,p+.07,y+.2,y+1.2,f-.07,f-.02,RAIL,false);
     bx(a,a+.07,y+1.18,y+1.27,z,f,RAIL,false);bx(b-.07,b,y+1.18,y+1.27,z,f,RAIL,false)}
    bx(x+3.95,x+4.1,G,TOP,z,z+.5,0xdcb59a,false)};
   const sideWall=(s,z)=>{
    bx(s,s+.12,G,TOP,z-3.2,z-1.4,MAROON,false);
    for(let i=0;i<N;i++){const y=G+F*i,a=z-8,b=z-4,f=s+1.5;winX(s+.1,y+1,z-2.3,.8,1.3);
     bx(s,s+.14,y+.14,y+2.45,a+.5,b-.9,GLASS,false);bx(s,f,y-.18,y+.14,a,b,WHITE);bx(f-.08,f,y+1.18,y+1.27,a,b,RAIL,false);
     for(const e of[a,b-.07])bx(s,f,y+1.18,y+1.27,e,e+.07,RAIL,false);
     for(let p=a+.05;p<b;p+=.55)bx(f-.07,f-.02,y+.2,y+1.2,p,p+.07,RAIL,false);
     bx(s,s+.2,y-.06,y+.06,z-8.6,z-.6,0xb98a72,false)}
    for(const q of[9.2,11.4,15.6])bx(s,s+1.3,G-.5,TOP+1.5,z-q-.6,z-q,WHITE);
    bx(s,s+.6,G,TOP,z-15,z-11.4,0x4a6f9c);for(let i=0;i<=N;i++)bx(s+.6,s+.66,G+F*i-.04,G+F*i+.04,z-15,z-11.4,0x9bb8d8,false)};
   const front=[];
   for(let i=0;i<n;i++){const x=i*STEP,z=-1.5*Math.min(2,Math.abs(i-2));front.push(z);
    bx(x,x+10,G,TOP,back,z,BROWN);facade(x,z);mirrored(0,back,1,-1,()=>facade(x,0));
    bx(x,x+10,TOP,TOP+.5,back,z,0xd8d9dc);bx(x+1,x+9,TOP+.5,TOP+1.8,back+1,back+5.5,0xe6e7ea);bx(x+1,x+9,TOP+.5,TOP+1.8,z-6,z-1.5,0xe6e7ea);bx(x+3.6,x+6.4,TOP+.5,TOP+.62,back+5.5,z-6,0x3a3a40,false);bx(x,x+10,G-.45,G,back,z+.2,WHITE);bx(x+.4,x+9.6,0,G-.4,back+2,z-6,0x3a3533,false);
    for(const px of[x+.1,x+4.6,x+9.2])for(const pz of[z-.2,z-4,back+.8])bx(px,px+.7,0,G,pz-.7,pz,WHITE);
    if(i)bx(x-1.6,x,G,TOP-1,-15,-9,MAROON)}
   mirrored(width,front[n-1],1,(front[n-1]-back)/17,()=>sideWall(0,0));
   mirrored(0,front[0],-1,(front[0]-back)/17,()=>sideWall(0,0));
   return TOP+5};
  const mats = {}, M = c => mats[c] || (mats[c] = new THREE.MeshLambertMaterial({ color: c }));
  const unit = new THREE.BoxGeometry(1, 1, 1);
  const model = new THREE.Group(), all = new THREE.Group(), items = {};
  model.rotation.x = Math.PI / 2; // our y is up; on the map z is up and y is north
  model.add(all);
  const item = (name, cx, cz) => {
    const g = new THREE.Group(), inner = new THREE.Group();
    inner.position.set(-cx, 0, -cz); g.add(inner); all.add(g);
    items[name] = { g, inner, cx, cz };
    return inner;
  };
  TOWERS.forEach((t, i) => {
    const cx = t.reduce((a, p) => a + p[0], 0) / t.length, cz = t.reduce((a, p) => a + p[1], 0) / t.length;
    for (const k in parts3) delete parts3[k];
    dsrTower(t, cx, cz);
    const inner = item(DSR_NAMES[i], cx, cz);
    for (const { c, list } of Object.values(parts3)) {
      const m = new THREE.InstancedMesh(unit, M(c), list.length);
      list.forEach((mat, j) => m.setMatrixAt(j, mat));
      m.frustumCulled = false;
      inner.add(m);
    }
    // plain block of the same size, never drawn, for working out which tower and floor was tapped
    const shape = new THREE.Shape(t.map(([x, z]) => new THREE.Vector2(x, -z)));
    const pick = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 43, bevelEnabled: false }), new THREE.MeshBasicMaterial());
    pick.rotation.x = -Math.PI / 2; pick.visible = false; pick.name = DSR_NAMES[i]; inner.add(pick);
    Object.assign(items[DSR_NAMES[i]], { pick, t });
  });

  // ---- entrance ----
  {
    const Q = (e, n) => [(77.6962 + e / 108500 - ORIGIN.lng) * KX, -(12.8964 + n / 110600 - ORIGIN.lat) * KY];
    const [gx, gz] = Q(-163, -13);
    const scene = item('Gate', gx, gz);
    let seed = 11; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    const box = (x, y, z, w, h, d, mat, turn = 0) => { const m = new THREE.Mesh(unit, mat); m.position.set(x, y, z); m.scale.set(w, h, d); m.rotation.y = turn; scene.add(m); return m; };
    const disc = new THREE.CylinderGeometry(1, 1, 1, 24), leaf = new THREE.IcosahedronGeometry(1, 0);
    const ball = (x, y, z, r, c) => { const m = new THREE.Mesh(leaf, M(c)); m.position.set(x, y, z); m.scale.setScalar(r); scene.add(m); };
    const bush = (x, z, r, c) => ball(x, r * .7, z, r, c);
    const tree = (x, z, c, r = 2) => { box(x, 1.6, z, .35, 3.2, .35, M(0x6b5240)); for (let i = 0; i < 7; i++) ball(x + (rnd() - .5) * r * 1.5, 3.2 + rnd() * r, z + (rnd() - .5) * r * 1.5, r * (.45 + rnd() * .3), c); };
    const frame = (e0, n0, de, dn) => {
      const l = Math.hypot(de, dn); de /= l; dn /= l;
      const at = (u, v) => Q(e0 + de * u - dn * v, n0 + dn * u + de * v), o = at(0, 0), p = at(10, 0), turn = -Math.atan2(p[1] - o[1], p[0] - o[0]);
      const bx = (u, v, y, w, h, d, c) => { const [x, z] = at(u, v); return box(x, y, z, w, h, d, M(c), turn); };
      return { at, bx,
        area: (u0, u1, v0, v1, y, c) => bx((u0 + u1) / 2, (v0 + v1) / 2, y - .02, u1 - u0, .04, v1 - v0, c),
        disc: (u, v, y, r, h, c) => { const [x, z] = at(u, v), m = new THREE.Mesh(disc, M(c)); m.position.set(x, y, z); m.scale.set(r, h, r); scene.add(m); } };
    };
   // entrance, modelled on a resident's photo taken from the road: u runs into the compound, v to the north
   const E=frame(-163,-13,.87,-.49),DARK=0x2b2d31,STONE=0xb9a489;
   const sign=(text,u,v,y,w,h,fg,bg)=>{const c=document.createElement("canvas");c.width=1024;c.height=Math.round(1024*h/w);const g=c.getContext("2d");if(bg){g.fillStyle=bg;g.fillRect(0,0,c.width,c.height)}
    g.font="bold "+Math.round(c.height*.66)+"px system-ui,sans-serif";g.textAlign="center";g.textBaseline="middle";g.fillStyle=fg;g.fillText(text,c.width/2,c.height*.54,c.width*.94);
    const tx=new THREE.CanvasTexture(c);tx.anisotropy=8;tx.colorSpace=THREE.SRGBColorSpace;const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:tx,transparent:true,side:THREE.DoubleSide}));
    const [x,z]=E.at(u,v),o=E.at(0,0),p=E.at(1,0);m.position.set(x,y,z);m.rotation.y=Math.atan2(o[0]-p[0],o[1]-p[1]);scene.add(m)};
   // paved forecourt and driveway
   E.area(-13,13,-31,13,.24,0x9d9a93);for(let u=-12;u<13;u+=2)E.bx(u,-9,.28,.12,.02,44,0x86837d);for(let v=-29;v<13;v+=2)E.bx(0,v,.28,26,.02,.12,0x86837d);
   // long flat dark canopy with the name on its front edge
   E.bx(3,-2,7.6,7,1.1,29,DARK,true);E.bx(3,-2,8.25,7.4,.2,29.4,0x3b3e43);
   sign("DSR",-.7,0,9.35,6,2,"#c3202f","#f4f1ec");
   // central gatehouse pillar: stone, dark glazing, round crest and lettering strip
   E.bx(3,0,3.6,4,7.1,6,STONE,true);E.bx(.93,1.2,3.3,.15,5.4,2.4,0x1f262d);E.bx(.93,-1.6,3.3,.15,5.4,.5,0xcfc6b4);
   for(let y=1;y<6;y+=.55)E.bx(.83,-1.6,y,.08,.3,.3,0x6e6455);
   E.disc(.8,.6,6.3,.01,.01,0xffffff);{const [x,z]=E.at(.86,.6),o=E.at(0,0),p=E.at(1,0),m=new THREE.Mesh(new THREE.CircleGeometry(.75,24),M(0x2f6b4f));m.position.set(x,6.35,z);m.rotation.y=Math.atan2(o[0]-p[0],o[1]-p[1]);scene.add(m)}
   E.bx(.7,2.4,1.7,.2,1,1.8,0x1d5fb8);E.bx(.7,-2.2,1.6,.2,.9,1.8,0xf2f2ee);
   // entry lane on the left of the pillar, with boom barriers, cones and guards
   E.bx(3,12,3.6,3,7,1.2,STONE,true);
   for(const v of[3.6,10.8]){E.bx(4,v,.8,.4,1.4,.4,0x333333,true)}
   for(let k=0;k<6;k++)E.bx(4,4.2+k*1.05,1.35,.14,.14,1.05,k%2?0xf4f4f2:0xd8392f);
   for(const [u,v] of[[0,4],[1,4.6]]){E.disc(u,v,.55,.22,.7,0xe8641f)}
   for(const [u,v] of[[1.5,5.5],[2.5,10.5]]){E.bx(u,v,.9,.3,1.3,.45,0x2d3445,true);E.bx(u,v,1.75,.35,.45,.55,0xf08a1d);E.bx(u,v,2.2,.3,.35,.3,0x9b6b52)}
   // louvred block to the right of the pillar
   E.bx(5,-9.5,3.6,4,7,11,0x3a3c40,true);for(let y=2.6;y<6.6;y+=.5)E.bx(2.8,-9.5,y,.35,.14,11.4,0xd5d2cb);
   E.bx(2.95,-9.5,1.2,.1,2.2,9,0x171a1e);
   // grey stone name wall with planting
   E.bx(2,-23,2.1,.8,3,15,0x7d7f7c,true);for(let y=1;y<3.6;y+=.65)E.bx(1.58,-23,y,.05,.05,15,0x6a6c69);
   sign("HIGHLAND GREENZ",1.5,-23,2.3,11,1.2,"#ffffff","#24262a");
   for(let v=-30;v<-15;v+=1.1)bush(...E.at(.9,v),.6+rnd()*.3,0x3f8236);
   // planter island in the forecourt and the trees at either side
   E.disc(-6,-7,.55,3,.5,0x8d857a);E.disc(-6,-7,.85,2.6,.2,0x6b5a45);for(let i=0;i<22;i++)bush(...E.at(-6+(rnd()-.5)*4,-7+(rnd()-.5)*4),.45+rnd()*.3,i%2?0x3f8236:0x6cb04a);
   for(const [u,v] of[[4,-17],[5,-22],[3,-29],[-6,14],[1,15],[7,15]])tree(...E.at(u,v),0x3f8236,2.4);
   // the dark upper floors of the clubhouse seen behind the gate
   const H=frame(-142,-33,.86,-.5);for(const u of[-7,0,7])for(const v of[-4,4])H.bx(u,v,11,.3,3.6,.3,0x55585e,true);
   H.bx(0,0,4.7,14,9.4,9,0xd9d2c5);H.bx(0,0,10.2,14,1.6,9,0x34383f,true);H.bx(0,0,13,17,.7,12,DARK,true);

  }

  // ---- nudging (Align tool) ----
  const state = {};
  const apply = name => {
    const [e, n, turn, size] = state[name] || [0, 0, 0, 1];
    if (name === 'All') { all.position.set(e, 0, -n); all.rotation.y = turn * Math.PI / 180; all.scale.set(size, 1, size); return; }
    const t = items[name];
    t.g.position.set(t.cx + e, 0, t.cz - n); t.g.rotation.y = turn * Math.PI / 180; t.g.scale.set(size, 1, size);
  };
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem('dsrAlign')) || {}; } catch (err) { }
  for (const name of ['All', ...Object.keys(items)]) { state[name] = [...(saved[name] || DSR_ALIGN[name] || [0, 0, 0, 1])]; apply(name); }

  // ---- picking a tower and floor (ground level 4 m, floors 3 m, 12 floors) ----
  let band = null, frame = null, onproject = null;
  const placed = {}, others = new THREE.Group(); // listed places, each with a hidden mesh named place:<id> for taps
  others.rotation.x = Math.PI / 2;
  // listed places are measured from a point near the middle of the view, so they sit correctly in any city, not only near DSR
  // Google's own grey block is taken away only inside a building's spot; every other Google building still hides or is hidden
  // by ours as it should. A "cut" is a tall box starting just above the ground. Front faces mark the pixels where the box begins
  // in front of what Google drew; back faces then repaint those where Google's surface is inside the box, and push its depth back.
  const LAND = '#F7F7F7', B = 0x80, cutScene = new THREE.Scene(), cutGroup = new THREE.Group(); let cutNo = 0, dsrCut = false;
  cutGroup.rotation.x = Math.PI / 2;
  const cutFront = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, stencilWrite: true, stencilRef: B, stencilFuncMask: B, stencilWriteMask: B, stencilFunc: THREE.AlwaysStencilFunc, stencilZPass: THREE.ReplaceStencilOp });
  const cutBack = new THREE.MeshBasicMaterial({ color: LAND, side: THREE.BackSide, depthFunc: THREE.GreaterDepth, stencilWrite: true, stencilRef: B, stencilFuncMask: B, stencilWriteMask: B, stencilFunc: THREE.EqualStencilFunc, stencilZFail: THREE.ZeroStencilOp, stencilZPass: THREE.ZeroStencilOp });
  const cutMats = [cutFront, cutBack];
  const makeCut = geo => { const g = new THREE.Group(), n = -5000 + cutNo++ * 2; cutMats.forEach((m, i) => { const q = new THREE.Mesh(geo, m); q.renderOrder = n + i; q.frustumCulled = false; g.add(q); }); return g; };
  // inside the mapped area the whole neighbourhood is ours (city.js); cuts are only needed beyond it
  let city = null, cityOn = false, cityAsked = false;
  const inCity = at => cityOn && !!city && city.has((at.lng - ORIGIN.lng) * KX, (at.lat - ORIGIN.lat) * KY);
  const refit = () => {
    if (!city) return;
    const spots = Object.values(placed).map(g => { const at = g.userData.at; return { x: (at.lng - ORIGIN.lng) * KX, y: (at.lat - ORIGIN.lat) * KY, w: at.w, d: at.d, turn: at.turn, more: (at.clear ?? 6) - 6 }; });
    model.updateMatrixWorld(true); const gate = new THREE.Box3().setFromObject(items.Gate.g), c = gate.getCenter(new THREE.Vector3()), s = gate.getSize(new THREE.Vector3());
    spots.push({ x: c.x, y: c.y, w: s.x * .5, d: s.y * .5, turn: 0, more: 0 });
    city.clear(spots); Object.values(placed).forEach(g => { g.userData.cut.visible = !inCity(g.userData.at); }); overlay.requestRedraw();
  };
  const loadCity = () => { if (cityAsked) return; cityAsked = true; fetch('city.json?v=2').then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(d => {
    city = makeCity(THREE, d, ORIGIN, KX, KY); if (scene) scene.add(city.group); refit();
  }).catch(e => { cityAsked = false; console.warn('neighbourhood', e); }); };
  let anchor = { ...ORIGIN }, ax = KX;
  const seat = g => { const at = g.userData.at; for (const o of [g, g.userData.cut]) { o.position.set((at.lng - anchor.lng) * ax, o === g ? .5 : 0, -(at.lat - anchor.lat) * KY); o.rotation.y = at.turn * Math.PI / 180; } };
  const reanchor = () => {
    const c = map.getCenter(), lat = c.lat(), lng = c.lng();
    if (Math.hypot((lat - anchor.lat) * KY, (lng - anchor.lng) * ax) < 1000) return;
    anchor = { lat, lng }; ax = 111320 * Math.cos(lat * Math.PI / 180); Object.values(placed).forEach(seat);
  };
  const clearBand = () => { if (band) { band.removeFromParent(); band.geometry.dispose(); band.material.dispose(); band = null; } };
  const showBand = (name, floor) => {
    clearBand();
    const o = floor && items[name];
    if (o) {
      const shape = new THREE.Shape(o.t.map(([x, z]) => { const dx = x - o.cx, dz = z - o.cz, d = Math.hypot(dx, dz); return new THREE.Vector2(x + dx / d * 3, -(z + dz / d * 3)); }));
      band = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 3, bevelEnabled: false }), new THREE.MeshBasicMaterial({ color: 0xffb300, transparent: true, opacity: .8, depthWrite: false }));
      band.rotation.x = -Math.PI / 2; band.position.y = 4 + (floor - 1) * 3; band.renderOrder = 5; band.frustumCulled = false;
      o.inner.add(band);
    }
    overlay.requestRedraw();
  };
  const ray = new THREE.Raycaster(), inv = new THREE.Matrix4(), v = new THREE.Vector3();
  const pickAt = (x, y) => { // x, y from -1 to 1 across the map
    if (!camera) return null;
    model.updateMatrixWorld(true); others.updateMatrixWorld(true);
    const first = (cam, list) => {
      inv.copy(cam.projectionMatrix).invert(); ray.ray.origin.set(x, y, -1).applyMatrix4(inv);
      ray.ray.direction.set(x, y, 1).applyMatrix4(inv).sub(ray.ray.origin).normalize();
      return ray.intersectObjects(list, false)[0];
    };
    const hit = first(camera2, Object.values(placed).map(g => g.children.find(m => m.name.startsWith('place:'))).filter(Boolean))
      || (model.visible && first(camera, Object.values(items).map(o => o.pick).filter(Boolean)));
    return hit ? { name: hit.object.name, floor: Math.max(1, Math.min(12, Math.floor((hit.point.z - 4) / 3) + 1)) } : null;
  };
  const tops = () => Object.values(items).filter(o => o.pick).map(o => {
    v.set(0, 46, 0); o.g.localToWorld(v);
    const m = camera.projectionMatrix.elements, w = m[3] * v.x + m[7] * v.y + m[11] * v.z + m[15];
    v.applyMatrix4(camera.projectionMatrix);
    return { name: o.pick.name, x: v.x, y: v.y, ahead: w > 0 };
  });
  const place0 = name => { // where a tower stands
    const p = new THREE.Vector3(); model.updateMatrixWorld(true); items[name].g.getWorldPosition(p);
    return { lat: ORIGIN.lat + p.y / KY, lng: ORIGIN.lng + p.x / KX };
  };

  let renderer, scene, camera, scene2, camera2;
  const overlay = new google.maps.WebGLOverlayView();
  overlay.onAdd = () => {
    scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(); scene2 = new THREE.Scene(); camera2 = new THREE.PerspectiveCamera();
    for (const s of [scene, scene2]) { s.add(new THREE.AmbientLight(0xffffff, 2.0)); const sun = new THREE.DirectionalLight(0xffffff, 1.7); sun.position.set(-0.4, -0.8, 1); s.add(sun); }
    scene.add(model); if (city) scene.add(city.group); scene2.add(others); cutGroup.removeFromParent(); cutScene.add(cutGroup);
    if (!dsrCut) {
      dsrCut = true;
      for (const o of Object.values(items)) if (o.t) { // the towers' own cuts, following the Align tool
        const sh = new THREE.Shape(o.t.map(([x, z]) => { const dx = x - o.cx, dz = z - o.cz, d = Math.hypot(dx, dz); return new THREE.Vector2(x + dx / d * 7, -(z + dz / d * 7)); }));
        const geo = new THREE.ExtrudeGeometry(sh, { depth: 70, bevelEnabled: false }); geo.rotateX(-Math.PI / 2); geo.translate(0, .35, 0); o.inner.add(makeCut(geo));
      }
    }
  };
  overlay.onContextRestored = ({ gl }) => {
    renderer = new THREE.WebGLRenderer({ canvas: gl.canvas, context: gl, ...gl.getContextAttributes() });
    renderer.autoClear = false;
  };
  overlay.onDraw = ({ gl, transformer }) => {
    camera.projectionMatrix.fromArray(transformer.fromLatLngAltitude({ ...ORIGIN, altitude: 0 }));
    reanchor(); camera2.projectionMatrix.fromArray(transformer.fromLatLngAltitude({ ...anchor, altitude: 0 }));
    // As in Google's example: draw on whatever surface the map has bound, then hand the state back.
    // Resetting before the draw would switch away from that surface.
    overlay.requestRedraw();
    const st = gl.getParameter(gl.STENCIL_BITS) > 0; cutMats.forEach(m => { m.stencilWrite = st; }); cutFront.visible = st;
    if (city) { const z = map.getZoom(); city.group.visible = cityOn && map.getMapTypeId() === 'roadmap' && z > 14.8; const c = map.getCenter(); if (city.group.visible && c) city.focus((c.lng() - ORIGIN.lng) * KX, (c.lat() - ORIGIN.lat) * KY, Math.min(6000, Math.max(1000, 1400 * 2 ** (17 - z)))); }
    renderer.render(cutScene, camera2);
    renderer.render(scene, camera);
    renderer.render(scene2, camera2);
    renderer.resetState();
    if (frame) frame(model.visible ? tops() : []);
    if (onproject) onproject((at, h) => {
      const m = camera2.projectionMatrix.elements; v.set((at.lng - anchor.lng) * ax, (at.lat - anchor.lat) * KY, h);
      const w = m[3] * v.x + m[7] * v.y + m[11] * v.z + m[15]; v.applyMatrix4(camera2.projectionMatrix); return { x: v.x, y: v.y, ahead: w > 0 };
    });
  };
  overlay.onContextLost = () => { if (renderer) renderer.dispose(); renderer = null; };
  overlay.setMap(map);

  const save = () => { try { localStorage.setItem('dsrAlign', JSON.stringify(state)); } catch (err) { } };
  const round = v => Math.round(v * 1000) / 1000;
  return {
    names: ['All', ...Object.keys(items)],
    nudge(name, e, n, turn, size) { const s = state[name]; s[0] = round(s[0] + e); s[1] = round(s[1] + n); s[2] = round(s[2] + turn); s[3] = round(s[3] * size); apply(name); save(); overlay.requestRedraw(); },
    reset(name) { state[name] = [...(DSR_ALIGN[name] || [0, 0, 0, 1])]; apply(name); save(); overlay.requestRedraw(); },
    pickAt, band: showBand, where: place0, onframe(f) { frame = f; },
    onproject(f) { onproject = f; },
    ownCity(on) { cityOn = on; if (on) loadCity(); refit(); overlay.requestRedraw(); },
    take(id) { const g = placed[id]; if (!g) return; g.removeFromParent(); g.userData.cut.removeFromParent(); g.userData.cut.children[0].geometry.dispose(); g.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } }); delete placed[id]; refit(); overlay.requestRedraw(); },
    put(id, g, at) { this.take(id); g.userData.at = at;
      const m = at.clear ?? 6, geo = new THREE.BoxGeometry(at.w + m * 2, 80, at.d + m * 2); geo.translate(0, 40.35, 0);
      g.userData.cut = makeCut(geo); cutGroup.add(g.userData.cut); seat(g); placed[id] = g; others.add(g); refit(); overlay.requestRedraw(); },
    show(on) { model.visible = on; overlay.requestRedraw(); },
    values: () => JSON.stringify(Object.fromEntries(Object.entries(state).filter(([, s]) => s[0] || s[1] || s[2] || s[3] !== 1)))
  };
}
