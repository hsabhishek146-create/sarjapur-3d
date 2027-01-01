// DSR Highland Greenz towers on the Google map. Footprints from OpenStreetMap, design from a resident's photo (approximate).
function addDsrTowers(map, THREE) {
  const ORIGIN = { lat: 12.8963283, lng: 77.6960855 };
  const TOWERS = [[[-71.69,61.05],[-82.54,83.19],[-42.94,104.19],[-30.2,81.69]],[[-21.28,87.2],[-33.07,108.92],[8.11,129.93],[18.53,107.69]],[[-35.32,-12.8],[-46.36,11.22],[-5.49,30.51],[7.26,7.31]],[[14.68,14.74],[5.55,34.02],[67.99,64.22],[78.26,45.55]],[[-35.77,-100.51],[-47.33,-77.64],[-7.08,-58.77],[4.9,-80.49]],[[-10.36,-59.01],[-21.7,-36.47],[18.63,-16.44],[29.54,-39.91]],[[38.63,-31.72],[29.49,-12.07],[90.52,18.4],[98.42,-0.92]],[[-21.95,-134.68],[-30.82,-117.74],[12.31,-96.74],[21.09,-113.93]]]; // metres east and south of ORIGIN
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
  for (const g of TOWERS) dsrTower(g, g.reduce((s, p) => s + p[0], 0) / g.length, g.reduce((s, p) => s + p[1], 0) / g.length);
  const model = new THREE.Group();
  const box = new THREE.BoxGeometry(1, 1, 1);
  for (const { c, list } of Object.values(parts3)) {
    const m = new THREE.InstancedMesh(box, new THREE.MeshLambertMaterial({ color: c }), list.length);
    list.forEach((mat, i) => m.setMatrixAt(i, mat));
    m.frustumCulled = false;
    model.add(m);
  }
  model.rotation.x = Math.PI / 2; // our y is up; on the map z is up and y is north
  let renderer, scene, camera;
  const overlay = new google.maps.WebGLOverlayView();
  overlay.onAdd = () => {
    scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera();
    scene.add(new THREE.AmbientLight(0xffffff, 2.0));
    const sun = new THREE.DirectionalLight(0xffffff, 1.7); sun.position.set(-0.4, -0.8, 1); scene.add(sun);
    scene.add(model);
  };
  overlay.onContextRestored = ({ gl }) => {
    renderer = new THREE.WebGLRenderer({ canvas: gl.canvas, context: gl, ...gl.getContextAttributes() });
    renderer.autoClear = false;
  };
  overlay.onDraw = ({ transformer }) => {
    camera.projectionMatrix.fromArray(transformer.fromLatLngAltitude({ ...ORIGIN, altitude: 0 }));
    // As in Google's example: draw on whatever surface the map has bound, then hand the state back.
    // Resetting before the draw would switch away from that surface.
    overlay.requestRedraw();
    renderer.render(scene, camera);
    renderer.resetState();
  };
  overlay.onContextLost = () => { if (renderer) renderer.dispose(); renderer = null; };
  overlay.setMap(map);
  return ORIGIN;
}
