/* Le parcours présenté comme une capture réseau.
   Chaque paquet est une étape ; ses couches se déplient ; les octets du champ choisi
   sont surlignés ; le filtre d'affichage fonctionne vraiment. */
(() => {
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (id) => document.getElementById(id);

  /* ---------- Données (tirées du CV et du dépôt WGM) ---------- */
  // cat : exp, edu, cert, proj, skill, contact. color : classe de couleur de ligne.
  const PACKETS = [
    {
      time: '2020–2021', src: 'Collège M. L. King', dst: 'Bénin', proto: 'EDU', cat: 'edu', dur: '1 an',
      info: 'Baccalauréat scientifique',
      place: 'Collège Martin Luther King, Bénin', role: 'Baccalauréat scientifique',
      data: [['Diplôme', 'Baccalauréat scientifique']],
    },
    {
      time: '2021–2024', src: 'Pigier', dst: 'Bénin', proto: 'EDU', cat: 'edu', dur: '3 ans',
      info: 'Licence pro. Systèmes informatiques et logiciels (SIL)',
      place: 'Pigier, Bénin', role: 'Licence professionnelle SIL',
      data: [['Contenu', 'Conception, gestion et mise en œuvre de solutions réseau et logicielles.']],
    },
    {
      time: 'oct. 2022', src: 'Pigier', dst: 'Cotonou', proto: 'CCNA', cat: 'cert', dur: '2 mois',
      info: 'CCNA : Introduction to Networks',
      place: 'Pigier, Cotonou', role: 'Formation Cisco',
      data: [['Module', 'CCNA : Introduction to Networks'], ['Période', 'octobre à novembre 2022']],
    },
    {
      time: 'juil. 2023', src: 'T-Consulting', dst: 'srv-linux', proto: 'SSH', cat: 'exp', dur: '3 mois',
      info: 'Stagiaire, administration Linux',
      place: 'T-Consulting, Cotonou', role: 'Stagiaire',
      period: 'juillet à septembre 2023',
      data: [['Mission', 'Gestion des fichiers et des utilisateurs.'], ['Mission', 'Installation de logiciels.']],
    },
    {
      time: 'nov. 2023', src: 'T-Consulting', dst: 'Cité ministérielle', proto: 'LAN', cat: 'exp', dur: '6 mois',
      info: 'Stagiaire en réseautage bâtiment, cité ministérielle de Cotonou',
      place: 'T-Consulting, Cotonou', role: 'Stagiaire en réseautage bâtiment',
      period: 'novembre 2023 à avril 2024',
      data: [['Mission', 'Installation et configuration de l’infrastructure réseau de la cité ministérielle de Cotonou.']],
    },
    {
      time: 'avr. 2024', src: 'Pigier', dst: 'Cotonou', proto: 'CCNA', cat: 'cert', dur: '2 mois',
      info: 'CCNA : Enterprise Networking, Security, and Automation',
      place: 'Pigier, Cotonou', role: 'Formation Cisco',
      data: [['Module', 'CCNA : Enterprise Networking, Security, and Automation'], ['Période', 'avril à mai 2024']],
    },
    {
      time: 'avr. 2025', src: 'ADE Technologie', dst: 'fw-01', proto: 'SEC', cat: 'exp', color: 'sec', dur: 'en cours',
      info: 'Stagiaire en administration réseaux et sécurité',
      place: 'ADE Technologie, Cotonou', role: 'Stagiaire en administration réseaux et sécurité',
      period: 'depuis avril 2025',
      data: [
        ['Mission', 'Configuration et suivi des équipements réseau et firewall.'],
        ['Mission', 'Optimisation du trafic.'],
        ['Mission', 'Gestion des VLAN.'],
        ['Mission', 'Sécurisation des services internes.'],
      ],
    },
    {
      time: 'mai 2025', src: 'ADE Technologie', dst: 'Cotonou', proto: 'CCNA', cat: 'cert', dur: '4 mois',
      info: 'CCNA, préparation à la certification',
      place: 'ADE Technologie, Cotonou', role: 'Préparation à la certification CCNA',
      data: [['Période', 'mai à août 2025']],
    },
    {
      time: '2026', src: 'DIIAGE, CUCDB', dst: 'Dijon', proto: 'EDU', cat: 'edu', dur: 'en cours',
      info: 'Expert en architectures systèmes, réseaux et sécurité informatique (Bac+5)',
      place: 'DIIAGE, CUCDB, Dijon', role: 'Expert en architectures systèmes, réseaux et sécurité informatique',
      period: 'depuis 2026',
      data: [
        ['Titre', 'RNCP niveau 7 (Bac+5)'],
        ['Contenu', 'Infrastructures systèmes, réseaux et cloud.'],
        ['Méthode', 'Pédagogie par projets réels.'],
      ],
    },
    {
      time: 'oct. 2026', src: 'Cisco', dst: 'Certificat', proto: 'CERT', cat: 'cert', dur: '',
      info: 'Introduction to Cybersecurity',
      place: 'Cisco', role: 'Formation obtenue en octobre 2026',
      data: [['Intitulé', 'Introduction to Cybersecurity']],
    },
    {
      time: 'oct. 2026', src: 'Anthropic', dst: 'Certificat', proto: 'CERT', cat: 'cert', dur: '',
      info: 'AI Fluency for Students',
      place: 'Anthropic, Claude Academy', role: 'Formation obtenue en octobre 2026',
      data: [['Intitulé', 'AI Fluency for Students']],
    },
    {
      time: 'projet', src: 'app-flutter', dst: 'esp32-wgm', proto: 'HTTP', cat: 'proj', dur: '',
      info: 'WGM, Winner Game Manager : gestion automatisée de salles de jeux',
      place: 'Projet professionnel, code public', role: 'Conception et développement',
      data: [
        ['Principe', 'Un boîtier ESP32 coupe le courant d’un poste (PlayStation, Xbox, PC) quand le temps payé est écoulé.'],
        ['Pilotage', 'Une application Flutter pilote les postes depuis un PC ou un téléphone.'],
        ['Réseau', 'Le boîtier crée son propre WiFi privé : tout fonctionne sans internet.'],
        ['Matériel', '10 relais, serveur HTTP, minuteur, reprise après coupure.'],
        ['Sécurité', 'Routes /activate, /stop, /resume et /update protégées par clé API, secrets hors du dépôt.'],
        ['Tests', 'Faux boîtier en Python avec ses tests, pour développer sans matériel.'],
        ['Livraison', 'Compilation Windows, installateur Inno Setup, guide d’installation client.'],
        ['Outils', 'ESP32, Arduino, Flutter, Dart, Python, Inno Setup'],
      ],
      link: { href: 'https://github.com/gnacadjaemeraude18-beep/WGM', label: 'Voir le code sur GitHub' },
    },
    {
      time: 'DIIAGE', src: 'pve-01', dst: 'vm', proto: 'VIRT', cat: 'proj', color: 'school', dur: '',
      info: 'Projet d’école DIIAGE : virtualisation sous Proxmox VE',
      place: 'Projet d’école, DIIAGE (Dijon)', role: 'Virtualisation',
      data: [['Ce qu’il fait', 'Un hyperviseur qui héberge des machines virtuelles et des conteneurs : serveurs Linux, Windows Server et services d’infrastructure.'], ['Outils', 'Proxmox VE, Debian, Windows Server']],
    },
    {
      time: 'DIIAGE', src: 'zabbix', dst: 'équipements', proto: 'MON', cat: 'proj', color: 'school', dur: '',
      info: 'Projet d’école DIIAGE : supervision avec Zabbix',
      place: 'Projet d’école, DIIAGE (Dijon)', role: 'Supervision',
      data: [['Ce qu’il fait', 'Surveillance de machines et d’équipements réseau, avec des alertes en cas d’incident.'], ['Outils', 'Zabbix, Linux']],
    },
    {
      time: 'DIIAGE', src: 'nginx', dst: 'conteneurs', proto: 'HTTP', cat: 'proj', color: 'school', dur: '',
      info: 'Projet d’école DIIAGE : conteneurs Docker derrière Nginx',
      place: 'Projet d’école, DIIAGE (Dijon)', role: 'Conteneurs',
      data: [['Ce qu’il fait', 'Des services conteneurisés publiés derrière un reverse proxy.'], ['Outils', 'Docker, Nginx']],
    },
    {
      time: 'DIIAGE', src: 'azure-devops', dst: 'azure', proto: 'CI/CD', cat: 'proj', color: 'school', dur: '',
      info: 'Projet d’école DIIAGE : intégration et déploiement continus',
      place: 'Projet d’école, DIIAGE (Dijon)', role: 'CI/CD',
      data: [['Ce qu’il fait', 'Une chaîne d’intégration et de déploiement continus vers le cloud.'], ['Outils', 'Azure DevOps, Microsoft Azure, Git']],
    },
    {
      time: 'stack', src: 'compétences', dst: 'équipe', proto: 'SKILL', cat: 'skill', dur: '',
      info: 'Compétences, langues et centres d’intérêt',
      place: 'Inventaire', role: 'Compétences techniques',
      data: [
        ['Systèmes', 'Administration Linux (Debian, Ubuntu), Windows Server, Proxmox VE'],
        ['Réseaux', 'TCP/IP, DNS, DHCP, VLAN, firewall, parcours Cisco CCNA'],
        ['Cloud et DevOps', 'Microsoft Azure, Azure DevOps (CI/CD), Docker, Nginx, Git et GitHub'],
        ['Supervision et données', 'Zabbix, SQL Server'],
        ['Langages', 'Bash 3/5, HTML et CSS 3/5, Dart 3/5'],
        ['Langues', 'Français, anglais'],
        ['Intérêts', 'Veille, jeux vidéo, cinéma, lecture'],
      ],
    },
    {
      time: 'maintenant', src: 'L. Gnacadja', dst: 'Votre équipe', proto: 'TCP', cat: 'contact', dur: '4 mois',
      info: '[SYN] Demande de stage infrastructure, 4 mois, à partir de mars 2027',
      place: 'Autun et Dijon, permis B', role: 'Stage en équipe infrastructure',
      period: 'à partir de mars 2027 au plus tard',
      data: [
        ['Recherche', 'Stage de 4 mois dans une équipe infrastructure.'],
        ['Début', 'Mars 2027 au plus tard.'],
        ['Mobilité', 'Autun et Dijon, permis B.'],
        ['E-mail', 'gnacadjaemeraude18@gmail.com'],
        ['Téléphone', '06 31 98 06 12'],
      ],
      reply: true,
    },
  ];
  PACKETS.forEach((p, i) => { p.no = i + 1; p.color = p.color || p.cat; });

  const CAT_LABEL = { exp: 'Expérience professionnelle', edu: 'Formation', cert: 'Certification', proj: 'Projet', skill: 'Compétences', contact: 'Prise de contact' };
  const enc = new TextEncoder();

  /* ---------- Couches d'un paquet ---------- */
  function layersOf(p) {
    const payload = p.data.map(([k, v]) => `${k} : ${v}`).join('\n');
    const size = enc.encode(payload).length;
    const L = [
      { title: `Trame ${p.no} : ${p.info}`, kids: [['Catégorie', CAT_LABEL[p.cat]], ['Date', p.period || p.time], ...(p.dur ? [['Durée', p.dur]] : [])] },
      { title: `Ethernet II, Src : ${p.src}, Dst : ${p.dst}`, kids: [['Organisation', p.place]] },
      { title: `Internet Protocol, Rôle : ${p.role}`, kids: [['Intitulé', p.role]] },
      { title: `${p.proto === 'TCP' ? 'Transmission Control Protocol, Flags : [SYN]' : `Protocole ${p.proto}`}`, kids: [['Protocole', p.proto]] },
      { title: `Données (${size} octets)`, kids: p.data, payload: true },
    ];
    return { L, payload };
  }

  /* ---------- Liste ---------- */
  const tbody = document.querySelector('#packets tbody');
  const detailsEl = $('details'), bytesEl = $('bytes');
  let captured = [];          // paquets reçus
  let visible = [];           // paquets affichés après filtre
  let selected = null;
  let filterFn = () => true;
  let expandAll = false;

  const td = (cls, text) => { const c = document.createElement('td'); c.className = cls; c.textContent = text; return c; };
  function rowFor(p) {
    const tr = document.createElement('tr');
    tr.className = p.color;
    tr.dataset.no = p.no;
    tr.setAttribute('tabindex', '-1');
    tr.append(td('c-no', p.no), td('c-time', p.time), td('c-src', p.src), td('c-dst', p.dst), td('c-proto', p.proto), td('c-len', p.dur), td('c-info', p.info));
    tr.addEventListener('click', () => select(p, true));
    return tr;
  }

  function renderList(animateNo) {
    tbody.innerHTML = '';
    visible = captured.filter(filterFn);
    for (const p of visible) {
      const tr = rowFor(p);
      if (p === selected) tr.classList.add('selected');
      if (p.no === animateNo) tr.classList.add('arrive');
      tbody.append(tr);
    }
    $('count').textContent = `Paquets : ${captured.length}`;
    $('shown').textContent = `Affichés : ${visible.length}`;
    if (selected && !visible.includes(selected)) select(visible[0] || null, false);
  }

  /* ---------- Sélection ---------- */
  function select(p, scroll) {
    selected = p;
    tbody.querySelectorAll('tr.selected').forEach((r) => r.classList.remove('selected'));
    if (!p) { detailsEl.innerHTML = '<p class="empty">Aucun paquet ne correspond au filtre.</p>'; bytesEl.textContent = ''; return; }
    const tr = tbody.querySelector(`tr[data-no="${p.no}"]`);
    if (tr) {
      tr.classList.add('selected');
      if (scroll) {
        const pane = $('listPane'), head = 30;
        const top = tr.offsetTop, bottom = top + tr.offsetHeight;
        if (top - head < pane.scrollTop) pane.scrollTop = top - head;
        else if (bottom > pane.scrollTop + pane.clientHeight) pane.scrollTop = bottom - pane.clientHeight;
      }
    }
    renderDetails(p);
  }

  const CHEVRON = '<svg viewBox="0 0 10 10" aria-hidden="true"><path d="M3 1l5 4-5 4z"/></svg>';

  function renderDetails(p) {
    const { L, payload } = layersOf(p);
    detailsEl.innerHTML = '';
    // positions des champs dans la charge utile, pour surligner leurs octets
    let offset = 0;
    const ranges = p.data.map(([k, v]) => {
      const len = enc.encode(`${k} : ${v}`).length;
      const r = [offset, offset + len];
      offset += len + 1;
      return r;
    });

    L.forEach((layer, li) => {
      const box = document.createElement('div');
      box.className = 'layer' + (expandAll || layer.payload || li === 0 ? ' open' : '');
      const head = document.createElement('div');
      head.className = 'row';
      const tw = document.createElement('button');
      tw.type = 'button'; tw.className = 'twisty'; tw.innerHTML = CHEVRON;
      tw.setAttribute('aria-label', 'Déplier ou replier');
      tw.setAttribute('aria-expanded', box.classList.contains('open'));
      tw.addEventListener('click', (e) => {
        e.stopPropagation();
        box.classList.toggle('open');
        tw.setAttribute('aria-expanded', box.classList.contains('open'));
      });
      const label = document.createElement('span'); label.textContent = layer.title;
      head.append(tw, label);
      head.addEventListener('click', () => { highlight(head, layer.payload ? [0, enc.encode(payload).length] : null); });
      box.append(head);

      const kids = document.createElement('div'); kids.className = 'kids';
      layer.kids.forEach(([k, v], ki) => {
        const row = document.createElement('div');
        row.className = 'row';
        const kk = document.createElement('span'); kk.className = 'k'; kk.textContent = `${k} : `;
        const vv = document.createElement('span'); vv.textContent = v;
        if (/@/.test(v)) { vv.textContent = ''; const a = document.createElement('a'); a.href = `mailto:${v}`; a.textContent = v; vv.append(a); }
        else if (/^0\d( \d\d){4}$/.test(v)) { vv.textContent = ''; const a = document.createElement('a'); a.href = `tel:+33${v.replace(/\s/g, '').slice(1)}`; a.textContent = v; vv.append(a); }
        row.append(kk, vv);
        row.addEventListener('click', () => highlight(row, layer.payload ? ranges[ki] : null));
        kids.append(row);
      });
      box.append(kids);
      detailsEl.append(box);
    });

    // Actions en tête du détail, visibles sans défiler
    if (p.link || p.reply) {
      const r = document.createElement('div'); r.className = 'reply';
      if (p.link) {
        const a = document.createElement('a'); a.className = 'primary'; a.href = p.link.href; a.target = '_blank'; a.rel = 'noopener'; a.textContent = p.link.label;
        r.append(a);
      }
      if (p.reply) {
        const a1 = document.createElement('a'); a1.className = 'primary';
        a1.href = 'mailto:gnacadjaemeraude18@gmail.com?subject=Stage%20infrastructure%2C%20mars%202027';
        a1.textContent = 'Répondre par e-mail (SYN/ACK)';
        const a2 = document.createElement('a'); a2.href = 'tel:+33631980612'; a2.textContent = 'Appeler';
        const a3 = document.createElement('a'); a3.href = 'assets/CV_GNACADJA.pdf'; a3.setAttribute('download', ''); a3.textContent = 'Télécharger le CV';
        r.append(a1, a2, a3);
      }
      detailsEl.prepend(r);
    }

    renderBytes(payload, null);
  }

  function highlight(row, range) {
    detailsEl.querySelectorAll('.row.on').forEach((r) => r.classList.remove('on'));
    row.classList.add('on');
    if (selected) renderBytes(layersOf(selected).payload, range);
  }

  /* ---------- Octets (vue hexadécimale de la charge utile) ---------- */
  function renderBytes(text, range) {
    const b = enc.encode(text);
    const frag = document.createDocumentFragment();
    const hex = (n) => n.toString(16).padStart(2, '0');
    const inRange = (i) => range && i >= range[0] && i < range[1];
    for (let o = 0; o < b.length; o += 16) {
      const off = document.createElement('span'); off.className = 'off'; off.textContent = o.toString(16).padStart(4, '0') + '  ';
      frag.append(off);
      for (let i = o; i < o + 16; i++) {
        if (i < b.length) {
          const s = document.createElement('span');
          s.textContent = hex(b[i]);
          if (inRange(i)) s.className = 'hl';
          frag.append(s, i === o + 7 ? '  ' : ' ');
        } else frag.append(i === o + 7 ? '    ' : '   ');
      }
      frag.append(' ');
      for (let i = o; i < Math.min(o + 16, b.length); i++) {
        const c = b[i];
        const s = document.createElement('span');
        s.textContent = c >= 32 && c < 127 ? String.fromCharCode(c) : '.';
        if (inRange(i)) s.className = 'hl';
        frag.append(s);
      }
      frag.append('\n');
    }
    bytesEl.textContent = '';
    bytesEl.append(frag);
    const first = bytesEl.querySelector('.hl');
    if (first) first.scrollIntoView({ block: 'nearest' });
  }

  /* ---------- Filtre d'affichage ---------- */
  const CATS = ['exp', 'edu', 'cert', 'proj', 'skill', 'contact'];
  const PROTOS = [...new Set(PACKETS.map((p) => p.proto.toLowerCase()))];
  const haystack = (p) => [p.info, p.src, p.dst, p.place, p.role, p.time, ...p.data.flat()].join(' ').toLowerCase();

  function compile(expr) {
    const src = expr.trim();
    if (!src) return { fn: () => true, level: '' };
    if ((src.match(/"/g) || []).length % 2) return { error: 'Guillemet non fermé' };
    const terms = src.split(/\s*(?:\|\||\bor\b|\bou\b|,)\s*/i).filter(Boolean);
    let level = 'ok';
    const tests = terms.map((t) => {
      const term = t.trim();
      let m;
      if ((m = term.match(/^(?:frame\s+)?contains\s+"(.*)"$/i)) || (m = term.match(/^"(.*)"$/))) {
        const q = m[1].toLowerCase();
        return (p) => haystack(p).includes(q);
      }
      if ((m = term.match(/^proto(?:col)?\s*==\s*"?([\w/.-]+)"?$/i))) {
        const q = m[1].toLowerCase();
        if (!PROTOS.includes(q)) return null;
        return (p) => p.proto.toLowerCase() === q;
      }
      const low = term.toLowerCase();
      if (CATS.includes(low)) return (p) => p.cat === low;
      if (PROTOS.includes(low)) return (p) => p.proto.toLowerCase() === low;
      if (/^[\wÀ-ÿ’' .-]+$/.test(term)) { level = 'warn'; return (p) => haystack(p).includes(low); }
      return null;
    });
    if (tests.includes(null)) return { error: 'Champ ou protocole inconnu' };
    return { fn: (p) => tests.some((f) => f(p)), level };
  }

  const input = $('filter'), filterState = $('filterState');
  function applyFilter(expr) {
    const c = compile(expr);
    input.classList.remove('ok', 'warn', 'bad');
    if (c.error) { input.classList.add('bad'); filterState.textContent = `Filtre invalide : ${c.error}`; return; }
    if (c.level) input.classList.add(c.level);
    filterState.textContent = !expr.trim() ? '' : c.level === 'warn' ? `Recherche dans le texte : ${expr.trim()}` : `Filtre : ${expr.trim()}`;
    filterFn = c.fn;
    document.querySelectorAll('.quick button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.filter === expr.trim())));
    renderList();
    if (!selected && visible.length) select(visible[0], true);
  }
  $('filterForm').addEventListener('submit', (e) => { e.preventDefault(); applyFilter(input.value); });
  input.addEventListener('input', () => { const c = compile(input.value); input.classList.remove('ok', 'warn', 'bad'); if (input.value.trim()) input.classList.add(c.error ? 'bad' : c.level || 'ok'); });
  $('clearFilter').addEventListener('click', () => { input.value = ''; applyFilter(''); });
  document.querySelectorAll('.quick button').forEach((b) => b.addEventListener('click', () => { input.value = b.dataset.filter; applyFilter(b.dataset.filter); }));

  /* ---------- Clavier : flèches pour passer d'un paquet à l'autre ---------- */
  document.addEventListener('keydown', (e) => {
    if (e.target === input) return;
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    if (!visible.length) return;
    e.preventDefault();
    const i = visible.indexOf(selected);
    const n = e.key === 'ArrowDown' ? Math.min(visible.length - 1, i + 1) : Math.max(0, i - 1);
    select(visible[n], true);
  });

  $('expandAll').addEventListener('click', () => {
    expandAll = !expandAll;
    $('expandAll').lastChild.textContent = expandAll ? ' Tout replier' : ' Tout déplier';
    if (selected) renderDetails(selected);
  });

  /* ---------- Capture « en direct » ---------- */
  let timer = null;
  const DEFAULT_NO = 7; // ADE Technologie : l'expérience la plus récente
  function capture() {
    clearInterval(timer);
    captured = []; selected = null;
    $('led').classList.add('live');
    $('state').textContent = 'Capture en cours';
    detailsEl.innerHTML = '<p class="empty">Réception des paquets…</p>';
    bytesEl.textContent = '';
    const done = () => {
      clearInterval(timer);
      $('led').classList.remove('live');
      $('state').textContent = 'Capture terminée';
      renderList();
      select(visible.find((p) => p.no === DEFAULT_NO) || visible[0] || null, true);
    };
    if (reduceMotion) { captured = PACKETS.slice(); done(); return; }
    let i = 0;
    timer = setInterval(() => {
      captured.push(PACKETS[i]);
      renderList(PACKETS[i].no);
      const pane = $('listPane'); pane.scrollTop = pane.scrollHeight;
      i++;
      if (i >= PACKETS.length) done();
    }, 110);
  }
  $('restart').addEventListener('click', capture);

  applyFilter('');
  capture();
})();
