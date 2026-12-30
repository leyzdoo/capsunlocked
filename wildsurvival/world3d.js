/* ============================================================
   Wild Survival — 3D world engine (three.js r128)
   Realistic-looking terrain, forests, water, animals, camp,
   campgrounds, a way out to civilization, minimap, joystick.
   ============================================================ */
(function(){
'use strict';
const SIZE = 400, HALF = 200, SEG = 160, LIMIT = 192;

/* ---------- per-world 3D settings ---------- */
const W3 = {
  yellowstone: {
    seed: 11, hills: 14, detail: 2.5, treeType: 'pine', treeCount: 2000, forestCut: .05, forestScale: .011,
    bushes: 260, grass: 18000, rocks: 260,
    river: { z: 28, w: 8, amp: 30, name: 'Firehole River' },
    water: 0x2e5a63, start: { x: 6, z: 2 },
    colors: { meadow: 0x67743f, meadow2: 0x8c8a58, forest: 0x46472c, rock: 0x847d70, bank: 0x8a7d5c, special: 0xd9d2c0 },
    fog: [35, 175], ring: 0x6f8196, ringH: 55,
    geysers: [[72, 70], [92, 86], [58, 96], [104, 62]],
    exit: { x: 0, z: -186, label: 'Grand Loop Road', town: 'Mammoth Hot Springs', axis: 'z' },
    camps: [['Madison Campground', -120, 60], ['Norris Campground', 110, -70], ['Canyon Campground', -70, -110]],
    campKind: 'camp'
  },
  amazon: {
    seed: 23, hills: 5, detail: 1.6, treeType: 'broad', treeCount: 2600, forestCut: -.35, forestScale: .02,
    bushes: 2600, grass: 3500, rocks: 60,
    river: { z: 22, w: 15, amp: 34, name: 'Tambopata River' },
    water: 0x6b5634, start: { x: -10, z: -4 },
    colors: { meadow: 0x46522a, meadow2: 0x5f5631, forest: 0x3d3a22, rock: 0x6d6658, bank: 0x6a5233, special: 0x6a5233 },
    fog: [18, 120], ring: null,
    geysers: [],
    exit: { x: 186, z: 0, label: 'river port road', town: 'Puerto Maldonado', axis: 'x' },
    camps: [['Baltimore Village', -110, -70], ['Tres Chimbadas Village', 90, 95], ['Sachavacayoc Village', -60, 120]],
    campKind: 'village', stilts: true, walls: 'plank', roof: 'thatch'
  },
  yosemite: {
    seed: 37, hills: 4, detail: 2, treeType: 'pine', treeCount: 1300, forestCut: .05, forestScale: .014,
    bushes: 300, grass: 16000, rocks: 420, cliffs: true,
    river: { z: 6, w: 7, amp: 18, name: 'Merced River' },
    water: 0x2f5a66, start: { x: 20, z: -14 },
    colors: { meadow: 0x76823f, meadow2: 0x9a9358, forest: 0x4a4430, rock: 0xb3ada0, bank: 0x8f8466, special: 0xc9c3b6 },
    fog: [70, 340], ring: 0x8a93a3, ringH: 30,
    geysers: [],
    exit: { x: -186, z: 10, label: 'Wawona Road', town: 'Wawona', axis: 'x' },
    camps: [['Upper Pines Campground', 110, 30], ['Bridalveil Creek Camp', -90, -40], ['Housekeeping Camp', 40, 60]],
    campKind: 'camp'
  },
  /* ----- Game Store worlds ----- */
  denali: {
    seed: 51, hills: 11, detail: 2.4, treeType: 'pine', snow: true, treeCount: 1100, forestCut: .08, forestScale: .013,
    bushes: 160, grass: 0, rocks: 420, bushHSL: [.1, .12, .5], grassCol: 0xb5ab8c, rockRGB: [.62, .68, .75],
    river: { z: 32, w: 8, amp: 24, name: 'Toklat River' }, water: 0x47707f, start: { x: 0, z: 0 },
    colors: { meadow: 0xe6ecf0, meadow2: 0xc9d3da, forest: 0xd3dbe0, rock: 0x70757c, bank: 0xa9b4ba, special: 0xffffff },
    fog: [50, 230], ring: 0xc3d2e2, ringH: 60, peak: 150, geysers: [], aurora: true, sun: [8.5, 17.5], roof: 'snow',
    exit: { x: 0, z: -186, label: 'Denali Park Road', town: 'Healy', axis: 'z' },
    camps: [['Wonder Lake Campground', -115, 70], ['Teklanika Campground', 115, -60], ['Savage River Campground', -80, -105]],
    campKind: 'camp'
  },
  maya: {
    seed: 64, hills: 6, detail: 1.6, treeType: 'broad', treeCount: 2100, forestCut: -.3, forestScale: .02,
    bushes: 2000, grass: 6000, rocks: 120,
    river: { z: 34, w: 9, amp: 22, name: 'Jade River' }, water: 0x2f6f63, start: { x: -5, z: -4 },
    colors: { meadow: 0x55692e, meadow2: 0x76743d, forest: 0x44452a, rock: 0x9a9484, bank: 0x8c7a52, special: 0xb5ab90 },
    fog: [24, 150], ring: null, geysers: [], stilts: true, walls: 'plank', roof: 'thatch',
    exit: { x: 186, z: 0, label: 'white stone road', town: 'the Great City', axis: 'x', city: true },
    camps: [['Ceiba Village', -110, -70], ['Cacao Village', 85, 95], ['Quetzal Village', -65, 120]],
    campKind: 'village', landmarks: [['pyramid', 45, -48]]
  },
  sahara: {
    seed: 72, hills: 16, detail: .7, treeType: 'palm', treeCount: 330, forestCut: 9, forestScale: .014, treesNear: 26,
    bushes: 90, grass: 900, rocks: 130, bushHSL: [.13, .3, .3], grassCol: 0xb59a5c, rockRGB: [.72, .54, .38],
    pools: [[22, 26, 15], [-105, 62, 12], [108, -72, 12], [-75, -108, 12]], river: { name: 'Oasis' }, water: 0x2d7f86, start: { x: 0, z: 0 },
    colors: { meadow: 0xdcb176, meadow2: 0xcf9d60, forest: 0xd4a869, rock: 0xb07a48, bank: 0x8f8a4c, special: 0xe6c48c },
    fog: [70, 300], ring: 0xd9ab74, ringH: 26, geysers: [], walls: 'adobe', roof: 'flat', skyTint: [0xf0d3a0, .35],
    exit: { x: 0, z: -186, label: 'desert highway', town: 'the desert market town', axis: 'z' },
    camps: [['Palm Oasis Camp', -120, 78], ['Salt Traders Camp', 124, -88], ['Well of Stars', -92, -124]],
    campKind: 'nomad'
  },
  arctic: {
    seed: 88, hills: 5, detail: 2, treeType: 'wreck', treeCount: 260, forestCut: 9, forestScale: .014, treesNear: 0,
    bushes: 0, grass: 0, rocks: 520, rockRGB: [.72, .84, .95],
    river: { z: 34, w: 10, amp: 24, name: 'Open water' }, water: 0x1c4a63, start: { x: 0, z: -80 },
    colors: { meadow: 0xeaf3f8, meadow2: 0xd2e3ee, forest: 0xe2edf4, rock: 0x9fc0d4, bank: 0xb6d3e2, special: 0xffffff },
    fog: [35, 190], ring: 0xb9d0e0, ringH: 34, geysers: [], aurora: true, sun: [8, 18], roof: 'snow', walls: 'plank',
    exit: { x: 186, z: 0, label: 'ice road', town: 'the harbor town', axis: 'x' },
    camps: [['Weather Station', -115, -60], ['Whale Cove', 95, 90], ['Lighthouse Camp', -70, 115]],
    campKind: 'nomad', landmarks: [['ship', -17, -112]]
  },
  island: {
    seed: 93, hills: 9, detail: 1.6, treeType: 'palm', treeCount: 620, forestCut: -.25, forestScale: .02,
    bushes: 900, grass: 6000, rocks: 160, sand: 2.1,
    ocean: 122, river: { name: 'Lagoon' }, water: 0x1f98a8, start: { x: 10, z: 62 },
    colors: { meadow: 0x6d8a3c, meadow2: 0x94a052, forest: 0x55702f, rock: 0x7d766a, bank: 0xe8d6a4, special: 0xe8d6a4 },
    fog: [80, 330], ring: null, geysers: [], stilts: true, walls: 'plank', roof: 'thatch',
    exit: null,
    camps: [['Fisherman Huts', -75, 40], ['Pearl Divers Village', 72, -45], ['North Beach Village', -25, -85]],
    campKind: 'village'
  }
};


/* ---------- seeded random + noise ---------- */
function mulberry(a){ return function(){ a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function makeNoise(seed){
  const r = mulberry(seed), p = new Uint8Array(512), base = [...Array(256).keys()];
  for (let i = 255; i > 0; i--){ const j = Math.floor(r() * (i + 1)); [base[i], base[j]] = [base[j], base[i]]; }
  for (let i = 0; i < 512; i++) p[i] = base[i & 255];
  const val = (x, z) => p[(p[x & 255] + z) & 255] / 255;
  const n = (x, z) => {
    const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz;
    const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
    const a = val(ix, iz), b = val(ix + 1, iz), c = val(ix, iz + 1), d = val(ix + 1, iz + 1);
    return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 2 - 1;
  };
  n.fbm = (x, z, o = 5) => { let s = 0, a = .5, f = 1; for (let i = 0; i < o; i++){ s += a * n(x * f, z * f); f *= 2.03; a *= .5; } return s; };
  return n;
}
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/* ---------- module state ---------- */
let renderer, scene, camera, cfg, noise, rng, T = window.THREE;
let terrain, waterMesh, skyMesh, skyMat, sunLight, hemi, stars, rainPts, ringMesh;
let trees = [], treeGrid = new Map(), treeInst = {}, animals = [], campgrounds = [], exitInfo = null;
let fire = null, shelterGroup = null, shelterLevel = -1, campPos = { x: 0, z: 0 };
let steam = [], flames = [], smokeTex, flameTex, waterfall = null;
let player = { x: 0, z: 0, y: 0, yaw: 0, pitch: -.05 };
let keys = {}, joy = { x: 0, y: 0, id: null }, look = { id: null, x: 0, y: 0, mouse: false };
let running = false, raf = 0, lastT = 0, api = null, S = null, worldId = null;
let house = null, padC = { x: 0, z: 0, y: 0 }, hOrig = null, clutter = [], obstacles = [], houseLight, lantern, aurora = null, canoeMesh = null, zoomed = false;
let explored = null, mapBase = null, mmCanvas = null, mmCtx = null;
const EXP = 50;  // explored grid 50x50 cells (8 m)

/* ---------- terrain height ---------- */
function waterT(x, z){   // 0 = dry land, 1 = deep water
  if (cfg.ocean) return smooth(cfg.ocean - 22, cfg.ocean + 12, Math.hypot(x, z) + noise.fbm(x * .02, z * .02, 3) * 26);
  if (cfg.pools){ let t = 0; for (const [px, pz, r] of cfg.pools) t = Math.max(t, smooth(r * 1.7, r * .55, Math.hypot(x - px, z - pz))); return t; }
  const w = cfg.river.w; return smooth(w * 1.9, w * .45, Math.abs(z - riverZ(x)));
}
function exitDist(x, z){ const e = cfg.exit; return !e ? 1e9 : e.axis === 'z' ? Math.abs(z - e.z) : Math.abs(x - e.x); }
function riverZ(x){ if (!cfg.river.w) return 1e6; const r = cfg.river; return r.z + Math.sin(x * .018) * r.amp + Math.sin(x * .047 + 1) * r.amp * .3; }
function forestMask(x, z){ return noise.fbm(x * cfg.forestScale + 40, z * cfg.forestScale - 20, 4); }
function rawHeight(x, z){
  let h = 2.2 + noise.fbm(x * .008, z * .008) * cfg.hills + noise.fbm(x * .035 + 9, z * .035 - 3, 3) * cfg.detail;
  if (cfg.cliffs){
    const e = Math.abs(z - 4) - 78;
    if (e > 0){ h += Math.pow(e / 40, 1.7) * 38 + noise.fbm(x * .02, z * .02, 4) * e * .5; }
    // Half Dome–style monolith at the east end of the north wall
    const dx = x - 150, dz = z + 120, d = Math.sqrt(dx * dx + dz * dz);
    if (d < 45) h += Math.pow(1 - d / 45, .55) * 110 * (dx > 0 ? 1 : Math.max(.3, 1 + dx / 25));
  }
  // carve the river
  if (cfg.ocean) h += Math.max(0, 1 - Math.hypot(x, z) / 95) * 9;
  if (cfg.pools) h = Math.max(1.3, h);
  const t = waterT(x, z);
  h = h * (1 - t) + (-2.2) * t;
  // flatten the exit road area and campgrounds
  const de = exitDist(x, z);
  if (de < 16) h = h * smooth(4, 16, de) + Math.max(1.5, h * .3) * (1 - smooth(4, 16, de));
  for (const [, cx, cz] of cfg.camps){ const dd = Math.hypot(x - cx, z - cz); if (dd < 18) { const k = smooth(18, 8, dd); h = h * (1 - k) + Math.max(1.6, heightNoCamp(cx, cz)) * k; } }
  return h;
}
function heightNoCamp(x, z){ let h = 2.2 + noise.fbm(x * .008, z * .008) * cfg.hills; if (cfg.ocean) h += Math.max(0, 1 - Math.hypot(x, z) / 95) * 9; const t = waterT(x, z); return h * (1 - t) + (-2.2) * t; }
let hCache = null;
// flat building spot for the big cabin, next to the campfire
function flattenPad(){
  padC = { x: campPos.x + 10, z: campPos.z - 8.5 }; hOrig = hCache.slice(); padC.y = Math.max(1.5, heightAt(padC.x, padC.z));
  const pos = terrain.geometry.attributes.position;
  for (let i = 0; i < pos.count; i++){ const d = Math.hypot(pos.getX(i) - padC.x, pos.getZ(i) - padC.z); if (d > 19) continue;
    const k = smooth(19, 11.5, d); hCache[i] = hCache[i] * (1 - k) + padC.y * k; pos.setY(i, hCache[i]); }
  pos.needsUpdate = true; terrain.geometry.computeVertexNormals();
}
// original ground (so trees land in the same places as in older saves)
function heightRaw(x, z){ const k = hCache; hCache = hOrig; const h = heightAt(x, z); hCache = k; return h; }
function slopeRaw(x, z){ const k = hCache; hCache = hOrig; const h = slopeAt(x, z); hCache = k; return h; }
function heightAt(x, z){
  // bilinear from cache grid (matches the mesh exactly)
  const gx = (x + HALF) / SIZE * SEG, gz = (z + HALF) / SIZE * SEG;
  const ix = Math.max(0, Math.min(SEG - 1, Math.floor(gx))), iz = Math.max(0, Math.min(SEG - 1, Math.floor(gz)));
  const fx = Math.max(0, Math.min(1, gx - ix)), fz = Math.max(0, Math.min(1, gz - iz)), R = SEG + 1;
  const a = hCache[iz * R + ix], b = hCache[iz * R + ix + 1], c = hCache[(iz + 1) * R + ix], d = hCache[(iz + 1) * R + ix + 1];
  return fx + fz < 1 ? a + (b - a) * fx + (c - a) * fz : d + (c - d) * (1 - fx) + (b - d) * (1 - fz);
}
function slopeAt(x, z){ const e = 1.5; return Math.hypot(heightAt(x + e, z) - heightAt(x - e, z), heightAt(x, z + e) - heightAt(x, z - e)) / (2 * e); }

/* ---------- canvas textures ---------- */
function canvasTex(w, h, draw, repeat){
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c); if (repeat){ t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(repeat, repeat); }
  t.anisotropy = 4; return t;
}
function groundDetail(){
  return canvasTex(256, 256, (g, w, h) => {
    const r = mulberry(5); g.fillStyle = '#d8d8d8'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++){ const v = 150 + r() * 105 | 0; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2); }
    g.strokeStyle = 'rgba(255,255,255,.35)'; for (let i = 0; i < 900; i++){ const x = r() * w, y = r() * h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - .5) * 4, y - 3 - r() * 5); g.stroke(); }
    g.fillStyle = 'rgba(120,120,120,.18)'; for (let i = 0; i < 40; i++){ g.beginPath(); g.arc(r() * w, r() * h, 1 + r() * 3, 0, 7); g.fill(); }
  }, 140);
}
function barkTex(){
  return canvasTex(64, 256, (g, w, h) => {
    const r = mulberry(9); g.fillStyle = '#6a5642'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i++){ const x = r() * w; g.strokeStyle = `rgba(${30 + r() * 30},${22 + r() * 20},${15},${.5 + r() * .4})`; g.lineWidth = 1 + r() * 3; g.beginPath(); g.moveTo(x, 0); for (let y = 0; y < h; y += 16) g.lineTo(x + (r() - .5) * 6, y); g.stroke(); }
  });
}
function grassTex(){
  return canvasTex(64, 64, (g, w, h) => {
    const r = mulberry(3);
    for (let i = 0; i < 46; i++){
      const x = 4 + r() * 56, top = 4 + r() * 26, c = 70 + r() * 70 | 0;
      g.strokeStyle = `rgb(${c * .75 | 0},${c + 30},${c * .45 | 0})`; g.lineWidth = 1.2 + r() * 1.4;
      g.beginPath(); g.moveTo(x, h); g.quadraticCurveTo(x + (r() - .5) * 8, (h + top) / 2, x + (r() - .5) * 14, top); g.stroke();
    }
  });
}
function glowTex(inner, outer){
  return canvasTex(64, 64, (g) => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, inner); gr.addColorStop(.4, outer); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); });
}
function plankTex(base, lines, seed){
  return canvasTex(128, 128, (g, w, h) => {
    const r = mulberry(seed); g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 16){ g.fillStyle = `rgba(0,0,0,${.25 + r() * .2})`; g.fillRect(0, y, w, 2); for (let i = 0; i < 6; i++){ g.fillStyle = `rgba(255,255,255,${r() * .06})`; g.fillRect(r() * w, y + 3 + r() * 10, 20 + r() * 40, 1); } }
    if (lines) for (let i = 0; i < 400; i++){ g.fillStyle = `rgba(0,0,0,${r() * .15})`; g.fillRect(r() * w, r() * h, 1, 2 + r() * 6); }
  });
}
function thatchTex(){
  return canvasTex(128, 128, (g, w, h) => { const r = mulberry(14); g.fillStyle = '#8a7a48'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 700; i++){ const x = r() * w, y = r() * h; g.strokeStyle = `rgba(${60 + r() * 80},${50 + r() * 60},${20 + r() * 25},.8)`; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - .5) * 3, y + 10 + r() * 14); g.stroke(); } });
}
function canvasClothTex(col){
  return canvasTex(128, 128, (g, w, h) => { const r = mulberry(21); g.fillStyle = col; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 1800; i++){ g.fillStyle = `rgba(0,0,0,${r() * .07})`; g.fillRect(r() * w, r() * h, 2, 1); }
    g.fillStyle = 'rgba(0,0,0,.12)'; for (let y = 0; y < h; y += 32) g.fillRect(0, y, w, 1); });
}

/* ---------- build terrain ---------- */
function buildTerrain(){
  const geo = new T.PlaneGeometry(SIZE, SIZE, SEG, SEG); geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position, n = pos.count; hCache = new Float32Array(n);
  for (let i = 0; i < n; i++){ const x = pos.getX(i), z = pos.getZ(i), h = rawHeight(x, z); pos.setY(i, h); hCache[i] = h; }
  geo.computeVertexNormals();
  const nor = geo.attributes.normal, col = new Float32Array(n * 3), C = cfg.colors, tmp = new T.Color(), a = new T.Color(), b = new T.Color();
  for (let i = 0; i < n; i++){
    const x = pos.getX(i), z = pos.getZ(i), y = pos.getY(i), ny = nor.getY(i);
    a.setHex(C.meadow); b.setHex(C.meadow2); tmp.copy(a).lerp(b, smooth(-.3, .5, noise.fbm(x * .02 + 3, z * .02, 3)));
    const fm = forestMask(x, z); if (fm > cfg.forestCut && !(cfg.cliffs && Math.abs(z - riverZ(x)) < 30)) tmp.lerp(a.setHex(C.forest), smooth(cfg.forestCut, cfg.forestCut + .15, fm));
    const sandy = cfg.sand || .9; if (y < sandy) tmp.lerp(a.setHex(C.bank), smooth(sandy, sandy - 1.1, y));
    for (const [gx, gz] of cfg.geysers){ const d = Math.hypot(x - gx, z - gz); if (d < 26) tmp.lerp(a.setHex(C.special), smooth(26, 8, d)); }
    if (ny < .8) tmp.lerp(a.setHex(C.rock), smooth(.8, .6, ny));
    const v = .78 + noise(x * .4, z * .4) * .07 + noise(x * .06 + 50, z * .06) * .1; tmp.multiplyScalar(v);
    if (noise(x * .05 - 7, z * .05 + 3) > .45 && y > 1 && !cfg.pools) tmp.lerp(a.setHex(C.bank), .35);
    col[i * 3] = tmp.r; col[i * 3 + 1] = tmp.g; col[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute('color', new T.BufferAttribute(col, 3));
  terrain = new T.Mesh(geo, new T.MeshLambertMaterial({ vertexColors: true, map: groundDetail() }));
  terrain.receiveShadow = true; scene.add(terrain);
  // water
  const wg = new T.PlaneGeometry(SIZE * 1.6, SIZE * 1.6, 1, 1); wg.rotateX(-Math.PI / 2);
  waterMesh = new T.Mesh(wg, new T.MeshPhongMaterial({ color: cfg.water, shininess: 90, specular: 0x667788, transparent: true, opacity: .88 }));
  waterMesh.position.y = -.35; scene.add(waterMesh);
  // land (not sea) past the edge of the map
  if (cfg.pools || cfg.aurora){
    const om = new T.MeshLambertMaterial({ color: new T.Color(cfg.colors.meadow).multiplyScalar(.8) });
    for (const [w, d, x, z] of [[900, 250, 0, -324], [900, 250, 0, 324], [250, 400, -324, 0], [250, 400, 324, 0]]){ const m = new T.Mesh(new T.PlaneGeometry(w, d), om); m.rotation.x = -Math.PI / 2; m.position.set(x, 1.4, z); scene.add(m); }
  }
  // distant ridges
  if (cfg.ring){
    const rg = new T.CylinderGeometry(330, 330, 1, 200, 16, true), rp = rg.attributes.position, rc = [];
    for (let i = 0; i < rp.count; i++){ const x = rp.getX(i), z = rp.getZ(i), y = rp.getY(i); const ang = Math.atan2(z, x);
      const hh = cfg.ringH * (.45 + .55 * (noise.fbm(Math.cos(ang) * 3 + 7, Math.sin(ang) * 3, 5) + .5)); const pk = cfg.peak ? cfg.peak * Math.pow(Math.max(0, Math.cos(ang + 1.9)), 26) * (.86 + .3 * noise.fbm(Math.cos(ang) * 14, Math.sin(ang) * 14, 3)) : 0; const f = y + .5; rp.setY(i, -20 + (hh + pk + 20) * f);
      const nn = noise.fbm(Math.cos(ang) * 26 + f * 3, Math.sin(ang) * 26 - f * 5, 4), snowy = cfg.peak || cfg.treeType === 'wreck', v = snowy ? (nn + f * .5 > .12 ? 1.12 : .72 + nn * .2) : .95 + nn * .22; rc.push(v, v, snowy ? v * 1.02 : v); }
    rg.setAttribute('color', new T.Float32BufferAttribute(rc, 3));
    rg.computeVertexNormals();
    ringMesh = new T.Mesh(rg, new T.MeshBasicMaterial({ color: cfg.ring, side: T.BackSide, fog: false, vertexColors: true })); scene.add(ringMesh);
  }
  // Yosemite waterfall on the north wall
  if (cfg.cliffs){
    const ft = canvasTex(32, 256, (g, w, h) => { const r = mulberry(4); g.fillStyle = 'rgba(235,242,248,.0)'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 160; i++){ g.fillStyle = `rgba(240,246,252,${.25 + r() * .5})`; g.fillRect(r() * w, r() * h, 1 + r() * 3, 10 + r() * 40); } });
    ft.wrapT = T.RepeatWrapping; ft.repeat.set(1, 3);
    const x = -60, z = -96, top = heightAt(x, z - 26), bot = heightAt(x, z);
    waterfall = new T.Mesh(new T.PlaneGeometry(6, Math.max(20, top - bot) + 6), new T.MeshBasicMaterial({ map: ft, transparent: true, depthWrite: false }));
    waterfall.position.set(x, (top + bot) / 2, z - 13); waterfall.rotation.x = -.42; scene.add(waterfall);
  }
}

/* ---------- vegetation ---------- */
function pineGeo(snow){
  const pts = [], tiers = 6;
  pts.push(new T.Vector2(0, .15));
  for (let i = 0; i < tiers; i++){ const t = i / tiers, y0 = .15 + t * .85, r = (1 - t) * .95 + .08;
    pts.push(new T.Vector2(r, y0 + .02)); pts.push(new T.Vector2(r * .45, y0 + .85 / tiers)); }
  pts.push(new T.Vector2(0, 1.05));
  const g = new T.LatheGeometry(pts, 9), p = g.attributes.position, c = new Float32Array(p.count * 3), r = mulberry(2);
  for (let i = 0; i < p.count; i++){ const y = p.getY(i), k = .55 + y * .45 + (r() - .5) * .12;
    p.setX(i, p.getX(i) * (1 + (r() - .5) * .25)); p.setZ(i, p.getZ(i) * (1 + (r() - .5) * .25));
    c[i * 3] = .16 * k; c[i * 3 + 1] = .3 * k; c[i * 3 + 2] = .17 * k;
    if (snow && i % pts.length % 2 === 0){ const w = .75 + r() * .2; c[i * 3] = w; c[i * 3 + 1] = w * 1.03; c[i * 3 + 2] = w * 1.08; } }
  g.setAttribute('color', new T.BufferAttribute(c, 3)); g.computeVertexNormals(); return g;
}
function blobGeo(seed, detail = 2, flat = .7){
  const g = new T.IcosahedronGeometry(1, detail), p = g.attributes.position, nz = makeNoise(seed);
  for (let i = 0; i < p.count; i++){ const v = new T.Vector3(p.getX(i), p.getY(i), p.getZ(i)); const k = 1 + nz(v.x * 2.2 + 5, v.z * 2.2 + v.y * 1.7) * .28;
    v.multiplyScalar(k); p.setXYZ(i, v.x, v.y * flat, v.z); }
  g.computeVertexNormals(); return g;
}
function mergeGeos(list){   // [geometry, r, g, b] -> one geometry with vertex colors
  const P = [], N = [], C = [];
  for (const [g0, r, g, b] of list){ const G = g0.index ? g0.toNonIndexed() : g0, p = G.attributes.position.array, n = G.attributes.normal.array;
    for (let i = 0; i < p.length; i++){ P.push(p[i]); N.push(n[i]); } for (let i = 0; i < p.length; i += 3) C.push(r, g, b); }
  const o = new T.BufferGeometry(); o.setAttribute('position', new T.Float32BufferAttribute(P, 3)); o.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); o.setAttribute('color', new T.Float32BufferAttribute(C, 3)); return o;
}
function palmCrown(){
  const out = [];
  for (let j = 0; j < 11; j++){ const a = j / 11 * 6.28, k = .8 + (j % 3) * .12;
    for (let s = 0; s < 4; s++){ const f = new T.BoxGeometry(.5 - s * .1, .03, .72); f.translate(0, 0, .36); f.rotateX(-.35 + s * .42);
      let y = 0, z = 0; for (let q = 0; q < s; q++){ y += .68 * Math.sin(.35 - q * .42); z += .68 * Math.cos(-.35 + q * .42); }
      f.translate(0, y, z); f.rotateY(a); out.push([f, .30 * k, .44 * k, .17 * k]); } }
  for (let j = 0; j < 4; j++){ const c = new T.IcosahedronGeometry(.16, 1); c.translate(Math.cos(j * 1.57) * .2, -.16, Math.sin(j * 1.57) * .2); out.push([c, .32, .22, .12]); }
  return mergeGeos(out);
}
function wreckTop(){
  const out = []; for (const [w, h, d, x, y, z, rz, ry] of [[2.6, .16, .3, 0, .1, 0, .12, .3], [1.8, .14, .26, .4, -.5, .1, -.35, 1.2], [.3, 1.6, .2, .7, -.9, .3, .5, 0], [.28, 1.3, .2, -.6, -1, -.2, -.4, .5]]){
    const b = new T.BoxGeometry(w, h, d); b.rotateZ(rz); b.rotateY(ry); b.translate(x, y, z); out.push([b, .4, .29, .19]); }
  const sn = new T.BoxGeometry(2.4, .07, .3); sn.rotateZ(.12); sn.rotateY(.3); sn.translate(0, .21, 0); out.push([sn, .92, .96, 1]); return mergeGeos(out);
}
function addTreeGrid(t){ const k = ((t.x + HALF) / 10 | 0) + ',' + ((t.z + HALF) / 10 | 0); if (!treeGrid.has(k)) treeGrid.set(k, []); treeGrid.get(k).push(t); }
function nearTrees(x, z, r){
  const out = [], c0 = (x - r + HALF) / 10 | 0, c1 = (x + r + HALF) / 10 | 0, d0 = (z - r + HALF) / 10 | 0, d1 = (z + r + HALF) / 10 | 0;
  for (let i = c0; i <= c1; i++) for (let j = d0; j <= d1; j++){ const a = treeGrid.get(i + ',' + j); if (a) for (const t of a) if (t.alive) out.push(t); }
  return out;
}
function clearOf(x, z, r){
  if (Math.hypot(x - campPos.x, z - campPos.z) < r + 9) return false;
  for (const [, cx, cz] of cfg.camps) if (Math.hypot(x - cx, z - cz) < r + 12) return false;
  if (exitDist(x, z) < 14) return false;
  for (const o of obstacles) if (Math.hypot(x - o.x, z - o.z) < o.r + r + 1) return false;
  return true;
}
// remember plants that stand where the cabin goes, so building it clears them away
function note(mesh, i, x, z){ if (Math.hypot(x - padC.x, z - padC.z) < 10.5) clutter.push([mesh, i]); }
function clearPad(){
  const zero = new T.Matrix4().makeScale(0, 0, 0);
  for (const [m, i] of clutter){ m.setMatrixAt(i, zero); m.instanceMatrix.needsUpdate = true; } clutter = [];
  for (const t of trees) if (t.alive && Math.hypot(t.x - padC.x, t.z - padC.z) < 11){ t.alive = false;
    if (t.i >= 0) hideTree(t.i); else if (treeInst.palms){ treeInst.palms.setMatrixAt(t.p, zero); for (let j = 0; j < 8; j++) treeInst.fronds.setMatrixAt(t.p * 8 + j, zero); treeInst.palms.instanceMatrix.needsUpdate = treeInst.fronds.instanceMatrix.needsUpdate = true; } }
}
function hideTree(i){ const m = new T.Matrix4().makeScale(0, 0, 0); for (const k of ['trunks', 'crown', 'roots']) if (treeInst[k]){ treeInst[k].setMatrixAt(i, m); treeInst[k].instanceMatrix.needsUpdate = true; } }
function buildVegetation(){
  const cut = new Set(S.cut || []);
  const bark = new T.MeshLambertMaterial({ map: barkTex() });
  const m4 = new T.Matrix4(), q = new T.Quaternion(), sc = new T.Vector3(), ps = new T.Vector3(), col = new T.Color();
  const list = [];
  let tries = 0;
  while (list.length < cfg.treeCount && tries++ < cfg.treeCount * 12){
    const x = (rng() * 2 - 1) * (HALF - 4), z = (rng() * 2 - 1) * (HALF - 4), fm = forestMask(x, z), h = heightRaw(x, z);
    if (h < .6 || slopeRaw(x, z) > 1.1) continue;
    let dense = fm > cfg.forestCut ? 1 : .06;
    if (cfg.treesNear !== undefined){ dense = .25; if (cfg.pools){ let pd = 1e9; for (const [px, pz, r] of cfg.pools) pd = Math.min(pd, Math.hypot(x - px, z - pz) - r); dense = pd < cfg.treesNear ? .9 : .025; } }
    if (rng() > dense) continue;
    if (cfg.cliffs && Math.abs(z - riverZ(x)) < 34 && rng() < .85) continue;
    if (!clearOf(x, z, 2)) continue;
    list.push({ x, z, s: cfg.treeType === 'broad' ? 9 + rng() * 14 : cfg.treeType === 'palm' ? 6 + rng() * 5 : cfg.treeType === 'wreck' ? 2.5 + rng() * 2.5 : 9 + rng() * 13 });
  }
  const N = list.length;
  const trunkGeo = new T.CylinderGeometry(.11, .2, 1, 7); trunkGeo.translate(0, .5, 0);
  const trunks = new T.InstancedMesh(trunkGeo, bark, N);
  let crown;
  if (cfg.treeType === 'pine'){
    crown = new T.InstancedMesh(pineGeo(cfg.snow), new T.MeshLambertMaterial({ vertexColors: true }), N);
  } else if (cfg.treeType === 'palm' || cfg.treeType === 'wreck'){
    crown = new T.InstancedMesh(cfg.treeType === 'palm' ? palmCrown() : wreckTop(), new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), N);
  } else {
    crown = new T.InstancedMesh(blobGeo(7, 2, .55), new T.MeshLambertMaterial({ color: 0xffffff }), N);
  }
  list.forEach((t, i) => {
    const y = heightAt(t.x, t.z), ang = rng() * 6.28;
    q.setFromAxisAngle(new T.Vector3(0, 1, 0), ang);
    if (cfg.treeType === 'pine'){
      sc.set(t.s * .09, t.s * .45, t.s * .09); ps.set(t.x, y - .2, t.z); m4.compose(ps, q, sc); trunks.setMatrixAt(i, m4);
      sc.set(t.s * .2, t.s, t.s * .2); ps.set(t.x, y, t.z); m4.compose(ps, q, sc); crown.setMatrixAt(i, m4);
      if (cfg.snow) col.setRGB(1, 1, 1); else col.setHSL(.27 + rng() * .06, .35 + rng() * .2, .75 + rng() * .35); crown.setColorAt(i, col);
    } else if (cfg.treeType === 'palm' || cfg.treeType === 'wreck'){
      const pm = cfg.treeType === 'palm', lean = (rng() - .5) * (pm ? .3 : .5);
      q.setFromEuler(new T.Euler(lean, ang, lean * .5)); const w = pm ? 1.1 : .9; sc.set(w, t.s, w); ps.set(t.x, y - .2, t.z); m4.compose(ps, q, sc); trunks.setMatrixAt(i, m4);
      const top = new T.Vector3(0, t.s, 0).applyQuaternion(q).add(ps), cs = pm ? 1.1 + rng() * .4 : .8 + rng() * .5; m4.compose(top, q, sc.set(cs, cs, cs)); crown.setMatrixAt(i, m4);
      const v = .85 + rng() * .3; crown.setColorAt(i, col.setRGB(v, v, v));
    } else {
      sc.set(t.s * .1, t.s * .8, t.s * .1); ps.set(t.x, y - .2, t.z); m4.compose(ps, q, sc); trunks.setMatrixAt(i, m4);
      const w = t.s * (.28 + rng() * .14); sc.set(w, w * .8, w); ps.set(t.x, y + t.s * .8, t.z); m4.compose(ps, q, sc); crown.setMatrixAt(i, m4);
      col.setHSL(.24 + rng() * .08, .45 + rng() * .2, .17 + rng() * .1); crown.setColorAt(i, col);
    }
    t.i = i; t.alive = !cut.has(i); t.y = y; t.r = .45;
    if (!t.alive){ m4.makeScale(0, 0, 0); trunks.setMatrixAt(i, m4); crown.setMatrixAt(i, m4); }
    trees.push(t); addTreeGrid(t);
  });
  trunks.castShadow = crown.castShadow = true; crown.receiveShadow = true;
  scene.add(trunks); scene.add(crown); treeInst = { trunks, crown };
  if (cfg.treeType === 'broad') buildJungleExtras(list);

  // bushes / understory
  const bg = blobGeo(13, 1, .65), bushes = new T.InstancedMesh(bg, new T.MeshLambertMaterial({ color: 0xffffff }), cfg.bushes);
  let k = 0, bt = 0;
  while (k < cfg.bushes && bt++ < cfg.bushes * 10){
    const x = (rng() * 2 - 1) * (HALF - 4), z = (rng() * 2 - 1) * (HALF - 4), h0 = heightRaw(x, z);
    if (h0 < .5 || slopeRaw(x, z) > 1 || !clearOf(x, z, 1)) continue; const h = heightAt(x, z);
    if (cfg.treeType !== 'broad' && forestMask(x, z) < cfg.forestCut - .1 && rng() < .6) continue;
    const s = .5 + rng() * (cfg.treeType === 'broad' ? 1.6 : .8);
    m4.compose(ps.set(x, h + s * .25, z), q.setFromAxisAngle(new T.Vector3(0, 1, 0), rng() * 6), sc.set(s * (1 + rng() * .5), s, s));
    bushes.setMatrixAt(k, m4); note(bushes, k, x, z); const bh = cfg.bushHSL; if (bh) col.setHSL(bh[0], bh[1], bh[2] + rng() * .15); else col.setHSL(.22 + rng() * .1, .4 + rng() * .25, .16 + rng() * .1); bushes.setColorAt(k, col); k++;
  }
  bushes.count = k; bushes.castShadow = true; scene.add(bushes);
  // rocks
  const rocks = new T.InstancedMesh(blobGeo(31, 1, .6), new T.MeshLambertMaterial({ color: 0xffffff, map: groundDetail() }), cfg.rocks);
  k = 0; bt = 0;
  while (k < cfg.rocks && bt++ < cfg.rocks * 10){
    const x = (rng() * 2 - 1) * (HALF - 4), z = (rng() * 2 - 1) * (HALF - 4), h0 = heightRaw(x, z);
    if (h0 < -.2 || slopeRaw(x, z) > .9 || !clearOf(x, z, 1)) continue; const h = heightAt(x, z);
    const s = .3 + Math.pow(rng(), 3) * 3;
    m4.compose(ps.set(x, h + s * .1, z), q.setFromEuler(new T.Euler(rng(), rng() * 6, rng() * .5)), sc.set(s * (1 + rng()), s, s * (1 + rng() * .6)));
    rocks.setMatrixAt(k, m4); note(rocks, k, x, z); const v = .45 + rng() * .25, rc = cfg.rockRGB; if (rc) col.setRGB(rc[0] * (v + .4), rc[1] * (v + .4), rc[2] * (v + .4)); else col.setRGB(v, v * .97, v * .92); rocks.setColorAt(k, col); k++;
  }
  rocks.count = k; rocks.castShadow = rocks.receiveShadow = true; scene.add(rocks);
  // grass tufts (crossed quads)
  const gq = new T.PlaneGeometry(.55, .34); gq.translate(0, .16, 0); const g2 = gq.clone().rotateY(Math.PI / 2);
  const merged = new T.BufferGeometry(), A = gq.attributes, B = g2.attributes;
  const posArr = new Float32Array(A.position.array.length * 2); posArr.set(A.position.array); posArr.set(B.position.array, A.position.array.length);
  const uvArr = new Float32Array(A.uv.array.length * 2); uvArr.set(A.uv.array); uvArr.set(B.uv.array, A.uv.array.length);
  const nArr = new Float32Array(posArr.length); for (let i = 0; i < nArr.length; i += 3){ nArr[i + 1] = 1; }
  const fwd = [...gq.index.array, ...[...g2.index.array].map(v => v + A.position.count)], back = [];
  for (let i = 0; i < fwd.length; i += 3) back.push(fwd[i], fwd[i + 2], fwd[i + 1]);
  const idx = [...fwd, ...back];
  merged.setAttribute('position', new T.BufferAttribute(posArr, 3)); merged.setAttribute('uv', new T.BufferAttribute(uvArr, 2)); merged.setAttribute('normal', new T.BufferAttribute(nArr, 3)); merged.setIndex(idx);
  const grass = new T.InstancedMesh(merged, new T.MeshLambertMaterial({ map: grassTex(), alphaTest: .5, color: cfg.grassCol || (cfg.treeType === 'broad' ? 0x5d7a3c : 0x7f7c50) }), cfg.grass);
  k = 0; bt = 0;
  while (k < cfg.grass && bt++ < cfg.grass * 6){
    const x = (rng() * 2 - 1) * (HALF - 2), z = (rng() * 2 - 1) * (HALF - 2), h0 = heightRaw(x, z);
    if (h0 < Math.max(.4, (cfg.sand || 0) - .3) || slopeRaw(x, z) > .7) continue; const h = heightAt(x, z);
    if (noise(x * .08 + 11, z * .08) < -.15 && rng() < .8) continue;
    const s = .6 + rng() * .9;
    m4.compose(ps.set(x, h - .03, z), q.setFromAxisAngle(new T.Vector3(0, 1, 0), rng() * 6), sc.set(s, s * (.7 + rng() * .6), s));
    grass.setMatrixAt(k, m4); note(grass, k, x, z); col.setHSL(.13 + rng() * .1, .25, .45 + rng() * .35); grass.setColorAt(k, col); k++;
  }
  grass.count = k; scene.add(grass);
}


function buildJungleExtras(list){
  const m4 = new T.Matrix4(), q = new T.Quaternion(), sc = new T.Vector3(), ps = new T.Vector3(), col = new T.Color(), e = new T.Euler();
  // buttress roots at the base of big trees
  const rootGeo = new T.ConeGeometry(1, 1, 5, 1, true); rootGeo.translate(0, .5, 0);
  const roots = new T.InstancedMesh(rootGeo, new T.MeshLambertMaterial({ map: barkTex(), side: T.DoubleSide }), list.length);
  list.forEach((t, i) => { const s = t.s * .07; m4.compose(ps.set(t.x, t.y - .1, t.z), q.setFromAxisAngle(new T.Vector3(0, 1, 0), i), sc.set(s * 1.4, s * 3, s * 1.4)); roots.setMatrixAt(i, t.alive ? m4 : new T.Matrix4().makeScale(0, 0, 0)); });
  roots.castShadow = true; scene.add(roots); treeInst.roots = roots;
  // hanging lianas
  const vineGeo = new T.CylinderGeometry(.035, .035, 1, 4); vineGeo.translate(0, -.5, 0);
  const vines = new T.InstancedMesh(vineGeo, new T.MeshLambertMaterial({ color: 0x3a4a22 }), 900); let k = 0;
  for (const t of list){ if (k >= 900) break; if (rng() < .45) continue; const n = 1 + (rng() * 3 | 0);
    for (let j = 0; j < n && k < 900; j++){ const a = rng() * 6.28, r = t.s * (.12 + rng() * .15), top = t.y + t.s * .8, len = t.s * (.4 + rng() * .45);
      m4.compose(ps.set(t.x + Math.cos(a) * r, top, t.z + Math.sin(a) * r), q.setFromEuler(e.set((rng() - .5) * .15, 0, (rng() - .5) * .15)), sc.set(1, len, 1)); vines.setMatrixAt(k++, m4); } }
  vines.count = k; scene.add(vines);
  // palms: curved trunk + drooping fronds
  const frondGeo = new T.SphereGeometry(1, 8, 4); frondGeo.scale(.18, .03, 1); frondGeo.translate(0, 0, 1);
  const P = 260, palmTrunk = new T.InstancedMesh(new T.CylinderGeometry(.12, .18, 1, 7).translate(0, .5, 0), new T.MeshLambertMaterial({ map: barkTex(), color: 0xb0a080 }), P);
  const fronds = new T.InstancedMesh(frondGeo, new T.MeshLambertMaterial({ color: 0xffffff, side: T.DoubleSide }), P * 8);
  let p = 0, f = 0, tries = 0;
  while (p < P && tries++ < P * 20){
    const x = (rng() * 2 - 1) * (HALF - 4), z = (rng() * 2 - 1) * (HALF - 4), y = heightAt(x, z);
    if (heightRaw(x, z) < .5 || slopeRaw(x, z) > .8 || !clearOf(x, z, 2)) continue;
    const h = 5 + rng() * 7, lean = (rng() - .5) * .35, ang = rng() * 6.28;
    m4.compose(ps.set(x, y - .1, z), q.setFromEuler(e.set(lean, ang, lean * .5)), sc.set(1, h, 1)); palmTrunk.setMatrixAt(p, m4);
    const top = new T.Vector3(0, h, 0).applyEuler(e.set(lean, ang, lean * .5)).add(new T.Vector3(x, y - .1, z));
    for (let j = 0; j < 8; j++){ const fa = j / 8 * 6.28 + rng() * .3, len = 1.8 + rng() * .8;
      q.setFromEuler(new T.Euler(.45 + rng() * .35, fa, 0, 'YXZ')); m4.compose(top, q, sc.set(len * .9, len, len)); fronds.setMatrixAt(f, m4);
      col.setHSL(.25 + rng() * .06, .5, .22 + rng() * .1); fronds.setColorAt(f, col); f++; }
    trees.push({ x, z, s: h, i: -1, p, alive: true, y, r: .3 }); addTreeGrid(trees[trees.length - 1]); p++;
  }
  palmTrunk.count = p; fronds.count = f; palmTrunk.castShadow = fronds.castShadow = true; scene.add(palmTrunk); scene.add(fronds); treeInst.palms = palmTrunk; treeInst.fronds = fronds;
}

/* ---------- small model helpers ---------- */
const box = (w, h, d, mat) => new T.Mesh(new T.BoxGeometry(w, h, d), mat);
const cyl = (r1, r2, h, mat, seg = 8) => new T.Mesh(new T.CylinderGeometry(r1, r2, h, seg), mat);
function prism(w, h, d, mat){ // triangular roof/tent shape, ridge along z
  const s = new T.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); s.lineTo(-w / 2, 0);
  const g = new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }); g.translate(0, 0, -d / 2); return new T.Mesh(g, mat);
}
function shadowAll(o){ o.traverse(m => { if (m.isMesh){ m.castShadow = true; m.receiveShadow = true; } }); return o; }

/* ---------- campfire ---------- */
function buildFire(x, z){
  const g = new T.Group(), y = heightAt(x, z);
  const stoneM = new T.MeshLambertMaterial({ color: 0x77736b, map: groundDetail() });
  for (let i = 0; i < 10; i++){ const a = i / 10 * 6.28, s = blobGeo(40 + i, 0, .7), m = new T.Mesh(s, stoneM); m.scale.setScalar(.22 + Math.random() * .08); m.position.set(Math.cos(a) * .75, .08, Math.sin(a) * .75); g.add(m); }
  const logM = new T.MeshLambertMaterial({ map: barkTex() }), ash = new T.Mesh(new T.CircleGeometry(.65, 16), new T.MeshLambertMaterial({ color: 0x2a2622 }));
  ash.rotation.x = -Math.PI / 2; ash.position.y = .03; g.add(ash);
  for (let i = 0; i < 4; i++){ const l = cyl(.08, .1, 1.1, logM); l.rotation.z = Math.PI / 2 - .35; l.rotation.y = i * Math.PI / 2; l.position.y = .2; g.add(l); }
  const glow = new T.Mesh(new T.CircleGeometry(.5, 16), new T.MeshBasicMaterial({ color: 0xff6a1a, transparent: true, opacity: 0 })); glow.rotation.x = -Math.PI / 2; glow.position.y = .06; g.add(glow);
  const light = new T.PointLight(0xff8a3a, 0, 22, 1.6); light.position.set(0, 1, 0); light.castShadow = false; g.add(light);
  const fl = [];
  for (let i = 0; i < 26; i++){
    const sp = new T.Sprite(new T.SpriteMaterial({ map: flameTex, color: 0xffa040, blending: T.AdditiveBlending, transparent: true, depthWrite: false }));
    sp.userData = { life: Math.random(), sx: (Math.random() - .5) * .5, sz: (Math.random() - .5) * .5 }; g.add(sp); fl.push(sp);
  }
  const sm = [];
  for (let i = 0; i < 10; i++){
    const sp = new T.Sprite(new T.SpriteMaterial({ map: smokeTex, color: 0x888888, transparent: true, depthWrite: false, opacity: 0 }));
    sp.userData = { life: Math.random() }; g.add(sp); sm.push(sp);
  }
  g.position.set(x, y, z); scene.add(g);
  return { g, light, glow, fl, sm };
}
function updateFire(f, lit, fuel, dt, t){
  const inten = lit ? .4 + .6 * Math.min(1, fuel / 60) : 0;
  f.light.intensity = inten * (2.2 + Math.sin(t * 17) * .3 + Math.sin(t * 7.3) * .4);
  f.glow.material.opacity = lit ? .55 + Math.sin(t * 9) * .1 : 0;
  for (const s of f.fl){
    const u = s.userData; u.life += dt * (1.3 + Math.random() * .4);
    if (u.life > 1){ u.life = 0; u.sx = (Math.random() - .5) * .55; u.sz = (Math.random() - .5) * .55; }
    const L = u.life; s.visible = lit;
    s.position.set(u.sx * (1 - L) * .7, .12 + L * 1.1 * inten, u.sz * (1 - L) * .7);
    const k = (1 - L) * (.32 + inten * .5); s.scale.set(k, k * 1.5, 1);
    s.material.color.setRGB(1, .38 + (1 - L) * .4, .08 * (1 - L)); s.material.opacity = (1 - L) * .75;
  }
  for (const s of f.sm){
    const u = s.userData; u.life += dt * .18; if (u.life > 1) u.life = 0;
    const L = u.life; s.visible = lit || fuel > 0;
    s.position.set(Math.sin(L * 5 + t * .3) * .4, 1.6 + L * 6, L * .8); s.scale.setScalar(.8 + L * 3.5); s.material.opacity = (lit ? .22 : .08) * (1 - L) * Math.min(1, L * 6);
  }
}

/* ---------- shelters (campground upgrades) ---------- */
function buildShelter(level){
  if (shelterGroup){ scene.remove(shelterGroup); shelterGroup = null; } house = null;
  if (level < 1) return;
  if (level >= 3) return buildHouse(level);
  const g = new T.Group(), tropical = cfg.roof === 'thatch';
  const x = campPos.x + 5.5, z = campPos.z - 2.5, y = heightAt(x, z);
  const cloth = new T.MeshLambertMaterial({ map: canvasClothTex(level === 1 ? '#5f6a48' : '#cfc6b0'), side: T.DoubleSide });
  const wood = new T.MeshLambertMaterial({ map: plankTex('#6d4f33', true, 3) });
  const logs = new T.MeshLambertMaterial({ map: barkTex() });
  const roofM = tropical ? new T.MeshLambertMaterial({ map: thatchTex() }) : new T.MeshLambertMaterial({ map: plankTex('#3d3530', false, 8) });
  const winM = new T.MeshBasicMaterial({ color: 0x223038 });
  if (level === 1){                                  // starter tent
    const t = prism(2.4, 1.6, 3, cloth); g.add(t);
    const door = new T.Mesh(new T.CircleGeometry(.55, 3), new T.MeshLambertMaterial({ color: 0x2a241c })); door.position.set(0, .45, 1.51); door.rotation.z = Math.PI / 2; door.scale.set(1, 1.2, 1); g.add(door);
    for (const s of [-1, 1]){ const pole = cyl(.03, .03, 1.7, logs, 5); pole.position.set(0, .85, s * 1.5); g.add(pole); }
  } else if (level === 2){                           // wall tent / palm shelter
    if (tropical){
      for (const [px, pz] of [[-1.8, -1.6], [1.8, -1.6], [-1.8, 1.6], [1.8, 1.6]]){ const p = cyl(.09, .11, 2.2, logs, 6); p.position.set(px, 1.1, pz); g.add(p); }
      const r = prism(4.6, 1.8, 4.2, roofM); r.position.y = 2.1; g.add(r);
      const floor = box(3.8, .12, 3.4, wood); floor.position.y = .5; g.add(floor);
      const ham = new T.Mesh(new T.CylinderGeometry(.35, .35, 2.6, 10, 1, true, 0, Math.PI), new T.MeshLambertMaterial({ color: 0xa8453a, side: T.DoubleSide }));
      ham.rotation.z = Math.PI / 2; ham.rotation.x = Math.PI; ham.position.set(0, 1.3, 0); g.add(ham);
    } else {
      const wall = box(3.2, 1.3, 4.2, cloth); wall.position.y = .65; g.add(wall);
      const roof = prism(3.6, 1.2, 4.4, cloth); roof.position.y = 1.3; g.add(roof);
      const flap = box(1, 1.2, .05, new T.MeshLambertMaterial({ color: 0x3a3226 })); flap.position.set(0, .6, 2.12); g.add(flap);
      const pipe = cyl(.08, .08, 1.4, new T.MeshLambertMaterial({ color: 0x3c3c3c })); pipe.position.set(.9, 2.2, -1.2); g.add(pipe);
    }
  }
  g.position.set(x, y, z); g.rotation.y = -.5; shadowAll(g); scene.add(g); shelterGroup = g; shelterLevel = level;
}

/* ---------- the big two-story cabin you can walk around in ---------- */
function buildHouse(level){
  const lodge = level >= 4, W = lodge ? 11.6 : 9.2, D = lodge ? 8.8 : 7.6, F = 2.9, H = F + 2.66, lift = cfg.stilts ? 1.2 : .4, DK = 2.3, STEP = .28;
  const rot = Math.atan2(campPos.x - padC.x, campPos.z - padC.z), cs = Math.cos(rot), sn = Math.sin(rot), tools = S.tools || {}, decor = S.decor || {};
  const g = new T.Group(), base = new T.Group(); base.position.y = lift; g.add(base);
  const P = (o) => new T.MeshPhongMaterial(Object.assign({ shininess: 6, specular: 0x111111 }, o));
  const walls = cfg.walls || 'log', roofK = cfg.roof || 'plank';
  const wallM = P(walls === 'adobe' ? { color: 0xb3a088, map: groundDetail() } : walls === 'plank' ? { map: plankTex('#93805f', true, 3), color: cfg.wallTint || 0xd9dfd2 } : { map: barkTex(), color: 0xffd9ae });
  const wood = P({ map: plankTex('#8a6440', true, 6) }), dark = P({ map: plankTex('#5b3f27', true, 9) }), light = P({ map: plankTex('#b58c5c', true, 12) }), iron = P({ color: 0x2b2c2e, shininess: 40 }), stone = P({ color: 0x8b857b, map: groundDetail() });
  const cloth = c => P({ map: canvasClothTex(c) }), glass = new T.MeshBasicMaterial({ color: 0xa9c8d6, transparent: true, opacity: .3, depthWrite: false, side: T.DoubleSide });
  const put = (m, x, y, z, par = base) => { m.position.set(x, y, z); par.add(m); return m; };
  const col = [], solid = (x0, x1, z0, z1, y0, y1) => col.push([x0, x1, z0, z1, y0 + lift, y1 + lift]);

  /* walls, with real openings for the door and windows */
  const unit = walls === 'log' ? new T.CylinderGeometry(.15, .15, 1, 8).rotateZ(Math.PI / 2) : new T.BoxGeometry(1, STEP + .004, .26);
  const wall = (len, x, z, ry, open) => {
    const wg = new T.Group(); wg.position.set(x, 0, z); wg.rotation.y = ry; base.add(wg);
    const segs = [], ends = walls === 'log' ? .28 : .13;
    for (let i = 0; i < H / STEP; i++){ const y = STEP / 2 + i * STEP; let a = -len / 2 - ends;
      for (const o of open.filter(o => y > o[2] && y < o[3]).sort((p, q) => p[0] - q[0])){ if (o[0] - a > .02) segs.push([a, o[0], y]); a = o[1]; }
      segs.push([a, len / 2 + ends, y]); }
    const im = new T.InstancedMesh(unit, wallM, segs.length), m = new T.Matrix4(), q = new T.Quaternion();
    segs.forEach(([a, b, y], i) => im.setMatrixAt(i, m.compose(new T.Vector3((a + b) / 2, y, 0), q, new T.Vector3(b - a, 1, 1)))); wg.add(im);
    for (const [a, b, y0, y1, door] of open){ const w = b - a, h = y1 - Math.max(0, y0), cx = (a + b) / 2, cy = Math.max(0, y0) + h / 2;
      for (const sx of [-1, 1]) put(box(.1, h + .1, .38, dark), cx + sx * w / 2, cy, 0, wg);
      put(box(w + .2, .1, .4, dark), cx, y1, 0, wg);
      if (door) continue;
      put(box(w + .3, .1, .46, dark), cx, y0, 0, wg); put(new T.Mesh(new T.PlaneGeometry(w, h), glass), cx, cy, 0, wg); put(box(.05, h, .06, dark), cx, cy, 0, wg); put(box(w, .05, .06, dark), cx, cy, 0, wg); }
  };
  const wx = W / 2 - 1.9;
  wall(W, 0, D / 2, 0, [[-.72, .72, -1, 2.25, 1], [-wx - .6, -wx + .6, .95, 2.1], [wx - .6, wx + .6, .95, 2.1], [-W * .3 - .55, -W * .3 + .55, 3.9, 5.05], [-.55, .55, 3.9, 5.05], [W * .3 - .55, W * .3 + .55, 3.9, 5.05]]);
  wall(W, 0, -D / 2, 0, [tools.window ? [-1.5, .7, .6, 2.45] : [-1.0, .1, .95, 2.1], [-.55, .55, 3.9, 5.05], [2.0, 3.1, 3.9, 5.05]]);
  wall(D, -W / 2, 0, Math.PI / 2, [[-.6, .6, 3.6, 4.9]]);
  wall(D, W / 2, 0, Math.PI / 2, [[-2.6, -1.5, .95, 2.1], [-.5, .5, 3.9, 5.05]]);
  const hw = W / 2, hd = D / 2;
  solid(-hw - .15, -.72, hd - .15, hd + .15, -3, H); solid(.72, hw + .15, hd - .15, hd + .15, -3, H); solid(-.72, .72, hd - .15, hd + .15, F, H);
  solid(-hw, hw, -hd - .15, -hd + .15, -3, H); solid(-hw - .15, -hw + .15, -hd, hd, -3, H); solid(hw - .15, hw + .15, -hd, hd, -3, H);
  const door = box(1.35, 2.15, .07, dark); door.geometry.translate(.675, 0, 0); put(door, .74, 1.1, hd + .2); door.rotation.y = -.35; const knob = new T.Mesh(new T.SphereGeometry(.05, 8, 6), iron); knob.position.set(1.2, 0, .07); door.add(knob);

  /* floors + stairs */
  const sx0 = -hw + .15, sx1 = sx0 + 1.5, zB = 2.2, zT = -2.2;
  put(box(W, .14, D, wood), 0, -.07, 0);
  put(box(hw - sx1, .16, D - .2, light), (hw + sx1) / 2, F - .08, 0);
  put(box(sx1 - sx0, .16, zT + hd, light), (sx0 + sx1) / 2, F - .08, (zT - hd) / 2);
  put(box(sx1 - sx0, .16, hd - zB, light), (sx0 + sx1) / 2, F - .08, (zB + hd) / 2);
  for (let i = 0; i < 4; i++) put(box(hw - sx1, .2, .18, dark), (hw + sx1) / 2, F - .26, -hd + 1 + i * (D - 2) / 3);
  const NS = 13; for (let i = 0; i < NS; i++) put(box(1.46, .09, (zB - zT) / NS + .06, light), (sx0 + sx1) / 2, (i + 1) / NS * F - .05, zB - (i + .5) / NS * (zB - zT));
  const sl = Math.hypot(F, zB - zT), sa = Math.atan2(F, zB - zT);
  for (const x of [sx0 + .04, sx1 - .02]){ const b = put(box(.09, .28, sl, dark), x, F / 2 - .14, 0); b.rotation.x = sa; }
  { const r = put(cyl(.045, .045, sl, dark, 6), sx1, F / 2 + .95, 0); r.rotation.x = Math.PI / 2 + sa; for (let i = 0; i < 6; i++){ const t = (i + .3) / 6; put(cyl(.03, .03, .95, dark, 5), sx1, t * F + .5, zB - t * (zB - zT)); } }
  const rail = (x0, z0, x1, z1, y, h = 1) => { const L = Math.hypot(x1 - x0, z1 - z0), b = put(box(.09, .09, L, dark), (x0 + x1) / 2, y + h, (z0 + z1) / 2); b.rotation.y = Math.atan2(x1 - x0, z1 - z0); const n = Math.max(2, Math.round(L / .5)); for (let i = 0; i <= n; i++) put(box(.05, h, .05, dark), x0 + (x1 - x0) * i / n, y + h / 2, z0 + (z1 - z0) * i / n); };
  rail(sx1, zT, sx1, zB, F); rail(sx0, zB, sx1, zB, F);
  solid(sx1 - .04, sx1 + .06, zT, zB - .5, 0, F + 1); solid(sx1 - .04, sx1 + .06, zT, zB + .05, F, F + 1); solid(sx0, sx1, zT - .1, zT, -1, 2.1); solid(sx0, sx1, zB - .02, zB + .08, F, F + 1);

  /* roof */
  const roofM = P(roofK === 'thatch' ? { map: thatchTex() } : roofK === 'snow' ? { color: 0xf2f7fb } : { map: plankTex('#4a3c33', false, 8) });
  if (roofK === 'flat'){ put(box(W + .5, .3, D + .5, wallM), 0, H + .1, 0); for (const s of [-1, 1]){ put(box(W + .6, .6, .25, wallM), 0, H + .45, s * (hd + .15)); put(box(.25, .6, D + .6, wallM), s * (hw + .15), H + .45, 0); } for (let i = 0; i < 7; i++){ const l = put(cyl(.1, .1, D + 1.4, dark, 6), -hw + .8 + i * (W - 1.6) / 6, H - .25, 0); l.rotation.x = Math.PI / 2; } }
  else { const r = prism(D + 1.7, lodge ? 3 : 2.6, W + 1.2, [wallM, roofM]); r.rotation.y = Math.PI / 2; put(r, 0, H - .05, 0); put(box(W - .1, .06, D - .1, light), 0, H - .09, 0); }

  /* porch + front steps */
  const run = lift * 1.7 + .3, pz = hd + DK;
  put(box(W, .14, DK, wood), 0, -.07, hd + DK / 2);
  const n = Math.max(2, Math.round(lift / .2)); for (let i = 0; i < n; i++) put(box(1.9, .1, run / n + .08, wood), 0, -(i + .6) / n * lift, pz + (i + .5) * run / n);
  rail(-hw + .05, pz - .08, -1, pz - .08, 0); rail(1, pz - .08, hw - .05, pz - .08, 0); rail(-hw + .05, hd + .2, -hw + .05, pz - .08, 0); rail(hw - .05, hd + .2, hw - .05, pz - .08, 0);
  solid(-hw, -1, pz - .15, pz, -3, 1); solid(1, hw, pz - .15, pz, -3, 1); solid(-hw - .05, -hw + .1, hd, pz, -3, 1); solid(hw - .1, hw + .05, hd, pz, -3, 1);
  for (const x of [-hw + .1, -hw * .4, hw * .4, hw - .1]) put(cyl(.08, .09, 2.7, dark, 7), x, 1.35, pz - .1);
  { const pr = put(box(W + .6, .12, DK + .7, roofM), 0, 2.86, hd + DK / 2 + .2); pr.rotation.x = .1; }
  if (cfg.stilts){ for (let i = 0; i <= 4; i++) for (const z of [-hd + .1, 0, hd, pz - .1]) put(cyl(.13, .15, lift, dark, 7), -hw + .1 + i * (W - .2) / 4, -lift / 2 - .1, z); }
  else { put(box(W + .15, lift, D + .15, stone), 0, -lift / 2 - .12, 0); put(box(W, lift - .1, DK, dark), 0, -lift / 2 - .16, hd + DK / 2); }

  /* fireplace on the right wall, chimney going up outside */
  const fz = -1.7, hearth = new T.Group(); put(hearth, hw - .15, 0, fz);
  put(box(.7, 1.4, .4, stone), -.35, .7, -.75, hearth); put(box(.7, 1.4, .4, stone), -.35, .7, .75, hearth); put(box(.8, .5, 1.95, stone), -.35, 1.62, 0, hearth); put(box(.95, .1, 2.1, dark), -.42, 1.92, 0, hearth); put(box(.5, .95, 1.4, stone), -.25, F - .55, 0, hearth); put(box(.12, 1.4, 1.2, iron), -.05, .7, 0, hearth); put(box(1.2, .06, 2, stone), -.55, .03, 0, hearth);
  for (let i = 0; i < 3; i++){ const l = put(cyl(.07, .08, .8, dark, 6), -.35, .14 + (i === 2 ? .13 : 0), i === 2 ? 0 : i * .2 - .1, hearth); l.rotation.x = Math.PI / 2; }
  const flamesIn = []; for (let i = 0; i < 9; i++){ const f = new T.Sprite(new T.SpriteMaterial({ map: flameTex, color: 0xffa040, blending: T.AdditiveBlending, transparent: true, depthWrite: false })); f.userData.l = i / 9; hearth.add(f); flamesIn.push(f); }
  put(box(.9, H + 2.8, 1.2, stone), hw + .55, (H + 2.8) / 2 - lift, fz); solid(hw - 1.05, hw, fz - 1, fz + 1, -1, 2);

  /* workbench: this is where you craft */
  const bench = { x: 2.1, z: -hd + .6 }, bg = new T.Group(); put(bg, bench.x, 0, bench.z);
  put(box(2.3, .1, .8, light), 0, .92, 0, bg); for (const [x, z] of [[-1, -.3], [1, -.3], [-1, .3], [1, .3]]) put(box(.12, .9, .12, dark), x, .45, z, bg); put(box(2.1, .06, .6, wood), 0, .3, 0, bg);
  put(box(2.2, .95, .05, wood), 0, 1.65, -.36, bg); { const h = put(cyl(.025, .025, .42, light, 6), -.75, 1.65, -.28, bg); put(box(.2, .09, .09, iron), 0, .2, 0, h); const s = put(box(.55, .13, .02, iron), 0, 1.75, -.3, bg); s.rotation.z = .12; put(box(.14, .18, .04, dark), .3, -.02, 0, s); const x = put(cyl(.025, .025, .55, light, 6), .72, 1.62, -.28, bg); put(box(.22, .16, .04, iron), .1, .2, 0, x); }
  put(box(.4, .1, .3, wood), -.7, 1.02, .1, bg); put(cyl(.1, .1, .16, iron, 10), .8, 1.05, 0, bg); solid(bench.x - 1.15, bench.x + 1.15, -hd, bench.z + .4, -1, 2);
  const sg = canvasTex(256, 64, c => { c.fillStyle = '#3a2816'; c.fillRect(0, 0, 256, 64); c.fillStyle = '#f0dfb8'; c.font = 'bold 34px sans-serif'; c.textAlign = 'center'; c.fillText('WORKBENCH', 128, 44); }); put(new T.Mesh(new T.PlaneGeometry(1.3, .32), new T.MeshLambertMaterial({ map: sg })), 0, 2.35, -.32, bg);

  /* rug, coat hooks */
  const rug = new T.Mesh(new T.CircleGeometry(1.25, 28), cloth(decor.rug ? '#6b4a30' : '#7d3b33')); rug.rotation.x = -Math.PI / 2; rug.scale.set(1.25, .9, 1); put(rug, .8, .012, .7);
  if (decor.rug){ const f = new T.Mesh(new T.SphereGeometry(1, 18, 8), P({ color: 0x4d3524 })); f.scale.set(1.15, .05, .8); put(f, .8, .03, .7); for (const [x, z] of [[1.1, .7], [1.1, -.7], [-1.1, .7], [-1.1, -.7]]){ const l = new T.Mesh(new T.SphereGeometry(.32, 10, 6), f.material); l.scale.set(1.3, .1, .7); put(l, .8 + x, .03, .7 + z); } }
  /* things you craft or buy show up in the cabin */
  if (decor.table){ const t = new T.Group(); put(t, .9, 0, .9); put(box(1.5, .08, .9, light), 0, .76, 0, t); for (const [x, z] of [[-.65, -.35], [.65, -.35], [-.65, .35], [.65, .35]]) put(box(.09, .74, .09, dark), x, .37, z, t); for (const s of [-1, 1]){ const c = new T.Group(); put(c, s * 1.05, 0, 0, t); put(box(.42, .06, .42, wood), 0, .45, 0, c); put(box(.06, .5, .42, wood), s * .2, .72, 0, c); for (const [x, z] of [[-.17, -.17], [.17, -.17], [-.17, .17], [.17, .17]]) put(box(.05, .45, .05, dark), x, .22, z, c); } put(cyl(.05, .05, .2, cloth('#efe6cf'), 8), 0, .9, 0, t); solid(-.45, 2.25, .45, 1.35, -1, .9 + .8); }
  if (decor.shelf){ const t = new T.Group(); put(t, hw - .35, 0, hd - 1.05); for (const y of [.05, .6, 1.15, 1.7]) put(box(.36, .05, 1.5, wood), 0, y, 0, t); for (const s of [-1, 1]) put(box(.36, 1.75, .05, dark), 0, .87, s * .75, t); const cs2 = ['#7d3b33', '#2f4f6d', '#c9a24a', '#e8e0cc', '#3f5a3a']; for (let i = 0; i < 24; i++) put(box(.2, .26 + (i * 7 % 5) * .03, .09, cloth(cs2[i % 5])), 0, [.23, .78, 1.33][i % 3], -.62 + (i / 3 | 0) * .16, t); solid(hw - .6, hw, hd - 1.85, hd - .2, -1, 2); }
  if (decor.antlers){ const t = new T.Group(); put(t, 2.1, 2.72, -hd + .3); put(box(.4, .5, .06, dark), 0, 0, 0, t); const bone = P({ color: 0xe6dcc0 }); for (const s of [-1, 1]) for (let i = 0; i < 4; i++){ const a = put(cyl(.02, .035, .5, bone, 5), s * (.12 + i * .13), .22 + i * .11, .12 + i * .03, t); a.rotation.z = -s * (.9 - i * .28); } }
  if (decor.chest){ const t = new T.Group(); put(t, -.9, F, -hd + .6); put(box(1, .5, .6, wood), 0, .25, 0, t); const lid = put(cyl(.3, .3, 1, dark, 12), 0, .5, 0, t); lid.rotation.z = Math.PI / 2; for (const x of [-.35, .35]) put(box(.06, .54, .64, iron), x, .27, 0, t); solid(-1.4, -.4, -hd, -hd + .9, F, F + .9); }
  const stove = { x: sx1 + .75, z: -hd + .75 };
  { const t = new T.Group(); put(t, stove.x, 0, stove.z); if (tools.stove) t.scale.set(1.3, 1.1, 1.1); put(box(.75, .7, .65, iron), 0, .55, 0, t); for (const [x, z] of [[-.3, -.25], [.3, -.25], [-.3, .25], [.3, .25]]) put(cyl(.03, .03, .22, iron, 5), x, .1, z, t); put(box(.36, .26, .02, new T.MeshBasicMaterial({ color: 0xff8a30 })), 0, .55, .335, t); put(cyl(.09, .09, F - .95, iron, 10), 0, .92 + (F - .95) / 2, -.12, t); put(cyl(.14, .11, .16, iron, 12), .2, .99, .1, t); solid(sx1 + .3, sx1 + 1.2, -hd, -hd + 1.15, -1, 2); }

  /* upstairs: bunk beds */
  const bunks = [], covers = ['#8c3a34', '#2f5573', '#c39a45', '#4d6b45'];
  const bunk = (x, z, ry, k) => { const t = new T.Group(); put(t, x, F, z); t.rotation.y = ry; const L = 2.1, w = 1.05;
    for (const px of [-1, 1]) for (const pz2 of [-1, 1]) put(box(.1, 1.95, .1, dark), px * w / 2, .97, pz2 * L / 2, t);
    [.38, 1.3].forEach((y, i) => { put(box(w, .12, L, wood), 0, y, 0, t); put(box(w - .1, .16, L - .1, cloth('#e9e2d0')), 0, y + .13, 0, t); put(box(w - .04, .1, L * .62, cloth(covers[(k + i) % 4])), 0, y + .2, L * .16, t); put(box(w * .7, .14, .36, cloth('#f7f3e8')), 0, y + .27, -L * .37, t); });
    put(box(.05, .2, L * .55, wood), -w / 2, 1.66, -L * .2, t); for (const s of [.62, .98]) put(box(.05, 1.8, .05, light), -w / 2 - .06, .9, s, t); for (let i = 0; i < 5; i++) put(box(.05, .05, .36, light), -w / 2 - .06, .25 + i * .33, .8, t);
    bunks.push({ x, z }); const ax = Math.abs(Math.cos(ry)) > .5; solid(x - (ax ? w : L) / 2 - .05, x + (ax ? w : L) / 2 + .05, z - (ax ? L : w) / 2, z + (ax ? L : w) / 2, F, F + 2); };
  bunk(hw - .75, -hd + 1.3, 0, 0); bunk(hw - .75, hd - 1.3, 0, 2);
  if (lodge) bunk(sx1 + 2.0, hd - .75, Math.PI / 2, 1);
  const rug2 = new T.Mesh(new T.PlaneGeometry(2.4, 1.5), cloth('#35566b')); rug2.rotation.x = -Math.PI / 2; put(rug2, 1.2, F + .012, 0);

  g.position.set(padC.x, padC.y, padC.z); g.rotation.y = rot; shadowAll(g); g.traverse(m => { if (m.material === glass) m.castShadow = false; }); scene.add(g); shelterGroup = g; shelterLevel = level; clearPad();
  const toLocal = (x, z) => { const dx = x - padC.x, dz = z - padC.z; return { x: dx * cs - dz * sn, z: dx * sn + dz * cs }; };
  const toWorld = (x, z) => ({ x: padC.x + x * cs + z * sn, z: padC.z - x * sn + z * cs });
  house = { W, D, lift, rot, glass, bench, stove, bunks, toLocal, toWorld, flamesIn,
    isIn(x, z){ const l = toLocal(x, z); return Math.abs(l.x) < hw && Math.abs(l.z) < hd; },
    floor(x, z, feet){ const l = toLocal(x, z), c = [];
      if (Math.abs(l.x) < hw && Math.abs(l.z) < hd + .01){ c.push(lift);
        const st = l.x < sx1 && l.z < zB && l.z > zT; if (st) c.push(lift + (zB - l.z) / (zB - zT) * F); else c.push(lift + F); }
      else if (Math.abs(l.x) < hw + .05 && l.z > 0 && l.z < pz) c.push(lift);
      else if (Math.abs(l.x) < 1 && l.z >= pz && l.z < pz + run) c.push(lift * (1 - (l.z - pz) / run));
      if (!c.length) return null; let b = c[0]; for (const v of c) if (v <= feet + .65 && v > b) b = v; return b; },
    collide(x, z, feet){ const l = toLocal(x, z), R = .3;
      for (let k = 0; k < 2; k++) for (const [x0, x1, z0, z1, y0, y1] of col){ if (feet + .5 >= y1 || feet + 1.6 <= y0) continue;
        const nx = Math.max(x0, Math.min(x1, l.x)), nz = Math.max(z0, Math.min(z1, l.z)), dx = l.x - nx, dz = l.z - nz, d = Math.hypot(dx, dz);
        if (d >= R) continue;
        if (d > .0001){ l.x = nx + dx / d * R; l.z = nz + dz / d * R; }
        else { const e = [l.x - x0, x1 - l.x, l.z - z0, z1 - l.z], m = Math.min(...e), i = e.indexOf(m); if (i === 0) l.x = x0 - R; else if (i === 1) l.x = x1 + R; else if (i === 2) l.z = z0 - R; else l.z = z1 + R; } }
      return toWorld(l.x, l.z); } };
}
function updateHearth(dt, t){ if (!house) return; for (const f of house.flamesIn){ const u = f.userData; u.l += dt * 1.2; if (u.l > 1){ u.l = 0; u.z = (Math.random() - .5) * .5; } const L = u.l; f.position.set(-.35, .22 + L * .6, (u.z || 0) * (1 - L)); const k = (1 - L) * .55; f.scale.set(k, k * 1.4, 1); f.material.color.setRGB(1, .4 + (1 - L) * .4, .1); f.material.opacity = (1 - L) * .7; } }

/* ---------- landmarks ---------- */
function pyramidMesh(k){
  const g = new T.Group(), m = new T.MeshLambertMaterial({ color: 0xc9bfa4, map: groundDetail() }), red = new T.MeshLambertMaterial({ color: 0xa5563c });
  for (let i = 0; i < 7; i++){ const w = 22 - i * 2.6, b = box(w, 1.7, w, m); b.position.y = .85 + i * 1.7; g.add(b); }
  for (let i = 0; i < 24; i++){ const b = box(4, .5, .5, m); b.position.set(0, .25 + i * .5, 11.6 - i * .335); g.add(b); }
  const top = box(5, 3, 4, m); top.position.y = 13.4; g.add(top); const d = box(1.2, 2, .1, new T.MeshLambertMaterial({ color: 0x1c1712 })); d.position.set(0, 12.9, 2.02); g.add(d); const band = box(5.3, .5, 4.3, red); band.position.y = 14.7; g.add(band); const comb = box(3.4, 1.8, .6, m); comb.position.y = 15.9; g.add(comb);
  g.scale.setScalar(k); return g;
}
function buildLandmarks(){
  for (const [kind, x, z] of cfg.landmarks || []){
    const y = heightAt(x, z);
    if (kind === 'pyramid'){ const p = pyramidMesh(1); p.position.set(x, y - 1.2, z); p.rotation.y = Math.atan2(campPos.x - x, campPos.z - z); shadowAll(p); scene.add(p); obstacles.push({ x, z, r: 14 }); }
    if (kind === 'ship'){
      const g = new T.Group(), hullM = new T.MeshLambertMaterial({ map: plankTex('#4d3524', true, 31) }), deckM = new T.MeshLambertMaterial({ map: plankTex('#8b6d4b', true, 32) }), sail = new T.MeshLambertMaterial({ map: canvasClothTex('#d9cfb8'), side: T.DoubleSide }), snow = new T.MeshLambertMaterial({ color: 0xf3f8fb });
      const sh = new T.Shape(); sh.moveTo(-12, -3); sh.lineTo(5, -3.2); sh.quadraticCurveTo(12, -2.6, 16, 0); sh.quadraticCurveTo(12, 2.6, 5, 3.2); sh.lineTo(-12, 3); sh.lineTo(-12, -3);
      const geo = new T.ExtrudeGeometry(sh, { depth: 5, bevelEnabled: false, curveSegments: 10 }); geo.rotateX(-Math.PI / 2); const pa = geo.attributes.position; for (let i = 0; i < pa.count; i++) if (pa.getY(i) < .1){ pa.setZ(i, pa.getZ(i) * .45); pa.setX(i, pa.getX(i) * .86); } geo.computeVertexNormals();
      const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, pa.getX(i) * .18, pa.getY(i) * .25);
      g.add(new T.Mesh(geo, hullM)); const cab = box(5, 2, 5, deckM); cab.position.set(-9, 6, 0); g.add(cab); const sn2 = box(5.2, .25, 5.2, snow); sn2.position.set(-9, 7.1, 0); g.add(sn2); const ds = box(13, .12, 4.6, snow); ds.position.set(1, 5.05, 0); g.add(ds);
      [[-4, 13], [3, 15], [9, 10]].forEach(([mx, mh], i) => { const m = cyl(.16, .28, mh, hullM, 8); m.position.set(mx, 5 + mh / 2, 0); g.add(m); for (const f of [.45, .78]){ const yd = cyl(.1, .1, 8 - f * 3, hullM, 6); yd.rotation.x = Math.PI / 2; yd.position.set(mx, 5 + mh * f, 0); g.add(yd); } if (i < 2){ const sl = new T.Mesh(new T.PlaneGeometry(4.6, mh * .3), sail); sl.rotation.y = Math.PI / 2; sl.position.set(mx + .2, 5 + mh * .62, .4); g.add(sl); } });
      const bs = cyl(.1, .18, 7, hullM, 6); bs.rotation.z = -1.15; bs.position.set(18, 6.2, 0); g.add(bs);
      const ry = .5; g.position.set(x, y - 1.3, z); g.rotation.set(.13, ry, .04); shadowAll(g); scene.add(g);
      for (const o of [-10, -5, 0, 5, 10, 14]) obstacles.push({ x: x + Math.cos(ry) * o, z: z - Math.sin(ry) * o, r: o > 12 ? 2 : 3.6 });
    }
  }
}
function buildCanoe(){
  const m = new T.MeshLambertMaterial({ map: plankTex('#8a5a34', true, 41), side: T.DoubleSide }), sh = new T.Shape(); sh.moveTo(0, -2.6); sh.quadraticCurveTo(.75, 0, 0, 2.6); sh.quadraticCurveTo(-.75, 0, 0, -2.6);
  const hole = new T.Path(); hole.moveTo(0, -2.3); hole.quadraticCurveTo(.62, 0, 0, 2.3); hole.quadraticCurveTo(-.62, 0, 0, -2.3); sh.holes.push(hole);
  const g = new T.ExtrudeGeometry(sh, { depth: .45, bevelEnabled: false }); g.rotateX(-Math.PI / 2); canoeMesh = new T.Group(); canoeMesh.add(new T.Mesh(g, m)); const f = new T.Mesh(new T.PlaneGeometry(.55, 3.6), m); f.rotation.x = -Math.PI / 2; f.position.y = .08; canoeMesh.add(f); canoeMesh.visible = false; scene.add(canoeMesh);
}

/* ---------- campgrounds / villages + civilization ---------- */
function buildCampgrounds(){
  const cloth = ['#3f6b8f', '#a8453a', '#6b8f3f', '#c98b2a'].map(c => new T.MeshLambertMaterial({ map: canvasClothTex(c), side: T.DoubleSide }));
  const wood = new T.MeshLambertMaterial({ map: plankTex('#7a5a3a', true, 5) }), roofM = cfg.campKind === 'village' ? new T.MeshLambertMaterial({ map: thatchTex() }) : new T.MeshLambertMaterial({ map: plankTex('#4a3f37', false, 2) });
  cfg.camps.forEach(([name, cx, cz], i) => {
    const g = new T.Group(), y = heightAt(cx, cz);
    if (cfg.campKind === 'village'){
      for (let k = 0; k < 4; k++){ const a = k / 4 * 6.28 + .4, hx = Math.cos(a) * 8, hz = Math.sin(a) * 8;
        const h = new T.Group(); for (const [px, pz] of [[-1.5, -1.3], [1.5, -1.3], [-1.5, 1.3], [1.5, 1.3]]){ const p = cyl(.1, .1, 1.4, wood, 5); p.position.set(px, .7, pz); h.add(p); }
        const body = box(3.4, 2, 3, wood); body.position.y = 2.4; h.add(body); const r = prism(4.2, 1.6, 3.8, roofM); r.rotation.y = Math.PI / 2; r.position.y = 3.4; h.add(r);
        h.position.set(hx, 0, hz); h.rotation.y = -a + Math.PI / 2; g.add(h); }
      const canoe = new T.Mesh(new T.CylinderGeometry(.35, .35, 4, 8, 1, true, 0, Math.PI), new T.MeshLambertMaterial({ color: 0x5a3c22, side: T.DoubleSide })); canoe.rotation.set(Math.PI, 0, Math.PI / 2); canoe.position.set(0, .3, 12); g.add(canoe);
    } else {
      for (let k = 0; k < 3; k++){ const t = prism(2.4, 1.5, 2.8, cloth[(i + k) % 4]); t.position.set(-7 + k * 6, 0, -5 + (k % 2) * 3); t.rotation.y = k * .7; g.add(t); }
      const table = new T.Group(); const top = box(2, .08, .8, wood); top.position.y = .75; table.add(top); for (const s of [-1, 1]){ const b = box(2, .06, .3, wood); b.position.set(0, .45, s * .6); table.add(b); } table.position.set(3, 0, 4); g.add(table);
      const hut = new T.Group(), body = box(4, 2.6, 3.4, wood); body.position.y = 1.3; hut.add(body); const r = prism(4.8, 1.4, 4, roofM); r.rotation.y = Math.PI / 2; r.position.y = 2.6; hut.add(r);
      hut.position.set(-3, 0, 7); g.add(hut);
      if (cfg.campKind === 'camp'){ const car = new T.Group(), carM = new T.MeshLambertMaterial({ color: [0x7a2a24, 0x2a4a6a, 0x5a5a52][i % 3] }); const cb = box(1.8, .8, 4.2, carM); cb.position.y = .7; car.add(cb); const cab = box(1.6, .7, 2.2, new T.MeshLambertMaterial({ color: 0x1d2328 })); cab.position.set(0, 1.4, -.2); car.add(cab); car.position.set(9, 0, 3); car.rotation.y = .3; g.add(car); }
    }
    const sign = new T.Group(), post = cyl(.08, .08, 2, wood, 5); post.position.y = 1; sign.add(post);
    const st = canvasTex(256, 96, (c2) => { c2.fillStyle = '#4a3420'; c2.fillRect(0, 0, 256, 96); c2.strokeStyle = '#d9c39a'; c2.lineWidth = 4; c2.strokeRect(6, 6, 244, 84); c2.fillStyle = '#efe2c4'; c2.font = 'bold 22px sans-serif'; c2.textAlign = 'center'; c2.fillText(name.toUpperCase(), 128, 56, 230); });
    const board = new T.Mesh(new T.PlaneGeometry(1.8, .7), new T.MeshLambertMaterial({ map: st, side: T.DoubleSide })); board.position.y = 1.9; sign.add(board); sign.position.set(10, 0, -9); g.add(sign);
    const f = buildFire(cx + 2, cz); fireExtras.push(f);
    g.position.set(cx, y, cz); shadowAll(g); scene.add(g);
    campgrounds.push({ id: i, name, x: cx, z: cz });
  });
  // civilization at the exit: road, buildings, cars
  const ex = cfg.exit; if (!ex) return;
  const roadM = new T.MeshLambertMaterial({ color: ex.city ? 0xe0dac8 : cfg.treeType === 'wreck' ? 0x9fb4c0 : 0x3a3a3a, map: groundDetail() }), lineM = new T.MeshBasicMaterial({ color: 0xd9b84a });
  const g = new T.Group(); const along = ex.axis === 'z';
  const rd = new T.Mesh(new T.PlaneGeometry(along ? SIZE : 7, along ? 7 : SIZE), roadM); rd.rotation.x = -Math.PI / 2; rd.position.y = .06; g.add(rd);
  if (!ex.city) for (let i = -20; i < 20; i++){ const l = new T.Mesh(new T.PlaneGeometry(along ? 3 : .15, along ? .15 : 3), lineM); l.rotation.x = -Math.PI / 2; l.position.set(along ? i * 10 : 0, .08, along ? 0 : i * 10); g.add(l); }
  const bm = [0x8a7a64, 0x6f6458, 0x9a8c74].map(c => new T.MeshLambertMaterial({ color: c, map: plankTex('#' + c.toString(16), false, c % 7) }));
  if (ex.city) for (let k = 0; k < 3; k++){ const b = pyramidMesh(k === 1 ? 1 : .6); b.position.set(along ? (k - 1) * 30 : -10, 0, along ? -10 : (k - 1) * 30); b.rotation.y = along ? 0 : -Math.PI / 2; b.position.x += along ? 0 : 22; g.add(b); }
  else for (let k = 0; k < 4; k++){ const b = new T.Group(), body = box(6, 3.4, 5, bm[k % 3]); body.position.y = 1.7; b.add(body); const r = prism(6.8, 1.6, 5.6, new T.MeshLambertMaterial({ color: 0x3a3430 })); r.rotation.y = Math.PI / 2; r.position.y = 3.4; b.add(r);
    const off = (k - 1.5) * 14; b.position.set(along ? off : -9, 0, along ? -9 : off); if (!along) b.rotation.y = Math.PI / 2; g.add(b); }
  const st = canvasTex(256, 96, (c2) => { c2.fillStyle = ex.city ? '#6b5a3a' : '#1f4d2e'; c2.fillRect(0, 0, 256, 96); c2.strokeStyle = '#fff'; c2.lineWidth = 3; c2.strokeRect(5, 5, 246, 86); c2.fillStyle = '#fff'; c2.font = 'bold 24px sans-serif'; c2.textAlign = 'center'; c2.fillText(ex.town.toUpperCase(), 128, 44, 230); c2.font = '18px sans-serif'; c2.fillText(ex.label, 128, 72, 230); });
  const sign = new T.Mesh(new T.PlaneGeometry(3, 1.1), new T.MeshLambertMaterial({ map: st, side: T.DoubleSide })); sign.position.set(along ? 6 : 6, 2.4, along ? 6 : 6); if (!along) sign.rotation.y = Math.PI / 2; g.add(sign);
  for (const s of [-1, 1]){ const p = cyl(.06, .06, 2.4, new T.MeshLambertMaterial({ color: 0x777777 })); p.position.set(along ? 6 + s * 1.3 : 6, 1.2, along ? 6 : 6 + s * 1.3); g.add(p); }
  const ey = Math.max(.3, heightAt(ex.x, ex.z)); g.position.set(along ? 0 : ex.x, ey, along ? ex.z : 0); shadowAll(g); scene.add(g);
  exitInfo = { x: ex.x, z: ex.z };
}
let fireExtras = [];

/* ---------- geysers (Yellowstone) ---------- */
function buildGeysers(){
  for (const [gx, gz] of cfg.geysers){
    const y = heightAt(gx, gz);
    const pool = new T.Mesh(new T.CircleGeometry(3.2, 32), new T.MeshBasicMaterial({ map: canvasTex(128, 128, (g) => { const gr = g.createRadialGradient(64, 64, 4, 64, 64, 64); gr.addColorStop(0, '#1d6f9a'); gr.addColorStop(.45, '#3fa6c4'); gr.addColorStop(.62, '#a9d1b0'); gr.addColorStop(.75, '#e7c44a'); gr.addColorStop(.9, '#d27a2c'); gr.addColorStop(1, 'rgba(200,120,60,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); }), transparent: true }));
    pool.rotation.x = -Math.PI / 2; pool.position.set(gx, y + .05, gz); scene.add(pool);
    const ps = [];
    for (let i = 0; i < 16; i++){ const sp = new T.Sprite(new T.SpriteMaterial({ map: smokeTex, color: 0xffffff, transparent: true, depthWrite: false, opacity: 0 })); sp.userData = { life: Math.random() }; sp.position.set(gx, y, gz); scene.add(sp); ps.push(sp); }
    steam.push({ x: gx, y, z: gz, ps, phase: Math.random() * 100 });
  }
}
function updateSteam(dt, t, hour){
  for (const s of steam){
    const cyc = ((hour * 60 + s.phase) % 90) / 90, erupt = cyc < .06;   // Old Faithful-ish: every 90 game minutes
    for (const sp of s.ps){
      const u = sp.userData; u.life += dt * (erupt ? .9 : .25); if (u.life > 1) u.life = 0;
      const L = u.life, hgt = erupt ? 30 : 7;
      sp.position.set(s.x + Math.sin(L * 4 + u.life) * L * 2, s.y + L * hgt, s.z + L * 3);
      sp.scale.setScalar((erupt ? 3 : 2) + L * (erupt ? 9 : 6)); sp.material.opacity = (erupt ? .55 : .25) * (1 - L) * Math.min(1, L * 8);
    }
  }
}

/* ---------- animals ---------- */
const SPEC = {
  hare:{ len:.45, h:.28, col:0x8a7a62, leg:.1, ears:1, sp:5 }, grouse:{ len:.35, h:.22, col:0x6b5a44, leg:.08, bird:1, sp:3 },
  squirrel:{ len:.35, h:.18, col:0x8c8a84, leg:.07, tail:1, sp:4 },
  deer:{ len:1.4, h:.95, col:0x8a6a4a, leg:.7, neck:1, sp:6 }, elk:{ len:2.1, h:1.35, col:0x7a5a3a, leg:.85, neck:1, antlers:1, sp:5 },
  bison:{ len:2.7, h:1.6, col:0x3a2a1c, leg:.55, hump:1, sp:2 }, bear:{ len:1.6, h:.9, col:0x1f1712, leg:.45, sp:3 },
  capybara:{ len:1.1, h:.55, col:0x7a5a3a, leg:.22, sp:2.5 }, agouti:{ len:.55, h:.3, col:0x8a5a2a, leg:.18, sp:5 },
  peccary:{ len:1, h:.55, col:0x3a3330, leg:.25, sp:4 }, tapir:{ len:2, h:1, col:0x2a2624, leg:.45, sp:2.5 },
  caiman:{ len:2.4, h:.28, col:0x3b4430, leg:.12, reptile:1, sp:1.5 },
  moose:{ len:2.6, h:1.6, col:0x3f2d1f, leg:1.15, neck:1, antlers:1, sp:5 }, grizzly:{ len:2, h:1.15, col:0x6b4a2c, leg:.5, hump:1, sp:3 },
  caribou:{ len:1.8, h:1.1, col:0x9a8a74, leg:.75, neck:1, antlers:1, sp:6 }, sheep:{ len:1.4, h:.95, col:0xe9e4d6, leg:.55, neck:1, sp:5 },
  ptarmigan:{ len:.35, h:.24, col:0xf2f2ee, leg:.08, bird:1, sp:3 }, whitehare:{ len:.5, h:.3, col:0xf4f4f0, leg:.1, ears:1, sp:5 },
  seal:{ len:1.7, h:.55, col:0x6a7078, leg:.06, seal:1, sp:1.2 }, polar:{ len:2.3, h:1.2, col:0xf1ead6, leg:.6, sp:3 },
  gazelle:{ len:1.1, h:.75, col:0xc99a5e, leg:.65, neck:1, sp:7 }, barbary:{ len:1.4, h:.95, col:0xb48a56, leg:.55, neck:1, sp:5 },
  sandgrouse:{ len:.33, h:.22, col:0xb8935e, leg:.07, bird:1, sp:3 }, turkey:{ len:.7, h:.55, col:0x33505a, leg:.25, bird:1, sp:3 },
  wolf:{ len:1.25, h:.7, col:0x6f6c68, leg:.5, neck:1, sp:5 }, cat:{ len:1.5, h:.65, col:0xb08a58, leg:.4, sp:5 }, jaguar:{ len:1.5, h:.7, col:0xc08a3a, leg:.4, sp:5 },
  crab:{ len:.35, h:.3, col:0xc2512e, leg:.1, sp:2 }, boar:{ len:1.1, h:.65, col:0x4a3a30, leg:.28, sp:4 }, goat:{ len:1.1, h:.75, col:0xd8cdb8, leg:.45, neck:1, sp:5 }
};
function animalModel(id){
  const s = SPEC[id] || SPEC.deer, g = new T.Group(), m = new T.MeshLambertMaterial({ color: s.col }), dark = new T.MeshLambertMaterial({ color: 0x1a140e });
  const body = new T.Mesh(new T.SphereGeometry(.5, 12, 10), m); body.scale.set(s.h * .9, s.h * (s.reptile ? .5 : .75), s.len); body.position.y = s.leg + s.h * .3; g.add(body);
  if (s.hump){ const hp = new T.Mesh(new T.SphereGeometry(.5, 10, 8), m); hp.scale.set(s.h * .85, s.h * .7, s.len * .45); hp.position.set(0, s.leg + s.h * .62, s.len * .18); g.add(hp); }
  const head = new T.Mesh(new T.SphereGeometry(.5, 10, 8), m); const hs = s.reptile ? s.h * 1.3 : s.h * .45; head.scale.set(hs * .8, hs * .75, hs * (s.reptile ? 2.4 : 1.4));
  head.position.set(0, s.leg + s.h * (s.neck ? .95 : s.reptile ? .1 : .5), s.len * .55); g.add(head);
  if (s.neck){ const n = cyl(s.h * .14, s.h * .2, s.h * .7, m); n.position.set(0, s.leg + s.h * .65, s.len * .42); n.rotation.x = .6; g.add(n); }
  if (s.ears){ for (const e of [-1, 1]){ const ear = new T.Mesh(new T.SphereGeometry(.5, 6, 5), m); ear.scale.set(.04, .16, .03); ear.position.set(e * .05, s.leg + s.h * .9, s.len * .5); g.add(ear); } }
  if (s.tail){ const t = new T.Mesh(new T.SphereGeometry(.5, 8, 6), m); t.scale.set(.12, .3, .12); t.position.set(0, s.leg + .22, -s.len * .55); t.rotation.x = -.5; g.add(t); }
  if (s.antlers){ for (const e of [-1, 1]){ for (let k = 0; k < 3; k++){ const a = cyl(.02, .03, .6, new T.MeshLambertMaterial({ color: 0xcfc2a5 }), 4); a.position.set(e * (.15 + k * .1), s.leg + s.h * 1.25 + k * .12, s.len * .5 - k * .12); a.rotation.z = e * (.5 + k * .2); g.add(a); } } }
  const legs = [];
  if (!s.bird && !s.seal){ for (const [lx, lz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]){
    const piv = new T.Group(); piv.position.set(lx * s.h * .25, s.leg + s.h * .1, lz * s.len * .3);
    const L = cyl(s.h * .07 + .01, s.h * .05 + .01, s.leg + s.h * .1, s.reptile ? m : dark, 5); L.position.y = -(s.leg + s.h * .1) / 2; piv.add(L); g.add(piv); legs.push(piv); } }
  else if (s.bird) { const L = cyl(.01, .01, s.leg, dark, 4); L.position.y = s.leg / 2; g.add(L); }
  shadowAll(g); return { g, legs, s };
}
function spawnAnimals(){
  const pool = Object.entries(WORLDS[worldId].regions).reduce((acc, [, r]) => { for (const [k, w] of Object.entries(r.animals)) acc[k] = (acc[k] || 0) + w; return acc; }, {});
  const ids = Object.entries(pool), total = ids.reduce((a, [, w]) => a + w, 0);
  for (let i = 0; i < 26; i++){
    let r = rng() * total, id = ids[0][0]; for (const [k, w] of ids){ if ((r -= w) <= 0){ id = k; break; } }
    if (i < ids.length) id = ids[i][0];   // at least one of every kind
    spawnAnimal(id, true);
  }
}
// wild animals never come into your camp
function nearCamp(x, z){ return Math.hypot(x - campPos.x, z - campPos.z) < 17 || Math.hypot(x - padC.x, z - padC.z) < 17; }
function spawnAnimal(id, anywhere){
  let x, z, tries = 0, bad;
  do { const a = rng() * 6.28, d = anywhere ? 25 + rng() * 170 : 70 + rng() * 60;
    x = (anywhere ? 0 : player.x) + Math.cos(a) * d; z = (anywhere ? 0 : player.z) + Math.sin(a) * d; }
  while ((bad = Math.abs(x) > LIMIT || Math.abs(z) > LIMIT || heightAt(x, z) < (id === 'caiman' ? -1.5 : .5) || slopeAt(x, z) > .9 || nearCamp(x, z)) && tries++ < 60);
  if (bad) return;
  const md = animalModel(id); md.g.position.set(x, heightAt(x, z), z); scene.add(md.g);
  animals.push({ id, ...md, x, z, tx: x, tz: z, wait: rng() * 3, phase: 0, alive: true });
}
function updateAnimals(dt){
  for (const a of animals){
    if (!a.alive) continue;
    const dp = Math.hypot(player.x - a.x, player.z - a.z);
    const flee = dp < (['bison', 'bear', 'caiman', 'grizzly', 'polar', 'moose', 'seal', 'crab'].includes(a.id) ? 6 : 14);
    if (flee){ const k = 20 / Math.max(dp, .1); a.tx = a.x + (a.x - player.x) * k * .5; a.tz = a.z + (a.z - player.z) * k * .5; a.wait = 0; }
    let dx = a.tx - a.x, dz = a.tz - a.z, d = Math.hypot(dx, dz), moving = false;
    if (d < .5){ a.wait -= dt; if (a.wait <= 0){ const ang = Math.random() * 6.28, r = 6 + Math.random() * 25; a.tx = a.x + Math.cos(ang) * r; a.tz = a.z + Math.sin(ang) * r; a.wait = 2 + Math.random() * 6; } }
    else {
      const sp = a.s.sp * (flee ? 1.8 : .35) * dt, nx = a.x + dx / d * sp, nz = a.z + dz / d * sp, nh = heightAt(nx, nz);
      if (Math.abs(nx) < LIMIT && Math.abs(nz) < LIMIT && (nh > .2 || a.id === 'caiman' || a.id === 'capybara' || a.id === 'tapir' || a.id === 'seal') && (!nearCamp(nx, nz) || nearCamp(a.x, a.z))){ a.x = nx; a.z = nz; moving = true; }
      else { a.tx = a.x; a.tz = a.z; }
      a.g.rotation.y = Math.atan2(dx, dz);
    }
    a.phase += dt * (moving ? (flee ? 14 : 7) : 0);
    a.legs.forEach((l, i) => l.rotation.x = moving ? Math.sin(a.phase + (i % 2 ? Math.PI : 0) + (i > 1 ? Math.PI / 2 : 0)) * .55 : 0);
    a.g.position.set(a.x, Math.max(heightAt(a.x, a.z), a.id === 'caiman' ? -.45 : -5) + (moving ? Math.abs(Math.sin(a.phase)) * .03 : 0), a.z);
  }
}

/* ---------- a night visitor walks into camp ---------- */
let visitor = null;
function startVisit(id){
  if (visitor) scene.remove(visitor.g);
  const md = animalModel(id), a = Math.random() * 6.28; visitor = { ...md, x: campPos.x + Math.cos(a) * 16, z: campPos.z + Math.sin(a) * 16, t: 0, a, phase: 0 }; scene.add(md.g);
}
function updateVisitor(dt){
  const v = visitor; if (!v) return; v.t += dt; if (v.t > 26){ scene.remove(v.g); visitor = null; return; }
  const out = v.t > 18, tx = campPos.x + Math.cos(v.a + v.t * .3) * (out ? 40 : 2.6), tz = campPos.z + Math.sin(v.a + v.t * .3) * (out ? 40 : 2.6), dx = tx - v.x, dz = tz - v.z, d = Math.hypot(dx, dz);
  const go = d > .3; if (go){ const sp = (out ? 5 : 2.4) * dt; let nx = v.x + dx / d * sp, nz = v.z + dz / d * sp; if (house){ const c = house.collide(nx, nz, 0); nx = c.x; nz = c.z; } v.x = nx; v.z = nz; v.g.rotation.y = Math.atan2(dx, dz); }
  v.phase += dt * (out ? 12 : 7); v.legs.forEach((l, i) => l.rotation.x = go ? Math.sin(v.phase + (i % 2 ? Math.PI : 0) + (i > 1 ? Math.PI / 2 : 0)) * .5 : 0); v.g.position.set(v.x, heightAt(v.x, v.z), v.z);
}
/* food left sitting out next to the campfire */
let foodBox = null;
function buildFoodBox(){
  const g = new T.Group(), w = new T.MeshLambertMaterial({ map: plankTex('#8f6a42', true, 51) }), meat = new T.MeshLambertMaterial({ color: 0x9c4a35 }), bone = new T.MeshLambertMaterial({ color: 0xf0e8d6 });
  const b = box(.95, .4, .6, w); b.position.y = .2; g.add(b);
  for (let i = 0; i < 3; i++){ const m = new T.Mesh(new T.SphereGeometry(.15, 10, 8), meat); m.scale.set(1.3, .8, 1); m.position.set(-.27 + i * .27, .48, (i % 2) * .12 - .05); g.add(m); const k = cyl(.025, .025, .3, bone, 5); k.rotation.z = 1.3; k.position.set(-.1 + i * .27, .52, (i % 2) * .12 - .05); g.add(k); }
  const x = campPos.x - 1.9, z = campPos.z + 1.2; g.position.set(x, heightAt(x, z), z); g.rotation.y = .6; shadowAll(g); scene.add(g); foodBox = g;
}

/* ---------- sky + weather ---------- */
function buildSky(){
  skyMat = new T.ShaderMaterial({ uniforms: { top: { value: new T.Color() }, bottom: { value: new T.Color() }, sunDir: { value: new T.Vector3() }, sunCol: { value: new T.Color() } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 bottom; uniform vec3 sunDir; uniform vec3 sunCol; varying vec3 vP; void main(){ float h = max(vP.y, 0.0); vec3 c = mix(bottom, top, pow(h, 0.55)); float s = max(dot(normalize(vP), normalize(sunDir)), 0.0); c += sunCol * (pow(s, 600.0) * 1.5 + pow(s, 12.0) * 0.25); gl_FragColor = vec4(c, 1.0); }',
    side: T.BackSide, depthWrite: false, fog: false });
  skyMesh = new T.Mesh(new T.SphereGeometry(380, 32, 16), skyMat); scene.add(skyMesh);
  const sg = new T.BufferGeometry(), sp = []; const r = mulberry(77);
  for (let i = 0; i < 1400; i++){ const th = r() * 6.28, ph = Math.acos(r() * .95); sp.push(Math.sin(ph) * Math.cos(th) * 360, Math.cos(ph) * 360, Math.sin(ph) * Math.sin(th) * 360); }
  sg.setAttribute('position', new T.Float32BufferAttribute(sp, 3));
  stars = new T.Points(sg, new T.PointsMaterial({ color: 0xffffff, size: 1.4, sizeAttenuation: false, transparent: true, opacity: 0, fog: false })); scene.add(stars);
  const rg = new T.BufferGeometry(), rp = new Float32Array(2400 * 3); for (let i = 0; i < rp.length; i += 3){ rp[i] = (Math.random() - .5) * 60; rp[i + 1] = Math.random() * 30; rp[i + 2] = (Math.random() - .5) * 60; }
  rg.setAttribute('position', new T.BufferAttribute(rp, 3));
  rainPts = new T.Points(rg, new T.PointsMaterial({ color: 0xaab8c8, size: .08, transparent: true, opacity: .7 })); rainPts.visible = false; scene.add(rainPts);
}
const PAL = {
  night: { top: 0x050914, bot: 0x111a2a, sun: .0, hemi: .16 },
  dawn:  { top: 0x2c4470, bot: 0xe39a6c, sun: .5, hemi: .5 },
  day:   { top: 0x3f74b5, bot: 0xbcd3e3, sun: .95, hemi: .62 },
  dusk:  { top: 0x283a66, bot: 0xd9805a, sun: .45, hemi: .45 }
};
function lerpPal(a, b, t){ const c1 = new T.Color(a.top).lerp(new T.Color(b.top), t), c2 = new T.Color(a.bot).lerp(new T.Color(b.bot), t); return { top: c1, bot: c2, sun: a.sun + (b.sun - a.sun) * t, hemi: a.hemi + (b.hemi - a.hemi) * t }; }
function palette(h){
  if (h < 5) return lerpPal(PAL.night, PAL.night, 0);
  if (h < 7) return lerpPal(PAL.night, PAL.dawn, (h - 5) / 2);
  if (h < 9) return lerpPal(PAL.dawn, PAL.day, (h - 7) / 2);
  if (h < 17.5) return lerpPal(PAL.day, PAL.day, 0);
  if (h < 19.5) return lerpPal(PAL.day, PAL.dusk, (h - 17.5) / 2);
  if (h < 21) return lerpPal(PAL.dusk, PAL.night, (h - 19.5) / 1.5);
  return lerpPal(PAL.night, PAL.night, 0);
}
// worlds with short winter days: squeeze the standard day into sunrise..sunset
function sunHour(h){ const s = cfg.sun; if (!s) return h; const [a, b] = s; return h < a ? h / a * 6.5 : h < b ? 6.5 + (h - a) / (b - a) * 12.5 : 19 + (h - b) / (24 - b) * 5; }
function buildAurora(){
  if (!cfg.aurora){ aurora = null; return; }
  const g = new T.CylinderGeometry(300, 300, 110, 90, 1, true, 1.6, 3.2);
  aurora = new T.Mesh(g, new T.ShaderMaterial({ uniforms: { t: { value: 0 }, o: { value: 0 } }, side: T.DoubleSide, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false,
    vertexShader: 'varying vec2 u; uniform float t; void main(){ u = uv; vec3 p = position; float w = sin(uv.x*18.0+t*.25)*16.0 + sin(uv.x*41.0-t*.18)*6.0; p.x += w; p.z += w*.6; gl_Position = projectionMatrix*modelViewMatrix*vec4(p,1.0); }',
    fragmentShader: 'varying vec2 u; uniform float t; uniform float o; void main(){ float r = .55+.45*sin(u.x*95.0+t*.7+sin(u.x*23.0)*3.0); float f = pow(1.0-u.y,1.6)*smoothstep(0.0,.12,u.y); float e = smoothstep(0.0,.2,u.x)*smoothstep(1.0,.8,u.x); vec3 c = mix(vec3(.15,1.0,.55),vec3(.6,.3,1.0),u.y); gl_FragColor = vec4(c*r*f*e*o,1.0); }' }));
  aurora.position.y = 130; scene.add(aurora);
}
function updateSky(h, rain){
  h = sunHour(h);
  const p = palette(h), green = cfg.treeType === 'broad';
  if (green){ p.bot.lerp(new T.Color(0xb7c2ae), .35 * p.hemi); }
  if (cfg.skyTint) p.bot.lerp(new T.Color(cfg.skyTint[0]), cfg.skyTint[1] * p.hemi);
  if (rain > 0){ const g = new T.Color(0x5a6470).multiplyScalar(.4 + p.hemi * .8); p.top.lerp(g, .7); p.bot.lerp(g, .7); p.sun *= .3; }
  skyMat.uniforms.top.value.copy(p.top); skyMat.uniforms.bottom.value.copy(p.bot);
  scene.fog.color.copy(p.bot); renderer.setClearColor(p.bot);
  if (ringMesh) ringMesh.material.color.setHex(cfg.ring).lerp(p.bot, .55).multiplyScalar(.6 + p.hemi * .5);
  const ang = (h - 6) / 12 * Math.PI, el = Math.sin(ang), dir = new T.Vector3(Math.cos(ang) * .8, Math.max(el, -.3), .45).normalize();
  skyMat.uniforms.sunDir.value.copy(dir); skyMat.uniforms.sunCol.value.setRGB(1, .85, .6).multiplyScalar(el > -.05 && rain <= 0 ? 1 : 0);
  sunLight.intensity = p.sun * Math.max(0, Math.min(1, el * 4 + .2)); hemi.intensity = p.hemi + (cfg.aurora && p.hemi < .3 ? .14 : 0);
  sunLight.color.setRGB(1, .8 + Math.min(.2, el * .3), .65 + Math.min(.35, el * .5));
  sunLight.position.set(player.x + dir.x * 120, Math.max(10, dir.y * 120), player.z + dir.z * 120); sunLight.target.position.set(player.x, 0, player.z); sunLight.target.updateMatrixWorld();
  stars.material.opacity = Math.max(0, 1 - p.hemi * 2.4) * (rain > 0 ? .2 : 1);
  scene.fog.near = cfg.fog[0] * (rain > 0 ? .6 : 1); scene.fog.far = cfg.fog[1] * (rain > 0 ? .55 : 1) * (p.hemi < .3 ? .7 : 1);
  // cabin windows glow at night
  if (aurora){ aurora.material.uniforms.o.value = Math.max(0, 1 - p.hemi * 2.6) * (rain > 0 ? .2 : .75); aurora.position.x = player.x; aurora.position.z = player.z; }
  const dark = p.hemi < .45, inH = house && player.inside;
  if (house){ house.glass.color.setHex(dark && !inH ? 0xffc46a : 0xa9c8d6); house.glass.opacity = inH ? .1 : dark ? .8 : .35;
    houseLight.intensity = inH ? (dark ? 1.15 : .75) : dark ? .8 : .25; const up = inH && player.feet > padC.y + house.lift + 1.6; const w = house.toWorld(1, 0); houseLight.position.set(w.x, padC.y + house.lift + (up ? 4.7 : 2), w.z); }
  else houseLight.intensity = 0;
  lantern.intensity = S.tools && S.tools.lantern && dark && !inH ? 1.5 : 0; lantern.position.set(player.x, player.y + .3, player.z);
}

/* ---------- input ---------- */
function bindInput(canvas){
  window.addEventListener('keydown', onKey); window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousedown', e => { look.mouse = true; look.x = e.clientX; look.y = e.clientY; });
  window.addEventListener('mouseup', () => look.mouse = false);
  window.addEventListener('mousemove', e => { if (!look.mouse || !running) return; turn(e.clientX - look.x, e.clientY - look.y); look.x = e.clientX; look.y = e.clientY; });
  canvas.addEventListener('touchstart', e => { const t = e.changedTouches[0]; if (look.id === null){ look.id = t.identifier; look.x = t.clientX; look.y = t.clientY; } e.preventDefault(); }, { passive: false });
  window.addEventListener('touchmove', e => { for (const t of e.changedTouches){ if (t.identifier === joy.id) moveJoy(t); else if (t.identifier === look.id){ turn((t.clientX - look.x) * 1.4, (t.clientY - look.y) * 1.4); look.x = t.clientX; look.y = t.clientY; } } }, { passive: true });
  window.addEventListener('touchend', e => { for (const t of e.changedTouches){ if (t.identifier === joy.id){ joy.id = null; joy.x = joy.y = 0; setKnob(); } if (t.identifier === look.id) look.id = null; } });
  const J = document.getElementById('joy');
  J.addEventListener('touchstart', e => { e.preventDefault(); e.stopPropagation(); const t = e.changedTouches[0]; joy.id = t.identifier; moveJoy(t); }, { passive: false });
  J.addEventListener('mousedown', e => { e.stopPropagation(); joy.id = 'm'; moveJoy(e); const mm = ev => moveJoy(ev), up = () => { joy.id = null; joy.x = joy.y = 0; setKnob(); window.removeEventListener('mousemove', mm); window.removeEventListener('mouseup', up); }; window.addEventListener('mousemove', mm); window.addEventListener('mouseup', up); });
}
function onKey(e){ if (!running || /input|textarea/i.test(e.target.tagName) || document.getElementById('veil').classList.contains('on')) return; keys[e.key.toLowerCase()] = true; if (e.key.toLowerCase() === 'e' && api) api.use(); if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(e.key.toLowerCase())) e.preventDefault(); }
function onKeyUp(e){ keys[e.key.toLowerCase()] = false; }
function turn(dx, dy){ if (zoomed){ dx *= .35; dy *= .35; } player.yaw -= dx * .0045; player.pitch = Math.max(-1.2, Math.min(1, player.pitch - dy * .0035)); }
function moveJoy(t){ const r = document.getElementById('joy').getBoundingClientRect(); let dx = (t.clientX - (r.left + r.width / 2)) / (r.width / 2), dy = (t.clientY - (r.top + r.height / 2)) / (r.height / 2); const l = Math.hypot(dx, dy); if (l > 1){ dx /= l; dy /= l; } joy.x = dx; joy.y = dy; setKnob(); }
function setKnob(){ const k = document.getElementById('knob'); if (k) k.style.transform = `translate(${joy.x * 38}px, ${joy.y * 38}px)`; }

/* ---------- minimap ---------- */
function buildMapBase(){
  const c = document.createElement('canvas'); c.width = c.height = 200; const g = c.getContext('2d'), img = g.createImageData(200, 200), C = cfg.colors, tmp = new T.Color();
  for (let j = 0; j < 200; j++) for (let i = 0; i < 200; i++){
    const x = i * 2 - HALF + 1, z = j * 2 - HALF + 1, h = heightAt(x, z), sl = slopeAt(x, z); let col;
    if (h < -.3) col = (tmp.setHex(cfg.water), [tmp.r * 255 * 1.25, tmp.g * 255 * 1.2, tmp.b * 255 * 1.2]);
    else { tmp.setHex(C.meadow); if (forestMask(x, z) > cfg.forestCut) tmp.setHex(C.forest).multiplyScalar(.8); if (sl > .6) tmp.setHex(C.rock); for (const [gx, gz] of cfg.geysers) if (Math.hypot(x - gx, z - gz) < 18) tmp.setHex(C.special);
      const shade = .8 + Math.max(-.2, Math.min(.3, (heightAt(x - 2, z - 2) - h) * -.08)); col = [tmp.r * 255 * shade, tmp.g * 255 * shade, tmp.b * 255 * shade]; }
    const o = (j * 200 + i) * 4; img.data[o] = col[0]; img.data[o + 1] = col[1]; img.data[o + 2] = col[2]; img.data[o + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  g.fillStyle = 'rgba(20,40,20,.55)'; for (const t of trees) if (t.alive) g.fillRect((t.x + HALF) / 2, (t.z + HALF) / 2, 1, 1);
  g.fillStyle = '#555'; const ex = cfg.exit; if (!ex){} else if (ex.axis === 'z') g.fillRect(0, (ex.z + HALF) / 2 - 1.5, 200, 3); else g.fillRect((ex.x + HALF) / 2 - 1.5, 0, 3, 200);
  mapBase = c;
}
function markExplored(){
  const ci = (player.x + HALF) / 8 | 0, cj = (player.z + HALF) / 8 | 0, R = 4; let changed = false;
  for (let i = ci - R; i <= ci + R; i++) for (let j = cj - R; j <= cj + R; j++){
    if (i < 0 || j < 0 || i >= EXP || j >= EXP || (i - ci) ** 2 + (j - cj) ** 2 > R * R) continue;
    if (explored[j * EXP + i] !== '1'){ explored = explored.substring(0, j * EXP + i) + '1' + explored.substring(j * EXP + i + 1); changed = true; }
  }
  if (changed) S.explored = explored;
}
function drawMap(ctx, size, full){
  const k = size / 200; ctx.clearRect(0, 0, size, size);
  ctx.drawImage(mapBase, 0, 0, size, size);
  ctx.fillStyle = 'rgba(10,14,12,.62)';
  for (let j = 0; j < EXP; j++) for (let i = 0; i < EXP; i++) if (explored[j * EXP + i] !== '1') ctx.fillRect(i * 4 * k, j * 4 * k, 4 * k + .6, 4 * k + .6);
  const P = (x, z) => [(x + HALF) / 2 * k, (z + HALF) / 2 * k];
  // every marker has its own SHAPE, so the map never depends on color
  const pin = (x, z, shape, col, label) => { const [px, py] = P(x, z), r = 6 * Math.max(1, k * .75); ctx.fillStyle = col; ctx.strokeStyle = '#111'; ctx.lineWidth = 2; ctx.beginPath();
    if (shape === 'home'){ ctx.moveTo(px - r, py + r); ctx.lineTo(px - r, py - r * .2); ctx.lineTo(px, py - r * 1.2); ctx.lineTo(px + r, py - r * .2); ctx.lineTo(px + r, py + r); ctx.closePath(); }
    else if (shape === 'square') ctx.rect(px - r * .8, py - r * .8, r * 1.6, r * 1.6);
    else for (let i = 0; i < 10; i++){ const a = i / 10 * 6.283 - 1.571, q = i % 2 ? r * .5 : r * 1.2; ctx[i ? 'lineTo' : 'moveTo'](px + Math.cos(a) * q, py + Math.sin(a) * q); if (i === 9) ctx.closePath(); }
    ctx.fill(); ctx.stroke();
    if (label && full){ ctx.font = 'bold 14px Inter, sans-serif'; ctx.fillStyle = '#fff'; ctx.strokeStyle = 'rgba(0,0,0,.85)'; ctx.lineWidth = 4; const right = px > size * .68; ctx.textAlign = right ? 'right' : 'left'; ctx.strokeText(label, px + (right ? -14 : 14), py + 5); ctx.fillText(label, px + (right ? -14 : 14), py + 5); ctx.textAlign = 'left'; } };
  pin(campPos.x, campPos.z, 'home', '#ff9a3a', S.camp.shelter >= 3 ? 'Your cabin' : 'Your camp');
  for (const c of campgrounds) if ((S.found || []).includes(c.id)) pin(c.x, c.z, 'square', '#7cc4ee', c.name);
  if (cfg.exit && (S.seenExit || S.escaped)) pin(cfg.exit.x, cfg.exit.z, 'star', '#fff', cfg.exit.town);
  for (const a of animals) if (a.alive && Math.hypot(a.x - player.x, a.z - player.z) < 45){ const [px, py] = P(a.x, a.z); ctx.fillStyle = '#e8d9b0'; ctx.fillRect(px - 1.5, py - 1.5, 3, 3); }
  const [px, py] = P(player.x, player.z); ctx.save(); ctx.translate(px, py); ctx.rotate(-player.yaw + Math.PI);
  ctx.fillStyle = '#fff'; ctx.strokeStyle = '#000'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(0, 7 * Math.max(1, k * .6)); ctx.lineTo(4.5 * Math.max(1, k * .6), -5 * Math.max(1, k * .6)); ctx.lineTo(0, -2.5); ctx.lineTo(-4.5 * Math.max(1, k * .6), -5 * Math.max(1, k * .6)); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
  ctx.strokeStyle = 'rgba(217,164,65,.8)'; ctx.lineWidth = 2; ctx.strokeRect(1, 1, size - 2, size - 2);
  ctx.fillStyle = '#fff'; ctx.font = `bold ${full ? 14 : 10}px Inter, sans-serif`; ctx.fillText('N', size / 2 - 4, full ? 16 : 11);
}

/* ---------- main loop ---------- */
let hintTimer = 0, sinceSave = 0;
function loop(t){
  if (!running) return;
  raf = requestAnimationFrame(loop);
  const now = t / 1000, dt = Math.min(.1, now - (lastT || now)); lastT = now;
  const veilOpen = document.getElementById('veil').classList.contains('on');
  // movement
  let mx = 0, mz = 0;
  if (!veilOpen){
    if (keys['w'] || keys['arrowup']) mz += 1; if (keys['s'] || keys['arrowdown']) mz -= 1;
    if (keys['a']) mx -= 1; if (keys['d']) mx += 1;
    if (keys['arrowleft']) player.yaw += dt * 1.8; if (keys['arrowright']) player.yaw -= dt * 1.8;
    if (joy.id !== null){ mx += joy.x; mz -= joy.y; }
  }
  const len = Math.hypot(mx, mz);
  if (len > .05 && !S.over){
    const run = keys['shift'] || len > .95 && joy.id !== null, sp = (run ? 7.5 : 3.6) * (S.tools && S.tools.boots ? 1.2 : 1) * (player.inside ? .8 : 1) * (S.energy < 10 ? .5 : 1) * Math.min(1, len);
    const fx = Math.sin(player.yaw), fz = Math.cos(player.yaw);
    let nx = player.x + (-fx * mz + fz * mx) / len * sp * dt * Math.min(1, len), nz = player.z + (-fz * mz - fx * mx) / len * sp * dt * Math.min(1, len);
    nx = Math.max(-LIMIT, Math.min(LIMIT, nx)); nz = Math.max(-LIMIT, Math.min(LIMIT, nz));
    const nh = heightAt(nx, nz), oh = heightAt(player.x, player.z);
    const boat = S.tools && S.tools.canoe;
    if ((nh > -1.4 || boat) && (nh - oh) / (sp * dt + .001) < 1.6){
      for (const tr of nearTrees(nx, nz, 2)){ const d = Math.hypot(nx - tr.x, nz - tr.z); if (d < tr.r + .35){ nx = tr.x + (nx - tr.x) / d * (tr.r + .35); nz = tr.z + (nz - tr.z) / d * (tr.r + .35); } }
      for (const o of obstacles){ const d = Math.hypot(nx - o.x, nz - o.z) || .01; if (d < o.r + .35){ nx = o.x + (nx - o.x) / d * (o.r + .35); nz = o.z + (nz - o.z) / d * (o.r + .35); } }
      if (house){ const c = house.collide(nx, nz, player.feet - padC.y); nx = c.x; nz = c.z; }
      player.x = nx; player.z = nz;
    }
    api.walked(sp * dt, run);
    player.bob = (player.bob || 0) + dt * sp * 2.2;
  }
  const gh = heightAt(player.x, player.z), afloat = gh < -1.2 && S.tools && S.tools.canoe;
  const hf = house ? house.floor(player.x, player.z, player.feet - padC.y) : null;
  player.inside = hf !== null && house.isIn(player.x, player.z);
  const ground = hf !== null ? padC.y + hf : afloat ? -.75 : Math.max(gh, -1.1);
  player.feet += (ground - player.feet) * Math.min(1, dt * 14);
  player.y = player.feet + 1.7 + Math.sin(player.bob || 0) * .045 * (len > .05 ? 1 : 0);
  canoeMesh.visible = !!afloat; if (afloat){ canoeMesh.position.set(player.x - Math.sin(player.yaw) * 1.2, -.3 + Math.sin(now * 1.6) * .04, player.z - Math.cos(player.yaw) * 1.2); canoeMesh.rotation.y = player.yaw; }
  const fov = zoomed && S.tools && S.tools.binoc ? 18 : 68; if (Math.abs(camera.fov - fov) > .1){ camera.fov += (fov - camera.fov) * Math.min(1, dt * 10); camera.updateProjectionMatrix(); }
  if (aurora) aurora.material.uniforms.t.value = now;
  camera.position.set(player.x, player.y, player.z);
  camera.rotation.set(player.pitch, player.yaw, 0, 'YXZ');
  skyMesh.position.copy(camera.position); stars.position.copy(camera.position); if (ringMesh) ringMesh.position.set(player.x, 0, player.z);
  // world updates
  updateSky(S.hour, S.rain || 0);
  updateFire(fire, S.camp.lit, S.camp.fuel, dt, now);
  for (const f of fireExtras) updateFire(f, true, 70, dt, now);
  updateSteam(dt, now, S.hour); updateHearth(dt, now);
  updateAnimals(dt); updateVisitor(dt); foodBox.visible = !!api.foodOut();
  if (waterfall) waterfall.material.map.offset.y -= dt * .8;
  waterMesh.material.color.setHex(cfg.water).multiplyScalar(.55 + hemi.intensity * .5);
  if (S.rain > 0 && !player.inside){ rainPts.visible = true; rainPts.position.set(player.x, player.y - 8, player.z); const p = rainPts.geometry.attributes.position; for (let i = 1; i < p.array.length; i += 3){ p.array[i] -= dt * 22; if (p.array[i] < 0) p.array[i] += 30; } p.needsUpdate = true; }
  else rainPts.visible = false;
  // game time runs while you explore: 1 real second = 1 game minute
  if (!veilOpen && !S.over) api.time(dt / 60);
  markExplored();
  // discoveries
  for (const c of campgrounds) if (Math.hypot(player.x - c.x, player.z - c.z) < 14 && !(S.found || []).includes(c.id)){ (S.found = S.found || []).push(c.id); api.foundCamp(c); }
  const de = exitDist(player.x, player.z);
  if (de < 70 && !S.seenExit){ S.seenExit = true; api.say(api.exitHint || 'You hear something in the distance. The way out must be close!', 'good'); }
  if (de < 8 && !S.escaped){ S.escaped = true; api.escaped(cfg.exit); }
  S.pos = { x: player.x, z: player.z, yaw: player.yaw, f: player.feet };
  renderer.render(scene, camera);
  drawMap(mmCtx, mmCanvas.width, false);
  hintTimer -= dt; if (hintTimer <= 0){ hintTimer = .25; api.hint(query()); }
  sinceSave += dt; if (sinceSave > 4){ sinceSave = 0; api.save(); }
}

/* ---------- what is near the player ---------- */
function query(){
  const near = { camp: Math.hypot(player.x - campPos.x, player.z - campPos.z) < 9 || (house && Math.hypot(player.x - padC.x, player.z - padC.z) < 11) };
  near.inside = !!(house && player.inside);
  if (near.inside){ const l = house.toLocal(player.x, player.z), up = player.feet - padC.y > house.lift + 1.8; near.upstairs = up;
    near.bench = !up && Math.hypot(l.x - house.bench.x, l.z - house.bench.z) < 2.1; near.stove = !up && Math.hypot(l.x - house.stove.x, l.z - house.stove.z) < 1.9; near.bunk = up && house.bunks.some(b => Math.hypot(l.x - b.x, l.z - b.z) < 2.2); }
  let best = null, bd = 3.4; for (const t of nearTrees(player.x, player.z, 4)){ if (t.i < 0) continue; const d = Math.hypot(t.x - player.x, t.z - player.z); if (d < bd){ bd = d; best = t; } } near.tree = best;
  near.trees = nearTrees(player.x, player.z, 14).length; if (near.inside) near.trees = 0;
  let wd = false; for (let a = 0; a < 6.28 && !wd; a += .8) if (heightAt(player.x + Math.cos(a) * 4.5, player.z + Math.sin(a) * 4.5) < -.4) wd = true; near.water = wd;
  let ba = null, bad = 32; const fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw);
  for (const a of animals){ if (!a.alive) continue; const dx = a.x - player.x, dz = a.z - player.z, d = Math.hypot(dx, dz); if (d < bad && (dx * fx + dz * fz) / d > .55){ bad = d; ba = a; } }
  if (near.inside){ ba = null; near.tree = null; near.water = false; near.trees = 0; } near.animal = ba; near.animalDist = ba ? bad : 0;
  near.campground = campgrounds.find(c => Math.hypot(player.x - c.x, player.z - c.z) < 16) || null;
  near.where = near.inside ? (near.upstairs ? 'Upstairs · bunk room' : 'Inside your cabin') : near.camp ? 'Your camp' : near.campground ? near.campground.name : near.water ? cfg.river.name : near.trees > 6 ? (cfg.treeType === 'broad' ? 'Deep jungle' : cfg.treeType === 'palm' ? 'Palm grove' : cfg.treeType === 'wreck' ? 'Wreckage' : 'Deep forest') : slopeAt(player.x, player.z) > .6 ? 'Rocky slope' : (cfg.openName || (cfg.treeType === 'broad' ? 'Jungle clearing' : cfg.pools ? 'Sand dunes' : cfg.treeType === 'wreck' ? 'Sea ice' : cfg.snow ? 'Snowy tundra' : cfg.ocean ? 'Island' : 'Open meadow'));
  return near;
}

/* ---------- public API ---------- */
window.World3D = {
  start(id, state, hooks){
    T = window.THREE; worldId = id; S = state; api = hooks; cfg = W3[id]; noise = makeNoise(cfg.seed); rng = mulberry(cfg.seed * 7 + 1);
    const canvas = document.getElementById('gl'); mmCanvas = document.getElementById('minimap'); mmCtx = mmCanvas.getContext('2d');
    if (!renderer){
      renderer = new T.WebGLRenderer({ canvas, antialias: true });
      renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap; bindInput(canvas);
      window.addEventListener('resize', () => window.World3D.resize());
    }
    renderer.setPixelRatio(Math.min(1.6, window.devicePixelRatio || 1));
    scene = new T.Scene(); scene.fog = new T.Fog(0xbcd3e3, cfg.fog[0], cfg.fog[1]);
    camera = new T.PerspectiveCamera(68, 1, .1, 800);
    hemi = new T.HemisphereLight(0xcfe0ee, 0x3d3826, .7); scene.add(hemi);
    sunLight = new T.DirectionalLight(0xfff2dd, 1); sunLight.castShadow = true;
    const mob = matchMedia('(max-width: 900px)').matches; sunLight.shadow.mapSize.set(mob ? 1024 : 2048, mob ? 1024 : 2048);
    Object.assign(sunLight.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 300 }); sunLight.shadow.bias = -.0008;
    scene.add(sunLight); scene.add(sunLight.target);
    flameTex = glowTex('rgba(255,240,200,1)', 'rgba(255,140,40,.6)'); smokeTex = glowTex('rgba(255,255,255,.9)', 'rgba(255,255,255,.35)');
    trees = []; treeGrid = new Map(); animals = []; campgrounds = []; steam = []; fireExtras = []; shelterGroup = null; shelterLevel = -1; waterfall = null; ringMesh = null; exitInfo = null;
    // camp position: the start point nudged onto dry ground
    exitInfo = null; hCache = null;
    // temporary height function before cache exists
    campPos = { x: cfg.start.x, z: cfg.start.z };
    clutter = []; obstacles = []; house = null; treeInst = {}; zoomed = false;
    houseLight = new T.PointLight(0xffc88a, 0, 13, 1.2); scene.add(houseLight); lantern = new T.PointLight(0xffd9a0, 0, 20, 1.3); scene.add(lantern);
    buildTerrain();
    for (let k = 0; k < 40 && heightAt(campPos.x, campPos.z) < 1.2; k++) campPos.z -= 2;
    flattenPad(); buildLandmarks(); buildSky(); buildAurora(); buildCanoe(); buildFoodBox(); visitor = null; buildVegetation(); buildCampgrounds(); buildGeysers(); spawnAnimals();
    fire = buildFire(campPos.x, campPos.z);
    buildShelter(S.camp.shelter);
    const p = S.pos || { x: campPos.x - 1, z: campPos.z + 8, yaw: Math.atan2(-3, 9) };
    player.x = p.x; player.z = p.z; player.yaw = p.yaw; player.pitch = -.08; player.feet = p.f !== undefined ? p.f : heightAt(p.x, p.z); player.y = player.feet + 1.7; player.inside = false;
    explored = S.explored && S.explored.length === EXP * EXP ? S.explored : '0'.repeat(EXP * EXP);
    buildMapBase();
    this.resize(); running = true; lastT = 0; cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
  },
  stop(){ running = false; cancelAnimationFrame(raf); keys = {}; if (scene){ scene.traverse(o => { if (o.geometry) o.geometry.dispose(); }); } },
  resize(){ if (!renderer) return; const c = document.getElementById('gl'), r = c.parentElement.getBoundingClientRect(); renderer.setSize(r.width, r.height, false); camera.aspect = r.width / Math.max(1, r.height); camera.updateProjectionMatrix(); },
  query, setShelter(l){ buildShelter(l); },
  refreshHouse(){ if (house) buildShelter(S.camp.shelter); },
  toFront(){ if (!house) return; const p = house.toWorld(0, house.D / 2 + 8.6); player.x = p.x; player.z = p.z; player.feet = heightAt(p.x, p.z); player.yaw = house.rot; player.pitch = .12; },
  visit(id){ startVisit(id); },
  zoom(){ zoomed = !zoomed; return zoomed; },
  compass(){ const d = ['N', 'NW', 'W', 'SW', 'S', 'SE', 'E', 'NE'][((Math.round(player.yaw / (Math.PI / 4)) % 8) + 8) % 8]; const a = Math.atan2(-(campPos.x - player.x), -(campPos.z - player.z)); return { dir: d, home: ['N', 'NW', 'W', 'SW', 'S', 'SE', 'E', 'NE'][((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8] }; },
  chop(t){ t.alive = false; (S.cut = S.cut || []).push(t.i); hideTree(t.i); buildMapBase(); },
  killAnimal(a){ a.alive = false; scene.remove(a.g); const id = a.id; setTimeout(() => { if (running) spawnAnimal(id, false); }, 45000); },
  scare(a){ a.tx = a.x + (a.x - player.x) * 3; a.tz = a.z + (a.z - player.z) * 3; },
  campDistance(){ return Math.hypot(player.x - campPos.x, player.z - campPos.z); },
  goCamp(){ player.x = campPos.x - 1; player.z = campPos.z + 8; player.yaw = Math.atan2(-(campPos.x + 2 - player.x), -(campPos.z - 1 - player.z)); player.pitch = -.12; player.feet = heightAt(player.x, player.z); },
  drawBigMap(c){ drawMap(c.getContext('2d'), c.width, true); },
  exitInfo(){ return cfg.exit; },
  _tp(x, z, yaw, pitch){ player.x = x; player.z = z; player.yaw = yaw; player.pitch = pitch || 0; player.feet = heightAt(x, z); },
  _dbg(){ return { player, house, padC, campPos, animals, cfg, info: renderer.info.render }; },
  _local(x, z, up, yaw, pitch){ const p = house.toWorld(x, z); player.x = p.x; player.z = p.z; player.feet = padC.y + house.lift + (up ? 2.9 : 0); player.yaw = house.rot + yaw; player.pitch = pitch || 0; },
  _keys(k, v){ keys[k] = v; }
};
})();
