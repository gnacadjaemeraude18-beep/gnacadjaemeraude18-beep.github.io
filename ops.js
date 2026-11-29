/* Le pipeline du parcours : les jobs passent au vert étape par étape, le journal défile,
   et le dernier job attend une approbation manuelle. Tout le contenu vient de index.html. */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const sleep = (ms) => new Promise((r) => setTimeout(r, reduce ? 0 : ms));

  const ICON = {
    pending: '<svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="6.5" stroke-dasharray="2.2 2.4"/></svg>',
    running: '<svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="6.5" opacity="0.3"/><path class="arc" d="M8 1.5a6.5 6.5 0 0 1 6.5 6.5"/></svg>',
    passed: '<svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="6.5"/><path d="M5.2 8.2l1.9 1.9 3.8-4.2"/></svg>',
    manual: '<svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="6.5"/><path d="M6.4 5.6v4.8M9.6 5.6v4.8"/></svg>',
  };

  /* ---------- Construction des pastilles ---------- */
  const stages = $$('.stage');
  const jobs = $$('.job').map((a) => {
    const name = $('h3', a).textContent.trim();
    const btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'pill';
    btn.innerHTML = '<span class="st"></span><span class="txt"><span class="nm"></span><span class="tm"></span></span>';
    $('.nm', btn).textContent = name;
    $('.tm', btn).textContent = a.dataset.time || '';
    a.prepend(btn);
    const job = { a, btn, name, final: a.dataset.status, stage: a.closest('.stage') };
    btn.addEventListener('click', () => select(job, true));
    return job;
  });
  const setRun = (job, s) => { job.btn.dataset.run = s; $('.st', job.btn).innerHTML = ICON[s]; job.state = s; };

  /* ---------- Compteurs ---------- */
  function counts() {
    const n = (s) => jobs.filter((j) => j.state === s).length;
    const parts = [];
    if (n('passed')) parts.push(`<span class="c-ok"><b>${n('passed')}</b> réussis</span>`);
    if (n('running')) parts.push(`<span class="c-run"><b>${n('running')}</b> en cours</span>`);
    if (n('manual')) parts.push(`<span class="c-man"><b>${n('manual')}</b> manuel</span>`);
    if (n('pending')) parts.push(`<span><b>${n('pending')}</b> en attente</span>`);
    parts.push(`<span>${stages.length} étapes · ${jobs.length} jobs</span>`);
    $('#counts').innerHTML = parts.join('');
  }

  /* ---------- Console ---------- */
  const cLog = $('#cLog'), cArt = $('#cArt');
  let token = 0, selected = null;

  function line(text, cls = '') {
    const li = document.createElement('li');
    if (cls) li.className = cls;
    const s = document.createElement('span'); s.textContent = text; li.append(s);
    cLog.append(li); return li;
  }
  function header(name, title, time, state) {
    $('#cJob').textContent = name;
    $('#cTitle').textContent = title || '';
    $('#cTime').textContent = time || '';
    const st = $('#cStatus'); st.dataset.run = state; st.innerHTML = ICON[state] || '';
    st.parentElement.dataset.run = state;
  }

  async function select(job, user) {
    const my = ++token;
    selected = job;
    jobs.forEach((j) => j.btn.setAttribute('aria-pressed', String(j === job)));
    header(job.name, $('.job-title', job.a)?.textContent, job.a.dataset.time, job.final);
    cLog.textContent = ''; cArt.textContent = '';
    if (user) {
      const r = $('#console').getBoundingClientRect();
      if (r.top > innerHeight - 120 || r.top < 0) $('#console').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    }
    for (const li of $$('.log li', job.a)) {
      if (my !== token) return;
      line(li.textContent, li.className);
      await sleep(45);
    }
    if (my !== token) return;
    // Artefacts : chiffres, photos, liens
    $$('.big-stats, .shot, .artifacts', job.a).forEach((n) => cArt.append(n.cloneNode(true)));
  }

  /* ---------- Exécution du pipeline ---------- */
  async function run() {
    const my = ++token;
    selected = null;
    jobs.forEach((j) => { setRun(j, 'pending'); j.btn.setAttribute('aria-pressed', 'false'); });
    stages.forEach((s) => s.classList.remove('done'));
    counts();
    header('pipeline #2027', 'Exécution du parcours', '2020 → 2027', 'running');
    cLog.textContent = ''; cArt.textContent = '';
    line('ci run --pipeline 2027 --branche main', 'cmd');
    line('Déclencheur : Cotonou, Bénin');
    await sleep(500);

    for (const stage of stages) {
      if (my !== token) return;
      const name = $('.stage-head h2', stage).textContent;
      const sj = jobs.filter((j) => j.stage === stage);
      line(`── ${name} · ${$('.stage-head p', stage).textContent}`, 'sec');
      sj.forEach((j) => setRun(j, j.final === 'manual' ? 'pending' : 'running'));
      counts();
      await sleep(380);
      for (const j of sj) {
        if (my !== token) return;
        setRun(j, j.final);
        const t = j.a.dataset.time;
        if (j.final === 'passed') line(`${j.name}${t ? ' · ' + t : ''}`, 'ok');
        if (j.final === 'running') line(`${j.name} · formation en cours, ${t}`, 'run');
        if (j.final === 'manual') line(`${j.name} : approbation manuelle requise`, 'hold');
        counts();
        await sleep(90);
      }
      if (sj.every((j) => j.final === 'passed')) stage.classList.add('done');
      else stage.classList.add('done-partial');
      await sleep(120);
    }
    if (my !== token) return;
    header('pipeline #2027', 'En attente d\'approbation', '2020 → mars 2027', 'manual');
    line('Pipeline en pause : le job production attend votre approbation.', 'cursor');
    const prod = jobs.find((j) => j.final === 'manual');
    $$('.artifacts', prod.a).forEach((n) => cArt.append(n.cloneNode(true)));
    prod.btn.setAttribute('aria-pressed', 'true');
  }
  $('#rerun').addEventListener('click', () => { $('#pipeline').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' }); run(); });

  /* ---------- Numéros de ligne du fichier YAML ---------- */
  const code = $('.yaml code');
  if (code) {
    const lines = code.innerHTML.split('\n');
    code.innerHTML = lines.map((l) => `<span class="yl">${l || ' '}</span>`).join('');
  }

  // Le pipeline démarre quand il apparaît à l'écran
  const io = new IntersectionObserver((es) => {
    if (es.some((e) => e.isIntersecting)) { io.disconnect(); run(); }
  }, { threshold: 0.25 });
  jobs.forEach((j) => setRun(j, 'pending'));
  counts();
  io.observe($('#graph'));
})();
