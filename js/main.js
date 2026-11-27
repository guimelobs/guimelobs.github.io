import { I18N } from './i18n.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ease = (x) => x * x * (3 - 2 * x);
const smooth = (a, b, x) => ease(clamp((x - a) / (b - a), 0, 1));
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- Avatar 2.5D (Hero → Sobre → saída suave) ---------- */
const stage = document.getElementById('avatar-stage');
const rig = stage?.querySelector('.avatar-rig');
const about = document.getElementById('sobre');
const deskStage = document.getElementById('desk-stage');
const duelSection = document.getElementById('redes');

let vw = window.innerWidth || 1;
let vh = window.innerHeight || 1;
let aboutTop = vh;
let targetZoom = 0, zoom = 0, trans = 0, fade = 0;
let lastHeroOut = '', lastAvatarOp = '';

// Ponteiro normalizado (-1..1) para efeito de profundidade 2.5D
const pointer = { x: 0, y: 0, inside: false, lastMove: -Infinity };
const cur = { x: 0, y: 0 };

function updateScroll() {
  const y = window.scrollY;
  const deskTop = deskStage ? deskStage.getBoundingClientRect().top : vh * 3;
  trans = clamp(1 - (deskTop - vh * 0.12) / (vh * 0.95), 0, 1);
  targetZoom = ease(clamp(y / Math.max(1, aboutTop), 0, 1));
  fade = smooth(0.15, 0.48, trans);

  const heroOut = clamp(y / (vh * 0.45), 0, 1).toFixed(3);
  if (heroOut !== lastHeroOut) {
    lastHeroOut = heroOut;
    document.documentElement.style.setProperty('--hero-out', heroOut);
  }
  const avatarOp = (1 - fade).toFixed(3);
  if (avatarOp !== lastAvatarOp && stage) {
    lastAvatarOp = avatarOp;
    stage.style.setProperty('--avatar-opacity', avatarOp);
  }

  // Vitrine das redes (LinkedIn & GitHub): desliza suavemente com a rolagem
  if (duelSection) {
    const r = duelSection.getBoundingClientRect();
    const p = clamp(-r.top / Math.max(1, r.height - vh), 0, 1);
    duelSection.style.setProperty('--head-in', smooth(0, 0.18, p).toFixed(3));
    duelSection.style.setProperty('--cards-in', smooth(0.08, 0.55, p).toFixed(3));
    duelSection.style.setProperty('--verdict-in', smooth(0.45, 0.78, p).toFixed(3));
  }

  if (fade < 1) startLoop();
}

let scrollQueued = false;
window.addEventListener('scroll', () => {
  if (scrollQueued) return;
  scrollQueued = true;
  requestAnimationFrame(() => {
    scrollQueued = false;
    updateScroll();
  });
}, { passive: true });

function onResize() {
  vw = window.innerWidth || 1;
  vh = window.innerHeight || 1;
  aboutTop = about ? (about.offsetTop || vh) : vh;
  updateScroll();
}
window.addEventListener('resize', onResize, { passive: true });

window.addEventListener('pointermove', (e) => {
  pointer.x = (e.clientX / vw) * 2 - 1;
  pointer.y = (e.clientY / vh) * 2 - 1;
  pointer.inside = true;
  pointer.lastMove = performance.now() * 0.001;
}, { passive: true });
document.documentElement.addEventListener('pointerleave', () => { pointer.inside = false; });

/* ---------- Paralaxe suave na estação de trabalho ("O que eu faço") ---------- */
let deskVisible = false;
const wsScene = deskStage?.querySelector('.ws-scene');
if (deskStage && wsScene && !reducedMotion) {
  new IntersectionObserver(([e]) => { deskVisible = e.isIntersecting; }, { rootMargin: '120px 0px' }).observe(deskStage);
  deskStage.addEventListener('pointermove', (e) => {
    if (!deskVisible) return;
    const r = deskStage.getBoundingClientRect();
    const mx = clamp(((e.clientX - r.left) / r.width) * 2 - 1, -1, 1);
    const my = clamp(((e.clientY - r.top) / r.height) * 2 - 1, -1, 1);
    wsScene.style.setProperty('--mx', mx.toFixed(3));
    wsScene.style.setProperty('--my', my.toFixed(3));
  }, { passive: true });
  deskStage.addEventListener('pointerleave', () => {
    wsScene.style.setProperty('--mx', '0');
    wsScene.style.setProperty('--my', '0');
  });
}

/* ---------- Loop GPU ultraleve (só roda quando o avatar está visível) ---------- */
let rafId = 0;
let lastTime = 0;

function startLoop() {
  if (rafId || document.hidden || !rig) return;
  lastTime = performance.now();
  rafId = requestAnimationFrame(tick);
}

function stopLoop() {
  if (!rafId) return;
  cancelAnimationFrame(rafId);
  rafId = 0;
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) stopLoop();
  else if (fade < 1) startLoop();
});

function tick(now) {
  if (fade >= 1 || document.hidden) {
    rafId = 0;
    return;
  }
  rafId = requestAnimationFrame(tick);
  const dt = Math.min((now - lastTime) * 0.001, 0.05);
  lastTime = now;
  const t = now * 0.001;

  zoom = damp(zoom, targetZoom, 9, dt);

  const idle = !pointer.inside || (t - pointer.lastMove > 5);
  const tx = reducedMotion ? 0 : (idle ? Math.sin(t * 0.45) * 0.25 : pointer.x);
  const ty = reducedMotion ? 0 : (idle ? Math.sin(t * 0.65 + 1) * 0.14 : pointer.y);

  cur.x = damp(cur.x, tx, 6, dt);
  cur.y = damp(cur.y, ty, 6, dt);

  const breathY = reducedMotion ? 0 : Math.sin(t * 1.65) * 5;
  const wide = vw > 860;
  const shiftX = (wide ? -23.5 * zoom : 0); // vw
  const shiftY = (wide ? 6 * zoom : -4 * zoom) + smooth(0.05, 0.48, trans) * 18; // vh
  const scale = 1 + (wide ? 0.18 : 0.08) * zoom;
  const rotY = cur.x * 8.5;
  const rotX = -cur.y * 5.5;
  const parX = cur.x * 12;
  const parY = cur.y * 7 + breathY;

  rig.style.transform =
    `translate3d(calc(${shiftX.toFixed(2)}vw + ${parX.toFixed(1)}px), calc(${shiftY.toFixed(2)}vh + ${parY.toFixed(1)}px), 0) ` +
    `scale(${scale.toFixed(4)}) perspective(1100px) rotateY(${rotY.toFixed(2)}deg) rotateX(${rotX.toFixed(2)}deg)`;
}

/* ---------- Inicialização imediata ---------- */
onResize();
requestAnimationFrame(() => {
  document.body.classList.add('ready');
  setTimeout(() => document.body.classList.add('hero-live'), 1200);
  startLoop();
});

/* ---------- Idioma (traduções em js/i18n.js) ---------- */
function applyLang(lang) {
  if (!I18N[lang]) lang = 'pt';
  document.documentElement.lang = { pt: 'pt-BR', en: 'en', es: 'es' }[lang];
  const t = I18N[lang];
  document.querySelectorAll('[data-i18n]').forEach((el) => { if (t[el.dataset.i18n] != null) el.textContent = t[el.dataset.i18n]; });
  document.querySelectorAll('[data-i18n-html]').forEach((el) => { if (t[el.dataset.i18nHtml] != null) el.innerHTML = t[el.dataset.i18nHtml]; });
  window.dispatchEvent(new CustomEvent('langchange', { detail: lang }));
  document.querySelectorAll('[data-lang]').forEach((b) => b.classList.toggle('active', b.dataset.lang === lang));
  try { localStorage.setItem('lang', lang); } catch {}
}

const curtain = document.querySelector('.lang-curtain');
let switching = false;
function setLang(lang) {
  if (switching || document.documentElement.lang.startsWith(lang)) return;
  if (reducedMotion) return applyLang(lang);
  switching = true;
  curtain.querySelector('span').textContent = lang.toUpperCase();
  curtain.classList.remove('leave');
  void curtain.offsetWidth;
  curtain.classList.add('enter');
  setTimeout(() => {
    applyLang(lang);
    curtain.classList.replace('enter', 'leave');
    setTimeout(() => { curtain.classList.remove('leave'); switching = false; }, 520);
  }, 600);
}
document.querySelectorAll('[data-lang]').forEach((b) => b.addEventListener('click', () => setLang(b.dataset.lang)));
try { applyLang(localStorage.getItem('lang') || 'pt'); } catch { applyLang('pt'); }

/* ---------- Tema ---------- */
const themeBtn = document.querySelector('.theme-toggle');
function setTheme(theme) {
  document.documentElement.dataset.theme = theme;
  try { localStorage.setItem('theme', theme); } catch {}
}
themeBtn.addEventListener('click', () => setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'));
try { setTheme(localStorage.getItem('theme') || 'dark'); } catch { setTheme('dark'); }
