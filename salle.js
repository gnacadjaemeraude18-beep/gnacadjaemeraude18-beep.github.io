/* Salle serveur en 3D (Three.js).
   Une allée froide entre deux rangées de baies. Six baies présentent le parcours,
   l'écran de supervision au fond de l'allée présente le contact.
   Le contenu affiché vient du dossier (dossier.html), ouvert dans un panneau. */
import * as THREE from 'three';

const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (id) => document.getElementById(id);

/* ---------- Plan de la salle ---------- */
const RACK_W = 0.6, RACK_H = 2.0, RACK_D = 1.0;
const AISLE_HALF = 1.05;                 // les façades des baies sont à x = ±1.05
const ROW_START = 8.45, ROW_STEP = 0.65, ROW_COUNT = 26;
const rackZ = (k) => ROW_START - k * ROW_STEP;
const EYE = 1.62;

/* Les baies qui présentent le dossier. side -1 : rangée de gauche, +1 : rangée de droite. */
const STATIONS = [
  { id: 'profil',      code: 'Baie A04', title: 'Profil',                 side: -1, k: 4,  only: 'profil',      hash: 'profil' },
  { id: 'formation',   code: 'Baie B07', title: 'Formation et certifications', side: 1, k: 7, only: 'formation', hash: 'formation' },
  { id: 'parcours',    code: 'Baie A10', title: 'Parcours professionnel', side: -1, k: 10, only: 'parcours',    hash: 'parcours' },
  { id: 'competences', code: 'Baie B13', title: 'Compétences',            side: 1,  k: 13, only: 'competences', hash: 'competences' },
  { id: 'projets',     code: 'Baie A16', title: 'Projet WGM',             side: -1, k: 16, only: 'projets',     hash: 'wgm' },
  { id: 'ecole',       code: 'Baie B19', title: 'Projets d’école DIIAGE',        side: 1,  k: 19, only: 'projets',     hash: 'ecole' },
  { id: 'contact',     code: 'Supervision', title: 'Contact',             noc: true,          only: 'contact',     hash: 'contact' },
];
const NOC_Z = -9.9;

/* ---------- Rendu ---------- */
const canvas = $('room');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
} catch (e) {
  $('enter').textContent = 'La 3D n’est pas disponible sur cet appareil';
  $('introNote').innerHTML = 'Vous pouvez <a href="dossier.html">lire la version document</a>.';
  throw e;
}
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0E1217');
scene.fog = new THREE.Fog('#0E1217', 7, 24);

const camera = new THREE.PerspectiveCamera(68, 1, 0.05, 60);
camera.rotation.order = 'YXZ';

/* ---------- Textures dessinées ---------- */
function canvasTexture(w, h, draw, repeat) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  return t;
}
function rng(seed) { return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646; }

// Façade de baie : serveurs 1U, 2U et 4U, baies de disques, voyants éteints
function rackFront(seed) {
  return canvasTexture(300, 1000, (g, w, h) => {
    const r = rng(seed);
    g.fillStyle = '#15191E'; g.fillRect(0, 0, w, h);
    const u = (h - 60) / 42, x0 = 22, x1 = w - 22;
    g.fillStyle = '#0B0E11'; g.fillRect(x0 - 6, 30, x1 - x0 + 12, h - 60);
    let slot = 0;
    while (slot < 42) {
      const size = r() < 0.15 ? 0 : r() < 0.55 ? 1 : r() < 0.8 ? 2 : 4;
      if (size === 0) { slot += 1; continue; }        // emplacement vide
      if (slot + size > 42) break;
      const y = 30 + slot * u + 1, hh = size * u - 2;
      const shade = 50 + Math.floor(r() * 30);
      g.fillStyle = `rgb(${shade},${shade + 4},${shade + 10})`;
      g.fillRect(x0, y, x1 - x0, hh);
      g.fillStyle = 'rgba(255,255,255,0.06)'; g.fillRect(x0, y, x1 - x0, 1.5);
      // baies de disques
      const bays = size === 1 ? 8 : size === 2 ? 12 : 6;
      const bw = (x1 - x0 - 70) / bays;
      for (let b = 0; b < bays; b++) {
        g.fillStyle = 'rgba(0,0,0,0.45)';
        g.fillRect(x0 + 50 + b * bw + 1, y + 3, bw - 3, hh - 6);
      }
      // poignées
      g.fillStyle = 'rgba(0,0,0,0.5)';
      g.fillRect(x0 + 6, y + 3, 6, hh - 6); g.fillRect(x1 - 12, y + 3, 6, hh - 6);
      slot += size;
    }
    // montants perforés
    g.fillStyle = '#2A3038';
    for (let y = 34; y < h - 34; y += 8) { g.fillRect(8, y, 5, 3); g.fillRect(w - 13, y, 5, 3); }
  });
}
const FRONTS = [rackFront(7), rackFront(19), rackFront(41), rackFront(83)];

// Dalle de faux plancher, perforée ou pleine
function floorTile(perforated) {
  return canvasTexture(256, 256, (g, w, h) => {
    g.fillStyle = perforated ? '#9AA3AD' : '#B9C0C8'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#6E7782'; g.lineWidth = 4; g.strokeRect(2, 2, w - 4, h - 4);
    if (perforated) {
      g.fillStyle = '#4D555F';
      for (let y = 22; y < h - 16; y += 14) for (let x = 22; x < w - 16; x += 14) { g.beginPath(); g.arc(x, y, 3.6, 0, Math.PI * 2); g.fill(); }
    } else {
      g.fillStyle = 'rgba(0,0,0,0.04)';
      for (let i = 0; i < 400; i++) g.fillRect(Math.random() * w, Math.random() * h, 2, 2);
    }
  }, null);
}

// Plaque d'étiquette au-dessus d'une baie
function plate(code, title) {
  return canvasTexture(640, 240, (g, w, h) => {
    g.fillStyle = '#F4F6F8'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#1F5FAD'; g.fillRect(0, 0, 14, h);
    g.fillStyle = '#5B6878'; g.font = '500 38px "Public Sans", sans-serif'; g.fillText(code, 44, 74);
    g.fillStyle = '#14202E';
    let size = 72;
    g.font = `800 ${size}px "Public Sans", sans-serif`;
    while (g.measureText(title).width > w - 70 && size > 36) { size -= 4; g.font = `800 ${size}px "Public Sans", sans-serif`; }
    g.fillText(title, 44, 170);
  });
}

/* ---------- Construction de la salle ---------- */
const clickables = [];
let floorMesh;

function buildRoom() {
  const metal = new THREE.MeshStandardMaterial({ color: '#1C2128', roughness: 0.55, metalness: 0.6 });
  const metalDark = new THREE.MeshStandardMaterial({ color: '#101317', roughness: 0.7, metalness: 0.4 });
  const wallMat = new THREE.MeshStandardMaterial({ color: '#2B323B', roughness: 0.95 });

  // Sol : dalles pleines partout, perforées dans l'allée froide
  const floorTex = floorTile(false);
  floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping; floorTex.repeat.set(12 / 0.6, 25 / 0.6);
  floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(12, 25), new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.8, metalness: 0.1 }));
  floorMesh.rotation.x = -Math.PI / 2; floorMesh.position.set(0, 0, 1.5);
  scene.add(floorMesh);

  const perfTex = floorTile(true);
  perfTex.wrapS = perfTex.wrapT = THREE.RepeatWrapping; perfTex.repeat.set(2.1 / 0.6, 17.4 / 0.6);
  const perf = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 17.4), new THREE.MeshStandardMaterial({ map: perfTex, roughness: 0.7, metalness: 0.2 }));
  perf.rotation.x = -Math.PI / 2; perf.position.set(0, 0.002, 0.3);
  scene.add(perf);

  // Lignes de sécurité jaunes le long de l'allée
  const yellow = new THREE.MeshBasicMaterial({ color: '#E2B53B' });
  for (const sx of [-1, 1]) {
    const line = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 17.4), yellow);
    line.rotation.x = -Math.PI / 2; line.position.set(sx * 0.98, 0.003, 0.3);
    scene.add(line);
  }

  // Murs et plafond
  const H = 3.3;
  const addWall = (w, h, x, y, z, ry) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), wallMat);
    m.position.set(x, y, z); m.rotation.y = ry; scene.add(m);
  };
  addWall(12, H, 0, H / 2, -11, 0);
  addWall(12, H, 0, H / 2, 14, Math.PI);
  addWall(25, H, -6, H / 2, 1.5, Math.PI / 2);
  addWall(25, H, 6, H / 2, 1.5, -Math.PI / 2);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(12, 25), new THREE.MeshStandardMaterial({ color: '#1A1F25', roughness: 1 }));
  ceil.rotation.x = Math.PI / 2; ceil.position.set(0, H, 1.5); scene.add(ceil);

  // Réglettes lumineuses au plafond
  const stripMat = new THREE.MeshBasicMaterial({ color: '#EAF2FF' });
  for (let z = 10; z > -10; z -= 2.2) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.03, 1.5), stripMat);
    s.position.set(0, H - 0.02, z); scene.add(s);
  }

  // Lumières
  scene.add(new THREE.HemisphereLight('#C9D8EA', '#1A1F25', 1.1));
  for (let z = 9; z > -10; z -= 4.5) {
    const p = new THREE.PointLight('#DCE8FF', 7, 9, 1.6);
    p.position.set(0, H - 0.3, z); scene.add(p);
  }

  // Chemins de câbles au-dessus des rangées
  const trayYellow = new THREE.MeshStandardMaterial({ color: '#E2B53B', roughness: 0.6 });
  const trayGrey = new THREE.MeshStandardMaterial({ color: '#59616B', roughness: 0.5, metalness: 0.6 });
  for (const sx of [-1, 1]) {
    const t1 = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.08, 17.8), sx < 0 ? trayYellow : trayGrey);
    t1.position.set(sx * 1.55, 2.48, 0.3); scene.add(t1);
    const t2 = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.05, 17.8), trayGrey);
    t2.position.set(sx * 1.55, 2.75, 0.3); scene.add(t2);
  }

  // Baies
  const rackGeo = new THREE.BoxGeometry(RACK_D, RACK_H, RACK_W);
  const frontMats = FRONTS.map((map) => new THREE.MeshStandardMaterial({ map, roughness: 0.45, metalness: 0.5 }));
  const ledPositions = [];

  for (const side of [-1, 1]) {
    for (let k = 0; k < ROW_COUNT; k++) {
      const z = rackZ(k);
      const front = frontMats[(k * 7 + (side > 0 ? 3 : 0)) % frontMats.length];
      // BoxGeometry : faces +x, -x, +y, -y, +z, -z
      const mats = side < 0
        ? [front, metalDark, metal, metal, metal, metal]
        : [metalDark, front, metal, metal, metal, metal];
      const rack = new THREE.Mesh(rackGeo, mats);
      rack.position.set(side * (AISLE_HALF + RACK_D / 2), RACK_H / 2, z);
      scene.add(rack);

      const station = STATIONS.find((s) => s.side === side && s.k === k);
      if (station) decorateStation(station, rack, z, side);

      // voyants de cette baie
      const n = station ? 22 : 10;
      for (let i = 0; i < n; i++) {
        ledPositions.push([side * (AISLE_HALF - 0.004), 0.2 + Math.random() * 1.7, z + (Math.random() - 0.5) * 0.42]);
      }
    }
  }

  // Voyants : une seule géométrie instanciée, couleurs mises à jour à la volée
  const ledGeo = new THREE.BoxGeometry(0.006, 0.012, 0.012);
  const ledMat = new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false });
  leds = new THREE.InstancedMesh(ledGeo, ledMat, ledPositions.length);
  const m = new THREE.Matrix4();
  ledPositions.forEach((p, i) => { m.makeTranslation(p[0], p[1], p[2]); leds.setMatrixAt(i, m); leds.setColorAt(i, ledColor()); });
  scene.add(leds);

  buildNoc();
}

const LED_GREEN = new THREE.Color('#3BFF7A'), LED_AMBER = new THREE.Color('#FFB23B'), LED_BLUE = new THREE.Color('#5AB0FF'), LED_OFF = new THREE.Color('#123018');
function ledColor() {
  const r = Math.random();
  return r < 0.62 ? LED_GREEN : r < 0.75 ? LED_OFF : r < 0.9 ? LED_BLUE : LED_AMBER;
}
let leds;

function decorateStation(st, rack, z, side) {
  // plaque au-dessus de la baie, tournée vers l'allée
  const tex = plate(st.code, st.title);
  const plateMat = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
  const p = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.232), plateMat);
  p.position.set(side * (AISLE_HALF - 0.02), RACK_H + 0.2, z);
  p.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2;
  scene.add(p);

  // bandeau lumineux vertical sur l'arête de la porte
  const glowMat = new THREE.MeshBasicMaterial({ color: '#4C8DFF', toneMapped: false, transparent: true, opacity: 0.7 });
  const glow = new THREE.Mesh(new THREE.BoxGeometry(0.01, RACK_H - 0.1, 0.018), glowMat);
  glow.position.set(side * (AISLE_HALF - 0.006), RACK_H / 2, z + 0.285 * (side < 0 ? 1 : -1));
  scene.add(glow);

  st.position = new THREE.Vector3(side * AISLE_HALF, 1.1, z);
  st.stand = { x: -side * 0.25, z, yaw: side < 0 ? Math.PI / 2 : -Math.PI / 2 };
  st.glow = glowMat; st.plate = p;
  rack.userData.station = st; p.userData.station = st;
  clickables.push(rack, p);
}

/* ---------- Écran de supervision (contact) ---------- */
let nocCtx, nocTex;
const traffic = Array.from({ length: 60 }, () => 0.35 + Math.random() * 0.2);

function drawNoc() {
  const g = nocCtx, w = 1280, h = 560;
  g.fillStyle = '#0A1622'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#16324F'; g.fillRect(0, 0, w, 6);
  g.fillStyle = '#FFFFFF'; g.font = '800 58px "Public Sans", sans-serif';
  g.fillText('Léonce Emeraude Godwin K Gnacadja', 56, 104);
  g.fillStyle = '#A9C3DE'; g.font = '500 30px "Public Sans", sans-serif';
  g.fillText('Ingénieur systèmes, réseaux et sécurité, en formation au DIIAGE', 56, 154);
  g.fillStyle = '#FFFFFF'; g.font = '600 32px "Public Sans", sans-serif';
  g.fillText('Recherche un stage de 4 mois, à partir de mars 2027', 56, 230);
  g.fillStyle = '#A9C3DE'; g.font = '500 28px "Public Sans", sans-serif';
  g.fillText('gnacadjaemeraude18@gmail.com', 56, 280);
  g.fillText('06 31 98 06 12', 56, 320);
  g.fillStyle = '#5AB0FF'; g.font = '600 26px "Public Sans", sans-serif';
  g.fillText('Cliquez sur l’écran pour me contacter', 56, 372);

  // services surveillés
  const services = ['fw-01', 'sw-core', 'srv-dns', 'srv-dhcp', 'esp32-wgm'];
  g.font = '600 24px "Public Sans", sans-serif';
  services.forEach((s, i) => {
    const y = 96 + i * 52;
    g.fillStyle = '#12263A'; g.fillRect(900, y - 30, 324, 42);
    g.fillStyle = '#3BFF7A'; g.beginPath(); g.arc(924, y - 9, 8, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#DCE8F5'; g.fillText(s, 946, y);
    g.fillStyle = '#3BFF7A'; g.fillText('OK', 1176, y);
  });

  // courbe de trafic
  const gx = 56, gy = 420, gw = w - 112, gh = 110;
  g.strokeStyle = '#1B3550'; g.lineWidth = 1;
  for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(gx, gy + (gh * i) / 4); g.lineTo(gx + gw, gy + (gh * i) / 4); g.stroke(); }
  g.fillStyle = '#7F9AB5'; g.font = '500 20px "Public Sans", sans-serif'; g.fillText('Trafic uplink', gx, gy - 12);
  g.beginPath();
  traffic.forEach((v, i) => { const x = gx + (gw * i) / (traffic.length - 1), y = gy + gh - v * gh; i ? g.lineTo(x, y) : g.moveTo(x, y); });
  g.strokeStyle = '#5AB0FF'; g.lineWidth = 3; g.stroke();
  g.lineTo(gx + gw, gy + gh); g.lineTo(gx, gy + gh); g.closePath();
  g.fillStyle = 'rgba(90,176,255,0.12)'; g.fill();
  nocTex.needsUpdate = true;
}

function buildNoc() {
  const c = document.createElement('canvas'); c.width = 1280; c.height = 560;
  nocCtx = c.getContext('2d');
  nocTex = new THREE.CanvasTexture(c); nocTex.colorSpace = THREE.SRGBColorSpace; nocTex.anisotropy = 8;
  drawNoc();
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.4), new THREE.MeshBasicMaterial({ map: nocTex, toneMapped: false }));
  screen.position.set(0, 1.85, NOC_Z);
  scene.add(screen);
  const bezel = new THREE.Mesh(new THREE.BoxGeometry(3.32, 1.52, 0.06), new THREE.MeshStandardMaterial({ color: '#0B0D10', roughness: 0.4, metalness: 0.5 }));
  bezel.position.set(0, 1.85, NOC_Z - 0.04); scene.add(bezel);
  const desk = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.75, 0.7), new THREE.MeshStandardMaterial({ color: '#3A424C', roughness: 0.7 }));
  desk.position.set(0, 0.375, NOC_Z + 0.75); scene.add(desk);

  const st = STATIONS.find((s) => s.noc);
  st.position = new THREE.Vector3(0, 1.8, NOC_Z);
  st.stand = { x: 0, z: NOC_Z + 3.4, yaw: 0 };
  screen.userData.station = st;
  clickables.push(screen);
}

/* ---------- Déplacement ---------- */
const state = { x: 0, z: 12.2, yaw: 0, pitch: -0.04 };
const keys = new Set();
let auto = null;          // déplacement automatique vers un point
let started = false, panelOpen = false;

function clampMove(ox, oz, nx, nz) {
  nz = Math.min(12.6, Math.max(NOC_Z + 1.4, nz));
  const inRows = (z) => z < 9.0;
  if (inRows(nz) && Math.abs(nx) > 0.85) {
    if (!inRows(oz)) nz = 9.0;          // on ne traverse pas les baies depuis l'entrée
    else nx = Math.sign(nx) * 0.85;
  }
  nx = Math.max(-5.4, Math.min(5.4, nx));
  return [nx, nz];
}

function walkTo(x, z, yaw, onArrive) {
  if (reduceMotion) {
    [state.x, state.z] = clampMove(state.x, state.z, x, z);
    if (yaw != null) state.yaw = yaw;
    if (onArrive) onArrive();
    return;
  }
  auto = { x, z, yaw, onArrive };
}

function goToStation(st) {
  walkTo(st.stand.x, st.stand.z, st.stand.yaw, () => openPanel(st));
}

/* ---------- Panneau ---------- */
const panel = $('panel'), frame = $('panelFrame');
function openPanel(st) {
  $('panelCode').textContent = st.code;
  $('panelTitle').textContent = st.title;
  const url = `dossier.html?embed=1&only=${st.only}#${st.hash}`;
  if (frame.dataset.src !== url) { frame.src = url; frame.dataset.src = url; }
  $('panelFull').href = `dossier.html#${st.hash}`;
  panel.hidden = false;
  panelOpen = true;
  $('hint').hidden = true;
  $('panelClose').focus({ preventScroll: true });
}
function closePanel() {
  panel.hidden = true;
  panelOpen = false;
  canvas.focus({ preventScroll: true });
}
$('panelClose').addEventListener('click', closePanel);

/* ---------- Entrées ---------- */
const MOVE_CODES = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && panelOpen) { closePanel(); return; }
  if (!started || panelOpen) return;
  if (MOVE_CODES.includes(e.code)) { keys.add(e.code); auto = null; e.preventDefault(); }
  if (e.key === 'Enter' && nearStation) { goToStation(nearStation); e.preventDefault(); }
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => keys.clear());

const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
let down = null, hovered = null;

function pick(clientX, clientY, objects) {
  ndc.set((clientX / innerWidth) * 2 - 1, -(clientY / innerHeight) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
  return raycaster.intersectObjects(objects, false)[0] || null;
}

canvas.addEventListener('pointerdown', (e) => {
  if (!started) return;
  down = { x: e.clientX, y: e.clientY, yaw: state.yaw, pitch: state.pitch, moved: false, id: e.pointerId };
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove', (e) => {
  if (!started) return;
  if (down) {
    const dx = e.clientX - down.x, dy = e.clientY - down.y;
    if (!down.moved && Math.hypot(dx, dy) > 6) { down.moved = true; canvas.classList.add('dragging'); }
    if (down.moved) {
      state.yaw = down.yaw + dx * 0.0042;
      state.pitch = Math.max(-1.0, Math.min(0.9, down.pitch + dy * 0.0036));
    }
    return;
  }
  const hit = pick(e.clientX, e.clientY, clickables);
  setHover(hit ? hit.object.userData.station : null, e.clientX, e.clientY);
});
canvas.addEventListener('pointerup', (e) => {
  if (!down) return;
  const wasDrag = down.moved;
  down = null;
  canvas.classList.remove('dragging');
  if (wasDrag) return;
  const hit = pick(e.clientX, e.clientY, [...clickables, floorMesh]);
  if (!hit) return;
  const st = hit.object.userData.station;
  if (st) { goToStation(st); return; }
  // clic au sol : on marche jusque-là
  const [tx, tz] = clampMove(state.x, state.z, hit.point.x, hit.point.z);
  walkTo(tx, tz, null, null);
});
canvas.addEventListener('pointerleave', () => setHover(null));

const hoverTag = $('hoverTag');
function setHover(st, x, y) {
  if (hovered && hovered !== st && hovered.glow) hovered.glow.opacity = 0.7;
  hovered = st;
  canvas.classList.toggle('pointing', !!st);
  if (!st) { hoverTag.hidden = true; return; }
  if (st.glow) st.glow.opacity = 1;
  hoverTag.innerHTML = '';
  const b = document.createElement('b'); b.textContent = st.title;
  hoverTag.append(b, document.createTextNode(', cliquer pour ouvrir'));
  hoverTag.hidden = false;
  hoverTag.style.left = Math.min(x + 16, innerWidth - hoverTag.offsetWidth - 8) + 'px';
  hoverTag.style.top = (y + 18) + 'px';
}

/* ---------- Dock ---------- */
const dock = $('dock');
const dockButtons = new Map();
STATIONS.forEach((st) => {
  const b = document.createElement('button');
  b.type = 'button';
  const code = document.createElement('span'); code.textContent = st.noc ? 'Écran' : st.code.replace('Baie ', '');
  b.append(code, document.createTextNode(st.title));
  b.addEventListener('click', () => goToStation(st));
  dock.append(b);
  dockButtons.set(st, b);
});

/* ---------- Proximité ---------- */
let nearStation = null;
const hint = $('hint');
function updateNear() {
  let best = null, bestD = 1.0;
  for (const st of STATIONS) {
    if (!st.stand) continue;
    const d = Math.hypot(state.x - st.stand.x, state.z - st.stand.z);
    if (d < bestD) { best = st; bestD = d; }
  }
  if (best !== nearStation) {
    nearStation = best;
    dockButtons.forEach((b, st) => b.classList.toggle('near', st === best));
    if (best && !panelOpen) {
      hint.textContent = `${best.title} : appuyez sur Entrée ou cliquez sur la baie`;
      if (best.noc) hint.textContent = 'Écran de supervision : appuyez sur Entrée ou cliquez dessus';
      hint.hidden = false;
    } else hint.hidden = true;
  }
}

/* ---------- Boucle ---------- */
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.fov = w < 700 ? 78 : 68;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);

let last = performance.now(), ledTimer = 0, nocTimer = 0;
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;

  if (started && !panelOpen) {
    // clavier
    let f = 0, s = 0;
    if (keys.has('KeyW') || keys.has('ArrowUp')) f += 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) f -= 1;
    if (keys.has('KeyA')) s -= 1;
    if (keys.has('KeyD')) s += 1;
    if (keys.has('ArrowLeft')) state.yaw += 1.8 * dt;
    if (keys.has('ArrowRight')) state.yaw -= 1.8 * dt;
    if (f || s) {
      const sp = 2.4 * dt, len = Math.hypot(f, s);
      const fx = -Math.sin(state.yaw), fz = -Math.cos(state.yaw);
      const nx = state.x + ((fx * f) / len) * sp + ((-fz * s) / len) * sp;
      const nz = state.z + ((fz * f) / len) * sp + ((fx * s) / len) * sp;
      [state.x, state.z] = clampMove(state.x, state.z, nx, nz);
    }
  }

  // marche automatique
  if (auto) {
    const dx = auto.x - state.x, dz = auto.z - state.z, d = Math.hypot(dx, dz);
    const step = Math.min(d, 3.2 * dt);
    if (d > 0.01) {
      const [nx, nz] = clampMove(state.x, state.z, state.x + (dx / d) * step, state.z + (dz / d) * step);
      // depuis l'entrée, on rejoint d'abord l'allée
      if (nz === 9.0 && state.z >= 9.0 && auto.z < 9.0) { state.x += Math.sign(-state.x) * Math.min(Math.abs(state.x), step); }
      else { state.x = nx; state.z = nz; }
    }
    // on regarde là où l'on marche, puis on se tourne vers la baie à l'arrivée
    const wantYaw = d > 1.2 ? Math.atan2(-dx, -dz) : auto.yaw;
    if (wantYaw != null) {
      let dy = wantYaw - state.yaw;
      dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      state.yaw += dy * Math.min(1, dt * (d < 1.2 ? 6 : 3));
      state.pitch += (-0.02 - state.pitch) * Math.min(1, dt * 4);
    }
    const yawDone = auto.yaw == null || Math.abs(Math.atan2(Math.sin(auto.yaw - state.yaw), Math.cos(auto.yaw - state.yaw))) < 0.03;
    if (d < 0.02 && yawDone) { const cb = auto.onArrive; auto = null; if (cb) cb(); }
  }

  // légère respiration de la caméra
  const bob = reduceMotion ? 0 : Math.sin(now / 1400) * 0.006;
  camera.position.set(state.x, EYE + bob, state.z);
  camera.rotation.set(state.pitch, state.yaw, 0);

  // voyants qui clignotent
  ledTimer += dt;
  if (leds && ledTimer > 0.08 && !reduceMotion) {
    ledTimer = 0;
    for (let i = 0; i < 14; i++) leds.setColorAt((Math.random() * leds.count) | 0, ledColor());
    leds.instanceColor.needsUpdate = true;
  }
  // écran de supervision
  nocTimer += dt;
  if (nocTex && nocTimer > 0.5) {
    nocTimer = 0;
    traffic.shift();
    const lastV = traffic[traffic.length - 1];
    traffic.push(Math.max(0.12, Math.min(0.92, lastV + (Math.random() - 0.5) * 0.18)));
    drawNoc();
  }

  if (started) updateNear();
  renderer.render(scene, camera);
  requestAnimationFrame(loop);
}

/* ---------- Démarrage ---------- */
async function boot() {
  try { await document.fonts.load('800 40px "Public Sans"'); await document.fonts.load('500 30px "Public Sans"'); } catch (_) { /* polices de secours */ }
  buildRoom();
  resize();
  requestAnimationFrame(loop);
  const enter = $('enter');
  enter.disabled = false;
  enter.textContent = 'Entrer dans la salle';
  enter.focus({ preventScroll: true });
  enter.addEventListener('click', () => {
    $('intro').classList.add('gone');
    $('top').hidden = false;
    dock.hidden = false;
    started = true;
    canvas.setAttribute('tabindex', '0');
    canvas.focus({ preventScroll: true });
    walkTo(0, 9.6, 0, null);
  });
}
boot();
