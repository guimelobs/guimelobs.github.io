import { I18N } from './i18n.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ease = (x) => x * x * (3 - 2 * x);
const smooth = (a, b, x) => ease(clamp((x - a) / (b - a), 0, 1));
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- Rolagem: saída do hero e entrada da vitrine das redes ---------- */
const deskStage = document.getElementById('desk-stage');
const duelSection = document.getElementById('redes');

let vh = window.innerHeight || 1;
let lastHeroOut = '';

function updateScroll() {
  const heroOut = clamp(window.scrollY / (vh * 0.45), 0, 1).toFixed(3);
  if (heroOut !== lastHeroOut) {
    lastHeroOut = heroOut;
    document.documentElement.style.setProperty('--hero-out', heroOut);
  }

  // Vitrine das redes (LinkedIn & GitHub): entra enquanto a seção sobe pela tela.
  // 0 = topo da seção na base da tela, 1 = seção encostou no topo (fixada).
  if (duelSection) {
    const r = duelSection.getBoundingClientRect();
    const enter = clamp((vh - r.top) / vh, 0, 1);
    duelSection.style.setProperty('--head-in', smooth(0.15, 0.6, enter).toFixed(3));
    duelSection.style.setProperty('--cards-in', smooth(0.3, 0.9, enter).toFixed(3));
    duelSection.style.setProperty('--verdict-in', smooth(0.7, 1, enter).toFixed(3));
  }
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

window.addEventListener('resize', () => {
  vh = window.innerHeight || 1;
  updateScroll();
}, { passive: true });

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

/* ---------- Inicialização imediata ---------- */
updateScroll();
requestAnimationFrame(() => {
  document.body.classList.add('ready');
  setTimeout(() => document.body.classList.add('hero-live'), 1400);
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
