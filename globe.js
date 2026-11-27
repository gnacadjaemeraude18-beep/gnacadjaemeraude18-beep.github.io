/* Globe 3D du parcours.
   La Terre est dessinée à partir des données Natural Earth (domaine public),
   la caméra suit le défilement : Cotonou, la cité ministérielle qui sort de terre
   et se câble, le vol vers Dijon, puis « votre équipe ? ». */
import * as THREE from 'three';
import { geoEquirectangular, geoPath, geoGraticule10 } from 'd3-geo';
import { feature, mesh } from 'topojson-client';

const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const DEG = Math.PI / 180;
const canvas = document.getElementById('globe');
const labelsEl = document.getElementById('labels');

/* ---------- Lieux ---------- */
const COTONOU = { lat: 6.37, lon: 2.43 };
const CITE = { lat: 6.62, lon: 2.42 };      // la maquette est posée un peu dans les terres, pour rester lisible
const DIJON = { lat: 47.32, lon: 5.04 };
const AUTUN = { lat: 46.95, lon: 4.3 };
const TEAM = { lat: 47.9, lon: 0.6 };      // étiquette « votre équipe » posée sur la France
// Les ramifications : l'équipe recherchée peut se trouver partout en France
const CITIES = [
  { lat: 48.86, lon: 2.35 },  // Paris
  { lat: 45.76, lon: 4.84 },  // Lyon
  { lat: 50.63, lon: 3.06 },  // Lille
  { lat: 48.57, lon: 7.75 },  // Strasbourg
  { lat: 47.22, lon: -1.55 }, // Nantes
  { lat: 44.84, lon: -0.58 }, // Bordeaux
  { lat: 43.6, lon: 1.44 },   // Toulouse
  { lat: 43.3, lon: 5.37 },   // Marseille
  { lat: 48.11, lon: -1.68 }, // Rennes
];

const vec = (p, r = 1) => {
  const la = p.lat * DEG, lo = p.lon * DEG;
  return new THREE.Vector3(r * Math.cos(la) * Math.cos(lo), r * Math.sin(la), -r * Math.cos(la) * Math.sin(lo));
};
const toLatLon = (v) => {
  const n = v.clone().normalize();
  return { lat: Math.asin(n.y) / DEG, lon: Math.atan2(-n.z, n.x) / DEG };
};
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);

/* ---------- Rendu ---------- */
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
} catch (e) {
  document.body.classList.add('no-3d');
  throw e;
}
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(38, 1, 0.0002, 50);
scene.add(camera);

scene.add(new THREE.HemisphereLight(0xffffff, 0x6f8a96, 1.25));
const sun = new THREE.DirectionalLight(0xffffff, 1.4);
sun.position.set(-1.2, 1.4, 1.6);
camera.add(sun);

/* ---------- Terre ---------- */
const SEA = '#21455A', LAND = '#E9EDE5', HIGHLIGHT = '#F7DCCB', INK = 'rgba(19,35,46,';
const earthMat = new THREE.MeshStandardMaterial({ color: SEA, roughness: 1, metalness: 0 });
const earth = new THREE.Mesh(new THREE.SphereGeometry(1, 192, 96), earthMat);
scene.add(earth);

// Halo d'atmosphère (s'efface quand la caméra descend près du sol)
const atmo = new THREE.Mesh(
  new THREE.SphereGeometry(1.07, 96, 48),
  new THREE.ShaderMaterial({
    side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uOpacity: { value: 1 } },
    vertexShader: 'varying vec3 vN; void main(){ vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform float uOpacity; varying vec3 vN; void main(){ float i = pow(clamp(0.66 - dot(vN, vec3(0.0, 0.0, 1.0)), 0.0, 1.0), 2.6); gl_FragColor = vec4(0.58, 0.80, 0.92, 1.0) * i * 1.5 * uOpacity; }',
  }),
);
scene.add(atmo);

async function paintEarth() {
  const topo = await fetch('https://cdn.jsdelivr.net/npm/world-atlas@2/countries-50m.json').then((r) => r.json());
  const countries = feature(topo, topo.objects.countries);
  const land = feature(topo, topo.objects.land);
  const borders = mesh(topo, topo.objects.countries, (a, b) => a !== b);
  const benin = countries.features.find((f) => f.id === '204');
  const france = countries.features.find((f) => f.id === '250');

  const max = renderer.capabilities.maxTextureSize;
  const W = innerWidth < 860 ? 4096 : Math.min(6144, max);
  const c = document.createElement('canvas');
  c.width = W; c.height = W / 2;
  const g = c.getContext('2d');
  const proj = geoEquirectangular().scale(W / (2 * Math.PI)).translate([W / 2, W / 4]).precision(0.1);
  const path = geoPath(proj, g);

  g.fillStyle = SEA; g.fillRect(0, 0, W, W / 2);
  g.beginPath(); path(geoGraticule10()); g.strokeStyle = 'rgba(255,255,255,0.08)'; g.lineWidth = 1; g.stroke();
  g.beginPath(); path(land); g.fillStyle = LAND; g.fill();
  for (const f of [benin, france]) { if (!f) continue; g.beginPath(); path(f); g.fillStyle = HIGHLIGHT; g.fill(); }
  g.beginPath(); path(borders); g.strokeStyle = INK + '0.28)'; g.lineWidth = 1; g.stroke();
  g.beginPath(); path(land); g.strokeStyle = INK + '0.5)'; g.lineWidth = 1.2; g.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  earthMat.map = tex; earthMat.color.set(0xffffff); earthMat.needsUpdate = true;

  // Contours en vecteurs pour rester nets en zoom (Afrique de l'Ouest et Europe)
  const lines = [];
  const pushRings = (geom, r) => {
    const rings = geom.type === 'MultiLineString' ? geom.coordinates
      : geom.type === 'Polygon' ? geom.coordinates
      : geom.type === 'MultiPolygon' ? geom.coordinates.flat() : [];
    for (const ring of rings) {
      for (let i = 1; i < ring.length; i++) {
        const [lo1, la1] = ring[i - 1], [lo2, la2] = ring[i];
        if (lo1 < -30 || lo1 > 35 || la1 < -10 || la1 > 62) continue;
        if (Math.abs(lo2 - lo1) > 90) continue;
        lines.push(vec({ lat: la1, lon: lo1 }, r), vec({ lat: la2, lon: lo2 }, r));
      }
    }
  };
  pushRings(mesh(topo, topo.objects.land), 1.00012);
  const coast = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(lines),
    new THREE.LineBasicMaterial({ color: 0x13232e, transparent: true, opacity: 0.55 }));
  scene.add(coast);
  const hl = [];
  const tmp = lines; lines.length = 0;
  for (const f of [benin, france]) if (f) pushRings(f.geometry, 1.00016);
  hl.push(...tmp);
  scene.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(hl), new THREE.LineBasicMaterial({ color: 0xd9531e })));
}
paintEarth().catch(() => { /* sans données : globe uni, le parcours reste lisible */ });

/* ---------- Marqueurs ---------- */
const orange = new THREE.MeshBasicMaterial({ color: 0xd9531e });
const dotGeo = new THREE.SphereGeometry(1, 16, 12);
const markers = [COTONOU, DIJON].map((p) => {
  const m = new THREE.Mesh(dotGeo, orange);
  m.position.copy(vec(p, 1.0003));
  scene.add(m);
  return m;
});

/* ---------- Arcs : Cotonou → Dijon, puis Dijon → votre équipe ---------- */
function arcPoints(a, b, n, h) {
  const va = vec(a), vb = vec(b), pts = [];
  const q = new THREE.Quaternion(), qa = new THREE.Quaternion();
  const axis = va.clone().cross(vb).normalize();
  const ang = va.angleTo(vb);
  for (let i = 0; i <= n; i++) {
    const s = i / n;
    qa.setFromAxisAngle(axis, ang * s);
    pts.push(va.clone().applyQuaternion(qa).multiplyScalar(1 + h * Math.sin(Math.PI * s)));
  }
  return pts;
}
const FLIGHT = arcPoints(COTONOU, DIJON, 240, 0.07);
const flightLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints(FLIGHT), new THREE.LineBasicMaterial({ color: 0xd9531e }));
flightLine.geometry.setDrawRange(0, 0);
scene.add(flightLine);
const ghost = new THREE.Line(new THREE.BufferGeometry().setFromPoints(FLIGHT),
  new THREE.LineDashedMaterial({ color: 0xd9531e, dashSize: 0.01, gapSize: 0.012, transparent: true, opacity: 0.35 }));
ghost.computeLineDistances();
scene.add(ghost);
const branchMat = new THREE.LineBasicMaterial({ color: 0xd9531e, transparent: true, opacity: 0.95 });
const branches = CITIES.map((c, i) => {
  const pts = arcPoints(DIJON, c, 60, 0.012);
  const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), branchMat);
  line.geometry.setDrawRange(0, 0);
  scene.add(line);
  const dot = new THREE.Mesh(dotGeo, new THREE.MeshBasicMaterial({ color: 0xffffff }));
  const ring = new THREE.Mesh(dotGeo, orange);
  dot.position.copy(vec(c, 1.0004)); ring.position.copy(dot.position);
  dot.visible = ring.visible = false;
  scene.add(ring, dot);
  return { line, n: pts.length, dot, ring, delay: i * 0.05 };
});
const packet = new THREE.Mesh(dotGeo, new THREE.MeshBasicMaterial({ color: 0xffffff }));
scene.add(packet);

/* ---------- La cité ministérielle : 10 bâtiments de 6 niveaux, puis le réseau ---------- */
const cite = new THREE.Group();
{
  const up = vec(CITE).normalize();
  const east = new THREE.Vector3(0, 1, 0).cross(up).normalize();
  const south = east.clone().cross(up).normalize();
  cite.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(east, up, south));
  cite.position.copy(vec(CITE, 1.00002));
}
scene.add(cite);

const L = 0.0016, D = 0.00034, H = 0.00019, FLOORS = 6;
const floorGeo = new THREE.BoxGeometry(L, H * 0.78, D); floorGeo.translate(0, H * 0.39, 0);
const edgeGeo = new THREE.EdgesGeometry(floorGeo);
const floorMat = new THREE.MeshStandardMaterial({ color: 0xf1f2ec, roughness: 0.85 });
const edgeMat = new THREE.LineBasicMaterial({ color: 0x13232e, transparent: true, opacity: 0.7 });
const slabGeo = new THREE.BoxGeometry(0.0108, 0.00002, 0.0032);
const ground = new THREE.Mesh(slabGeo, new THREE.MeshStandardMaterial({ color: 0xd8ddd4, roughness: 1 }));
cite.add(ground);

const floors = [];   // { mesh, edges, order }
const buildingPos = [];
for (let row = 0; row < 2; row++) {
  for (let i = 0; i < 5; i++) {
    const x = (i - 2) * 0.0019, z = row === 0 ? -0.00075 : 0.00075;
    buildingPos.push([x, z]);
    for (let f = 0; f < FLOORS; f++) {
      const m = new THREE.Mesh(floorGeo, floorMat);
      const e = new THREE.LineSegments(edgeGeo, edgeMat);
      m.position.set(x, f * H, z); e.position.copy(m.position);
      m.scale.y = e.scale.y = 0.0001;
      cite.add(m, e);
      floors.push({ m, e, order: f * 10 + row * 5 + i });
    }
  }
}

// Local technique au centre, câbles vers chaque bâtiment puis colonne montante
const core = new THREE.Mesh(new THREE.BoxGeometry(0.00034, 0.00026, 0.00034), orange);
core.position.set(0, 0.00013, 0);
cite.add(core);
const cableMat = new THREE.MeshBasicMaterial({ color: 0xd9531e });
const cables = buildingPos.map(([x, z], i) => {
  const yG = 0.00004, top = FLOORS * H;
  const zEdge = z + (z < 0 ? D / 2 : -D / 2);
  const pathC = new THREE.CurvePath();
  pathC.add(new THREE.LineCurve3(new THREE.Vector3(0, yG, 0), new THREE.Vector3(x, yG, 0)));
  pathC.add(new THREE.LineCurve3(new THREE.Vector3(x, yG, 0), new THREE.Vector3(x, yG, zEdge)));
  pathC.add(new THREE.LineCurve3(new THREE.Vector3(x, yG, zEdge), new THREE.Vector3(x, top, zEdge)));
  const geo = new THREE.TubeGeometry(pathC, 90, 0.000028, 6, false);
  const mesh = new THREE.Mesh(geo, cableMat);
  geo.setDrawRange(0, 0);
  cite.add(mesh);
  const pk = new THREE.Mesh(new THREE.SphereGeometry(0.00006, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  pk.visible = false;
  cite.add(pk);
  return { mesh, total: geo.index.count, path: pathC, pk, delay: i * 0.06, phase: Math.random() };
});

// Onde du firewall (saut 5) : un anneau qui s'étend autour de Cotonou
const shield = new THREE.Mesh(new THREE.RingGeometry(0.92, 1, 64),
  new THREE.MeshBasicMaterial({ color: 0xd9531e, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }));
{
  const up = vec(COTONOU).normalize();
  shield.position.copy(vec(COTONOU, 1.0004));
  shield.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), up);
}
scene.add(shield);

/* ---------- Étiquettes HTML ---------- */
function makeLabel(text, p, cls = '', r = 1.0006) {
  const el = document.createElement('div');
  el.className = 'label ' + cls;
  el.textContent = text;
  labelsEl.append(el);
  return { el, pos: vec(p, r), normal: vec(p).normalize(), show: true };
}
const LBL = {
  cotonou: makeLabel('Cotonou', COTONOU, 'accent'),
  benin: makeLabel('Bénin', { lat: 9.8, lon: 2.3 }, 'dim'),
  france: makeLabel('France', { lat: 46.4, lon: 1.6 }, 'dim'),
  dijon: makeLabel('Dijon', DIJON, 'accent'),
  autun: makeLabel('Autun', AUTUN, 'dim'),
  cite: makeLabel('Cité ministérielle', CITE, 'accent', 1.0016),
  stage: makeLabel('', COTONOU, ''),
  team: makeLabel('votre équipe, quelque part en France ?', TEAM, 'accent'),
  ...Object.fromEntries(CITIES.map((c, i) => [`q${i}`, makeLabel('?', c, 'accent q')])),
};

/* ---------- Scénario ---------- */
const sceneEls = [...document.querySelectorAll('.scene')];
const names = sceneEls.map((s) => s.dataset.scene);
const KEY = {
  intro:  { lat: 18,   lon: -4,   alt: 2.5,   tilt: 0 },
  benin:  { lat: 8.6,  lon: 2.3,  alt: 0.95,  tilt: 0.1 },
  hop1:   { lat: 7.4,  lon: 2.4,  alt: 0.32,  tilt: 0.25 },
  hop2:   { lat: 6.9,  lon: 2.42, alt: 0.13,  tilt: 0.35 },
  hop3:   { lat: 6.65, lon: 2.43, alt: 0.055, tilt: 0.55 },
  hop4:   { lat: 6.63, lon: 2.42, alt: 0.0105, tilt: 1.25 },
  hop5:   { lat: 6.45, lon: 2.43, alt: 0.05,  tilt: 0.5 },
  flight: { lat: 27,   lon: 3.7,  alt: 0.9,   tilt: 0.15 },
  dijon:  { lat: 47.2, lon: 4.9,  alt: 0.1,   tilt: 0.5 },
  hop6:   { lat: 47.0, lon: 4.8,  alt: 0.13,  tilt: 0.45 },
  hop7:   { lat: 46.2, lon: 2.6,  alt: 0.3,   tilt: 0.3 },
  end:    { lat: 28,   lon: 6,    alt: 2.6,   tilt: 0 },
};
const HUD_NAME = { intro: 'départ', benin: 'Bénin', hop1: '1 sur 7', hop2: '2 sur 7', hop3: '3 sur 7', hop4: '4 sur 7', hop5: '5 sur 7', flight: 'vol', dijon: 'Dijon', hop6: '6 sur 7, en cours', hop7: '7 sur 7', end: 'arrivée' };
const STAGE = { hop1: 'Collège M. L. King', hop2: 'Pigier', hop3: 'T-Consulting', hop5: 'ADE Technologie' };
const iOf = (n) => names.indexOf(n);
const I_HOP4 = iOf('hop4'), I_HOP5 = iOf('hop5'), I_DIJON = iOf('dijon'), I_HOP6 = iOf('hop6'), I_HOP7 = iOf('hop7');

function scrollT() {
  const anchor = innerHeight * 0.5;
  const c = sceneEls.map((s) => { const r = s.getBoundingClientRect(); return r.top + r.height / 2; });
  if (anchor <= c[0]) return 0;
  for (let i = 0; i < c.length - 1; i++) if (anchor < c[i + 1]) return i + (anchor - c[i]) / (c[i + 1] - c[i]);
  return c.length - 1;
}

function viewAt(t) {
  // Vol Cotonou → Dijon : la caméra suit le paquet le long de l'arc
  if (t > I_HOP5 && t < I_DIJON) {
    const F = smooth((t - I_HOP5) / (I_DIJON - I_HOP5));
    const p = toLatLon(FLIGHT[Math.round(F * (FLIGHT.length - 1))]);
    const a = KEY.hop5, b = KEY.dijon;
    return {
      lat: p.lat, lon: p.lon,
      alt: Math.exp(lerp(Math.log(a.alt), Math.log(b.alt), F)) + 0.85 * Math.sin(Math.PI * F),
      tilt: lerp(a.tilt, b.tilt, F) * (1 - Math.sin(Math.PI * F)), F,
    };
  }
  const i = Math.floor(t), f = smooth(t - i);
  const a = KEY[names[i]], b = KEY[names[Math.min(i + 1, names.length - 1)]];
  return {
    lat: lerp(a.lat, b.lat, f), lon: lerp(a.lon, b.lon, f),
    alt: Math.exp(lerp(Math.log(a.alt), Math.log(b.alt), f)),
    tilt: lerp(a.tilt, b.tilt, f), F: t >= I_DIJON ? 1 : 0,
  };
}

/* ---------- Boucle ---------- */
const hud = { hop: document.getElementById('hudHop'), pos: document.getElementById('hudPos'), alt: document.getElementById('hudAlt') };
const fmtKm = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });
const deg = (v, p, n) => `${Math.abs(v).toFixed(2).replace('.', ',')}° ${v >= 0 ? p : n}`;
const after = document.querySelector('.after');
let cam = null, lastHud = '';

function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  if (w >= 860) camera.setViewOffset(w, h, -w * 0.17, 0, w, h);
  else camera.setViewOffset(w, h, 0, h * 0.16, w, h);
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

const v1 = new THREE.Vector3(), v2 = new THREE.Vector3();
function frame(now) {
  const t = clamp(scrollT(), 0, names.length - 1);
  const target = viewAt(t);
  if (!cam || reduceMotion) cam = { ...target };
  else {
    const k = 0.12;
    cam.lat += (target.lat - cam.lat) * k; cam.lon += (target.lon - cam.lon) * k;
    cam.alt = Math.exp(lerp(Math.log(cam.alt), Math.log(target.alt), k));
    cam.tilt += (target.tilt - cam.tilt) * k; cam.F = target.F;
  }

  // Caméra : au-dessus du point visé, reculée vers le sud selon l'inclinaison
  const look = vec(cam);
  const altView = cam.alt * (innerWidth < 860 ? 1.6 : 1);   // écran étroit : on recule un peu
  const back = (cam.tilt * altView) / DEG;
  const pos = vec({ lat: cam.lat - back, lon: cam.lon }, 1 + altView);
  const upN = new THREE.Vector3(0, 1, 0).sub(look.clone().normalize().multiplyScalar(look.clone().normalize().y)).normalize();
  camera.position.copy(pos);
  camera.up.copy(upN.lengthSq() > 0.01 ? upN : new THREE.Vector3(0, 1, 0));
  camera.lookAt(look);

  if (!reduceMotion && t < 1.2) earth.rotation.y = 0; // la Terre reste fixe, c'est la caméra qui voyage
  atmo.material.uniforms.uOpacity.value = clamp((cam.alt - 0.06) / 0.5, 0, 1);

  const dist = camera.position.length() - 1;
  markers.forEach((m) => m.scale.setScalar(Math.max(0.00004, dist * 0.012)));
  markers[0].visible = cam.alt > 0.03;   // en vue rapprochée, la cité remplace le point de Cotonou

  // Vol et paquet
  const F = cam.F;
  flightLine.geometry.setDrawRange(0, Math.round(F * FLIGHT.length));
  ghost.material.opacity = t > I_HOP5 - 0.5 && F < 1 ? 0.35 : 0.12;
  const flying = t > I_HOP5 && t < I_DIJON;
  packet.visible = flying;
  if (flying) { packet.position.copy(FLIGHT[Math.round(F * (FLIGHT.length - 1))]); packet.scale.setScalar(dist * 0.01); }
  // Ramifications depuis Dijon vers toute la France, chacune finit sur un point « ? »
  const B = clamp((t - (I_HOP7 - 0.75)) / 0.6, 0, 1);
  for (const b of branches) {
    const p = clamp((B - b.delay) / 0.5, 0, 1);
    b.line.geometry.setDrawRange(0, Math.round(p * b.n));
    b.dot.visible = b.ring.visible = p >= 1;
    if (p >= 1) {
      const pulse = reduceMotion ? 1 : 1 + 0.25 * Math.sin(now / 300 + b.delay * 40);
      b.ring.scale.setScalar(dist * 0.009 * pulse);
      b.dot.scale.setScalar(dist * 0.0045);
    }
  }

  // La cité sort de terre, puis le réseau se déploie
  const nearCite = cam.alt < 0.2;
  cite.visible = nearCite;
  if (nearCite) {
    const P = clamp((t - (I_HOP4 - 0.75)) / 0.65, 0, 1);
    const N = clamp((t - (I_HOP4 - 0.08)) / 0.42, 0, 1);
    for (const fl of floors) {
      const s = clamp(P * 61 - fl.order, 0.0001, 1);
      fl.m.scale.y = fl.e.scale.y = s;
      fl.m.visible = fl.e.visible = s > 0.01;
    }
    for (const c of cables) {
      const p = clamp((N - c.delay) / 0.45, 0, 1);
      c.mesh.geometry.setDrawRange(0, Math.floor(p * c.total / 6) * 6);
      c.pk.visible = p >= 1 && !reduceMotion;
      if (c.pk.visible) c.pk.position.copy(c.path.getPointAt(((now / 1600) + c.phase) % 1));
    }
  }

  // Onde du firewall au saut 5
  const fw = 1 - Math.min(1, Math.abs(t - I_HOP5) * 1.6);
  if (fw > 0 && !reduceMotion) {
    const ph = (now / 1400) % 1;
    shield.scale.setScalar(0.004 + ph * 0.03);
    shield.material.opacity = fw * (1 - ph) * 0.9;
  } else shield.material.opacity = 0;

  // Étiquettes
  const name = names[Math.round(t)];
  LBL.stage.el.textContent = STAGE[name] || '';
  const vis = {
    cotonou: cam.alt > 0.03 && t < I_HOP6 + 0.6,
    benin: cam.alt > 0.12 && cam.alt < 1.4 && t < I_HOP5 + 0.5,
    france: cam.alt > 0.12 && t > I_HOP5 && t < I_HOP7 - 0.4,
    dijon: t > I_HOP5 + 0.4,
    autun: cam.alt < 0.3 && t > I_HOP6 - 0.3 && t < I_HOP7 + 0.3,
    cite: t > I_HOP4 - 0.35 && t < I_HOP4 + 0.6,
    stage: !!STAGE[name] && cam.alt < 0.5,
    team: t > I_HOP7 - 0.2,
  };
  CITIES.forEach((c, i) => { vis[`q${i}`] = B >= branches[i].delay + 0.5; });
  const reading = document.body.classList.contains('reading');
  const w = innerWidth, h = innerHeight;
  for (const [k, l] of Object.entries(LBL)) {
    v1.copy(camera.position).sub(l.pos);
    const facing = v1.dot(l.normal) > 0;
    if (!vis[k] || !facing || reading) { l.el.style.opacity = '0'; continue; }
    v2.copy(l.pos).project(camera);
    if (v2.z > 1) { l.el.style.opacity = '0'; continue; }
    const x = (v2.x * 0.5 + 0.5) * w, y = (-v2.y * 0.5 + 0.5) * h + (k === 'stage' ? 30 : 0);
    l.el.style.opacity = '1';
    l.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, calc(-100% - 10px))`;
  }

  // Tableau de bord
  const label = `${HUD_NAME[name] || ''}|${cam.lat.toFixed(2)}|${cam.lon.toFixed(2)}|${Math.round(cam.alt * 6371)}`;
  if (label !== lastHud) {
    lastHud = label;
    hud.hop.textContent = HUD_NAME[name] || '';
    hud.pos.textContent = `${deg(cam.lat, 'N', 'S')}, ${deg(cam.lon, 'E', 'O')}`;
    hud.alt.textContent = `${fmtKm.format(cam.alt * 6371)} km`;
  }

  // Passage à la lecture : la suite du site recouvre le globe
  document.body.classList.toggle('reading', after.getBoundingClientRect().top < innerHeight * 0.55);

  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
