import { I18N } from './i18n.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/* ---------- E-mail: coloque o seu e-mail aqui para preencher topo e Contato ---------- */
const CONTACT_EMAIL = '';
document.querySelectorAll('[data-email]').forEach((a) => {
  if (CONTACT_EMAIL) {
    a.textContent = CONTACT_EMAIL;
    a.href = `mailto:${CONTACT_EMAIL}`;
  } else if (a.classList.contains('mail')) {
    a.style.display = 'none';
  } else {
    a.textContent = 'linkedin.com/in/guilherme-brasil-dev';
    a.href = 'https://www.linkedin.com/in/guilherme-brasil-dev/';
    a.target = '_blank';
    a.rel = 'noopener';
  }
});
document.querySelectorAll('[data-email-link]').forEach((a) => {
  if (CONTACT_EMAIL) a.href = `mailto:${CONTACT_EMAIL}`;
});

/* ---------- Ícones de tecnologia (Devicon via CDN + SVGs leves) ---------- */
const DEVICON = 'https://cdn.jsdelivr.net/gh/devicons/devicon@v2.16.0/icons/';
const svg = (body) => `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">${body}</svg>`)}`;
const TECH = {
  php: ['PHP', DEVICON + 'php/php-original.svg'],
  laravel: ['Laravel', DEVICON + 'laravel/laravel-original.svg'],
  n8n: ['n8n', svg('<g fill="none" stroke="#ff3b5c" stroke-width="2.4" stroke-linecap="round"><circle cx="7" cy="16" r="3.2" fill="#ff3b5c"/><circle cx="16" cy="10" r="3.2"/><circle cx="25" cy="10" r="3.2" fill="#ff3b5c"/><circle cx="25" cy="22" r="3.2" fill="#ff3b5c"/><path d="M10.2 14.2L13 11.8M19.2 10h2.6M10 17.4c3 1.2 4.5 4.6 11.8 4.6"/></g>')],
  vps: ['VPS / Cloud', svg('<g fill="none" stroke="#ff6b81" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="5" width="24" height="8" rx="2"/><rect x="4" y="19" width="24" height="8" rx="2"/><circle cx="9" cy="9" r="1.2" fill="#5ee3a1" stroke="none"/><circle cx="9" cy="23" r="1.2" fill="#5ee3a1" stroke="none"/><path d="M14 9h9M14 23h9M16 13v6"/></g>')],
  bash: ['Bash / Shell', DEVICON + 'bash/bash-original.svg'],
  react: ['React', DEVICON + 'react/react-original.svg'],
  typescript: ['TypeScript', DEVICON + 'typescript/typescript-original.svg'],
  javascript: ['JavaScript', DEVICON + 'javascript/javascript-original.svg'],
  html: ['HTML5', DEVICON + 'html5/html5-original.svg'],
  css: ['CSS3', DEVICON + 'css3/css3-original.svg'],
  tailwind: ['Tailwind CSS', DEVICON + 'tailwindcss/tailwindcss-original.svg'],
  vite: ['Vite', DEVICON + 'vitejs/vitejs-original.svg'],
  nextjs: ['Next.js', DEVICON + 'nextjs/nextjs-original.svg'],
  nodejs: ['Node.js', DEVICON + 'nodejs/nodejs-original.svg'],
  shadcn: ['shadcn/ui', svg('<rect x="4" y="4" width="24" height="24" rx="5" fill="#18181b"/><path d="M21 15l-6 6M20 9l-11 11" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/>')],
  python: ['Python', DEVICON + 'python/python-original.svg'],
  postgresql: ['PostgreSQL', DEVICON + 'postgresql/postgresql-original.svg'],
  mysql: ['MySQL', DEVICON + 'mysql/mysql-original.svg'],
  sqlite: ['SQLite', DEVICON + 'sqlite/sqlite-original.svg'],
  aws: ['AWS', DEVICON + 'amazonwebservices/amazonwebservices-original-wordmark.svg'],
  java: ['Java', DEVICON + 'java/java-original.svg'],
  docker: ['Docker', DEVICON + 'docker/docker-original.svg'],
  linux: ['Linux', DEVICON + 'linux/linux-original.svg'],
  git: ['Git', DEVICON + 'git/git-original.svg'],
  github: ['GitHub', DEVICON + 'github/github-original.svg'],
  vscode: ['VS Code', DEVICON + 'vscode/vscode-original.svg'],
  postman: ['Postman', DEVICON + 'postman/postman-original.svg'],
  figma: ['Figma', DEVICON + 'figma/figma-original.svg'],
  sql: ['SQL', svg('<g fill="none" stroke="#ff5c77" stroke-width="2.4"><ellipse cx="16" cy="7" rx="10" ry="4"/><path d="M6 7v18c0 2.2 4.5 4 10 4s10-1.8 10-4V7M6 16c0 2.2 4.5 4 10 4s10-1.8 10-4"/></g>')],
};

// Ajuste de tom no cinza do tema escuro (ver .ticon[data-tone] no CSS):
// "invert" para ícones pretos, que somem no fundo escuro; "boost" para os muito escuros.
const ICON_TONE = { github: 'invert', bash: 'invert', nextjs: 'invert', mysql: 'boost' };

function renderTech(list, withBubble) {
  list.innerHTML = '';
  list.dataset.tech.split(/\s+/).filter(Boolean).forEach((key, i) => {
    const [label, src] = TECH[key] ?? [key, ''];
    const li = document.createElement('li');
    li.style.setProperty('--i', i);
    const tone = ICON_TONE[key] ? ` data-tone="${ICON_TONE[key]}"` : '';
    const img = `<img class="ticon" src="${src}" alt=""${tone} loading="lazy" />`;
    li.innerHTML = `${withBubble ? `<span class="tech-bubble">${img}</span>` : img}<span>${label}</span>`;
    list.append(li);
  });
}
document.querySelectorAll('.tech-grid').forEach((ul) => renderTech(ul, true));
document.querySelectorAll('.ptech').forEach((ul) => renderTech(ul, false));

/* ---------- Vídeos de capa dos projetos: tocam só quando visíveis ---------- */
const videoIO = new IntersectionObserver((entries) => {
  for (const e of entries) {
    if (e.isIntersecting) e.target.play().catch(() => {});
    else e.target.pause();
  }
}, { threshold: 0.4 });
document.querySelectorAll('video[data-autoplay]').forEach((v) => videoIO.observe(v));

/* ---------- Revelar ao entrar na tela ---------- */
const io = new IntersectionObserver((entries) => {
  for (const e of entries) {
    if (e.isIntersecting) {
      e.target.classList.add('in');
      if (e.target.classList.contains('svc-list')) [...e.target.children].forEach((c) => c.classList.add('in'));
      io.unobserve(e.target);
    }
  }
}, { threshold: 0.15 });
document.querySelectorAll('.reveal, .svc-list, .tech-grid').forEach((el) => io.observe(el));

/* ---------- O que eu faço: acordeão (um aberto por vez) ---------- */
const cards = [...document.querySelectorAll('.svc')];
function openCard(card, open = true) {
  cards.forEach((c) => {
    c.classList.toggle('open', c === card && open);
    c.querySelector('.svc-head').setAttribute('aria-expanded', String(c === card && open));
  });
}
cards.forEach((card) => {
  card.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') openCard(card); });
  card.querySelector('.svc-head').addEventListener('click', () => openCard(card, !card.classList.contains('open')));
});

/* ---------- Sobre: palavras acendem conforme a rolagem ---------- */
const about = document.querySelector('.about');
const aboutText = document.querySelector('[data-words]');
if (!aboutText.textContent.trim()) {
  let lang = 'pt';
  try { lang = localStorage.getItem('lang') || 'pt'; } catch {}
  aboutText.innerHTML = (I18N[lang] || I18N.pt)['about.text'];
}

let words = [];
let lastLit = -1;
function splitWords() {
  const parts = [];
  for (const node of [...aboutText.childNodes]) {
    if (node.nodeType === Node.TEXT_NODE) {
      for (const w of node.textContent.split(/\s+/)) {
        if (!w) continue;
        const span = document.createElement('span');
        span.className = 'word';
        span.textContent = w;
        parts.push(span, ' ');
      }
    } else if (node.nodeType === Node.ELEMENT_NODE) {
      node.classList.add('word');
      parts.push(node, ' ');
    }
  }
  aboutText.replaceChildren(...parts);
  aboutText.innerHTML = aboutText.innerHTML.replace(/ (<span class="word">[.,;:])/g, '$1');
  words = [...aboutText.querySelectorAll('.word')];
  lastLit = -1;
}
splitWords();
window.addEventListener('langchange', () => { splitWords(); runScroll(); });

/* ---------- Carreira ---------- */
const timeline = document.querySelector('.timeline');
const jobs = [...document.querySelectorAll('.job')];

/* ---------- Projetos: rolagem vertical vira movimento horizontal ---------- */
const projects = document.querySelector('.projects');
const track = document.querySelector('.projects-track');
const pcards = [...track.children];
const counter = document.querySelector('[data-counter]');
document.querySelector('[data-total]').textContent = String(pcards.length).padStart(2, '0');
let travel = 0;
function measureProjects() {
  travel = Math.max(0, track.scrollWidth - window.innerWidth);
  track.classList.toggle('fits', travel === 0);
  projects.classList.toggle('fits', travel === 0);
  projects.style.setProperty('--projects-h', `${window.innerHeight + travel}px`);
}

/* ---------- Menu: link da seção atual ---------- */
const navLinks = [...document.querySelectorAll('.nav a')];
const navTargets = navLinks.map((a) => document.querySelector(a.getAttribute('href')));

/* ---------- Scroll otimizado (RAF + leituras separadas de escritas) ---------- */
let lastScrolled = null;
let lastAboutIn = '';
let lastGrow = '';
let lastBestJob = null;
let lastTrackX = '';
let lastProjP = '';
let lastCounter = '';
let lastNav = -2;

function runScroll() {
  // 1. TODAS AS LEITURAS DE LAYOUT PRIMEIRO (evita layout thrashing)
  const vh = window.innerHeight || 1;
  const scrollY = window.scrollY;
  const ar = about.getBoundingClientRect();
  const tr = timeline.getBoundingClientRect();
  const jobRects = jobs.map((j) => j.getBoundingClientRect());
  const pr = projects.getBoundingClientRect();
  const navRects = navTargets.map((sec) => (sec ? sec.getBoundingClientRect() : null));
  const atBottom = scrollY + vh >= document.documentElement.scrollHeight - 4;

  // 2. CÁLCULOS PUROS
  const scrolled = scrollY > 40;

  const ap = clamp(-ar.top / Math.max(1, ar.height - vh), 0, 1);
  const aboutIn = clamp((vh - ar.top) / vh * 1.4 - 0.4, 0, 1).toFixed(3);
  const lit = Math.round(clamp(ap * 1.35, 0, 1) * words.length);

  const grow = clamp((vh * 0.55 - tr.top) / Math.max(1, tr.height), 0, 1).toFixed(3);
  let bestJob = null, bestDist = Infinity;
  for (let i = 0; i < jobs.length; i++) {
    const r = jobRects[i];
    const d = Math.abs(r.top + r.height / 2 - vh * 0.5);
    if (d < bestDist) { bestDist = d; bestJob = jobs[i]; }
  }
  if (bestDist >= vh * 0.45) bestJob = null;

  const pp = clamp(-pr.top / Math.max(1, pr.height - vh), 0, 1);
  const trackX = (pp * travel).toFixed(1);
  const projP = pp.toFixed(3);
  const countStr = String(Math.min(pcards.length, Math.floor(pp * (pcards.length - 1) + 0.5) + 1)).padStart(2, '0');

  // Só acende o link enquanto o meio da tela está dentro da seção dele
  // (Carreira, Redes e Tecnologias não têm link, então nada fica aceso ali).
  // No fim da página acende "Contato", que nunca chega ao meio da tela.
  let current = -1;
  for (let i = 0; i < navRects.length; i++) {
    const r = navRects[i];
    if (r && r.top < vh * 0.5 && r.bottom > vh * 0.5) current = i;
  }
  if (atBottom) current = navRects.length - 1;

  // 3. TODAS AS ESCRITAS DE DOM JUNTAS (somente quando o valor mudou)
  if (scrolled !== lastScrolled) {
    lastScrolled = scrolled;
    document.body.classList.toggle('scrolled', scrolled);
  }
  if (aboutIn !== lastAboutIn) {
    lastAboutIn = aboutIn;
    about.style.setProperty('--about-in', aboutIn);
  }
  if (lit !== lastLit) {
    const start = lastLit < 0 ? 0 : Math.min(lastLit, lit);
    const end = lastLit < 0 ? words.length : Math.max(lastLit, lit);
    for (let i = start; i < end; i++) words[i].classList.toggle('lit', i < lit);
    lastLit = lit;
  }
  if (grow !== lastGrow) {
    lastGrow = grow;
    timeline.style.setProperty('--grow', grow);
  }
  if (bestJob !== lastBestJob) {
    if (lastBestJob) lastBestJob.classList.remove('active');
    if (bestJob) bestJob.classList.add('active');
    lastBestJob = bestJob;
  }
  if (trackX !== lastTrackX) {
    lastTrackX = trackX;
    track.style.setProperty('--x', trackX);
  }
  if (projP !== lastProjP) {
    lastProjP = projP;
    projects.style.setProperty('--p', projP);
  }
  if (countStr !== lastCounter) {
    lastCounter = countStr;
    counter.textContent = countStr;
  }
  if (current !== lastNav) {
    lastNav = current;
    navLinks.forEach((a, i) => a.classList.toggle('active', i === current));
  }
}

let scrollTicking = false;
function onScroll() {
  if (scrollTicking) return;
  scrollTicking = true;
  requestAnimationFrame(() => {
    scrollTicking = false;
    runScroll();
  });
}

/* ---------- Navegação: rolagem suave até cada seção ---------- */
function navTarget(hash) {
  const vh = window.innerHeight;
  const maxY = document.documentElement.scrollHeight - vh;
  if (hash === '#inicio') return 0;
  if (hash === '#sobre') return about.offsetTop + (about.offsetHeight - vh) * 0.75;
  if (hash === '#contato') return maxY;
  const el = document.querySelector(hash);
  return el ? Math.min(maxY, el.getBoundingClientRect().top + window.scrollY) : null;
}

const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
let scrollAnim = 0;
function smoothScrollTo(y) {
  cancelAnimationFrame(scrollAnim);
  const startY = window.scrollY, dist = y - startY;
  if (Math.abs(dist) < 2) return;
  const dur = clamp(500 + Math.abs(dist) * 0.12, 700, 1400);
  const t0 = performance.now();
  const step = (now) => {
    const t = clamp((now - t0) / dur, 0, 1);
    window.scrollTo(0, startY + dist * easeInOutCubic(t));
    if (t < 1) scrollAnim = requestAnimationFrame(step);
  };
  scrollAnim = requestAnimationFrame(step);
}
for (const ev of ['wheel', 'touchstart', 'keydown']) {
  window.addEventListener(ev, () => cancelAnimationFrame(scrollAnim), { passive: true });
}

document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="#"]');
  if (!a) return;
  const hash = a.getAttribute('href');
  const y = navTarget(hash);
  if (y == null) return;
  e.preventDefault();
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) window.scrollTo(0, y);
  else smoothScrollTo(y);
  history.replaceState(null, '', hash);
});

measureProjects();
window.addEventListener('scroll', onScroll, { passive: true });
window.addEventListener('resize', () => { measureProjects(); runScroll(); }, { passive: true });
runScroll();
