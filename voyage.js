/* Le voyage : pendant que l'on fait défiler les sauts, la carte reste à l'écran
   et une caméra suit le paquet. Zoom sur Cotonou pour les sauts 1 à 5, vol au-dessus
   du Sahara et de la Méditerranée, zoom sur Dijon, puis cap sur « votre équipe ? ». */
(() => {
  const M = window.ROUTE_MAP;
  const svg = document.getElementById('voyageMap');
  if (!M || !svg) return;
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const NS = 'http://www.w3.org/2000/svg';
  const { W, H, px, poly } = M;
  const P = (ll) => px(...ll).map(Number);
  const [cx, cy] = P(M.COTONOU), [dx, dy] = P(M.DIJON), [ax, ay] = P(M.AUTUN), [nx, ny] = P(M.NEXT);

  /* ---------- Carte ---------- */
  svg.innerHTML = `
    <defs><clipPath id="v-frame"><rect width="${W}" height="${H}"/></clipPath></defs>
    <g clip-path="url(#v-frame)">
      ${M.grat.join('')}
      <path class="m-land" d="${poly(M.AFRICA)}"/>
      <path class="m-land" d="${poly(M.EUROPE)}"/>
      ${M.ISLANDS.map((p) => `<path class="m-land" d="${poly(p)}"/>`).join('')}
      <path class="m-route-ghost" d="${M.routeD}"/>
      <path class="m-route" id="v-route" d="${M.routeD}"/>
      <path class="m-route-next" id="v-next" d="${M.nextD}"/>
    </g>
    <g id="v-labels"></g>`;

  const route = svg.querySelector('#v-route'), next = svg.querySelector('#v-next');
  const labelsG = svg.querySelector('#v-labels');
  const len = route.getTotalLength(), lenNext = next.getTotalLength();
  route.style.strokeDasharray = len;
  next.style.opacity = '0';

  // Éléments dont la taille reste constante à l'écran, quel que soit le zoom
  const pins = [];
  function add(tag, attrs, anchor, offset, text) {
    const el = document.createElementNS(NS, tag);
    for (const k in attrs) el.setAttribute(k, attrs[k]);
    if (text) el.textContent = text;
    labelsG.append(el);
    pins.push({ el, tag, anchor, offset, r: attrs.r ? +attrs.r : 0 });
    return el;
  }
  const seaLabel = (ll, text) => add('text', { class: 'm-sea-label', 'text-anchor': 'middle' }, P(ll), [0, 0], text);
  seaLabel([-14, 41], 'Océan Atlantique');
  seaLabel([6.5, 38.3], 'Méditerranée');
  seaLabel([1.5, 3.2], 'Golfe de Guinée');
  seaLabel([2, 24], 'Sahara');

  const teamRing = add('circle', { class: 'v-team', r: 9 }, [nx, ny], [0, 0]);
  const teamText = add('text', { class: 'v-team-text', 'text-anchor': 'middle' }, [nx, ny], [0, -18], 'votre équipe ?');
  add('circle', { class: 'v-city', r: 3.5 }, [ax, ay], [0, 0]);
  add('text', { class: 'v-sub', 'text-anchor': 'end' }, [ax, ay], [-9, 16], 'Autun');
  add('circle', { class: 'v-city', r: 5 }, [dx, dy], [0, 0]);
  add('text', { class: 'v-city-text' }, [dx, dy], [12, 5], 'Dijon');
  const hubRing = add('circle', { class: 'v-ring', r: 11 }, [cx, cy], [0, 0]);
  add('circle', { class: 'v-city', r: 5 }, [cx, cy], [0, 0]);
  add('text', { class: 'v-city-text' }, [cx, cy], [14, 5], 'Cotonou');

  // Les cinq sauts de Cotonou, empilés à côté de la ville
  const hops = M.hops;
  const stack = hops.slice(0, 5).map((h, i) =>
    add('text', { class: 'v-stack' }, [cx, cy], [16, 30 + i * 19], `${h.n}  ${h.host}`));
  // Photo du Monument de l'Amazone, affichée tant que la caméra est sur Cotonou ;
  // un clic l'ouvre en grand
  const amazonPhoto = document.getElementById('amazone');
  const viewer = document.getElementById('amazoneViewer');
  const openBtn = document.getElementById('amazoneOpen');
  if (viewer && openBtn && viewer.showModal) {
    openBtn.addEventListener('click', () => viewer.showModal());
    document.querySelectorAll('.js-amazone-open').forEach((b) => b.addEventListener('click', () => viewer.showModal()));
    document.getElementById('viewerClose').addEventListener('click', () => viewer.close());
    viewer.addEventListener('click', (e) => { if (e.target === viewer) viewer.close(); });
  }

  const packet = add('circle', { class: 'm-packet', r: 6 }, [cx, cy], [0, 0]);

  /* ---------- Caméra ---------- */
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  // largeur visible (unités de carte) et centre, pour chaque saut
  const KEYS = [
    { x: cx + 30, y: cy - 5, w: 260 },
    { x: cx + 28, y: cy, w: 230 },
    { x: cx + 26, y: cy + 5, w: 210 },
    { x: cx + 26, y: cy + 8, w: 200 },
    { x: cx + 26, y: cy + 8, w: 200 },
    { x: dx + 30, y: dy + 10, w: 220 },
    { x: (dx + nx) / 2 + 10, y: (dy + ny) / 2, w: 330 },
  ];

  // distance réelle Cotonou → Dijon (formule de haversine)
  const R = 6371, rad = (d) => (d * Math.PI) / 180;
  const [lo1, la1] = M.COTONOU, [lo2, la2] = M.DIJON;
  const hav = Math.sin(rad(la2 - la1) / 2) ** 2 + Math.cos(rad(la1)) * Math.cos(rad(la2)) * Math.sin(rad(lo2 - lo1) / 2) ** 2;
  const DIST = 2 * R * Math.asin(Math.sqrt(hav));

  const hud = {
    hop: document.getElementById('hudHop'), host: document.getElementById('hudHost'),
    pos: document.getElementById('hudPos'), dist: document.getElementById('hudDist'),
  };
  const fmt = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });
  const deg = (v, pos, neg) => `${Math.abs(v).toFixed(2).replace('.', ',')}° ${v >= 0 ? pos : neg}`;

  let cam = { ...KEYS[0] }, target = { ...KEYS[0] }, t = 0, active = -1;

  function scrollT() {
    const anchor = innerHeight * 0.45;
    const centers = hops.map((h) => { const r = h.li.getBoundingClientRect(); return r.top + Math.min(r.height, innerHeight) * 0.35; });
    if (anchor <= centers[0]) return 0;
    for (let i = 0; i < centers.length - 1; i++) {
      if (anchor < centers[i + 1]) return i + (anchor - centers[i]) / (centers[i + 1] - centers[i]);
    }
    return centers.length - 1;
  }

  function frame() {
    t = clamp(scrollT(), 0, hops.length - 1);
    const i = Math.floor(t), f = t - i;
    const a = KEYS[i], b = KEYS[Math.min(i + 1, KEYS.length - 1)];

    // position du paquet et cible de la caméra
    let pk;
    if (t <= 4) {
      pk = [cx, cy];
      target = { x: lerp(a.x, b.x, f), y: lerp(a.y, b.y, f), w: lerp(a.w, b.w, f) };
    } else if (t < 5) {
      const e = ease(f);
      const p = route.getPointAtLength(len * e);
      pk = [p.x, p.y];
      // la caméra suit le paquet et prend de la hauteur au milieu du vol
      target = { x: lerp(p.x, lerp(a.x, b.x, e), 0.35), y: lerp(p.y, lerp(a.y, b.y, e), 0.35), w: lerp(a.w, b.w, e) + 640 * Math.sin(Math.PI * e) };
    } else {
      const e = ease(f);
      const p = next.getPointAtLength(lenNext * e);
      pk = [p.x, p.y];
      target = { x: lerp(a.x, b.x, e), y: lerp(a.y, b.y, e), w: lerp(a.w, b.w, e) };
    }

    const k = reduceMotion ? 1 : 0.14;
    cam.x += (target.x - cam.x) * k; cam.y += (target.y - cam.y) * k; cam.w += (target.w - cam.w) * k;

    const rect = svg.getBoundingClientRect();
    const aspect = rect.height / Math.max(1, rect.width);
    const zoomK = rect.width < 560 ? 1.8 : 1; // sur téléphone, on recule un peu la caméra
    const vw = cam.w * zoomK, vh = vw * aspect;
    // sur téléphone, on décale la vue pour laisser la place aux étiquettes à droite de Cotonou
    const shiftX = rect.width < 560 ? 80 * (vw / Math.max(1, rect.width)) * clamp(1 - (t - 4), 0, 1) : 0;
    svg.setAttribute('viewBox', `${(cam.x - vw / 2 + shiftX).toFixed(1)} ${(cam.y - vh / 2).toFixed(1)} ${vw.toFixed(1)} ${vh.toFixed(1)}`);
    const s = vw / Math.max(1, rect.width); // unités de carte par pixel écran
    svg.style.setProperty('--s', s.toFixed(4));

    // route tracée jusqu'au paquet
    const drawn = t <= 4 ? 0 : t < 5 ? ease(f) : 1;
    route.style.strokeDashoffset = len * (1 - drawn);
    next.style.opacity = t > 5 ? Math.min(1, (t - 5) * 3) : 0;

    // éléments à taille constante
    for (const p of pins) {
      const [x0, y0] = p.el === packet ? pk : p.anchor;
      if (p.tag === 'circle') {
        p.el.setAttribute('cx', x0); p.el.setAttribute('cy', y0); p.el.setAttribute('r', p.r * s);
      } else {
        p.el.setAttribute('x', x0 + p.offset[0] * s); p.el.setAttribute('y', y0 + p.offset[1] * s);
      }
    }
    const stackOn = clamp(1 - (t - 4) * 2, 0, 1);
    stack.forEach((el, n) => {
      el.style.opacity = stackOn * (n === Math.round(t) ? 1 : 0.55);
      el.classList.toggle('on', n === Math.round(t));
    });
    if (amazonPhoto) amazonPhoto.classList.toggle('show', t < 4.4);
    hubRing.style.opacity = t <= 4.2 ? 1 : 0.3;
    teamRing.style.opacity = teamText.style.opacity = t > 5.3 ? 1 : 0.35;

    // tableau de bord
    const n = Math.round(t);
    if (n !== active) {
      active = n;
      hops.forEach((h, j) => h.li.classList.toggle('active', j === n));
      hud.hop.textContent = `${n + 1} sur ${hops.length}`;
      hud.host.textContent = hops[n].host;
    }
    const lon = pk[0] / (W / 42) - 20, lat = 53 - pk[1] / (H / 52);
    hud.pos.textContent = `${deg(lat, 'N', 'S')}, ${deg(lon, 'E', 'O')}`;
    hud.dist.textContent = t >= 5 ? `${fmt.format(DIST)} km, puis ?` : `${fmt.format(DIST * drawn)} km`;

    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
