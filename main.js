/* =========================================================
   Portfolio immersif — Systèmes, Réseaux & Sécurité
   Scène 3D sur mesure (canvas 2D + projection perspective) :
   - les nœuds se transforment d'une forme à l'autre au défilement ;
   - la caméra plonge à travers le réseau entre deux chapitres ;
   - des paquets circulent sur les liens, des menaces sont bloquées (DROP) ;
   - un flux de logs et une télémétrie réagissent au chapitre en cours.
   Aucune dépendance externe.
   ========================================================= */
(() => {
  const canvas = document.getElementById('scene');
  const ctx = canvas.getContext('2d');
  const root = document.documentElement;
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = matchMedia('(pointer: fine)').matches;

  const sections = [...document.querySelectorAll('.chapter')];
  const railLinks = [...document.querySelectorAll('.rail a')];
  const titles = railLinks.map((a) => a.querySelector('b').textContent);
  const chapterLabel = document.getElementById('chapterLabel');
  const progressBar = document.getElementById('progressBar');
  const telemetry = document.getElementById('telemetry');
  const logEl = document.getElementById('log');

  /* ---------- Utilitaires ---------- */
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const ri = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  function mulberry32(a) {
    return () => {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const rnd = mulberry32(20270301);

  const N = matchMedia('(max-width: 700px)').matches ? 200 : 320;

  /* ---------- Formes ---------- */
  const SHAPES = {
    cloud() {
      const p = [];
      for (let i = 0; i < N; i++) {
        const th = 2 * Math.PI * rnd(), ph = Math.acos(2 * rnd() - 1), r = 420 * Math.cbrt(rnd());
        p.push([r * Math.sin(ph) * Math.cos(th), r * Math.cos(ph), r * Math.sin(ph) * Math.sin(th)]);
      }
      return p;
    },
    grid() {
      const c = Math.ceil(Math.sqrt(N)), s = 40, p = [];
      for (let i = 0; i < N; i++) {
        const gx = i % c, gz = Math.floor(i / c);
        p.push([(gx - (c - 1) / 2) * s, -30 + Math.sin(gx * 0.55) * Math.cos(gz * 0.45) * 26, (gz - (c - 1) / 2) * s]);
      }
      return p;
    },
    cube() {
      const c = Math.ceil(Math.cbrt(N)), s = 56, p = [];
      for (let i = 0; i < N; i++) {
        const x = i % c, y = Math.floor(i / c) % c, z = Math.floor(i / (c * c));
        p.push([(x - (c - 1) / 2) * s, (y - (c - 1) / 2) * s, (z - (c - 1) / 2) * s]);
      }
      return p;
    },
    building() {
      const pos = [[-180, -100], [0, -120], [180, -100], [-180, 100], [0, 120], [180, 100]];
      const ring = [[-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0]];
      const T = pos.length, w = 34, p = [];
      for (let i = 0; i < N; i++) {
        const t = i % T, k = Math.floor(i / T), f = Math.floor(k / ring.length), r = ring[k % ring.length];
        const fh = t === 1 ? 40 : t === 4 ? 34 : 30;
        p.push([pos[t][0] + r[0] * w, -170 + f * fh, pos[t][1] + r[1] * w]);
      }
      return p;
    },
    sphere() {
      const p = [], r = 280, g = Math.PI * (3 - Math.sqrt(5));
      for (let i = 0; i < N; i++) {
        const y = 1 - (i / (N - 1)) * 2, rr = Math.sqrt(1 - y * y), th = g * i;
        p.push([Math.cos(th) * rr * r, y * r, Math.sin(th) * rr * r]);
      }
      return p;
    },
    torus() {
      const rings = 32, per = Math.ceil(N / rings), R = 260, r = 78, p = [];
      for (let i = 0; i < N; i++) {
        const u = (2 * Math.PI * Math.floor(i / per)) / rings, v = (2 * Math.PI * (i % per)) / per + u * 0.5;
        p.push([(R + r * Math.cos(v)) * Math.cos(u), r * Math.sin(v), (R + r * Math.cos(v)) * Math.sin(u)]);
      }
      return p;
    },
    labs() { // 4 baies de serveurs, une par lab
      const centers = [[-170, 0, -170], [170, 0, -170], [-170, 0, 170], [170, 0, 170]];
      const per = Math.ceil(N / 4), c = 4, s = 32, layers = Math.ceil(per / (c * c)), p = [];
      for (let i = 0; i < N; i++) {
        const g = i % 4, k = Math.floor(i / 4);
        const x = k % c, z = Math.floor(k / c) % c, y = Math.floor(k / (c * c));
        p.push([
          centers[g][0] + (x - (c - 1) / 2) * s,
          centers[g][1] + (y - (layers - 1) / 2) * s * 1.1,
          centers[g][2] + (z - (c - 1) / 2) * s,
        ]);
      }
      return p;
    },
    stack() { // 7 couches, comme le modèle OSI
      const L = 7, per = Math.ceil(N / L), p = [];
      for (let i = 0; i < N; i++) {
        const l = Math.floor(i / per), k = i % per, a = (2 * Math.PI * k) / per + l * 0.2;
        const r = 150 + l * 14;
        p.push([Math.cos(a) * r, (l - (L - 1) / 2) * 68, Math.sin(a) * r]);
      }
      return p;
    },
    core() {
      const p = [];
      for (let i = 0; i < N; i++) {
        const arm = i % 3, t = Math.pow(rnd(), 0.75), a = (arm * 2 * Math.PI) / 3 + t * 5.2 + (rnd() - 0.5) * 0.45;
        const r = 26 + t * 400;
        p.push([Math.cos(a) * r, (rnd() - 0.5) * 50 * (1 - t), Math.sin(a) * r]);
      }
      return p;
    },
  };

  /* Mise en scène par forme : couleur, inclinaison, distance caméra, seuil des liens,
     intensité des attaques, étiquettes réseau affichées sur certains nœuds. */
  const LOOK = {
    cloud:    { color: '#a9b8cc', tilt: 0.15, dist: 950,  thr: 105, threats: 1, labels: ['gw 10.0.0.1', 'dns', 'dhcp', '0.0.0.0/0', 'arp'] },
    grid:     { color: '#ffb547', tilt: 0.62, dist: 880,  thr: 62,  threats: 1, labels: ['TCP/IP', 'DNS', 'DHCP', 'Gi0/1', 'CCNA'] },
    cube:     { color: '#7cffb2', tilt: 0.45, dist: 1000, thr: 62,  threats: 1, labels: ['/etc', '/home', '/srv', 'apt', 'sudo'] },
    building: { color: '#ff8a4c', tilt: 0.32, dist: 880,  thr: 52,  threats: 1, labels: ['bât-A', 'bât-B', 'sw-core', 'bât-C', 'uplink'] },
    sphere:   { color: '#5ad1ff', tilt: 0.2,  dist: 900,  thr: 78,  threats: 9, labels: ['fw-01', 'VLAN 10', 'VLAN 20', 'VLAN 30', 'DMZ'] },
    torus:    { color: '#a58bff', tilt: 1.0,  dist: 880,  thr: 70,  threats: 2, labels: ['Azure', 'DIIAGE', 'RNCP 7', 'Dijon', 'Cisco'] },
    labs:     { color: '#ff5f7e', tilt: 0.55, dist: 950,  thr: 46,  threats: 2, labels: ['pve-01', 'zabbix', 'docker', 'nginx', 'esp32-wgm'] },
    stack:    { color: '#ffd166', tilt: 0.42, dist: 980,  thr: 72,  threats: 1, labels: ['L1 physique', 'L2 liaison', 'L3 réseau', 'L4 transport', 'L7 application'] },
    core:     { color: '#ffb547', tilt: 0.95, dist: 820,  thr: 58,  threats: 0, labels: ['votre équipe', 'stage', 'mars 2027', 'infra', 'SYN/ACK'] },
  };
  const SIDE = { left: 1, right: -1, center: 0 };

  const chapters = sections.map((s) => {
    const name = s.dataset.shape;
    const look = LOOK[name];
    return { name, pts: SHAPES[name](), rgb: hex(look.color), ...look, side: SIDE[s.dataset.side] ?? 0 };
  });

  const delay = Float32Array.from({ length: N }, () => rnd());
  const phase = Float32Array.from({ length: N }, () => rnd() * Math.PI * 2);
  const RX = new Float32Array(N), RY = new Float32Array(N), RZ = new Float32Array(N);
  const PX = new Float32Array(N), PY = new Float32Array(N), PS = new Float32Array(N);
  const nbr = Array.from({ length: N }, () => []);
  const BUCKETS = 6;
  const buckets = Array.from({ length: BUCKETS }, () => []);
  const LABEL_IDX = [11, 67, 129, 181, 243].map((i) => i % N);

  /* Paquets légitimes */
  const PACKETS = reduceMotion ? 10 : 34;
  const packets = Array.from({ length: PACKETS }, () => ({
    a: (Math.random() * N) | 0, b: (Math.random() * N) | 0, t: Math.random(), v: 0.012 + Math.random() * 0.02,
  }));

  /* Menaces : paquets hostiles venus de l'extérieur, bloqués à l'arrivée */
  const THREATS = 10;
  function spawnThreat(t) {
    const th = Math.random() * Math.PI * 2, ph = Math.acos(2 * Math.random() - 1), R = 950;
    t.sx = R * Math.sin(ph) * Math.cos(th); t.sy = R * Math.cos(ph) * 0.6; t.sz = R * Math.sin(ph) * Math.sin(th);
    t.target = (Math.random() * N) | 0;
    t.t = -Math.random() * 1.2;
    t.v = 0.007 + Math.random() * 0.006;
    return t;
  }
  const threats = Array.from({ length: THREATS }, () => spawnThreat({}));
  const bursts = [];
  let drops = 0;

  /* Poussière de fond (effet de vitesse pendant la plongée) */
  const DUST = reduceMotion ? 0 : 240;
  const dust = Array.from({ length: DUST }, () => [(Math.random() - 0.5) * 2800, (Math.random() - 0.5) * 1800, Math.random() * 3200]);

  /* ---------- Taille / ancres ---------- */
  let W = 0, H = 0, DPR = 1, anchors = [], maxScroll = 1;
  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth; H = window.innerHeight;
    canvas.width = W * DPR; canvas.height = H * DPR;
    canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    computeAnchors();
  }
  function computeAnchors() {
    maxScroll = Math.max(1, document.documentElement.scrollHeight - H);
    anchors = sections.map((s) => clamp(s.offsetTop + s.offsetHeight / 2 - H / 2, 0, maxScroll));
    anchors[0] = 0;
    anchors[anchors.length - 1] = maxScroll;
  }
  window.addEventListener('resize', resize);
  window.addEventListener('load', computeAnchors);
  if (document.fonts) document.fonts.ready.then(computeAnchors);

  /* ---------- Souris ---------- */
  const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  window.addEventListener('pointermove', (e) => {
    mouse.tx = (e.clientX / W) * 2 - 1;
    mouse.ty = (e.clientY / H) * 2 - 1;
  }, { passive: true });

  /* ---------- Flux de logs (décoratif, généré selon le chapitre) ---------- */
  const lan = () => `10.0.${pick([10, 20, 30])}.${ri(2, 254)}`;
  const wan = () => `${ri(23, 213)}.${ri(0, 255)}.${ri(0, 255)}.${ri(1, 254)}`;
  const LOGS = {
    cloud: [
      () => `[arp] who-has ${lan()} tell 10.0.0.1`,
      () => `[dhcp] DHCPACK ${lan()} bail 86400 s`,
      () => `[dns] A portfolio.local → résolu`,
      () => `[net] lien ${lan()} ↔ ${lan()} établi`,
    ],
    grid: [
      () => `[cisco] interface Gi0/${ri(1, 24)} changed state to up`,
      () => `[icmp] ping ${lan()} : 64 octets ttl=64 ${ri(1, 9)} ms`,
      () => `[route] 10.0.${ri(10, 40)}.0/24 via 10.0.0.1`,
      () => `[dns] PTR ${lan()} → ok`,
    ],
    cube: [
      () => `$ systemctl status nginx → active (running)`,
      () => `$ useradd -m -s /bin/bash user${ri(10, 99)}`,
      () => `$ apt upgrade → ${ri(2, 40)} paquets à jour`,
      () => `$ chmod 750 /srv/partage`,
      () => `$ df -h / → ${ri(20, 60)}% utilisé`,
    ],
    building: [
      () => `[sw-étage-${ri(1, 6)}] port ${ri(1, 48)} link up 1000 Mb/s`,
      () => `[vlan] bât-${pick(['A', 'B', 'C'])} → VLAN ${pick([10, 20, 30])} assigné`,
      () => `[stp] sw-core élu root bridge`,
      () => `[uplink] bât-${pick(['A', 'B', 'C'])} ↔ sw-core OK`,
    ],
    sphere: [
      () => `[fw-01] DROP tcp ${wan()}:${ri(1024, 65000)} → 10.0.10.5:22`,
      () => `[fw-01] ACCEPT tcp ${lan()} → 10.0.20.10:443`,
      () => `[fw-01] DROP udp ${wan()} → 10.0.30.${ri(2, 254)}:${pick([23, 445, 3389])}`,
      () => `[acl] VLAN 20 → VLAN 30 refusé`,
      () => `[ids] scan de ports bloqué depuis ${wan()}`,
    ],
    torus: [
      () => `[azure] déploiement rg-lab-${ri(1, 9)} réussi`,
      () => `[devops] pipeline #${ri(100, 999)} · build ✓ · tests ✓`,
      () => `[diiage] projet infra · jalon ${ri(1, 6)} validé`,
      () => `[cisco] module cybersécurité ✓`,
    ],
    labs: [
      () => `[pve-01] VM ${ri(100, 120)} démarrée`,
      () => `[zabbix] srv-${ri(1, 9)} disponible · CPU ${ri(3, 40)}%`,
      () => `[docker] conteneur nginx healthy`,
      () => `[wgm] /activate poste ${ri(1, 10)} → relais ON`,
      () => `[wgm] temps écoulé · poste ${ri(1, 10)} coupé`,
    ],
    stack: [
      () => { const l = ri(1, 7); return `[L${l}] ${['Physique', 'Liaison', 'Réseau', 'Transport', 'Session', 'Présentation', 'Application'][l - 1]} ✓`; },
      () => `[tcp] SYN → SYN/ACK → ACK`,
      () => `[tls] handshake ${lan()}:443 ✓`,
    ],
    core: [
      () => `[stage] disponibilité : mars 2027`,
      () => `[tcp] SYN → votre équipe…`,
      () => `[rh] en attente de réponse ▌`,
      () => `[mail] gnacadjaemeraude18@gmail.com prêt`,
    ],
  };
  const MAX_LOG = 7;
  function pushLog(text, cls = '') {
    if (!logEl) return;
    const line = document.createElement('p');
    const ts = new Date().toTimeString().slice(0, 8);
    if (!cls) cls = /DROP|refusé|bloqué/.test(text) ? 'bad' : /ACCEPT|✓|OK|ok|up|healthy|réussi|ON/.test(text) ? 'good' : '';
    line.className = cls;
    line.textContent = `${ts}  ${text}`;
    logEl.appendChild(line);
    while (logEl.children.length > MAX_LOG) logEl.firstElementChild.remove();
  }
  let nextLog = 400;

  /* ---------- Interface ---------- */
  let active = -1;
  function setActive(i) {
    if (i === active) return;
    const first = active === -1;
    active = i;
    railLinks.forEach((a, k) => a.classList.toggle('active', k === i));
    chapterLabel.textContent = String(i).padStart(2, '0') + ' / ' + String(sections.length - 1).padStart(2, '0');
    root.style.setProperty('--accent', LOOK[chapters[i].name].color);
    if (!first) pushLog(`── connexion chapitre ${String(i).padStart(2, '0')} · ${titles[i]}`, 'sys');
  }

  /* Grands numéros de chapitre en arrière-plan */
  const ghosts = sections.slice(1).map((s, n) => {
    const g = document.createElement('span');
    g.className = 'ghost-no';
    g.setAttribute('aria-hidden', 'true');
    g.textContent = String(n + 1).padStart(2, '0');
    s.appendChild(g);
    return { s, g };
  });

  /* ---------- Boucle de rendu ---------- */
  let smooth = window.scrollY, last = performance.now(), clock = 0;
  let fpsFrames = 0, fpsTime = 0, fps = 60, linkCount = 0, teleTimer = 0;

  function frame(now) {
    const dt = Math.min(50, now - last); last = now;
    if (!reduceMotion) clock += dt;

    const target = window.scrollY;
    smooth += (target - smooth) * (reduceMotion ? 1 : 1 - Math.pow(0.0015, dt / 1000));
    progressBar.style.width = (clamp(target / maxScroll, 0, 1) * 100).toFixed(2) + '%';

    // Segment courant entre deux chapitres
    let i = 0;
    while (i < anchors.length - 2 && smooth >= anchors[i + 1]) i++;
    const span = Math.max(1, anchors[i + 1] - anchors[i]);
    const raw = clamp((smooth - anchors[i]) / span, 0, 1);
    const tt = clamp((raw - 0.18) / 0.64, 0, 1);
    const e = ease(tt);
    const A = chapters[i], B = chapters[i + 1];
    setActive(tt > 0.5 ? i + 1 : i);
    const cur = chapters[active];

    // Intensité de la plongée : maximale au milieu d'une transition
    const warp = reduceMotion ? 0 : Math.sin(tt * Math.PI);

    const tilt = lerp(A.tilt, B.tilt, e);
    const dist = lerp(A.dist, B.dist, e) - warp * 430;
    const thr = lerp(A.thr, B.thr, e);
    const rgb = [0, 1, 2].map((k) => Math.round(lerp(A.rgb[k], B.rgb[k], e)));
    const col = `${rgb[0]},${rgb[1]},${rgb[2]}`;
    const small = W < 900;
    const offX = small ? 0 : lerp(A.side, B.side, e) * W * 0.2;
    const k = (Math.min(W, H) / 880) * (small ? 1.05 : 1);

    mouse.x += (mouse.tx - mouse.x) * 0.05;
    mouse.y += (mouse.ty - mouse.y) * 0.05;
    const rotY = clock * 0.00007 + smooth * 0.00042 + mouse.x * 0.35;
    const rotX = tilt + mouse.y * 0.14;
    const cy = Math.cos(rotY), sy = Math.sin(rotY), cx = Math.cos(rotX), sx = Math.sin(rotX);
    const fov = 800;
    const breathe = reduceMotion ? 0 : 5;
    const cxs = W / 2 + offX, cys = H / 2;

    const rot = (x, y, z) => {
      const X = x * cy - z * sy;
      const Z1 = x * sy + z * cy;
      return [X, y * cx - Z1 * sx, y * sx + Z1 * cx];
    };

    // Morphing + projection
    for (let j = 0; j < N; j++) {
      const s = ease(clamp(tt * 1.6 - delay[j] * 0.6, 0, 1));
      const a = A.pts[j], b = B.pts[j];
      const lift = Math.sin(s * Math.PI) * 60 * (delay[j] - 0.5);
      const x = lerp(a[0], b[0], s) + Math.sin(clock * 0.0007 + phase[j]) * breathe;
      const y = lerp(a[1], b[1], s) + Math.cos(clock * 0.0006 + phase[j]) * breathe + lift;
      const z = lerp(a[2], b[2], s);
      const r = rot(x, y, z);
      RX[j] = r[0]; RY[j] = r[1]; RZ[j] = r[2];
      const p = fov / Math.max(r[2] + dist, 70);
      PS[j] = p;
      PX[j] = cxs + r[0] * p * k;
      PY[j] = cys - r[1] * p * k;
    }

    ctx.clearRect(0, 0, W, H);

    // Halo
    const g = ctx.createRadialGradient(cxs, cys, 0, cxs, cys, Math.max(W, H) * 0.6);
    g.addColorStop(0, `rgba(${col},${0.06 + warp * 0.05})`);
    g.addColorStop(1, 'rgba(5,7,11,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    // Poussière / traînées de vitesse
    if (DUST) {
      const camZ = smooth * 0.9 + clock * 0.03;
      ctx.strokeStyle = `rgba(${col},${0.18 + warp * 0.3})`;
      ctx.fillStyle = `rgba(${col},0.35)`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let d = 0; d < DUST; d++) {
        const q = dust[d];
        const zz = (((q[2] - camZ) % 3200) + 3200) % 3200 + 40;
        const p = 520 / zz;
        const x1 = W / 2 + q[0] * p, y1 = H / 2 + q[1] * p;
        if (warp > 0.08) {
          const p2 = 520 / (zz + 40 + warp * 520);
          ctx.moveTo(x1, y1);
          ctx.lineTo(W / 2 + q[0] * p2, H / 2 + q[1] * p2);
        } else {
          ctx.rect(x1, y1, Math.max(0.6, p * 1.4), Math.max(0.6, p * 1.4));
        }
      }
      if (warp > 0.08) ctx.stroke(); else ctx.fill();
    }

    // Liens
    const thr2 = thr * thr;
    for (let b = 0; b < BUCKETS; b++) buckets[b].length = 0;
    for (let j = 0; j < N; j++) nbr[j].length = 0;
    linkCount = 0;
    for (let j = 0; j < N; j++) {
      const xj = RX[j], yj = RY[j], zj = RZ[j];
      for (let l = j + 1; l < N; l++) {
        const dx = xj - RX[l], dy = yj - RY[l], dz = zj - RZ[l];
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 < thr2) {
          nbr[j].push(l); nbr[l].push(j);
          linkCount++;
          const depth = clamp((PS[j] + PS[l]) * 0.5 - 0.45, 0, 1);
          const strength = (1 - Math.sqrt(d2) / thr) * depth;
          buckets[Math.min(BUCKETS - 1, (strength * BUCKETS) | 0)].push(j, l);
        }
      }
    }
    ctx.lineWidth = 1;
    for (let b = 0; b < BUCKETS; b++) {
      const list = buckets[b];
      if (!list.length) continue;
      ctx.strokeStyle = `rgba(${col},${(0.04 + (b / BUCKETS) * 0.42).toFixed(3)})`;
      ctx.beginPath();
      for (let q = 0; q < list.length; q += 2) {
        ctx.moveTo(PX[list[q]], PY[list[q]]);
        ctx.lineTo(PX[list[q + 1]], PY[list[q + 1]]);
      }
      ctx.stroke();
    }

    // Nœuds
    ctx.fillStyle = `rgb(${col})`;
    for (let j = 0; j < N; j++) {
      const p = PS[j];
      ctx.globalAlpha = clamp(p - 0.35, 0.12, 1);
      ctx.beginPath();
      ctx.arc(PX[j], PY[j], Math.max(0.6, 1.6 * p * k), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Étiquettes réseau (masquées pendant la plongée)
    const labelAlpha = clamp(1 - warp * 1.8, 0, 1);
    if (labelAlpha > 0.02) {
      ctx.font = `${Math.round(10 * Math.max(0.9, k))}px "JetBrains Mono", ui-monospace, monospace`;
      ctx.textBaseline = 'middle';
      cur.labels.forEach((txt, n) => {
        const j = LABEL_IDX[n];
        const p = PS[j];
        if (p < 0.55) return; // nœud trop loin, derrière
        const x = PX[j], y = PY[j];
        ctx.globalAlpha = labelAlpha * clamp(p - 0.4, 0.3, 1);
        ctx.strokeStyle = `rgb(${col})`;
        ctx.strokeRect(x - 5, y - 5, 10, 10);
        ctx.beginPath(); ctx.moveTo(x + 5, y - 5); ctx.lineTo(x + 16, y - 14); ctx.lineTo(x + 22, y - 14); ctx.stroke();
        const tw = ctx.measureText(txt).width;
        ctx.fillStyle = 'rgba(5,7,11,0.75)';
        ctx.fillRect(x + 22, y - 22, tw + 10, 16);
        ctx.fillStyle = `rgb(${col})`;
        ctx.fillText(txt, x + 27, y - 14);
      });
      ctx.globalAlpha = 1;
    }

    // Paquets légitimes
    const speed = reduceMotion ? 0.4 : 1;
    for (const pk of packets) {
      pk.t += pk.v * (dt / 16) * speed;
      if (pk.t >= 1) {
        pk.a = pk.b;
        const nb = nbr[pk.a];
        pk.b = nb.length ? nb[(Math.random() * nb.length) | 0] : (Math.random() * N) | 0;
        pk.t = 0;
      }
      const x = lerp(PX[pk.a], PX[pk.b], pk.t), y = lerp(PY[pk.a], PY[pk.b], pk.t);
      const p = lerp(PS[pk.a], PS[pk.b], pk.t);
      ctx.fillStyle = `rgb(${col})`;
      ctx.globalAlpha = clamp(p - 0.3, 0.15, 1) * 0.28;
      ctx.beginPath(); ctx.arc(x, y, 7 * p * k, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = clamp(p - 0.3, 0.2, 1);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(x, y, 1.7 * p * k, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Menaces : arrivent de l'extérieur et sont bloquées (DROP)
    const activeThreats = Math.round(lerp(A.threats, B.threats, e));
    const proj = (r) => { const p = fov / Math.max(r[2] + dist, 70); return [cxs + r[0] * p * k, cys - r[1] * p * k, p]; };
    for (let n = 0; n < THREATS; n++) {
      const th = threats[n];
      if (n >= activeThreats && th.t <= 0) continue;
      th.t += th.v * (dt / 16) * speed;
      if (th.t <= 0) continue;
      const tj = th.target;
      const start = rot(th.sx, th.sy, th.sz);
      const f = Math.min(th.t, 1);
      const head = proj([lerp(start[0], RX[tj], f), lerp(start[1], RY[tj], f), lerp(start[2], RZ[tj], f)]);
      const tf = Math.max(0, f - 0.12);
      const tail = proj([lerp(start[0], RX[tj], tf), lerp(start[1], RY[tj], tf), lerp(start[2], RZ[tj], tf)]);
      const grad = ctx.createLinearGradient(tail[0], tail[1], head[0], head[1]);
      grad.addColorStop(0, 'rgba(255,59,92,0)');
      grad.addColorStop(1, 'rgba(255,59,92,0.9)');
      ctx.strokeStyle = grad;
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(tail[0], tail[1]); ctx.lineTo(head[0], head[1]); ctx.stroke();
      ctx.fillStyle = '#ff3b5c';
      ctx.beginPath(); ctx.arc(head[0], head[1], 2.2 * head[2] * k, 0, Math.PI * 2); ctx.fill();
      if (th.t >= 1) {
        bursts.push({ x: head[0], y: head[1], age: 0 });
        drops++;
        spawnThreat(th);
        if (n >= activeThreats) th.t = -99; // en veille
      }
    }
    // Réveil des menaces en veille quand le chapitre en demande
    for (let n = 0; n < activeThreats; n++) if (threats[n].t < -2) threats[n].t = -Math.random();

    // Impacts bloqués
    ctx.lineWidth = 1;
    ctx.font = '600 10px "JetBrains Mono", ui-monospace, monospace';
    for (let b = bursts.length - 1; b >= 0; b--) {
      const bu = bursts[b];
      bu.age += dt;
      const t = bu.age / 900;
      if (t >= 1) { bursts.splice(b, 1); continue; }
      ctx.globalAlpha = 1 - t;
      ctx.strokeStyle = '#ff3b5c';
      ctx.beginPath(); ctx.arc(bu.x, bu.y, 4 + t * 26, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#ff3b5c';
      ctx.fillText('DROP', bu.x + 8, bu.y - 10 - t * 12);
    }
    ctx.globalAlpha = 1;

    // Numéros fantômes en parallaxe
    for (const { s, g } of ghosts) {
      const r = s.getBoundingClientRect();
      if (r.bottom < -200 || r.top > H + 200) continue;
      g.style.transform = `translate3d(0, ${((r.top + r.height / 2 - H / 2) * -0.35).toFixed(1)}px, 0)`;
    }

    // Logs + télémétrie
    nextLog -= dt * (reduceMotion ? 0.5 : 1);
    if (nextLog <= 0) { pushLog(pick(LOGS[cur.name])()); nextLog = 650 + Math.random() * 900; }
    fpsFrames++; fpsTime += dt;
    if (fpsTime >= 500) { fps = Math.round((fpsFrames * 1000) / fpsTime); fpsFrames = 0; fpsTime = 0; }
    teleTimer -= dt;
    if (telemetry && teleTimer <= 0) {
      telemetry.innerHTML =
        `<span>NŒUDS <b>${N}</b></span><span>LIENS <b>${linkCount}</b></span>` +
        `<span>PAQUETS <b>${PACKETS}</b></span><span class="t-bad">DROP <b>${drops}</b></span><span>${fps} FPS</span>`;
      teleTimer = 250;
    }

    requestAnimationFrame(frame);
  }

  /* ---------- Texte qui se « décode » ---------- */
  const GLYPHS = '!<>-_\\/[]{}=+*^?#01ABCDEF';
  function scramble(el, dur = 900) {
    if (reduceMotion || !el) return;
    const text = el.dataset.text || (el.dataset.text = el.textContent);
    if (!el.hasAttribute('aria-label') && el.tagName !== 'SPAN') el.setAttribute('aria-label', text);
    const start = performance.now();
    const tick = (now) => {
      const p = clamp((now - start) / dur, 0, 1);
      const n = Math.floor(p * text.length);
      let out = text.slice(0, n);
      for (let c = n; c < text.length; c++) out += text[c] === ' ' ? ' ' : GLYPHS[(Math.random() * GLYPHS.length) | 0];
      el.textContent = out;
      if (p < 1) requestAnimationFrame(tick); else el.textContent = text;
    };
    requestAnimationFrame(tick);
  }

  /* ---------- Apparition des cartes ---------- */
  document.querySelectorAll('.card').forEach((card) => {
    card.querySelectorAll('.timeline li, .tags li, .stack-col, .offer > div, .lab').forEach((el, n) => el.style.setProperty('--i', n));
  });
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (!en.isIntersecting) return;
      const card = en.target;
      card.classList.add('in');
      scramble(card.querySelector('h2'), 800);
      scramble(card.querySelector('.chapter-no'), 600);
      setTimeout(() => card.classList.add('live'), 1200);
      io.unobserve(card);
    });
  }, { threshold: 0.2, rootMargin: '0px 0px -10% 0px' });
  document.querySelectorAll('.card').forEach((c) => io.observe(c));

  /* ---------- Cartes : inclinaison 3D + reflet qui suit la souris ---------- */
  if (finePointer && !reduceMotion) {
    let tiltCard = null;
    document.addEventListener('pointermove', (ev) => {
      const card = ev.target.closest ? ev.target.closest('.card.live') : null;
      if (card !== tiltCard) {
        if (tiltCard) { tiltCard.style.setProperty('--rx', '0deg'); tiltCard.style.setProperty('--ry', '0deg'); }
        tiltCard = card;
      }
      if (!card) return;
      const r = card.getBoundingClientRect();
      const x = (ev.clientX - r.left) / r.width, y = (ev.clientY - r.top) / r.height;
      card.style.setProperty('--mx', (x * 100).toFixed(1) + '%');
      card.style.setProperty('--my', (y * 100).toFixed(1) + '%');
      card.style.setProperty('--rx', ((0.5 - y) * 3).toFixed(2) + 'deg');
      card.style.setProperty('--ry', ((x - 0.5) * 4).toFixed(2) + 'deg');
    }, { passive: true });
  }

  /* ---------- Curseur viseur ---------- */
  const cursor = document.getElementById('cursor');
  const cursorDot = document.getElementById('cursorDot');
  if (finePointer && cursor && cursorDot) {
    root.classList.add('has-cursor');
    const label = cursor.querySelector('span');
    let cx = innerWidth / 2, cy = innerHeight / 2, tx = cx, ty = cy;
    window.addEventListener('pointermove', (ev) => {
      tx = ev.clientX; ty = ev.clientY;
      cursorDot.style.transform = `translate3d(${tx}px, ${ty}px, 0)`;
      const target = ev.target.closest ? ev.target.closest('a, button') : null;
      cursor.classList.toggle('hover', !!target);
      label.textContent = target
        ? (target.dataset.cursor || (target.tagName === 'BUTTON' ? 'copier' : 'ouvrir'))
        : `x:${String(Math.round(tx)).padStart(4, '0')} y:${String(Math.round(ty)).padStart(4, '0')}`;
    }, { passive: true });
    document.addEventListener('pointerleave', () => cursor.classList.add('gone'));
    document.addEventListener('pointerenter', () => cursor.classList.remove('gone'));
    const follow = () => {
      cx += (tx - cx) * 0.22; cy += (ty - cy) * 0.22;
      cursor.style.transform = `translate3d(${cx}px, ${cy}px, 0)`;
      requestAnimationFrame(follow);
    };
    requestAnimationFrame(follow);
  }

  /* ---------- Copier l'e-mail ---------- */
  const copyBtn = document.getElementById('copyMail');
  if (copyBtn) {
    copyBtn.addEventListener('click', async () => {
      const original = copyBtn.textContent;
      try {
        await navigator.clipboard.writeText(copyBtn.dataset.mail);
        copyBtn.textContent = 'Adresse copiée ✓';
      } catch {
        copyBtn.textContent = copyBtn.dataset.mail;
      }
      copyBtn.classList.add('copied');
      setTimeout(() => { copyBtn.textContent = original; copyBtn.classList.remove('copied'); }, 1800);
    });
  }

  /* ---------- Démarrage ---------- */
  resize();
  setActive(0);
  requestAnimationFrame(frame);

  const boot = document.getElementById('boot');
  const start = () => {
    boot.classList.add('done');
    document.body.classList.add('ready');
    document.querySelectorAll('.intro .scramble').forEach((el, n) => setTimeout(() => scramble(el, 1000), 150 + n * 180));
    pushLog('[sys] interfaces up · firewall actif · connexion établie', 'sys');
  };
  if (reduceMotion || sessionStorage.getItem('booted')) {
    boot.style.transition = 'none';
    start();
  } else {
    sessionStorage.setItem('booted', '1');
    setTimeout(start, 1900);
  }
})();
