/* Le monde du portfolio, en 3D du début à la fin.
   - Le globe : ouverture depuis l'espace, Cotonou, la cité ministérielle qui sort de terre
     et se câble, le vol vers Dijon, puis les ramifications vers toute la France.
   - Le studio : WGM (boîtier ESP32, 10 relais, consoles) et le Wi-Fi zone du mémoire.
   - Retour en orbite : satellites des projets d'école et des compétences, puis le contact.
   Le défilement pilote la caméra ; le texte de chaque scène apparaît et disparaît avec elle. */
import * as THREE from 'three';
import { geoEquirectangular, geoPath, geoGraticule10 } from 'd3-geo';
import { feature, mesh } from 'topojson-client';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const DEG = Math.PI / 180;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const ORANGE = 0xff6a2b;
// Ce qui brille : routes, paquets, LED, écrans allumés (calque de lueur)
const BLOOM = 1;
function glow(...objs) { for (const o of objs) o.traverse((c) => c.layers.enable(BLOOM)); return objs[0]; }

if (!reduceMotion) document.body.classList.add('js-intro');

/* ---------- Lieux ---------- */
const COTONOU = { lat: 6.37, lon: 2.43 };
const CITE = { lat: 6.62, lon: 2.42 };
const DIJON = { lat: 47.32, lon: 5.04 };
const AUTUN = { lat: 46.95, lon: 4.3 };
const TEAM = { lat: 51.4, lon: 1.2 };
const CITIES = [
  { lat: 48.86, lon: 2.35 }, { lat: 45.76, lon: 4.84 }, { lat: 50.63, lon: 3.06 },
  { lat: 48.57, lon: 7.75 }, { lat: 47.22, lon: -1.55 }, { lat: 44.84, lon: -0.58 },
  { lat: 43.6, lon: 1.44 }, { lat: 43.3, lon: 5.37 }, { lat: 48.11, lon: -1.68 },
];
const vec = (p, r = 1) => {
  const la = p.lat * DEG, lo = p.lon * DEG;
  return new THREE.Vector3(r * Math.cos(la) * Math.cos(lo), r * Math.sin(la), -r * Math.cos(la) * Math.sin(lo));
};
const toLatLon = (v) => { const n = v.clone().normalize(); return { lat: Math.asin(n.y) / DEG, lon: Math.atan2(-n.z, n.x) / DEG }; };

/* ---------- Rendu ---------- */
const canvas = document.getElementById('world');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
} catch (e) {
  document.body.classList.add('no-3d');
  throw e;
}
const PR = Math.min(devicePixelRatio || 1, 1.75);
renderer.setPixelRatio(PR);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.85;

// Titres révélés mot à mot quand leur scène arrive
if (!reduceMotion) {
  document.body.classList.add('words');
  document.querySelectorAll('.say h2, .say h3, .say .flight').forEach((el) => {
    let i = 0;
    const walk = (n) => {
      for (const c of [...n.childNodes]) {
        if (c.nodeType === 3) {
          const frag = document.createDocumentFragment();
          c.textContent.split(/(\s+)/).forEach((part) => {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.append(part); return; }
            const sp = document.createElement('span'); sp.className = 'w'; sp.style.setProperty('--i', i++); sp.textContent = part; frag.append(sp);
          });
          c.replaceWith(frag);
        } else if (c.nodeType === 1) walk(c);
      }
    };
    walk(el);
  });
}

const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.75, metalness: 0.05, ...o });
const basic = (color, o = {}) => new THREE.MeshBasicMaterial({ color, ...o });
const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
const orangeMat = basic(ORANGE);
const whiteMat = basic(0xffffff);
const dotGeo = new THREE.SphereGeometry(1, 16, 12);

/* =====================================================================
   1. LE GLOBE
   ===================================================================== */
const world = new THREE.Scene();
const cam = new THREE.PerspectiveCamera(38, 1, 0.0002, 200);
world.add(cam);

// Étoiles
{
  const n = 2600, pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const u = Math.random() * 2 - 1, th = Math.random() * Math.PI * 2, r = 60 + Math.random() * 30;
    const s = Math.sqrt(1 - u * u);
    pos.set([r * s * Math.cos(th), r * u, r * s * Math.sin(th)], i * 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  world.add(new THREE.Points(g, new THREE.PointsMaterial({ color: 0xcfe0ea, size: 1.4, sizeAttenuation: false, transparent: true, opacity: 0.8 })));
}

// Soleil fixe : un vrai côté jour et un vrai côté nuit
world.add(new THREE.AmbientLight(0x9fb7c6, 0.5));
const sun = new THREE.DirectionalLight(0xfff4e6, 2.7);
sun.position.copy(vec({ lat: 14, lon: 32 }, 10));
world.add(sun);

const SEA = '#12425C', LAND = '#5B7C8E', HIGHLIGHT = '#74503F';
const earthMat = std(SEA, { roughness: 0.9 });
const earth = new THREE.Mesh(new THREE.SphereGeometry(1, 192, 96), earthMat);
world.add(earth);

const atmo = new THREE.Mesh(
  new THREE.SphereGeometry(1.08, 96, 48),
  new THREE.ShaderMaterial({
    side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uOpacity: { value: 1 } },
    vertexShader: 'varying vec3 vN; void main(){ vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform float uOpacity; varying vec3 vN; void main(){ float i = pow(clamp(0.68 - dot(vN, vec3(0.0, 0.0, 1.0)), 0.0, 1.0), 2.4); gl_FragColor = vec4(0.36, 0.66, 0.95, 1.0) * i * 1.05 * uOpacity; }',
  }),
);
world.add(atmo);

async function paintEarth() {
  const topo = await fetch('https://cdn.jsdelivr.net/npm/world-atlas@2/countries-50m.json').then((r) => r.json());
  const countries = feature(topo, topo.objects.countries);
  const land = feature(topo, topo.objects.land);
  const borders = mesh(topo, topo.objects.countries, (a, b) => a !== b);
  const hl = ['204', '250'].map((id) => countries.features.find((f) => f.id === id)).filter(Boolean);

  const W = innerWidth < 860 ? 4096 : Math.min(6144, renderer.capabilities.maxTextureSize);
  const c = document.createElement('canvas'); c.width = W; c.height = W / 2;
  const g = c.getContext('2d');
  const path = geoPath(geoEquirectangular().scale(W / (2 * Math.PI)).translate([W / 2, W / 4]).precision(0.1), g);
  g.fillStyle = SEA; g.fillRect(0, 0, W, W / 2);
  g.beginPath(); path(geoGraticule10()); g.strokeStyle = 'rgba(150,200,230,0.07)'; g.lineWidth = 1; g.stroke();
  g.beginPath(); path(land); g.fillStyle = LAND; g.fill();
  for (const f of hl) { g.beginPath(); path(f); g.fillStyle = HIGHLIGHT; g.fill(); }
  g.beginPath(); path(borders); g.strokeStyle = 'rgba(190,215,228,0.22)'; g.lineWidth = 1; g.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  earthMat.map = tex; earthMat.color.set(0xffffff);
  // Mers brillantes, terres mates : le soleil se reflète sur l'océan
  const rc = document.createElement('canvas'); rc.width = 2048; rc.height = 1024;
  const rg = rc.getContext('2d'), rpath = geoPath(geoEquirectangular().scale(2048 / (2 * Math.PI)).translate([1024, 512]), rg);
  rg.fillStyle = '#a8a8a8'; rg.fillRect(0, 0, 2048, 1024); rg.beginPath(); rpath(land); rg.fillStyle = '#f2f2f2'; rg.fill();
  earthMat.roughnessMap = new THREE.CanvasTexture(rc); earthMat.roughness = 1; earthMat.needsUpdate = true;

  // Côtes et frontières en vecteurs, nettes même au ras du sol
  const seg = (geom, r, out, box = true) => {
    const rings = geom.type === 'MultiLineString' || geom.type === 'Polygon' ? geom.coordinates : geom.type === 'MultiPolygon' ? geom.coordinates.flat() : [];
    for (const ring of rings) for (let i = 1; i < ring.length; i++) {
      const [a, b] = [ring[i - 1], ring[i]];
      if (box && (a[0] < -30 || a[0] > 40 || a[1] < -12 || a[1] > 64)) continue;
      if (Math.abs(b[0] - a[0]) > 90) continue;
      out.push(vec({ lat: a[1], lon: a[0] }, r), vec({ lat: b[1], lon: b[0] }, r));
    }
  };
  const coast = []; seg(mesh(topo, topo.objects.land), 1.00012, coast);
  world.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(coast), new THREE.LineBasicMaterial({ color: 0x9cc4d8, transparent: true, opacity: 0.55 })));
  const outl = []; hl.forEach((f) => seg(f.geometry, 1.00018, outl, false));
  world.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(outl), new THREE.LineBasicMaterial({ color: ORANGE })));
}
paintEarth().catch(() => {});

// Occulteur noir : la Terre cache ce qui brille derrière elle
const occluder = new THREE.Mesh(earth.geometry, basic(0x000000)); occluder.layers.set(BLOOM); world.add(occluder);

// Nuages procéduraux, visibles de loin, effacés quand on descend vers le sol
const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, depthWrite: false, opacity: 0, roughness: 1 });
const clouds = new THREE.Mesh(new THREE.SphereGeometry(1.007, 128, 64), cloudMat);
clouds.visible = false; world.add(clouds);
setTimeout(() => {
  const w = 1024, h = 512, c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'), img = g.createImageData(w, h), d = img.data;
  const rnd = (x, y, p) => { x = ((x % p) + p) % p; let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967295; };
  const noise = (x, y, p) => {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    return lerp(lerp(rnd(xi, yi, p), rnd(xi + 1, yi, p), u), lerp(rnd(xi, yi + 1, p), rnd(xi + 1, yi + 1, p), u), v);
  };
  for (let y = 0; y < h; y++) {
    const lat = Math.abs(90 - (y / h) * 180), band = 0.75 + 0.25 * Math.cos(lat * 4 * DEG);
    for (let x = 0; x < w; x++) {
      let f = 0, a = 0.5, fr = 10;
      for (let o = 0; o < 5; o++) { f += a * noise((x / w) * fr, (y / h) * fr * 0.9, fr); a *= 0.5; fr *= 2; }
      const k = clamp((f * band - 0.47) / 0.2, 0, 1), i = (y * w + x) * 4;
      d[i] = d[i + 1] = d[i + 2] = 255; d[i + 3] = k * k * (3 - 2 * k) * 215;
    }
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  cloudMat.map = t; cloudMat.needsUpdate = true; clouds.visible = true;
}, 400);

// Points de Cotonou et de Dijon
const markers = [COTONOU, DIJON].map((p) => { const m = new THREE.Mesh(dotGeo, orangeMat); m.position.copy(vec(p, 1.0003)); world.add(m); return m; });

// Arcs
function arcPoints(a, b, n, h) {
  const va = vec(a), vb = vec(b), axis = va.clone().cross(vb).normalize(), ang = va.angleTo(vb), q = new THREE.Quaternion(), pts = [];
  for (let i = 0; i <= n; i++) { const s = i / n; q.setFromAxisAngle(axis, ang * s); pts.push(va.clone().applyQuaternion(q).multiplyScalar(1 + h * Math.sin(Math.PI * s))); }
  return pts;
}
const FLIGHT = arcPoints(COTONOU, DIJON, 260, 0.07);
const flightLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints(FLIGHT), new THREE.LineBasicMaterial({ color: ORANGE }));
flightLine.geometry.setDrawRange(0, 0); world.add(flightLine);
const packet = new THREE.Mesh(dotGeo, whiteMat); world.add(packet);
const trail = new THREE.Mesh(dotGeo, basic(ORANGE, { transparent: true, opacity: 0.35 })); world.add(trail);

const branchMat = new THREE.LineBasicMaterial({ color: ORANGE, transparent: true, opacity: 0.95 });
const branches = CITIES.map((c, i) => {
  const pts = arcPoints(DIJON, c, 60, 0.012);
  const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), branchMat);
  line.geometry.setDrawRange(0, 0); world.add(line);
  const dot = new THREE.Mesh(dotGeo, whiteMat), ring = new THREE.Mesh(dotGeo, orangeMat);
  dot.position.copy(vec(c, 1.0004)); ring.position.copy(dot.position);
  dot.visible = ring.visible = false; world.add(ring, dot);
  return { line, n: pts.length, dot, ring, delay: i * 0.05 };
});

// La cité ministérielle : 10 bâtiments de 6 niveaux, le local technique et le réseau
const cite = new THREE.Group();
{
  const up = vec(CITE).normalize(), east = new THREE.Vector3(0, 1, 0).cross(up).normalize(), south = east.clone().cross(up).normalize();
  cite.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(east, up, south));
  cite.position.copy(vec(CITE, 1.00002));
}
world.add(cite);
const L = 0.0016, D = 0.00034, H = 0.00019, FLOORS = 6;
const floorGeo = new THREE.BoxGeometry(L, H * 0.78, D); floorGeo.translate(0, H * 0.39, 0);
const edgeGeo = new THREE.EdgesGeometry(floorGeo);
const floorMat = std(0xe9eef0, { emissive: 0x1a2a33, emissiveIntensity: 0.4 });
const edgeMat = new THREE.LineBasicMaterial({ color: 0x0c1a22, transparent: true, opacity: 0.8 });
cite.add(new THREE.Mesh(new THREE.BoxGeometry(0.0108, 0.00002, 0.0032), std(0x35505f)));
const floors = [], bpos = [];
for (let row = 0; row < 2; row++) for (let i = 0; i < 5; i++) {
  const x = (i - 2) * 0.0019, z = row === 0 ? -0.00075 : 0.00075; bpos.push([x, z]);
  for (let f = 0; f < FLOORS; f++) {
    const m = new THREE.Mesh(floorGeo, floorMat), e = new THREE.LineSegments(edgeGeo, edgeMat);
    m.position.set(x, f * H, z); e.position.copy(m.position); m.scale.y = e.scale.y = 0.0001;
    cite.add(m, e); floors.push({ m, e, order: f * 10 + row * 5 + i });
  }
}
const core = box(0.00034, 0.00026, 0.00034, orangeMat); core.position.set(0, 0.00013, 0); cite.add(core);
const cables = bpos.map(([x, z], i) => {
  const zEdge = z + (z < 0 ? D / 2 : -D / 2), yG = 0.00004, top = FLOORS * H;
  const p = new THREE.CurvePath();
  p.add(new THREE.LineCurve3(new THREE.Vector3(0, yG, 0), new THREE.Vector3(x, yG, 0)));
  p.add(new THREE.LineCurve3(new THREE.Vector3(x, yG, 0), new THREE.Vector3(x, yG, zEdge)));
  p.add(new THREE.LineCurve3(new THREE.Vector3(x, yG, zEdge), new THREE.Vector3(x, top, zEdge)));
  const geo = new THREE.TubeGeometry(p, 90, 0.00003, 6, false); geo.setDrawRange(0, 0);
  const mesh = new THREE.Mesh(geo, orangeMat); cite.add(mesh);
  const pk = new THREE.Mesh(new THREE.SphereGeometry(0.00007, 10, 8), whiteMat); pk.visible = false; cite.add(pk);
  return { mesh, total: geo.index.count, path: p, pk, delay: i * 0.06, phase: Math.random() };
});

// Onde du firewall (saut 5)
const shield = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 64), basic(ORANGE, { transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }));
shield.position.copy(vec(COTONOU, 1.0004)); shield.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), vec(COTONOU).normalize());
world.add(shield);

// Satellites : projets d'école puis compétences
const sats = Array.from({ length: 6 }, (_, i) => {
  const g = new THREE.Group();
  g.add(box(0.02, 0.02, 0.034, std(0xd9b35a, { metalness: 0.6, roughness: 0.4 })));
  const panel = std(0x2b5f9e, { metalness: 0.3, roughness: 0.4, side: THREE.DoubleSide });
  const p1 = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 0.02), panel); p1.position.x = 0.042;
  const p2 = p1.clone(); p2.position.x = -0.042; g.add(p1, p2);
  const tilt = new THREE.Quaternion().setFromEuler(new THREE.Euler((i * 37 % 90 - 45) * DEG, i * 60 * DEG, (i * 23 % 50 - 25) * DEG));
  world.add(g);
  return { g, tilt, r: 1.28 + (i % 3) * 0.06, speed: 0.00011 + i * 0.000012, phase: i * 1.05 };
});

/* =====================================================================
   2. LE STUDIO : WGM et le Wi-Fi zone
   ===================================================================== */
const studio = new THREE.Scene();
studio.fog = new THREE.Fog(0x060d12, 22, 70);
const cam2 = new THREE.PerspectiveCamera(40, 1, 0.05, 300);
studio.add(new THREE.HemisphereLight(0xcfe3ee, 0x0b1a22, 1.0));
const key = new THREE.DirectionalLight(0xffffff, 1.5); key.position.set(6, 12, 9); studio.add(key);
const rim = new THREE.DirectionalLight(0xff8f5c, 1.1); rim.position.set(-10, 5, -8); studio.add(rim);
const grid = new THREE.GridHelper(200, 200, 0x1f4253, 0x0f2530); grid.position.set(20, 0, 0); studio.add(grid);

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// --- WGM ---
const wgm = new THREE.Group(); studio.add(wgm);
const parts = [];
const addPart = (obj, from, delay) => { obj.userData.home = obj.position.clone(); parts.push({ obj, from: new THREE.Vector3(...from), delay }); wgm.add(obj); return obj; };

const phone = new THREE.Group();
phone.add(box(0.9, 1.8, 0.08, std(0x161c22, { metalness: 0.4 })));
const phoneScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 1.66), basic(0xffffff, {
  map: canvasTex(256, 532, (g, w, h) => {
    g.fillStyle = '#0d1820'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#ff6a2b'; g.font = '700 34px sans-serif'; g.fillText('WGM', 22, 52);
    g.fillStyle = '#8fa6b2'; g.font = '400 15px sans-serif'; g.fillText('Winner Game Manager', 22, 76);
    const rows = [['Poste 1', 'en cours', '#3bd47a'], ['Poste 2', 'en cours', '#3bd47a'], ['Poste 3', 'temps écoulé', '#ff6a2b'], ['Poste 4', 'en cours', '#3bd47a'], ['Poste 5', 'libre', '#8fa6b2']];
    rows.forEach(([a, b, col], i) => {
      const y = 120 + i * 74; g.fillStyle = '#14242e'; g.fillRect(16, y, w - 32, 60);
      g.fillStyle = '#eef3f5'; g.font = '600 20px sans-serif'; g.fillText(a, 30, y + 26);
      g.fillStyle = col; g.font = '500 16px sans-serif'; g.fillText(b, 30, y + 48);
    });
  }),
}));
phoneScreen.position.z = 0.045; phone.add(phoneScreen);
phone.position.set(-5.4, 1.35, 1.4); phone.rotation.y = 0.45;
addPart(phone, [-6, 3, 2], 0);

const esp = new THREE.Group();
const shell = box(2.2, 0.9, 1.4, std(0x9fb3bf, { transparent: true, opacity: 0.22, roughness: 0.2 }));
esp.add(shell, new THREE.LineSegments(new THREE.EdgesGeometry(shell.geometry), new THREE.LineBasicMaterial({ color: 0x9cc4d8 })));
const pcb = box(1.8, 0.06, 1.0, std(0x1d6b3c)); pcb.position.y = -0.32; esp.add(pcb);
const chip = box(0.5, 0.12, 0.42, std(0x111417, { metalness: 0.5 })); chip.position.set(-0.1, -0.23, 0); esp.add(chip);
const ant = box(0.5, 0.02, 0.12, std(0xd4a64a, { metalness: 0.7 })); ant.position.set(0.55, -0.27, -0.3); esp.add(ant);
const espLed = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 8), basic(0x58b6ff)); espLed.position.set(0.6, -0.22, 0.3); esp.add(espLed);
esp.position.set(-1.7, 0.45, 0);
addPart(esp, [0, 5, 0], 0.08);

const relayBoard = new THREE.Group();
relayBoard.add(box(2.9, 0.06, 1.1, std(0x184a2c)));
const relayLeds = [];
for (let i = 0; i < 10; i++) {
  const r = box(0.22, 0.3, 0.34, std(0x2f6fd0, { roughness: 0.5 }));
  const x = -1.1 + (i % 5) * 0.55, z = i < 5 ? -0.27 : 0.27;
  r.position.set(x, 0.18, z); relayBoard.add(r);
  const led = box(0.07, 0.03, 0.07, basic(0x3bd47a)); led.position.set(x, 0.345, z); relayBoard.add(led); relayLeds.push(led);
}
relayBoard.position.set(1.8, 0.05, 0);
addPart(relayBoard, [0, 4, 4], 0.16);

const STATION_Z = [-2.7, 0, 2.7];
const screens = [];
const stations = STATION_Z.map((z, i) => {
  const s = new THREE.Group();
  const stand = box(0.12, 0.6, 0.12, std(0x1b2228)); stand.position.y = 0.3;
  const frame = box(1.8, 1.05, 0.08, std(0x0d1114, { metalness: 0.3 })); frame.position.y = 1.15;
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(1.64, 0.92), basic(0x2a5a8f)); scr.position.set(0, 1.15, 0.045);
  s.add(stand, frame, scr); screens.push(scr);
  let console;
  if (i === 0) { console = box(1.0, 0.13, 0.62, std(0xeceff1)); console.position.set(0, 0.07, 0.75); }
  else if (i === 1) { console = box(0.55, 0.6, 0.55, std(0x15181b)); console.position.set(1.25, 0.3, 0.2); }
  else { console = box(0.42, 0.95, 0.85, std(0x1c2126)); console.position.set(1.25, 0.48, 0.1); const stripe = box(0.02, 0.8, 0.04, basic(ORANGE)); stripe.position.set(1.04, 0.5, 0.5); s.add(stripe); }
  s.add(console);
  s.position.set(5.6, 0, z); s.rotation.y = -0.35;
  addPart(s, [6, 0, 0], 0.24 + i * 0.06);
  return s;
});

const wireMat = basic(ORANGE);
const tube = (pts, r = 0.035) => { const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), 80, r, 8, false); geo.setDrawRange(0, 0); const m = new THREE.Mesh(geo, wireMat); wgm.add(m); return { m, total: geo.index.count, curve: geo.parameters.path }; };
const wires = [
  tube([[-0.6, 0.15, 0], [-0.1, 0.12, 0], [0.4, 0.1, 0]]),
  ...STATION_Z.map((z) => tube([[3.25, 0.08, z * 0.2], [4.2, 0.05, z * 0.7], [5.3, 0.05, z]])),
];
const wifiPath = new THREE.CatmullRomCurve3([new THREE.Vector3(-5.2, 1.6, 1.3), new THREE.Vector3(-3.6, 2.6, 0.8), new THREE.Vector3(-1.8, 1.0, 0)]);
const wifiLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints(wifiPath.getPoints(40)), new THREE.LineDashedMaterial({ color: 0x9cc4d8, dashSize: 0.12, gapSize: 0.1, transparent: true, opacity: 0 }));
wifiLine.computeLineDistances(); wgm.add(wifiLine);
const wgmPackets = Array.from({ length: 4 }, () => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 8), whiteMat); m.visible = false; wgm.add(m); return m; });
const apRings = Array.from({ length: 3 }, () => { const m = new THREE.Mesh(new THREE.RingGeometry(0.95, 1, 64), basic(0x9cc4d8, { transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(-1.7, 0.95, 0); wgm.add(m); return m; });

// --- Le Wi-Fi zone du mémoire ---
const MEM_X = 40;
const memo = new THREE.Group(); memo.position.x = MEM_X; studio.add(memo);
const zone = new THREE.Mesh(new THREE.CircleGeometry(12, 96), basic(0x123647, { transparent: true, opacity: 0.55 })); zone.rotation.x = -Math.PI / 2; zone.position.y = 0.01; memo.add(zone);
const zoneEdge = new THREE.Mesh(new THREE.RingGeometry(11.9, 12, 96), basic(ORANGE, { transparent: true, opacity: 0.6, side: THREE.DoubleSide })); zoneEdge.rotation.x = -Math.PI / 2; zoneEdge.position.y = 0.02; memo.add(zoneEdge);
const mastGroup = new THREE.Group(); memo.add(mastGroup);
const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 5.2, 16), std(0x6b7c86, { metalness: 0.6 })); mast.position.y = 2.6; mastGroup.add(mast);
const nano = box(0.3, 0.8, 0.18, std(0xf1f3f4)); nano.position.set(0, 5.0, 0.14); mastGroup.add(nano);
const mikro = box(1.9, 0.24, 0.7, std(0x1a2026, { metalness: 0.4 })); mikro.position.set(-1.8, 0.12, 0.9); memo.add(mikro);
for (let i = 0; i < 8; i++) { const l = box(0.06, 0.04, 0.02, basic(0x3bd47a)); l.position.set(-2.55 + i * 0.16, 0.16, 1.26); memo.add(l); }
const poe = box(0.42, 0.22, 0.3, std(0x2b3238)); poe.position.set(-0.6, 0.11, 0.9); memo.add(poe);
const memoCable = (() => { const c = new THREE.CatmullRomCurve3([new THREE.Vector3(-1.0, 0.12, 0.9), new THREE.Vector3(-0.4, 0.1, 0.9), new THREE.Vector3(0, 0.15, 0.2), new THREE.Vector3(0, 2.6, 0.1), new THREE.Vector3(0, 4.7, 0.12)]); const geo = new THREE.TubeGeometry(c, 100, 0.04, 8, false); geo.setDrawRange(0, 0); const m = new THREE.Mesh(geo, wireMat); memo.add(m); return { m, total: geo.index.count }; })();
const waves = Array.from({ length: 4 }, () => { const m = new THREE.Mesh(new THREE.RingGeometry(0.96, 1, 96), basic(0xffb08a, { transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.y = 4.9; memo.add(m); return m; });
const devices = Array.from({ length: 9 }, (_, i) => {
  const a = (-72 + i * 18) * DEG, r = 5.2 + (i % 3) * 1.7;
  const g = new THREE.Group(); g.position.set(Math.sin(a) * r, 0, Math.cos(a) * r); g.rotation.y = a + Math.PI;
  const scrMat = std(0x2e3d46, { emissive: ORANGE, emissiveIntensity: 0 });
  if (i % 2) { const b = box(0.36, 0.72, 0.05, std(0x161c22)); b.position.y = 0.9; const s = box(0.3, 0.62, 0.01, scrMat); s.position.set(0, 0.9, 0.03); g.add(b, s); }
  else { const base = box(0.8, 0.05, 0.55, std(0x9aa6ad, { metalness: 0.5 })); base.position.y = 0.6; const lid = box(0.8, 0.5, 0.03, scrMat); lid.position.set(0, 0.85, -0.27); lid.rotation.x = -0.25; g.add(base, lid); }
  const desk = box(0.9, 0.58, 0.6, std(0x1c2a32)); desk.position.y = 0.29; g.add(desk);
  memo.add(g);
  const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 4.9, 0.14), new THREE.Vector3(g.position.x, 1.0, g.position.z)]), new THREE.LineDashedMaterial({ color: ORANGE, dashSize: 0.18, gapSize: 0.14, transparent: true, opacity: 0 }));
  line.computeLineDistances(); memo.add(line);
  return { g, scrMat, line, at: 0.35 + i * 0.065 };
});

// Ce qui brille
glow(flightLine, packet, trail, core, shield, ...markers, ...cables.map((c) => c.mesh), ...cables.map((c) => c.pk));
branches.forEach((b) => glow(b.line, b.dot, b.ring));
glow(espLed, ...relayLeds, ...screens, ...wires.map((w) => w.m), ...wgmPackets, ...apRings, memoCable.m, ...waves);
devices.forEach((d) => glow(d.g, d.line));

/* =====================================================================
   3. ÉTIQUETTES
   ===================================================================== */
const labelsEl = document.getElementById('labels');
const labels = [];
function label(text, cls, where, pos, show, normal = null) {
  const el = document.createElement('div'); el.className = 'label ' + cls; el.textContent = text; labelsEl.append(el);
  const l = { el, where, pos, show, normal }; labels.push(l); return l;
}
const G = (p, r = 1.0006) => vec(p, r);
const state = { t: 0, alt: 1, name: 'intro', A: 0, R: 0, M: 0, B: 0, sat: '' };
const idx = {};
label('Cotonou', 'accent', 'globe', G(COTONOU), () => state.alt > 0.03 && state.t < idx.hop6, vec(COTONOU).normalize());
label('Bénin', 'dim', 'globe', G({ lat: 9.8, lon: 2.3 }), () => state.alt > 0.12 && state.alt < 1.4 && state.t < idx.flight, vec({ lat: 9.8, lon: 2.3 }).normalize());
label('Dijon', 'accent', 'globe', G(DIJON), () => state.t > idx.flight - 0.2 && state.t < idx.ecole - 0.5, vec(DIJON).normalize());
label('Autun', 'dim', 'globe', G(AUTUN), () => state.alt < 0.3 && state.t > idx.dijon - 0.3 && state.t < idx.hop7, vec(AUTUN).normalize());
label('Cité ministérielle', 'accent', 'globe', G(CITE, 1.0016), () => Math.abs(state.t - idx.hop4) < 0.55, vec(CITE).normalize());
const stageLbl = label('', '', 'globe', G(COTONOU), () => !!stageLbl.el.textContent && state.alt < 0.5, vec(COTONOU).normalize());
label('votre équipe, quelque part en France ?', 'accent', 'globe', G(TEAM), () => (state.t > idx.hop7 - 0.2 && state.t < idx.hop7 + 0.5) || state.t > idx.contact - 0.4, vec(TEAM).normalize());
CITIES.forEach((c, i) => label('?', 'accent q', 'globe', G(c), () => state.B >= branches[i].delay + 0.5 && (state.t < idx.hop7 + 0.5 || state.t > idx.contact - 0.4), vec(c).normalize()));
const satLabels = sats.map((s, i) => label('', 'sat', 'sat', s.g.position, () => !!satLabels[i].el.textContent));
const W = (x, y, z) => new THREE.Vector3(x, y, z);
label('App Flutter', '', 'studio', W(-5.4, 2.55, 1.4), () => state.A > 0.95 && state.name.startsWith('wgm'));
label('Boîtier ESP32', 'accent', 'studio', W(-1.7, 1.25, 0), () => state.A > 0.95 && state.name.startsWith('wgm'));
label('10 relais', '', 'studio', W(1.8, 0.9, 0), () => state.A > 0.95 && state.name.startsWith('wgm'));
['PlayStation', 'Xbox', 'PC de jeu'].forEach((n, i) => label(n, 'dim', 'studio', W(5.6, 2.05, STATION_Z[i]), () => state.A > 0.95 && state.name.startsWith('wgm')));
label('Temps écoulé : poste coupé', 'accent', 'studio', W(5.6, 2.5, STATION_Z[2]), () => state.R > 0.62 && state.name.startsWith('wgm'));
label('NanoStation M2', 'accent', 'studio', W(MEM_X, 5.7, 0.1), () => state.M > 0.2 && state.name === 'memoire');
label('MikroTik RB1100AHx4', '', 'studio', W(MEM_X - 1.8, 0.75, 0.9), () => state.M > 0.15 && state.name === 'memoire');
label('Portail captif', 'dim', 'studio', W(MEM_X + 4.5, 1.9, 6.5), () => state.M > 0.6 && state.name === 'memoire');

/* =====================================================================
   4. SCÉNARIO
   ===================================================================== */
const sceneEls = [...document.querySelectorAll('.scene')];
const names = sceneEls.map((s) => s.dataset.scene);
names.forEach((n, i) => { idx[n] = i; });
const says = sceneEls.map((s) => s.querySelector('.say'));
const STUDIO = new Set(['wgm1', 'wgm2', 'memoire']);
const STAGE = { hop1: 'Collège M. L. King', hop2: 'Pigier', hop3: 'T-Consulting', hop5: 'ADE Technologie' };

const KEY = {
  intro:       { lat: 16,   lon: -6,   alt: 2.5,    tilt: 0 },
  benin:       { lat: 8.6,  lon: 2.3,  alt: 0.95,   tilt: 0.1 },
  hop1:        { lat: 7.4,  lon: 2.4,  alt: 0.32,   tilt: 0.25 },
  hop2:        { lat: 6.9,  lon: 2.42, alt: 0.13,   tilt: 0.35 },
  hop3:        { lat: 6.65, lon: 2.43, alt: 0.055,  tilt: 0.55 },
  hop4:        { lat: 6.605, lon: 2.435, alt: 0.012, tilt: 1.2 },
  hop5:        { lat: 6.45, lon: 2.43, alt: 0.05,   tilt: 0.5 },
  flight:      { lat: 27,   lon: 3.7,  alt: 0.9,    tilt: 0.15 },
  dijon:       { lat: 47.2, lon: 4.9,  alt: 0.1,    tilt: 0.5 },
  hop6:        { lat: 47.0, lon: 4.8,  alt: 0.13,   tilt: 0.45 },
  hop7:        { lat: 46.2, lon: 2.6,  alt: 0.3,    tilt: 0.3 },
  ecole:       { lat: 22,   lon: 8,    alt: 2.2,    tilt: 0 },
  competences: { lat: 5,    lon: 25,   alt: 2.5,    tilt: 0 },
  contact:     { lat: 46.4, lon: 2.6,  alt: 0.34,   tilt: 0.3 },
};
const SKEY = {
  wgm1:    { pos: W(0.6, 4.6, 11.5), look: W(0.2, 0.8, 0) },
  wgm2:    { pos: W(3.4, 2.9, 7.4),  look: W(2.4, 0.8, 0.3) },
  memoire: { pos: W(MEM_X + 2.5, 7.6, 17.5), look: W(MEM_X, 2.3, 2) },
};

function scrollT() {
  const anchor = innerHeight * 0.5;
  const c = sceneEls.map((s) => { const r = s.getBoundingClientRect(); return r.top + r.height / 2; });
  if (anchor <= c[0]) return 0;
  for (let i = 0; i < c.length - 1; i++) if (anchor < c[i + 1]) return i + (anchor - c[i]) / (c[i + 1] - c[i]);
  return c.length - 1;
}

function globeView(t) {
  if (t > idx.hop5 && t < idx.dijon) {
    const F = smooth((t - idx.hop5) / (idx.dijon - idx.hop5));
    const p = toLatLon(FLIGHT[Math.round(F * (FLIGHT.length - 1))]);
    const a = KEY.hop5, b = KEY.dijon;
    return { lat: p.lat, lon: p.lon, alt: Math.exp(lerp(Math.log(a.alt), Math.log(b.alt), F)) + 0.85 * Math.sin(Math.PI * F), tilt: lerp(a.tilt, b.tilt, F) * (1 - Math.sin(Math.PI * F)), F };
  }
  const i = Math.floor(t), f = smooth(t - i);
  const a = KEY[names[i]], b = KEY[names[Math.min(i + 1, names.length - 1)]] || a;
  return { lat: lerp(a.lat, b.lat, f), lon: lerp(a.lon, b.lon, f), alt: Math.exp(lerp(Math.log(a.alt), Math.log(b.alt), f)), tilt: lerp(a.tilt, b.tilt, f), F: t >= idx.dijon ? 1 : 0 };
}

/* ---------- Boucle ---------- */
const fadeEl = document.getElementById('fade');
const bar = document.getElementById('progressBar');
let gcam = null, scam = null, lastWorld = '';
const t0 = performance.now();

// Post-traitement : rendu normal + lueur du calque BLOOM, ajoutée par-dessus
let fx = null;
try {
  const bloomComp = new EffectComposer(renderer); bloomComp.renderToScreen = false;
  const bloomRender = new RenderPass(world, cam);
  const bloomPass = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.5, 0.3, 0);
  bloomComp.addPass(bloomRender); bloomComp.addPass(bloomPass);
  const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
  const finalComp = new EffectComposer(renderer, rt);
  const finalRender = new RenderPass(world, cam);
  const mix = new ShaderPass(new THREE.ShaderMaterial({
    uniforms: { baseTexture: { value: null }, bloomTexture: { value: bloomComp.renderTarget2.texture } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform sampler2D baseTexture; uniform sampler2D bloomTexture; varying vec2 vUv; void main(){ vec4 b = texture2D(baseTexture, vUv); vec3 g = texture2D(bloomTexture, vUv).rgb; gl_FragColor = vec4(b.rgb + g, max(b.a, clamp(max(g.r, max(g.g, g.b)), 0.0, 1.0))); }',
  }), 'baseTexture');
  finalComp.addPass(finalRender); finalComp.addPass(mix); finalComp.addPass(new OutputPass());
  fx = { bloomComp, bloomRender, bloomPass, finalComp, finalRender };
} catch (e) { fx = null; }

function post(scene, camera, strength) {
  if (!fx) { renderer.render(scene, camera); return; }
  fx.bloomRender.scene = fx.finalRender.scene = scene;
  fx.bloomRender.camera = fx.finalRender.camera = camera;
  fx.bloomPass.strength = strength;
  camera.layers.set(BLOOM); fx.bloomComp.render();
  camera.layers.set(0); fx.finalComp.render();
}

// Souris : la caméra suit légèrement le regard ; défilement rapide : petit effet de vitesse
const mouse = { x: 0, y: 0, sx: 0, sy: 0 };
addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') { mouse.x = (e.clientX / innerWidth) * 2 - 1; mouse.y = (e.clientY / innerHeight) * 2 - 1; } }, { passive: true });
let lastScroll = scrollY, speed = 0;

function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  if (fx) { fx.finalComp.setPixelRatio(PR); fx.finalComp.setSize(w, h); fx.bloomComp.setPixelRatio(PR * 0.5); fx.bloomComp.setSize(w, h); }
  for (const c of [cam, cam2]) {
    c.aspect = w / h;
    if (w >= 860) c.setViewOffset(w, h, -w * 0.16, 0, w, h); else c.setViewOffset(w, h, 0, h * 0.18, w, h);
    c.updateProjectionMatrix();
  }
}
addEventListener('resize', resize); resize();

const v1 = new THREE.Vector3(), v2 = new THREE.Vector3();

function frame(now) {
  const t = clamp(scrollT(), 0, names.length - 1);
  const i = Math.floor(t), f = t - i;
  const A = names[i], B = names[Math.min(i + 1, names.length - 1)];
  state.t = t; state.name = names[Math.round(t)];
  if (!reduceMotion) {
    mouse.sx += (mouse.x - mouse.sx) * 0.05; mouse.sy += (mouse.y - mouse.sy) * 0.05;
    speed += (Math.min(60, Math.abs(scrollY - lastScroll)) - speed) * 0.08;
  }
  lastScroll = scrollY;
  const kick = Math.min(7, speed * 0.25);
  if (Math.abs(cam.fov - 38 - kick) > 0.01) { cam.fov = 38 + kick; cam.updateProjectionMatrix(); cam2.fov = 40 + kick; cam2.updateProjectionMatrix(); }

  // Quel monde montrer, et le fondu entre les deux
  let which, fade = 0;
  const aS = STUDIO.has(A), bS = STUDIO.has(B);
  if (aS === bS) which = aS ? 'studio' : 'globe';
  else if (f < 0.5) { which = aS ? 'studio' : 'globe'; fade = smooth(clamp(f * 2, 0, 1)); }
  else { which = bS ? 'studio' : 'globe'; fade = smooth(clamp((1 - f) * 2, 0, 1)); }
  fadeEl.style.opacity = fade.toFixed(3);
  const snap = which !== lastWorld; lastWorld = which;

  // Texte : chaque scène apparaît puis s'efface
  says.forEach((s, k) => {
    if (!s) return;
    const d = t - k, op = clamp(1.45 - Math.abs(d) * 2.1, 0, 1);
    s.style.opacity = op.toFixed(3);
    s.style.transform = `translateY(${(-d * 40).toFixed(1)}px)`;
    s.style.pointerEvents = op > 0.3 ? 'auto' : 'none';
    if (op > 0.45) s.classList.add('on'); else if (op < 0.05) s.classList.remove('on');
  });
  const docH = document.documentElement.scrollHeight - innerHeight;
  bar.style.width = (clamp(scrollY / Math.max(1, docH), 0, 1) * 100).toFixed(2) + '%';

  if (which === 'globe') renderGlobe(t, now, snap);
  else renderStudio(t, now, snap);
  placeLabels(which);
  requestAnimationFrame(frame);
}

function renderGlobe(t, now, snap) {
  // Dans un fondu vers le studio, la caméra tient sa dernière position du globe
  let tt = t;
  const i = Math.floor(t);
  if (STUDIO.has(names[i + 1]) && !STUDIO.has(names[i])) tt = i;
  if (STUDIO.has(names[i]) && !STUDIO.has(names[i + 1])) tt = i + 1;
  const target = globeView(tt);

  // Ouverture : la Terre arrive depuis l'espace en tournant
  if (!reduceMotion) {
    const k = easeOut(clamp((now - t0 - 150) / 3400, 0, 1));
    const w = clamp(1 - t * 1.5, 0, 1);
    target.alt *= lerp(1, lerp(5.5, 1, k), w);
    target.lon += lerp(0, lerp(-95, 0, k), w);
  }
  if (!gcam || snap || reduceMotion) gcam = { ...target };
  else {
    const kk = 0.12;
    gcam.lat += (target.lat - gcam.lat) * kk; gcam.lon += (target.lon - gcam.lon) * kk;
    gcam.alt = Math.exp(lerp(Math.log(gcam.alt), Math.log(target.alt), kk)); gcam.tilt += (target.tilt - gcam.tilt) * kk; gcam.F = target.F;
  }
  state.alt = gcam.alt;

  const altView = gcam.alt * (innerWidth < 860 ? 1.6 : 1);
  const look = vec(gcam), n = look.clone().normalize();
  const par = Math.min(5, altView * 2.2);
  cam.position.copy(vec({ lat: gcam.lat - (gcam.tilt * altView) / DEG + mouse.sy * par, lon: gcam.lon - mouse.sx * par }, 1 + altView));
  const upN = new THREE.Vector3(0, 1, 0).sub(n.clone().multiplyScalar(n.y)).normalize();
  cam.up.copy(upN.lengthSq() > 0.01 ? upN : new THREE.Vector3(0, 1, 0));
  cam.lookAt(look);

  atmo.material.uniforms.uOpacity.value = clamp((gcam.alt - 0.06) / 0.5, 0, 1);
  const dist = cam.position.length() - 1;
  markers.forEach((m) => m.scale.setScalar(Math.max(0.00004, dist * 0.011)));
  markers[0].visible = gcam.alt > 0.03;

  // Vol
  const F = gcam.F;
  flightLine.geometry.setDrawRange(0, Math.round(F * FLIGHT.length));
  const flying = t > idx.hop5 && t < idx.dijon;
  packet.visible = trail.visible = flying;
  if (flying) {
    const p = FLIGHT[Math.round(F * (FLIGHT.length - 1))];
    packet.position.copy(p); packet.scale.setScalar(dist * 0.009);
    trail.position.copy(p); trail.scale.setScalar(dist * (0.02 + 0.006 * Math.sin(now / 120)));
  }

  // Ramifications vers la France
  const Bp = clamp((t - (idx.hop7 - 0.75)) / 0.6, 0, 1);
  state.B = Bp;
  for (const b of branches) {
    const p = clamp((Bp - b.delay) / 0.5, 0, 1);
    b.line.geometry.setDrawRange(0, Math.round(p * b.n));
    b.dot.visible = b.ring.visible = p >= 1;
    if (p >= 1) { const pulse = reduceMotion ? 1 : 1 + 0.3 * Math.sin(now / 280 + b.delay * 40); b.ring.scale.setScalar(dist * 0.01 * pulse); b.dot.scale.setScalar(dist * 0.005); }
  }

  // Cité
  cite.visible = gcam.alt < 0.2;
  if (cite.visible) {
    const P = clamp((t - (idx.hop4 - 0.75)) / 0.65, 0, 1), N = clamp((t - (idx.hop4 - 0.08)) / 0.42, 0, 1);
    for (const fl of floors) { const s = clamp(P * 61 - fl.order, 0.0001, 1); fl.m.scale.y = fl.e.scale.y = s; fl.m.visible = fl.e.visible = s > 0.01; }
    for (const c of cables) {
      const p = clamp((N - c.delay) / 0.45, 0, 1);
      c.mesh.geometry.setDrawRange(0, Math.floor((p * c.total) / 6) * 6);
      c.pk.visible = p >= 1 && !reduceMotion;
      if (c.pk.visible) c.pk.position.copy(c.path.getPointAt((now / 1600 + c.phase) % 1));
    }
  }

  // Firewall
  const fw = 1 - Math.min(1, Math.abs(t - idx.hop5) * 1.6);
  if (fw > 0 && !reduceMotion) { const ph = (now / 1400) % 1; shield.scale.setScalar(0.004 + ph * 0.03); shield.material.opacity = fw * (1 - ph) * 0.9; }
  else shield.material.opacity = 0;

  // Satellites
  const satOn = t > idx.ecole - 0.6 && t < idx.competences + 0.6;
  const SAT_ECOLE = ['Proxmox VE', 'Zabbix', 'Docker et Nginx', 'Azure DevOps'];
  const SAT_COMP = ['Systèmes', 'Réseaux', 'Cloud et DevOps', 'Supervision et données', 'Langages', 'Langues'];
  sats.forEach((s, k) => {
    s.g.visible = satOn;
    const a = s.phase + (reduceMotion ? 0 : now * s.speed);
    s.g.position.set(Math.cos(a) * s.r, 0, Math.sin(a) * s.r).applyQuaternion(s.tilt);
    s.g.lookAt(0, 0, 0);
    const text = !satOn ? '' : state.name === 'ecole' ? (SAT_ECOLE[k] || '') : state.name === 'competences' ? SAT_COMP[k] : '';
    if (satLabels[k].el.textContent !== text) satLabels[k].el.textContent = text;
  });

  stageLbl.el.textContent = STAGE[state.name] || '';
  const cAlpha = clamp((gcam.alt - 0.32) / 0.6, 0, 1) * 0.92;
  cloudMat.opacity = cAlpha * 0.55; clouds.visible = cAlpha > 0.01 && !!cloudMat.map;
  if (!reduceMotion) clouds.rotation.y = now * 0.000006;
  post(world, cam, 0.22);
}

function renderStudio(t, now, snap) {
  // Position de caméra entre les plans du studio
  const i = Math.floor(t), f = smooth(t - i);
  let a = names[i], b = names[i + 1];
  if (!STUDIO.has(a)) a = b; if (!STUDIO.has(b)) b = a;
  const target = { pos: SKEY[a].pos.clone().lerp(SKEY[b].pos, a === b ? 0 : f), look: SKEY[a].look.clone().lerp(SKEY[b].look, a === b ? 0 : f) };
  if (innerWidth < 860) target.pos.sub(target.look).multiplyScalar(1.75).add(target.look);
  // léger mouvement de caméra pour donner de la vie
  if (!reduceMotion) { target.pos.x += Math.sin(now / 4000) * 0.25 + mouse.sx * 0.8; target.pos.y -= mouse.sy * 0.5; }
  if (!scam || snap || reduceMotion) scam = { pos: target.pos.clone(), look: target.look.clone() };
  else { scam.pos.lerp(target.pos, 0.1); scam.look.lerp(target.look, 0.1); }
  cam2.position.copy(scam.pos); cam2.lookAt(scam.look);

  // WGM : les pièces arrivent et s'assemblent, puis le système tourne
  const Aw = clamp((t - (idx.wgm1 - 0.6)) / 0.85, 0, 1); state.A = Aw;
  for (const p of parts) {
    const k = easeOut(clamp((Aw - p.delay) / 0.55, 0, 1));
    p.obj.position.copy(p.obj.userData.home).addScaledVector(p.from, 1 - k);
    p.obj.visible = k > 0.001;
  }
  const Wd = clamp((Aw - 0.55) / 0.45, 0, 1);
  for (const w of wires) w.m.geometry.setDrawRange(0, Math.floor((Wd * w.total) / 6) * 6);
  const R = clamp((t - idx.wgm1) / Math.max(0.0001, idx.wgm2 - idx.wgm1), 0, 1); state.R = R;
  wifiLine.material.opacity = Aw >= 1 ? 0.8 : 0;
  const live = Aw >= 1 && !reduceMotion;
  wgmPackets.forEach((m, k) => {
    m.visible = live;
    if (!live) return;
    const ph = (now / 1700 + k * 0.25) % 1;
    if (k < 2) m.position.copy(wifiPath.getPointAt(ph));
    else { const w = wires[1 + ((k - 2) % 2)]; m.position.copy(w.curve.getPointAt(ph)); }
  });
  apRings.forEach((r, k) => { const ph = ((now / 1600) + k / 3) % 1; r.scale.setScalar(0.4 + ph * 2.4); r.material.opacity = Aw >= 1 && !reduceMotion ? (1 - ph) * 0.6 : 0; });
  const cut = R > 0.55;
  relayLeds[2].material.color.set(cut ? 0xff3b2b : 0x3bd47a);
  screens[2].material.color.set(cut ? 0x0b1014 : 0x2a5a8f);
  espLed.material.color.set(live && Math.sin(now / 160) > 0 ? 0x58b6ff : 0x1c3a52);

  // Wi-Fi zone : le mât se dresse, les ondes partent, les appareils se connectent
  const M = clamp((t - (idx.memoire - 0.6)) / 1.1, 0, 1); state.M = M;
  const up = easeOut(clamp(M / 0.25, 0, 1));
  mastGroup.position.y = -5.6 * (1 - up); mastGroup.visible = up > 0.01;
  memoCable.m.geometry.setDrawRange(0, Math.floor((clamp((M - 0.15) / 0.2, 0, 1) * memoCable.total) / 6) * 6);
  waves.forEach((w, k) => { const ph = ((now / 2200) + k / 4) % 1; w.scale.setScalar(0.5 + ph * 11.5); w.material.opacity = M > 0.3 && !reduceMotion ? (1 - ph) * 0.55 : 0; });
  devices.forEach((d) => { const on = M > d.at; d.scrMat.emissiveIntensity = on ? 0.9 : 0; d.line.material.opacity = on ? 0.55 : 0; });

  post(studio, cam2, 0.14);
}

function placeLabels(which) {
  const w = innerWidth, h = innerHeight;
  const activeCam = which === 'globe' ? cam : cam2;
  for (const l of labels) {
    const inWorld = (l.where === 'studio') === (which === 'studio');
    let show = inWorld && l.show();
    if (show && l.normal) { v1.copy(cam.position).sub(l.pos); show = v1.dot(l.normal) > 0; }
    if (show && l.where === 'sat') {
      const cn = v1.copy(cam.position).normalize(), d = l.pos.dot(cn), perp = Math.sqrt(Math.max(0, l.pos.lengthSq() - d * d));
      show = !(d < 0 && perp < 1);
    }
    if (show) { v2.copy(l.pos).project(activeCam); show = v2.z < 1 && Math.abs(v2.x) < 1.1 && Math.abs(v2.y) < 1.1; }
    if (!show) { if (l.el.style.opacity !== '0') l.el.style.opacity = '0'; continue; }
    const x = (v2.x * 0.5 + 0.5) * w, y = (-v2.y * 0.5 + 0.5) * h + (l === stageLbl ? 30 : 0);
    if (l.where === 'sat' && w >= 860 && x < w * 0.5) { l.el.style.opacity = '0'; continue; }
    l.el.style.opacity = '1';
    l.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, calc(-100% - 10px))`;
  }
}

requestAnimationFrame(frame);
