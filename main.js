/* Schémas réseau du dossier.
   Chaque schéma est décrit par des données (zones, nœuds, liens) puis dessiné en SVG.
   Le tracé avance avec le défilement ; une fois complet, des paquets circulent sur les liens
   et, sur le lien Internet → firewall, les paquets hostiles sont bloqués. */
(() => {
  const NS = 'http://www.w3.org/2000/svg';
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  /* ---------- Icônes (centrées sur 0,0) ---------- */
  const ICONS = {
    cloud: '<path d="M-24 12C-37 12-36-7-22-6C-21-21-1-25 5-12C13-20 27-14 25-2C35 0 33 12 22 12Z"/>',
    firewall: '<rect x="-26" y="-16" width="52" height="32" rx="2"/><path d="M-26-5H26M-26 6H26M-12-16V-5M10-16V-5M-1-5V6M-18-5V6M18-5V6M-10 6V16M12 6V16" fill="none"/>',
    router: '<circle r="18"/><path d="M-11 0H11M0-11V11M7-3 11 0 7 3M-7-3-11 0-7 3M-3 7 0 11 3 7M-3-7 0-11 3-7" fill="none"/>',
    switch: '<rect x="-28" y="-13" width="56" height="26" rx="3"/><path d="M-16-4H14M10-7 14-4 10-1M16 4H-14M-10 1-14 4-10 7" fill="none"/>',
    server: '<rect x="-14" y="-20" width="28" height="40" rx="2"/><path d="M-8-11H8M-8-4H8M-8 3H8" fill="none"/><circle cx="6" cy="12" r="1.6"/>',
    pc: '<rect x="-20" y="-17" width="40" height="27" rx="2"/><path d="M-9 17H9M0 10V17" fill="none"/>',
    phone: '<rect x="-11" y="-19" width="22" height="38" rx="4"/><path d="M-3 13H3" fill="none"/>',
    building: '<rect x="-18" y="-20" width="36" height="40"/><path d="M-11-12h7M4-12h7M-11-3h7M4-3h7M-11 6h7M4 6h7" fill="none"/><rect x="-4" y="12" width="8" height="8"/>',
    school: '<path d="M-23-6 0-20 23-6Z"/><rect x="-18" y="-6" width="36" height="24"/><path d="M-10-1V13M0-1V13M10-1V13" fill="none"/>',
    chip: '<rect x="-18" y="-18" width="36" height="36" rx="3"/><rect x="-9" y="-9" width="18" height="18" rx="1"/><path d="M-11-18V-24M0-18V-24M11-18V-24M-11 18V24M0 18V24M11 18V24M-18-11H-24M-18 0H-24M-18 11H-24M18-11H24M18 0H24M18 11H24" fill="none"/>',
    relays: '<rect x="-30" y="-15" width="60" height="30" rx="2"/>' +
      Array.from({ length: 10 }, (_, i) => `<rect x="${-25 + (i % 5) * 10.5}" y="${i < 5 ? -9 : 2}" width="7" height="7" rx="1"/>`).join(''),
    console: '<path d="M-21-6Q-21-12-13-12H13Q21-12 21-6L24 8Q25 15 18 13L10 6H-10L-18 13Q-25 15-24 8Z"/><path d="M-14-3H-8M-11-6V0" fill="none"/><circle cx="9" cy="-4" r="1.8"/><circle cx="14" cy="-1" r="1.8"/>',
    script: '<rect x="-16" y="-20" width="32" height="40" rx="2"/><path d="M-5-9-10-4-5 1M5-9 10-4 5 1M2-11-2 3M-9 10H9" fill="none"/>',
  };

  /* ---------- Schémas ---------- */
  const DIAGRAMS = {
    parcours: {
      h: 300,
      zones: [
        { x: 24, y: 40, w: 696, h: 230, label: 'Cotonou, Bénin' },
        { x: 750, y: 40, w: 186, h: 230, label: 'Dijon, France' },
      ],
      nodes: [
        { id: 'bac', x: 90, y: 150, type: 'school', label: 'Bac scientifique', sub: '2020–2021', detail: 'Collège Martin Luther King, Bénin.' },
        { id: 'pigier', x: 220, y: 150, type: 'school', label: 'Pigier', sub: '2021–2024', detail: 'Licence pro. Systèmes informatiques et logiciels. Modules CCNA en 2022 et 2024.' },
        { id: 'tc', x: 355, y: 150, type: 'server', label: 'T-Consulting', sub: '2023', detail: 'Stage d’administration Linux, de juillet à septembre 2023.' },
        { id: 'cite', x: 490, y: 150, type: 'building', label: 'Cité ministérielle', sub: '2023–2024', detail: 'Installation et configuration du réseau, de novembre 2023 à avril 2024.' },
        { id: 'ade', x: 630, y: 150, type: 'firewall', label: 'ADE Technologie', sub: 'depuis 2025', sec: true, detail: 'Administration réseaux et sécurité : firewall, VLAN, trafic, services internes.' },
        { id: 'diiage', x: 843, y: 150, type: 'school', label: 'DIIAGE', sub: 'depuis 2026', detail: 'Expert en architectures systèmes, réseaux et sécurité informatique, titre RNCP niveau 7.' },
      ],
      links: [['bac', 'pigier'], ['pigier', 'tc'], ['tc', 'cite'], ['cite', 'ade'], ['ade', 'diiage']],
    },

    ade: {
      h: 440,
      zones: [
        { x: 640, y: 110, w: 290, h: 100, label: 'DMZ' },
        { x: 40, y: 326, w: 270, h: 104, label: 'VLAN 10, administration' },
        { x: 345, y: 326, w: 270, h: 104, label: 'VLAN 20, utilisateurs' },
        { x: 650, y: 326, w: 280, h: 104, label: 'VLAN 30, services internes' },
      ],
      nodes: [
        { id: 'inet', x: 480, y: 52, type: 'cloud', label: 'Internet', detail: 'Trafic entrant non fiable.' },
        { id: 'fw', x: 480, y: 160, type: 'firewall', label: 'fw-01', sub: 'filtrage', sec: true, detail: 'Le firewall applique les règles : il laisse passer le trafic autorisé et bloque le reste.' },
        { id: 'web', x: 800, y: 160, type: 'server', label: 'srv-web', sub: 'services exposés', detail: 'Les services joignables depuis l’extérieur sont isolés dans une DMZ.' },
        { id: 'core', x: 480, y: 262, type: 'switch', label: 'sw-core', sub: 'trunk 802.1Q', detail: 'Le cœur de réseau transporte les VLAN et sépare les usages.' },
        { id: 'v10', x: 175, y: 376, type: 'pc', label: 'postes admin', detail: 'VLAN réservé à l’administration.' },
        { id: 'v20', x: 480, y: 376, type: 'pc', label: 'postes', detail: 'VLAN des utilisateurs.' },
        { id: 'v30', x: 790, y: 376, type: 'server', label: 'serveurs', detail: 'VLAN des services internes, accessible selon les règles.' },
      ],
      links: [['inet', 'fw', { blocked: true }], ['fw', 'web'], ['fw', 'core'], ['core', 'v10', { route: 'v' }], ['core', 'v20'], ['core', 'v30', { route: 'v' }]],
    },

    cite: {
      h: 460,
      zones: [
        { x: 40, y: 290, w: 270, h: 152, label: 'Bâtiment A' },
        { x: 345, y: 290, w: 270, h: 152, label: 'Bâtiment B' },
        { x: 650, y: 290, w: 280, h: 152, label: 'Bâtiment C' },
      ],
      nodes: [
        { id: 'inet', x: 480, y: 46, type: 'cloud', label: 'Internet' },
        { id: 'rt', x: 480, y: 132, type: 'router', label: 'routeur', sub: 'accès Internet', detail: 'Sortie vers Internet pour l’ensemble de la cité.' },
        { id: 'core', x: 480, y: 222, type: 'switch', label: 'sw-core', sub: 'local technique', detail: 'Cœur de réseau qui relie tous les bâtiments.' },
        { id: 'swa', x: 175, y: 334, type: 'switch', label: 'sw-A', sub: 'accès', detail: 'Switch d’accès du bâtiment A.' },
        { id: 'swb', x: 480, y: 334, type: 'switch', label: 'sw-B', sub: 'accès', detail: 'Switch d’accès du bâtiment B.' },
        { id: 'swc', x: 790, y: 334, type: 'switch', label: 'sw-C', sub: 'accès', detail: 'Switch d’accès du bâtiment C.' },
        { id: 'pa', x: 175, y: 408, type: 'pc', label: 'bureaux' },
        { id: 'pb', x: 480, y: 408, type: 'pc', label: 'bureaux' },
        { id: 'pc', x: 790, y: 408, type: 'pc', label: 'bureaux' },
      ],
      links: [['inet', 'rt'], ['rt', 'core'], ['core', 'swa', { route: 'v' }], ['core', 'swb'], ['core', 'swc', { route: 'v' }], ['swa', 'pa'], ['swb', 'pb'], ['swc', 'pc']],
      compact: true,
    },

    wgm: {
      h: 470,
      zones: [{ x: 30, y: 36, w: 600, h: 340, label: 'Réseau WiFi privé créé par le boîtier, sans internet' }],
      nodes: [
        { id: 'apc', x: 130, y: 120, type: 'pc', label: 'App Flutter', sub: 'PC du gérant', detail: 'Écrans gérant et admin, stockage local et journal d’audit.' },
        { id: 'aph', x: 130, y: 280, type: 'phone', label: 'App Flutter', sub: 'téléphone', detail: 'La même application pilote les postes depuis un téléphone.' },
        { id: 'esp', x: 450, y: 200, type: 'chip', label: 'Boîtier ESP32', sub: 'serveur HTTP, minuteur', detail: 'Firmware Arduino : serveur HTTP, minuteur par poste, reprise après coupure.' },
        { id: 'rel', x: 450, y: 320, type: 'relays', label: '10 relais', sub: 'un par poste', detail: 'Chaque relais coupe l’alimentation d’un poste à la fin du temps payé.' },
        { id: 'ps', x: 820, y: 110, type: 'console', label: 'PlayStation' },
        { id: 'xb', x: 820, y: 230, type: 'console', label: 'Xbox' },
        { id: 'gpc', x: 820, y: 350, type: 'pc', label: 'PC de jeu' },
        { id: 'fake', x: 130, y: 425, type: 'script', label: 'Faux boîtier Python', sub: '', detail: 'Simule l’ESP32 avec ses tests, pour développer sans matériel.' },
      ],
      links: [
        ['apc', 'esp', { route: 'h', label: 'HTTP + clé API', lx: 212, ly: 112 }],
        ['aph', 'esp', { route: 'h' }],
        ['esp', 'rel'],
        ['rel', 'ps', { route: 'h', label: 'alimentation', lx: 732, ly: 103 }],
        ['rel', 'xb', { route: 'h' }],
        ['rel', 'gpc', { route: 'h' }],
        ['fake', 'aph', { dashed: true, label: 'tests sans matériel', lx: 205, ly: 360 }],
      ],
    },
  };

  /* ---------- Construction SVG ---------- */
  const el = (tag, attrs = {}, html) => {
    const n = document.createElementNS(NS, tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (html != null) n.innerHTML = html;
    return n;
  };

  function route(a, b, dir) {
    if (a.x === b.x || a.y === b.y) return [[a.x, a.y], [b.x, b.y]];
    // Coude orthogonal, comme sur un schéma réseau
    if (dir === 'v' || (dir !== 'h' && Math.abs(b.y - a.y) >= Math.abs(b.x - a.x) * 0.35)) {
      const my = (a.y + b.y) / 2;
      return [[a.x, a.y], [a.x, my], [b.x, my], [b.x, b.y]];
    }
    const mx = (a.x + b.x) / 2;
    return [[a.x, a.y], [mx, a.y], [mx, b.y], [b.x, b.y]];
  }
  const polyLen = (pts) => pts.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]), 0);
  function pointAt(pts, t) {
    let d = t * polyLen(pts);
    for (let i = 1; i < pts.length; i++) {
      const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
      const seg = Math.hypot(x1 - x0, y1 - y0);
      if (d <= seg) { const f = seg ? d / seg : 0; return [x0 + (x1 - x0) * f, y0 + (y1 - y0) * f]; }
      d -= seg;
    }
    return pts[pts.length - 1];
  }

  const tip = document.getElementById('tip');
  function showTip(node, g) {
    if (!node.detail) return;
    tip.innerHTML = '';
    const b = document.createElement('b'); b.textContent = node.label;
    tip.append(b, document.createTextNode(node.detail));
    tip.hidden = false;
    const r = g.getBoundingClientRect();
    const tw = tip.offsetWidth, th = tip.offsetHeight;
    let x = r.left + r.width / 2 - tw / 2, y = r.top - th - 10;
    if (y < 8) y = r.bottom + 10;
    tip.style.left = clamp(x, 8, innerWidth - tw - 8) + 'px';
    tip.style.top = y + 'px';
  }
  const hideTip = () => { tip.hidden = true; };
  window.addEventListener('scroll', hideTip, { passive: true });

  const figures = [];

  function build(host) {
    const spec = DIAGRAMS[host.dataset.diagram];
    if (!spec) return;
    const caption = host.parentElement.querySelector('figcaption');
    const svg = el('svg', { viewBox: `0 0 960 ${spec.h}`, class: 'dg', role: 'img', 'aria-label': caption ? caption.textContent : '' });

    // Fond quadrillé, comme une feuille de schéma
    const pid = 'grid-' + host.dataset.diagram;
    svg.append(el('defs', {}, `<pattern id="${pid}" width="24" height="24" patternUnits="userSpaceOnUse"><path d="M24 0H0V24" fill="none" stroke="#E9EFF6" stroke-width="1"/></pattern>`));
    svg.append(el('rect', { width: 960, height: spec.h, fill: `url(#${pid})` }));

    const byId = Object.fromEntries(spec.nodes.map((n) => [n.id, n]));
    const gZones = el('g'), gLinks = el('g'), gLabels = el('g'), gPackets = el('g'), gNodes = el('g');
    svg.append(gZones, gLinks, gPackets, gNodes, gLabels);

    const zones = spec.zones.map((z) => {
      const g = el('g', { class: 'zone' });
      g.append(el('rect', { x: z.x, y: z.y, width: z.w, height: z.h, rx: 6 }));
      const t = el('text', { x: z.x + 12, y: z.y + 20 });
      t.textContent = z.label;
      g.append(t);
      gZones.append(g);
      return g;
    });

    // Ordre d'apparition : un nœud apparaît quand le premier lien qui l'atteint est tracé
    const order = {};
    order[spec.links[0][0]] = 0;
    spec.links.forEach(([a, b], i) => {
      if (order[a] == null) order[a] = i;
      if (order[b] == null) order[b] = i + 1;
    });

    const links = spec.links.map(([a, b, opt = {}], i) => {
      const pts = route(byId[a], byId[b], opt.route);
      const d = 'M' + pts.map((p) => p.join(' ')).join('L');
      const path = el('path', { d, class: 'link' + (opt.dashed ? ' dashed' : ''), pathLength: 1 });
      if (!opt.dashed) { path.style.strokeDasharray = '1'; path.style.strokeDashoffset = '1'; }
      gLinks.append(path);
      let label = null;
      if (opt.label) {
        label = el('text', { x: opt.lx, y: opt.ly, class: 'link-label', 'text-anchor': 'middle' });
        label.textContent = opt.label;
        gLabels.append(label);
      }
      return { i, pts, path, label, opt, len: polyLen(pts) };
    });

    const nodes = spec.nodes.map((n) => {
      const g = el('g', { class: 'node' + (n.sec ? ' sec' : ''), transform: `translate(${n.x} ${n.y})` });
      if (n.detail) { g.setAttribute('tabindex', '0'); g.setAttribute('aria-label', `${n.label}. ${n.detail}`); }
      g.append(el('g', { class: 'icon' }, ICONS[n.type] || ICONS.server));
      const off = spec.compact ? 32 : 38;
      const t1 = el('text', { class: 'n-label', y: off }); t1.textContent = n.label; g.append(t1);
      if (n.sub) { const t2 = el('text', { class: 'n-sub', y: off + 14 }); t2.textContent = n.sub; g.append(t2); }
      g.style.transition = 'opacity .35s ease';
      g.addEventListener('pointerenter', () => showTip(n, g));
      g.addEventListener('pointerleave', hideTip);
      g.addEventListener('focus', () => showTip(n, g));
      g.addEventListener('blur', hideTip);
      gNodes.append(g);
      return { g, order: order[n.id] ?? 0 };
    });

    host.append(svg);
    // Sur petit écran, le schéma défile horizontalement : on le centre au départ
    requestAnimationFrame(() => { host.scrollLeft = (host.scrollWidth - host.clientWidth) / 2; });
    figures.push({ host, spec, svg, zones, links, nodes, gPackets, progress: 0, shown: -1, packets: [], autoplay: host.hasAttribute('data-autoplay'), start: 0 });
  }

  /* ---------- Tracé ---------- */
  function render(f, p) {
    if (p <= f.shown) return;
    f.shown = p;
    const L = f.links.length;
    const steps = p * (L + 0.6);
    f.zones.forEach((z) => { z.style.opacity = clamp(p * 4, 0, 1); });
    f.links.forEach((lk) => {
      const lp = clamp(steps - lk.i, 0, 1);
      if (lk.opt.dashed) lk.path.style.opacity = lp;
      else lk.path.style.strokeDashoffset = String(1 - lp);
      if (lk.label) lk.label.style.opacity = lp >= 1 ? 1 : 0;
    });
    f.nodes.forEach((n) => { n.g.style.opacity = steps >= n.order ? 1 : 0; });
    if (p >= 1 && !f.live && !reduceMotion) startPackets(f);
  }

  /* ---------- Paquets ---------- */
  function startPackets(f) {
    f.live = true;
    f.links.forEach((lk) => {
      if (lk.opt.dashed) return;
      const n = lk.opt.blocked ? 2 : 1;
      for (let k = 0; k < n; k++) {
        const c = el('circle', { r: 3.2, class: 'packet' + (lk.opt.blocked ? ' bad' : '') });
        c.style.opacity = '0';
        f.gPackets.append(c);
        f.packets.push({ lk, c, t: -Math.random() * 1.5 - k * 0.8, dir: Math.random() < 0.5 ? 1 : -1, speed: 0.09 + Math.random() * 0.05 });
      }
    });
  }

  function tickPackets(f, dt) {
    for (const pk of f.packets) {
      pk.t += (pk.speed * dt) / pk.lk.len;
      if (pk.t < 0) continue;
      const blocked = pk.lk.opt.blocked;
      const end = blocked ? 0.86 : 1;
      if (pk.t >= end) {
        if (blocked) flashBlock(f, pointAt(pk.lk.pts, end));
        pk.t = -0.4 - Math.random() * 1.6;
        pk.dir = blocked ? 1 : (Math.random() < 0.5 ? 1 : -1);
        pk.c.style.opacity = '0';
        continue;
      }
      const t = pk.dir === 1 || blocked ? pk.t : 1 - pk.t;
      const [x, y] = pointAt(pk.lk.pts, t);
      pk.c.setAttribute('cx', x.toFixed(1));
      pk.c.setAttribute('cy', y.toFixed(1));
      pk.c.style.opacity = '1';
    }
  }

  function flashBlock(f, [x, y]) {
    const g = el('g', { transform: `translate(${x} ${y})` });
    g.append(el('path', { d: 'M-5-5L5 5M5-5-5 5', class: 'blocked' }));
    f.gPackets.append(g);
    g.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 700, easing: 'ease-out' }).onfinish = () => g.remove();
  }

  /* ---------- Mode panneau : n'afficher qu'une partie du dossier ---------- */
  const only = new URLSearchParams(location.search).get('only');
  if (only) {
    const keep = {
      profil: ['.cover', '#fig-parcours', '#profil'],
      parcours: ['#parcours'],
      projets: ['#projets'],
      formation: ['#formation'],
      competences: ['#competences'],
      contact: ['#contact'],
    }[only];
    if (keep) {
      const main = document.querySelector('main');
      const shown = new Set(keep.map((s) => main.querySelector(s)).filter(Boolean));
      [...main.children].forEach((c) => { if (!shown.has(c)) c.hidden = true; });
    }
  }

  /* ---------- Boucle ---------- */
  document.querySelectorAll('[data-diagram]').forEach(build);

  let last = performance.now();
  const t0 = last;
  function loop(now) {
    const dt = Math.min(64, now - last); last = now;
    const H = innerHeight;
    for (const f of figures) {
      let p;
      if (reduceMotion) p = 1;
      else if (f.autoplay) p = clamp((now - t0 - 250) / 2200, 0, 1);
      else {
        const r = f.host.getBoundingClientRect();
        p = clamp((H * 0.92 - r.top) / (r.height * 0.85 + H * 0.15), 0, 1);
      }
      render(f, p);
      if (f.live) {
        const r = f.host.getBoundingClientRect();
        if (r.bottom > 0 && r.top < H) tickPackets(f, dt);
      }
    }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  /* ---------- Sommaire : section en cours ---------- */
  const tocLinks = [...document.querySelectorAll('.toc a[href^="#"]')];
  const targets = tocLinks.map((a) => document.querySelector(a.getAttribute('href'))).filter(Boolean);
  function updateToc() {
    let current = targets[0];
    for (const t of targets) if (t.getBoundingClientRect().top < innerHeight * 0.35) current = t;
    tocLinks.forEach((a) => a.classList.toggle('active', a.getAttribute('href') === '#' + current.id));
  }
  window.addEventListener('scroll', updateToc, { passive: true });
  updateToc();
})();
