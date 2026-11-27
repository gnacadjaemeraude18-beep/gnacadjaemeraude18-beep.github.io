/* Accueil : un traceroute du parcours, tracé en même temps sur une carte Cotonou → Dijon.
   La carte est dessinée à la main (côtes simplifiées), sans bibliothèque. */
(() => {
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const NS = 'http://www.w3.org/2000/svg';

  /* ---------- Projection ---------- */
  const LON0 = -20, LON1 = 22, LAT0 = 1, LAT1 = 53;
  const KY = 20, KX = KY * Math.cos((30 * Math.PI) / 180);
  const W = Math.round((LON1 - LON0) * KX), H = (LAT1 - LAT0) * KY;
  const px = (lon, lat) => [((lon - LON0) * KX).toFixed(1), ((LAT1 - lat) * KY).toFixed(1)];
  const poly = (pts) => 'M' + pts.map(([lo, la]) => px(lo, la).join(' ')).join('L') + 'Z';

  /* ---------- Côtes simplifiées (longitude, latitude) ---------- */
  const AFRICA = [
    [-5.8, 35.8], [-0.6, 35.7], [3.0, 36.8], [7.8, 36.9], [10.2, 36.8], [11.0, 37.1], [10.6, 36.4], [10.8, 34.7],
    [10.1, 33.9], [11.0, 33.7], [13.2, 32.9], [15.1, 32.4], [16.6, 31.2], [19.0, 30.3], [20.0, 32.1], [22.0, 32.9],
    [22.0, 0.0], [9.5, 0.0], [9.6, 1.0], [9.7, 4.0], [8.5, 4.6], [6.0, 4.3], [5.0, 5.8], [3.4, 6.45], [2.4, 6.35],
    [1.2, 6.1], [-0.2, 5.6], [-2.1, 4.75], [-4.0, 5.3], [-7.5, 4.4], [-10.8, 6.3], [-13.2, 8.5], [-13.7, 9.5],
    [-15.6, 11.9], [-17.4, 14.7], [-16.5, 16.0], [-16.0, 18.1], [-16.5, 19.5], [-17.0, 20.8], [-15.9, 23.7],
    [-14.5, 26.1], [-12.9, 27.9], [-11.0, 28.7], [-9.6, 30.4], [-9.8, 31.5], [-9.2, 32.3], [-7.6, 33.6],
    [-6.8, 34.0], [-6.2, 35.2],
  ];
  const EUROPE = [
    [-5.4, 36.1], [-4.4, 36.7], [-2.4, 36.8], [-2.2, 36.7], [-1.0, 37.6], [-0.5, 38.3], [0.2, 38.7], [-0.3, 39.5],
    [0.0, 40.0], [0.9, 40.7], [1.25, 41.1], [2.2, 41.4], [3.3, 42.3], [3.05, 42.7], [3.7, 43.4], [4.6, 43.4],
    [5.4, 43.3], [5.9, 43.1], [7.3, 43.7], [8.9, 44.4], [9.8, 44.1], [10.3, 43.5], [10.5, 42.9], [12.3, 41.75],
    [13.6, 41.2], [14.3, 40.8], [14.8, 40.6], [15.6, 40.0], [16.1, 38.9], [15.65, 38.1], [16.1, 38.0], [17.1, 38.9],
    [17.2, 40.5], [18.0, 40.1], [18.4, 39.8], [18.5, 40.15], [17.95, 40.65], [16.9, 41.1], [16.2, 41.9],
    [14.2, 42.45], [13.5, 43.6], [12.6, 44.05], [12.4, 44.9], [12.3, 45.4], [13.75, 45.65], [13.6, 45.1],
    [14.4, 45.3], [15.2, 44.1], [16.4, 43.5], [18.1, 42.65], [18.7, 42.4], [19.45, 41.3], [19.5, 40.45],
    [20.2, 39.6], [20.75, 38.95], [21.2, 38.3], [22.0, 37.9], [22.0, 54.0], [6.8, 54.0], [6.8, 53.3], [4.8, 52.9],
    [4.4, 52.2], [4.0, 51.9], [3.4, 51.4], [2.4, 51.05], [1.85, 50.95], [1.6, 50.7], [1.6, 50.2], [1.1, 49.9],
    [0.1, 49.5], [-0.3, 49.3], [-1.25, 49.4], [-1.6, 49.65], [-1.95, 49.7], [-1.6, 48.8], [-2.0, 48.65],
    [-3.0, 48.8], [-4.0, 48.7], [-4.75, 48.4], [-4.5, 48.2], [-4.75, 48.0], [-4.2, 47.8], [-3.4, 47.7],
    [-2.8, 47.5], [-2.2, 47.25], [-2.0, 46.8], [-1.2, 46.15], [-1.1, 45.6], [-1.25, 44.65], [-1.55, 43.45],
    [-2.0, 43.3], [-2.9, 43.4], [-3.8, 43.45], [-5.7, 43.55], [-7.0, 43.55], [-8.0, 43.7], [-8.4, 43.35],
    [-9.3, 42.9], [-8.8, 42.2], [-8.65, 41.15], [-8.75, 40.6], [-9.0, 39.6], [-9.5, 38.8], [-9.15, 38.7],
    [-8.9, 38.5], [-8.85, 37.95], [-9.0, 37.0], [-7.95, 37.0], [-6.95, 37.2], [-6.3, 36.5], [-5.6, 36.0],
  ];
  const ISLANDS = [
    // Grande-Bretagne et Irlande (coupées par le cadre)
    [[-5.7, 50.05], [-4.2, 50.35], [-3.4, 50.6], [-2.4, 50.6], [-1.3, 50.75], [0.1, 50.75], [1.4, 51.15], [1.4, 51.4],
      [0.9, 51.6], [1.7, 52.5], [1.75, 52.95], [0.3, 53.4], [0.0, 54.0], [-3.0, 54.0], [-3.0, 53.4], [-4.6, 53.3],
      [-4.5, 52.8], [-4.1, 52.3], [-5.2, 51.8], [-4.2, 51.6], [-3.1, 51.5], [-2.7, 51.55], [-3.6, 51.2], [-4.2, 51.2], [-5.0, 50.9]],
    [[-6.0, 54.0], [-6.0, 53.2], [-6.4, 52.2], [-7.5, 52.1], [-9.5, 51.6], [-10.3, 52.1], [-9.9, 53.3], [-10.0, 54.0]],
    // Corse, Sardaigne, Sicile, Majorque
    [[9.4, 43.0], [9.55, 42.6], [9.4, 41.4], [9.1, 41.4], [8.6, 41.9], [8.7, 42.6], [9.3, 42.7]],
    [[9.2, 41.25], [9.8, 40.9], [9.65, 39.5], [9.0, 39.1], [8.4, 38.9], [8.4, 39.7], [8.2, 40.6], [8.6, 41.0]],
    [[12.4, 37.8], [13.4, 38.2], [15.65, 38.25], [15.1, 37.0], [15.1, 36.7], [14.3, 37.0], [12.6, 37.6]],
    [[2.4, 39.6], [3.1, 39.95], [3.45, 39.7], [3.0, 39.3], [2.6, 39.5]],
  ];

  const COTONOU = [2.43, 6.37], DIJON = [5.04, 47.32], AUTUN = [4.30, 46.95], NEXT = [12.5, 50.6];

  /* ---------- Dessin de la carte ---------- */
  const svg = document.getElementById('map');
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);

  const grat = [];
  for (let lon = -20; lon <= 20; lon += 10) { const [x] = px(lon, 0); grat.push(`<path class="m-grat" d="M${x} 0V${H}"/><text class="m-grat-label" x="${+x + 4}" y="${H - 8}">${Math.abs(lon)}°${lon < 0 ? 'O' : lon > 0 ? 'E' : ''}</text>`); }
  for (let lat = 10; lat <= 50; lat += 10) { const [, y] = px(0, lat); grat.push(`<path class="m-grat" d="M0 ${y}H${W}"/><text class="m-grat-label" x="6" y="${+y - 5}">${lat}°N</text>`); }

  const label = (lon, lat, text, cls, anchor = 'middle') => { const [x, y] = px(lon, lat); return `<text class="${cls}" x="${x}" y="${y}" text-anchor="${anchor}">${text}</text>`; };
  const [cx, cy] = px(...COTONOU), [dx, dy] = px(...DIJON), [ax, ay] = px(...AUTUN), [nx, ny] = px(...NEXT);
  // Arc Cotonou → Dijon, légèrement courbé comme une route aérienne
  const [kx, ky] = px(-7, 27);
  const routeD = `M${cx} ${cy}Q${kx} ${ky} ${dx} ${dy}`;
  const nextD = `M${dx} ${dy}Q${(+dx + +nx) / 2} ${+ny - 40} ${nx} ${ny}`;

  svg.innerHTML = `
    <defs><clipPath id="frame"><rect width="${W}" height="${H}"/></clipPath></defs>
    <g clip-path="url(#frame)">
      ${grat.join('')}
      <path class="m-land" d="${poly(AFRICA)}"/>
      <path class="m-land" d="${poly(EUROPE)}"/>
      ${ISLANDS.map((p) => `<path class="m-land" d="${poly(p)}"/>`).join('')}
      ${label(-14, 41, 'Océan Atlantique', 'm-sea-label')}
      ${label(6.5, 38.3, 'Méditerranée', 'm-sea-label')}
      ${label(1.5, 3.2, 'Golfe de Guinée', 'm-sea-label')}
      ${label(2, 24, 'Sahara', 'm-sea-label')}
      <path id="route" class="m-route" d="${routeD}"/>
      <path id="routeNext" class="m-route-next" d="${nextD}"/>
      <g class="m-city m-hub" id="hubCotonou">
        <circle class="ring" cx="${cx}" cy="${cy}" r="9"/>
        <circle cx="${cx}" cy="${cy}" r="4.5"/>
        <text x="${+cx + 14}" y="${+cy + 5}">Cotonou</text>
        <text class="m-sub" x="${+cx + 14}" y="${+cy + 22}">sauts 1 à 5</text>
      </g>
      <g class="m-city" id="cityDijon">
        <circle cx="${dx}" cy="${dy}" r="4.5"/>
        <text x="${+dx + 12}" y="${+dy + 5}">Dijon</text>
        <text class="m-sub" x="${+dx + 12}" y="${+dy + 21}">saut 6</text>
      </g>
      <g class="m-city">
        <circle cx="${ax}" cy="${ay}" r="3"/>
        <text class="m-sub" x="${+ax - 9}" y="${+ay + 16}" text-anchor="end">Autun</text>
      </g>
      <g class="m-next" id="nextTeam">
        <circle cx="${nx}" cy="${ny}" r="8"/>
        <text x="${nx}" y="${+ny - 16}" text-anchor="middle">votre équipe ?</text>
      </g>
      <circle id="packet" class="m-packet" r="5" cx="${cx}" cy="${cy}"/>
    </g>`;

  const route = svg.querySelector('#route'), routeNext = svg.querySelector('#routeNext');
  const packet = svg.querySelector('#packet'), hub = svg.querySelector('#hubCotonou');
  const dijon = svg.querySelector('#cityDijon'), team = svg.querySelector('#nextTeam');
  const len = route.getTotalLength();
  route.style.strokeDasharray = `${len}`;
  route.style.strokeDashoffset = `${len}`;

  /* ---------- Traceroute ---------- */
  const trace = document.getElementById('trace');
  const hops = [...document.querySelectorAll('.hop')].map((li, i) => ({
    n: i + 1, id: li.id, host: li.dataset.host, when: li.dataset.when, where: li.dataset.where,
    dur: { 1: '1 an', 2: '3 ans', 3: '3 mois', 4: '6 mois', 5: 'en cours', 6: 'en cours' }[i + 1] || 'en attente',
    li,
  }));

  const span = (text, cls) => { const s = document.createElement('span'); if (cls) s.className = cls; s.textContent = text; return s; };
  const pad = (s, n) => s + ' '.repeat(Math.max(1, n - [...s].length));

  function hopLine(h) {
    const a = document.createElement('a');
    a.href = `#${h.id}`;
    const wait = h.where === 'next';
    a.append(
      span(String(h.n).padStart(2, ' ') + '  '),
      span(pad(h.host, 26), wait ? 'wait' : 'host'),
      span(pad(h.when, 15), wait ? 'wait' : ''),
      span(wait ? 'en attente de réponse' : h.dur, 'dim'),
    );
    a.addEventListener('click', (e) => {
      e.preventDefault();
      h.li.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
      h.li.classList.add('flash');
      setTimeout(() => h.li.classList.remove('flash'), 1400);
      history.replaceState(null, '', `#${h.id}`);
    });
    a.addEventListener('mouseenter', () => mark(h.where, true));
    a.addEventListener('mouseleave', () => mark(h.where, false));
    return a;
  }

  function mark(where, on) {
    const el = where === 'cotonou' ? hub : where === 'dijon' ? dijon : team;
    el.style.transform = on ? 'scale(1)' : '';
    el.style.filter = on ? 'drop-shadow(0 0 6px rgba(194,65,12,.55))' : '';
  }

  const COMMAND = 'traceroute stage-infra.votre-equipe';
  const sleep = (ms) => new Promise((r) => setTimeout(r, reduceMotion ? 0 : ms));
  const nl = () => trace.append('\n');

  function animate(el, from, to, ms, set) {
    return new Promise((resolve) => {
      if (reduceMotion) { set(to); return resolve(); }
      const t0 = performance.now();
      const step = (t) => {
        const p = Math.min(1, (t - t0) / ms);
        const e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
        set(from + (to - from) * e);
        if (p < 1) requestAnimationFrame(step); else resolve();
      };
      requestAnimationFrame(step);
    });
  }

  function pulse() {
    if (reduceMotion) return;
    hub.querySelector('.ring').animate([{ r: 9, opacity: 1 }, { r: 22, opacity: 0 }], { duration: 700, easing: 'ease-out' });
  }

  async function run() {
    routeNext.style.opacity = '0';
    team.style.opacity = '0';
    dijon.style.opacity = reduceMotion ? '1' : '0.35';

    trace.append(span('$ ', 'dim'));
    const cmd = span('', 'cmd');
    trace.append(cmd);
    for (const ch of COMMAND) { cmd.textContent += ch; await sleep(28); }
    nl();
    await sleep(250);
    trace.append(span(`traceroute vers stage-infra.votre-equipe, ${hops.length} sauts max`, 'dim'));
    nl();

    for (const h of hops) {
      if (h.where === 'dijon') {
        // le grand saut : Cotonou → Dijon
        await animate(route, len, 0, 1600, (v) => {
          route.style.strokeDashoffset = v;
          const p = route.getPointAtLength(len - v);
          packet.setAttribute('cx', p.x); packet.setAttribute('cy', p.y);
        });
        dijon.style.opacity = '1';
      } else if (h.where === 'next') {
        await sleep(500);
        routeNext.style.transition = 'opacity .6s'; team.style.transition = 'opacity .6s';
        routeNext.style.opacity = '1'; team.style.opacity = '1';
        packet.style.opacity = '0';
      } else {
        pulse();
        await sleep(420);
      }
      trace.append(hopLine(h));
      nl();
    }
    await sleep(200);
    trace.append(span('$ ', 'dim'), span('', 'caret'));
    if (reduceMotion) { route.style.strokeDashoffset = 0; packet.style.opacity = '0'; }
  }
  run();

  // Données partagées avec la carte du voyage (voyage.js)
  window.ROUTE_MAP = { W, H, px, poly, AFRICA, EUROPE, ISLANDS, COTONOU, DIJON, AUTUN, NEXT, grat, label, routeD, nextD, hops };
})();
