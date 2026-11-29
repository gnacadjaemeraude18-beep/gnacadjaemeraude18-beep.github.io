/* EmeraudeOS : démarrage, ouverture de session, bureau, fenêtres, terminal et démo WGM.
   Tout le contenu vient de index.html (#apps) : ce script ne fait que le mettre en scène. */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const small = () => innerWidth <= 760;
  const wait = (ms) => new Promise((r) => setTimeout(r, reduce ? 0 : ms));

  /* ---------- Icônes ---------- */
  const ICON = {
    readme: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h6"/>',
    parcours: '<circle cx="6" cy="18" r="2"/><circle cx="18" cy="6" r="2"/><path d="M8 18h7a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h7"/>',
    wgm: '<rect x="2" y="7" width="20" height="11" rx="5"/><path d="M7 10v5M4.5 12.5h5"/><circle cx="16" cy="11" r="0.8"/><circle cx="18" cy="14" r="0.8"/>',
    memoire: '<path d="M2 9a15 15 0 0 1 20 0M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0"/><circle cx="12" cy="19.5" r="0.8"/>',
    ecole: '<rect x="3" y="4" width="18" height="6" rx="1"/><rect x="3" y="14" width="18" height="6" rx="1"/><path d="M7 7h.01M7 17h.01"/>',
    competences: '<rect x="6" y="6" width="12" height="12" rx="1"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/>',
    terminal: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="M6 9l3 3-3 3M12 15h5"/>',
    cv: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/><path d="M9 13h6M9 17h4"/>',
    contact: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
  };
  const svg = (id) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[id] || ICON.readme}</svg>`;
  const DESK = [
    ['readme', 'LISEZMOI'], ['parcours', 'Parcours'], ['wgm', 'WGM'], ['memoire', 'Mémoire'],
    ['ecole', "Projets d'école"], ['competences', 'Compétences'], ['terminal', 'Terminal'], ['cv', 'CV.pdf'], ['contact', 'Contact'],
  ];
  const APPS = Object.fromEntries($$('#apps > section').map((s) => [s.dataset.app, s]));

  /* ---------- Heure de Dijon ---------- */
  const tz = { timeZone: 'Europe/Paris' };
  function tick() {
    const d = new Date();
    const hm = d.toLocaleTimeString('fr-FR', { ...tz, hour: '2-digit', minute: '2-digit' });
    $('#clock').textContent = hm; $('#loginTime').textContent = hm;
    $('#loginDate').textContent = d.toLocaleDateString('fr-FR', { ...tz, weekday: 'long', day: 'numeric', month: 'long' }) + ' · Dijon';
  }
  tick(); setInterval(tick, 10000);

  /* ---------- 1. Démarrage ---------- */
  const BOOT = [
    ['dim', 'Chargement du parcours…'],
    ['ok', 'Baccalauréat scientifique · Collège Martin Luther King, Bénin · 2020–2021'],
    ['ok', 'Licence pro Réseaux et Génie Logiciel · Pigier, Bénin · 2021–2024'],
    ['ok', 'CCNA : Introduction to Networks · 2022'],
    ['ok', 'Stage administration Linux · T-Consulting, Cotonou · 2023'],
    ['ok', 'Réseau de la cité ministérielle de Cotonou · 10 bâtiments × 6 niveaux'],
    ['ok', 'CCNA : Enterprise Networking, Security, and Automation · 2024'],
    ['ok', 'Mémoire : réseau Wi-Fi zone (MikroTik, hotspot, RADIUS) · juin 2024'],
    ['ok', 'Stage administration réseaux et sécurité · ADE Technologie · 2025'],
    ['ok', 'WGM : boîtier ESP32, 10 relais, application Flutter'],
    ['ok', 'Liaison Cotonou → Dijon établie'],
    ['run', 'Expert en architectures systèmes, réseaux et sécurité · DIIAGE · en cours'],
    ['wait', 'Stage infrastructure 4 mois · mars 2027 · en attente de votre réponse'],
  ];
  const TAG = { ok: '[  OK  ]', run: '[ EN COURS ]', wait: '[ ATTENTE ]', dim: '' };
  let skip = false;

  async function boot() {
    const log = $('#bootLog'), bar = $('#bootBar');
    log.textContent = ''; skip = false;
    $('#boot').hidden = false; $('#boot').classList.remove('out');
    for (let i = 0; i < BOOT.length && !skip; i++) {
      const [k, text] = BOOT[i], line = document.createElement('div');
      if (TAG[k]) { const t = document.createElement('span'); t.className = k; t.textContent = TAG[k]; line.append(t, ' ' + text); }
      else { line.className = 'dim'; line.textContent = text; }
      log.append(line);
      bar.style.width = ((i + 1) / BOOT.length) * 100 + '%';
      await wait(i === 0 ? 450 : k === 'wait' ? 500 : 230);
    }
    if (!skip) await wait(700);
    $('#boot').classList.add('out');
    await wait(450);
    $('#boot').hidden = true;
    login();
  }
  $('#bootSkip').addEventListener('click', () => { skip = true; });
  addEventListener('keydown', (e) => { if (!$('#boot').hidden && (e.key === 'Escape' || e.key === ' ' || e.key === 'Enter')) skip = true; });

  /* ---------- 2. Session ---------- */
  let loggedIn = false;
  async function login() {
    const L = $('#login'); L.hidden = false; L.classList.remove('out');
    const dots = $('#loginDots'); dots.textContent = '';
    $('#loginGo').focus({ preventScroll: true });
    for (let i = 0; i < 8 && !loggedIn; i++) { await wait(90); dots.textContent += '•'; }
  }
  $('#loginForm').addEventListener('submit', (e) => { e.preventDefault(); enter(); });
  $('#login').addEventListener('click', (e) => { if (!e.target.closest('.login-pass')) enter(); });
  async function enter() {
    if (loggedIn) return;
    loggedIn = true;
    $('#loginDots').textContent = '••••••••';
    $('#login').classList.add('out');
    await wait(450);
    $('#login').hidden = true;
    showDesktop();
  }

  /* ---------- 3. Bureau ---------- */
  function showDesktop(first = true) {
    $('#desktop').hidden = false;
    if (!first) return;
    const target = location.hash.slice(1);
    if (APPS[target]) { open(target); return; }
    open('readme');
    if (!small()) setTimeout(() => { open('terminal', { autoplay: true, focus: false }); focusWin('readme'); }, reduce ? 0 : 500);
  }

  const icons = $('#icons'), startApps = $('#startApps');
  DESK.forEach(([id, label], i) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'icon'; b.style.animationDelay = 0.25 + i * 0.05 + 's';
    b.innerHTML = `<span class="icon-tile">${svg(id)}</span><span class="icon-label"></span>`;
    b.querySelector('.icon-label').textContent = label;
    b.addEventListener('click', () => open(id, { user: true }));
    icons.append(b);
    const s = document.createElement('button'); s.type = 'button';
    s.innerHTML = svg(id); s.append(APPS[id].dataset.title);
    s.addEventListener('click', () => { open(id, { user: true }); toggleStart(false); });
    startApps.append(s);
  });
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-open]');
    if (t) { e.preventDefault(); open(t.dataset.open, { user: true }); }
  });

  function toggleStart(force) {
    const m = $('#startMenu'), on = force ?? m.hidden;
    m.hidden = !on; $('#startBtn').setAttribute('aria-expanded', String(on));
  }
  $('#startBtn').addEventListener('click', (e) => { e.stopPropagation(); toggleStart(); });
  document.addEventListener('pointerdown', (e) => { if (!e.target.closest('#startMenu, #startBtn')) toggleStart(false); });
  $('#reboot').addEventListener('click', () => {
    toggleStart(false);
    Object.keys(wins).forEach(close);
    $('#desktop').hidden = true; loggedIn = false; started.clear();
    boot();
  });

  /* ---------- Fenêtres ---------- */
  const wins = {};
  const started = new Set();
  let z = 10, cascade = 0;
  const layer = $('#windows'), tasks = $('#tasks');

  function open(id, opt = {}) {
    const sec = APPS[id]; if (!sec) return;
    toggleStart(false);
    if (wins[id]) { wins[id].el.classList.remove('min'); focusWin(id); return; }
    const el = document.createElement('div');
    el.className = 'win'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', sec.dataset.title);
    el.innerHTML = `<div class="win-bar">${svg(id)}<span class="win-title"></span><div class="win-btns">
      <button type="button" class="w-min" aria-label="Réduire"><svg viewBox="0 0 12 12"><path d="M2 6h8"/></svg></button>
      <button type="button" class="w-max" aria-label="Agrandir"><svg viewBox="0 0 12 12"><rect x="2" y="2" width="8" height="8"/></svg></button>
      <button type="button" class="w-close" aria-label="Fermer"><svg viewBox="0 0 12 12"><path d="M2.5 2.5l7 7M9.5 2.5l-7 7"/></svg></button>
    </div></div><div class="win-body"></div><div class="win-resize" aria-hidden="true"></div>`;
    el.querySelector('.win-title').textContent = sec.dataset.title;
    el.querySelector('.win-body').append(sec);

    // Taille et place
    const W = innerWidth, H = innerHeight - 48;
    let w = Math.min(+sec.dataset.w || 700, W - 40), h = Math.min(+sec.dataset.h || 500, H - 30);
    if (id === 'terminal') h = Math.min(h, Math.max(260, H - $('.widget').getBoundingClientRect().bottom - 40));
    let x, y;
    const wr = $('.widget').getBoundingClientRect();
    if (id === 'terminal') { x = W - w - 32; y = Math.max(wr.bottom + 20, H - h - 20); }
    else { x = 132 + cascade * 28; y = 20 + cascade * 24; }
    cascade = (cascade + 1) % 6;
    Object.assign(el.style, { left: clamp(x, 0, W - w) + 'px', top: clamp(y, 0, H - h) + 'px', width: w + 'px', height: h + 'px' });
    layer.append(el);

    const task = document.createElement('button');
    task.type = 'button'; task.className = 'task'; task.innerHTML = svg(id) + '<span></span>';
    task.querySelector('span').textContent = sec.dataset.title;
    task.title = sec.dataset.title;
    task.addEventListener('click', () => {
      const wnd = wins[id];
      if (wnd.el.classList.contains('min')) { wnd.el.classList.remove('min'); focusWin(id); }
      else if (wnd.el.classList.contains('active')) { wnd.el.classList.add('min'); wnd.el.classList.remove('active'); task.classList.remove('active'); }
      else focusWin(id);
    });
    tasks.append(task);
    wins[id] = { el, task, sec };

    el.addEventListener('pointerdown', () => focusWin(id));
    el.querySelector('.w-close').addEventListener('click', () => close(id));
    el.querySelector('.w-min').addEventListener('click', () => { el.classList.add('min'); el.classList.remove('active'); task.classList.remove('active'); });
    el.querySelector('.w-max').addEventListener('click', () => el.classList.toggle('max'));
    el.querySelector('.win-bar').addEventListener('dblclick', (e) => { if (!e.target.closest('button')) el.classList.toggle('max'); });
    drag(el, el.querySelector('.win-bar'), 'move');
    drag(el, el.querySelector('.win-resize'), 'size');

    if (opt.focus !== false) focusWin(id); else { el.style.zIndex = ++z; }
    if (opt.user && history.replaceState) history.replaceState(null, '', id === 'readme' ? location.pathname : '#' + id);
    init(id, opt);
  }

  function close(id) {
    const w = wins[id]; if (!w) return;
    delete wins[id];
    w.el.classList.add('closing'); w.task.remove();
    setTimeout(() => { $('#apps').append(w.sec); w.el.remove(); }, reduce ? 0 : 170);
    const rest = Object.keys(wins); if (rest.length) focusWin(rest[rest.length - 1]);
    if (id === 'cv') { const f = $('iframe', w.sec); f.removeAttribute('src'); }
  }

  function focusWin(id) {
    for (const k in wins) { wins[k].el.classList.remove('active'); wins[k].task.classList.remove('active'); }
    const w = wins[id]; if (!w) return;
    w.el.style.zIndex = ++z; w.el.classList.add('active'); w.task.classList.add('active');
    if (id === 'terminal' && !small()) setTimeout(() => $('#termIn').focus({ preventScroll: true }), 0);
  }

  const clamp = (v, a, b) => Math.min(Math.max(v, a), Math.max(a, b));
  function drag(el, handle, mode) {
    handle.addEventListener('pointerdown', (e) => {
      if (small() || e.button !== 0 || e.target.closest('.win-btns') || el.classList.contains('max')) return;
      e.preventDefault(); handle.setPointerCapture(e.pointerId);
      const sx = e.clientX, sy = e.clientY, r = el.getBoundingClientRect();
      const move = (ev) => {
        const dx = ev.clientX - sx, dy = ev.clientY - sy;
        if (mode === 'move') {
          el.style.left = clamp(r.left + dx, -r.width + 120, innerWidth - 120) + 'px';
          el.style.top = clamp(r.top + dy, 0, innerHeight - 48 - 40) + 'px';
        } else {
          el.style.width = Math.max(300, r.width + dx) + 'px';
          el.style.height = Math.max(200, r.height + dy) + 'px';
        }
      };
      const up = () => { handle.removeEventListener('pointermove', move); handle.removeEventListener('pointerup', up); };
      handle.addEventListener('pointermove', move); handle.addEventListener('pointerup', up);
    });
  }
  addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || $('#desktop').hidden) return;
    const top = Object.keys(wins).sort((a, b) => wins[b].el.style.zIndex - wins[a].el.style.zIndex)[0];
    if (top) close(top);
  });

  /* ---------- Initialisation des applications ---------- */
  function init(id, opt) {
    if (id === 'cv') { const f = $('iframe', APPS.cv); f.src = f.dataset.src; }
    if (started.has(id)) return;
    started.add(id);
    if (id === 'parcours' || id === 'ecole') explorer(APPS[id]);
    if (id === 'wgm') wgm();
    if (id === 'terminal') terminal(opt.autoplay);
  }

  // Explorateur : une liste à gauche, un élément à la fois à droite
  function explorer(sec) {
    const box = $('.explorer', sec);
    if ($('.side', box)) return;
    const arts = $$('article', box), side = document.createElement('div');
    side.className = 'side'; side.setAttribute('role', 'tablist');
    arts.forEach((a, i) => {
      const b = document.createElement('button');
      b.type = 'button'; b.setAttribute('role', 'tab');
      b.innerHTML = `<span>${String(i).padStart(2, '0')}</span>`;
      b.append(a.dataset.label);
      if (a.hasAttribute('data-wait')) b.classList.add('wait');
      b.addEventListener('click', () => show(i));
      side.append(b);
    });
    box.prepend(side);
    const show = (i) => {
      arts.forEach((a, k) => a.classList.toggle('on', k === i));
      $$('button', side).forEach((b, k) => b.setAttribute('aria-selected', String(k === i)));
      arts[i].scrollTop = 0;
    };
    show(0);
  }

  /* ---------- Démo WGM ---------- */
  function wgm() {
    const P = [
      { n: 1, type: 'PlayStation', t: 1260 },
      { n: 2, type: 'Xbox', t: 395 },
      { n: 3, type: 'PC', t: 14 },
      { n: 4, type: 'PlayStation', t: 2410 },
      { n: 5, type: 'PC', t: null },
    ];
    const grid = $('#postes'), relais = $('#relais'), log = $('#wgmLog');
    relais.innerHTML = '<i></i>'.repeat(10);
    const stamp = () => new Date().toLocaleTimeString('fr-FR', { ...tz });
    const write = (text, cls = '') => {
      const s = document.createElement('span'); if (cls) s.className = cls;
      s.textContent = `${stamp()}  ${text}\n`; log.append(s); log.scrollTop = log.scrollHeight;
    };
    const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
    function render() {
      grid.textContent = '';
      P.forEach((p) => {
        const c = document.createElement('div');
        const cut = p.t === 0, free = p.t === null;
        c.className = 'poste' + (cut ? ' cut' : free ? ' free' : p.t < 60 ? ' low' : '');
        c.innerHTML = '<div class="poste-head"><b></b><span></span></div><div class="poste-time"></div><div class="poste-state"></div><button type="button"></button>';
        c.querySelector('b').textContent = 'Poste ' + p.n;
        c.querySelector('.poste-head span').textContent = p.type;
        c.querySelector('.poste-time').textContent = free ? '--:--' : fmt(p.t);
        c.querySelector('.poste-state').textContent = cut ? 'temps écoulé · courant coupé' : free ? 'libre' : 'en cours';
        const b = c.querySelector('button');
        b.textContent = cut ? 'Prolonger de 15 min' : free ? 'Activer 30 min' : 'Arrêter';
        b.addEventListener('click', () => {
          if (cut) { p.t = 900; write(`POST /update  poste ${p.n}  +15 min`, 'a'); write(`POST /resume  poste ${p.n}  relais ${p.n} → ON`, 'a'); }
          else if (free) { p.t = 1800; write(`POST /activate  poste ${p.n}  30 min  relais ${p.n} → ON`, 'a'); }
          else { p.t = null; write(`POST /stop  poste ${p.n}  relais ${p.n} → OFF`); }
          render();
        });
        grid.append(c);
      });
      $$('i', relais).forEach((r, k) => r.classList.toggle('on', !!P[k] && P[k].t > 0));
    }
    write('Boîtier ESP32 connecté au réseau WiFi privé');
    write('Clé API vérifiée');
    render();
    setInterval(() => {
      if (!wins.wgm || wins.wgm.el.classList.contains('min')) return;
      let changed = false;
      P.forEach((p) => {
        if (p.t > 0) {
          p.t--; changed = true;
          if (p.t === 0) write(`Poste ${p.n} : temps écoulé, relais ${p.n} → OFF`, 'e');
        }
      });
      if (changed) render();
    }, 1000);
  }

  /* ---------- Terminal ---------- */
  function terminal(autoplay) {
    const out = $('#termOut'), input = $('#termIn'), form = $('#termForm'), hist = [];
    let hi = 0;
    const print = (parts) => {
      const line = document.createElement('div');
      (Array.isArray(parts) ? parts : [[parts]]).forEach(([text, cls]) => {
        const s = document.createElement('span'); if (cls) s.className = cls; s.textContent = text; line.append(s);
      });
      out.append(line); out.parentElement.scrollTop = out.parentElement.scrollHeight;
    };
    const P = (t, c) => print([[t, c]]);
    const echo = (cmd) => print([['gnacadja@diiage:~$ ', 'g'], [cmd]]);

    const GEM = [
      '      ▄▄▄▄▄▄▄     ',
      '    ▄▀ ▄▄▄▄▄ ▀▄   ',
      '   █  █     █  █  ',
      '   ▀▄  ▀▄▄▄▀  ▄▀  ',
      '     ▀▄     ▄▀    ',
      '       ▀▄ ▄▀      ',
      '         ▀        ',
    ];
    const INFO = [
      ['gnacadja', 'w', '@diiage'],
      ['─────────────────', 'd', ''],
      ['OS', 'g', ' EmeraudeOS 26.11'],
      ['Formation', 'g', ' Expert systèmes, réseaux, sécurité'],
      ['Niveau', 'g', ' RNCP 7 (Bac+5), en cours'],
      ['École', 'g', ' DIIAGE, Dijon'],
      ['Origine', 'g', ' Cotonou, Bénin'],
      ['Recherche', 'g', ' stage infra, 4 mois, mars 2027'],
      ['Mobilité', 'g', ' toute la France, permis B'],
      ['Langues', 'g', ' français, anglais'],
    ];
    const neofetch = () => {
      const n = Math.max(GEM.length, INFO.length);
      for (let i = 0; i < n; i++) {
        const g = GEM[i] || ' '.repeat(18), inf = INFO[i];
        const parts = [[g, 'g']];
        if (inf) { parts.push([inf[0], inf[1] === 'd' ? 'd' : inf[1] === 'w' ? 'w' : 'g']); if (inf[2]) parts.push([inf[1] === 'g' ? ':' + inf[2] : inf[2], inf[1] === 'w' ? 'w' : '']); }
        print(parts);
      }
    };
    const NAMES = { parcours: 'parcours', wgm: 'wgm', memoire: 'memoire', mémoire: 'memoire', ecole: 'ecole', école: 'ecole', projets: 'ecole', competences: 'competences', compétences: 'competences', cv: 'cv', contact: 'contact', lisezmoi: 'readme', readme: 'readme' };

    const CMD = {
      help: () => {
        P('Commandes disponibles :', 'w');
        [['whoami', 'qui je suis'], ['neofetch', 'la fiche système'], ['ls', 'le contenu du dossier'], ['cat <fichier>', 'lire : parcours, wgm, memoire, ecole, competences, contact'],
          ['open <app>', 'ouvrir une fenêtre (wgm, memoire, parcours, cv…)'], ['contact', 'me joindre'], ['sudo embauche', 'à essayer'], ['clear', 'effacer l\'écran'], ['exit', 'fermer le terminal']]
          .forEach(([c, d]) => print([['  ' + c.padEnd(16), 'g'], [d, 'c']]));
      },
      whoami: () => { P('Léonce Emeraude Godwin K Gnacadja', 'w'); P('Étudiant ingénieur systèmes, réseaux et sécurité au DIIAGE, à Dijon.', 'c'); },
      neofetch,
      ls: (a) => {
        if (a[0] && a[0].startsWith('projet')) { P('proxmox-ve/   zabbix/   docker-nginx/   azure-devops/', 'g'); return; }
        print([['parcours.txt   wgm/   memoire.pdf   ', 'g'], ['projets/   ', 'g'], ['competences.txt   contact.txt   CV_GNACADJA.pdf', 'g']]);
      },
      cat: (a) => {
        const f = (a[0] || '').replace(/\.(txt|pdf|md)$/, '').replace(/\/$/, '');
        const T = {
          parcours: [
            '2020–2021  Baccalauréat scientifique, Collège Martin Luther King, Bénin',
            '2021–2024  Licence pro Réseaux et Génie Logiciel, Pigier, Bénin',
            '2023       Stage administration Linux, T-Consulting, Cotonou',
            '2023–2024  Stage réseautage bâtiment : réseau de la cité ministérielle de Cotonou',
            '2025       Stage administration réseaux et sécurité, ADE Technologie, Cotonou',
            '2026–      Expert en architectures systèmes, réseaux et sécurité, DIIAGE, Dijon (en cours)',
          ],
          wgm: [
            'WGM, Winner Game Manager : gestion automatisée des salles de jeux.',
            'Un boîtier ESP32 coupe le courant d\'un poste quand le temps payé est écoulé ;',
            'une application Flutter pilote les postes depuis un PC ou un téléphone.',
            'Code : https://github.com/gnacadjaemeraude18-beep/WGM',
          ],
          memoire: [
            '« Déploiement et optimisation d\'un réseau Wi-Fi zone », juin 2024, Pigier Bénin.',
            'MikroTik RB1100AHx4 (Winbox) : DHCP, bridges LAN et HOTSPOT, NAT.',
            'Portail captif, RADIUS, NanoStation M2 en WPA2 sur PoE, tickets avec Mikhmon.',
          ],
          ecole: ['Proxmox VE · Zabbix · Docker derrière Nginx · Azure DevOps vers Microsoft Azure'],
          projets: ['Proxmox VE · Zabbix · Docker derrière Nginx · Azure DevOps vers Microsoft Azure'],
          competences: [
            'Systèmes   Linux (Debian, Ubuntu), Windows Server, Proxmox VE',
            'Réseaux    TCP/IP, DNS, DHCP, VLAN, firewall, parcours Cisco CCNA',
            'Cloud      Microsoft Azure, Azure DevOps, Docker, Nginx, Git et GitHub',
            'Données    Zabbix, SQL Server',
            'Langages   Bash, HTML et CSS, Dart',
          ],
          contact: ['gnacadjaemeraude18@gmail.com', '06 31 98 06 12', 'Autun et Dijon, permis B'],
        };
        if (f === 'cv' || f === 'CV_GNACADJA') { P('Ouverture du CV…', 'c'); open('cv'); return; }
        if (!T[f]) { P(`cat : ${a[0] || ''} : fichier introuvable. Essayez : cat parcours`, 'r'); return; }
        T[f].forEach((l) => P(l, 'c'));
      },
      open: (a) => {
        const id = NAMES[(a[0] || '').toLowerCase()];
        if (!id) { P('open : application inconnue. Essayez : open wgm', 'r'); return; }
        P('Ouverture de ' + APPS[id].dataset.title + '…', 'c'); open(id);
      },
      contact: () => { CMD.cat(['contact']); P('Ouverture de la fenêtre Contact…', 'c'); open('contact'); },
      sudo: (a) => {
        if ((a[0] || '').startsWith('embauch')) { P('[sudo] mot de passe inutile : la bonne réponse, c\'est un message.', 'g'); open('contact'); }
        else P('sudo : vous n\'êtes pas dans le fichier sudoers. Cet incident sera signalé… à personne.', 'r');
      },
      date: () => P(new Date().toLocaleString('fr-FR', { ...tz, dateStyle: 'full', timeStyle: 'short' }) + ' (Dijon)', 'c'),
      pwd: () => P('/home/gnacadja', 'c'),
      history: () => hist.forEach((h, i) => P(`  ${i + 1}  ${h}`, 'c')),
      clear: () => { out.textContent = ''; },
      exit: () => close('terminal'),
    };

    function run(raw) {
      const cmd = raw.trim(); echo(cmd);
      if (!cmd) return;
      hist.push(cmd); hi = hist.length;
      const [name, ...args] = cmd.split(/\s+/);
      const fn = CMD[name.toLowerCase()];
      if (fn) fn(args); else P(`${name} : commande introuvable. Tapez help.`, 'r');
    }
    form.addEventListener('submit', (e) => { e.preventDefault(); const v = input.value; input.value = ''; run(v); });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowUp') { e.preventDefault(); if (hi > 0) input.value = hist[--hi]; }
      else if (e.key === 'ArrowDown') { e.preventDefault(); hi = Math.min(hist.length, hi + 1); input.value = hist[hi] || ''; }
      else if (e.key === 'Tab') {
        e.preventDefault();
        const words = [...Object.keys(CMD), 'parcours', 'wgm', 'memoire', 'ecole', 'competences', 'contact', 'cv', 'embauche'];
        const parts = input.value.split(' '), last = parts.pop();
        const m = words.filter((w) => w.startsWith(last));
        if (m.length === 1 && last) { parts.push(m[0]); input.value = parts.join(' ') + ' '; }
      }
    });
    $('#term').addEventListener('click', () => { if (!getSelection().toString()) input.focus(); });

    P('EmeraudeOS 26.11 · tapez help pour la liste des commandes.', 'd');
    if (autoplay && !reduce) {
      (async () => {
        for (const c of ['whoami', 'neofetch']) {
          await wait(700);
          for (let i = 1; i <= c.length; i++) { input.value = c.slice(0, i); await wait(70); }
          await wait(250); input.value = ''; run(c);
        }
      })();
    }
  }

  /* ---------- Lancement ---------- */
  if (sessionStorage.getItem('emeraude-booted') || APPS[location.hash.slice(1)]) {
    $('#boot').hidden = true; loggedIn = true; showDesktop();
  } else {
    sessionStorage.setItem('emeraude-booted', '1');
    boot();
  }
})();
