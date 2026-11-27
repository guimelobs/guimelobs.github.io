import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { loadGlbAvatar } from './glbAvatar.js';
import { LOW, makeRenderer, frameGate } from './perf.js';

// Seção "Redes": dois avatares puxam por cordas os blocos do LinkedIn e do GitHub.
// Otimizada: zero alocação de geometria nas cordas e loop pausado fora da tela.
const GITHUB_SVG = 'https://cdn.jsdelivr.net/npm/simple-icons@13.21.0/icons/github.svg';

const ease = (x) => x * x * (3 - 2 * x);
const range = (a, b, x) => THREE.MathUtils.clamp((x - a) / (b - a), 0, 1);
const smooth = (a, b, x) => ease(range(a, b, x));
const lerp = THREE.MathUtils.lerp;

const P = {
  walk: [0.0, 0.45],
  turn: [0.4, 0.52],
  stats: [0.48, 0.68],
  verdict: [0.7, 0.82],
};

function faceTexture(draw) {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const ctx = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  Promise.resolve(draw(ctx, c)).then(() => { tex.needsUpdate = true; });
  return tex;
}

function linkedinFace(ctx) {
  ctx.fillStyle = '#0a66c2';
  ctx.fillRect(0, 0, 512, 512);
  ctx.fillStyle = '#fff';
  ctx.font = '800 300px Archivo, "Arial Black", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('in', 256, 275);
}

async function githubFace(ctx) {
  ctx.fillStyle = '#161b22';
  ctx.fillRect(0, 0, 512, 512);
  try {
    const svg = await (await fetch(GITHUB_SVG)).text();
    const url = URL.createObjectURL(new Blob([svg.replace('<svg ', '<svg fill="#ffffff" ')], { type: 'image/svg+xml' }));
    const img = new Image();
    await new Promise((ok, fail) => { img.onload = ok; img.onerror = fail; img.src = url; });
    ctx.drawImage(img, 106, 106, 300, 300);
    URL.revokeObjectURL(url);
  } catch {
    ctx.fillStyle = '#fff';
    ctx.font = '800 200px "Space Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('</>', 256, 268);
  }
}

function makeBlock(color, faceDraw) {
  const S = 2.3;
  const body = new THREE.MeshStandardMaterial({ color, roughness: 0.32, metalness: 0.12 });
  const block = new THREE.Mesh(new RoundedBoxGeometry(S, S, S, 4, 0.28), body);
  block.castShadow = true;
  const face = new THREE.Mesh(
    new THREE.PlaneGeometry(S * 0.86, S * 0.86),
    new THREE.MeshStandardMaterial({ map: faceTexture(faceDraw), roughness: 0.38, metalness: 0.05 }),
  );
  face.position.z = S / 2 + 0.002;
  block.add(face);
  const g = new THREE.Group();
  block.position.y = S / 2;
  g.add(block);
  g.userData = { block, size: S };
  return g;
}

// Corda com catenária atualizada in-place no mesmo BufferGeometry (0 alocações por frame)
function makeRope() {
  const SEGS = LOW ? 10 : 14;
  const RAD = 5;
  const R = 0.035;
  const vertCount = (SEGS + 1) * (RAD + 1);
  const positions = new Float32Array(vertCount * 3);
  const normals = new Float32Array(vertCount * 3);
  const indices = [];
  for (let i = 0; i < SEGS; i++) {
    for (let j = 0; j < RAD; j++) {
      const a = i * (RAD + 1) + j;
      const b = a + RAD + 1;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setIndex(indices);

  const mat = new THREE.MeshStandardMaterial({ color: 0xdfe7f5, roughness: 0.7 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.frustumCulled = false;

  const cos = new Float32Array(RAD + 1);
  const sin = new Float32Array(RAD + 1);
  for (let j = 0; j <= RAD; j++) {
    const ang = (j / RAD) * Math.PI * 2;
    cos[j] = Math.cos(ang);
    sin[j] = Math.sin(ang);
  }

  let key = '';
  return {
    mesh,
    update(a, b, sag) {
      const k = `${a.x.toFixed(2)},${a.y.toFixed(2)},${b.x.toFixed(2)},${sag.toFixed(2)}`;
      if (k === key) return;
      key = k;

      const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
      const posAttr = geo.attributes.position;
      const norAttr = geo.attributes.normal;
      let idx = 0;

      for (let i = 0; i <= SEGS; i++) {
        const t = i / SEGS;
        const cx = a.x + dx * t;
        const cy = a.y + dy * t - Math.sin(Math.PI * t) * sag;
        const cz = a.z + dz * t;

        // Tangente aproximada da catenária
        let tx = dx;
        let ty = dy - Math.PI * Math.cos(Math.PI * t) * sag;
        let tz = dz;
        const tLen = Math.hypot(tx, ty, tz) || 1;
        tx /= tLen; ty /= tLen; tz /= tLen;

        // Base ortonormal (up = [0,1,0] x T)
        let bx = tz, by = 0, bz = -tx;
        const bLen = Math.hypot(bx, bz) || 1;
        bx /= bLen; bz /= bLen;
        const nx = ty * bz - tz * by;
        const ny = tz * bx - tx * bz;
        const nz = tx * by - ty * bx;

        for (let j = 0; j <= RAD; j++) {
          const rx = cos[j] * nx + sin[j] * bx;
          const ry = cos[j] * ny + sin[j] * by;
          const rz = cos[j] * nz + sin[j] * bz;
          positions[idx] = cx + rx * R;
          positions[idx + 1] = cy + ry * R;
          positions[idx + 2] = cz + rz * R;
          normals[idx] = rx;
          normals[idx + 1] = ry;
          normals[idx + 2] = rz;
          idx += 3;
        }
      }
      posAttr.needsUpdate = true;
      norAttr.needsUpdate = true;
    },
  };
}

function floorGlow() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(160,200,255,0.55)');
  g.addColorStop(1, 'rgba(90,168,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(22, 9),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.01;
  return m;
}

export async function initDuel(section) {
  const canvas = section.querySelector('#duel');
  const sticky = section.querySelector('.duel-sticky');
  const renderer = makeRenderer(canvas, { shadows: true });
  const gate = frameGate();

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new RoomEnvironment();
  scene.environment = pmrem.fromScene(envScene, 0.04).texture;
  scene.environmentIntensity = 0.35;
  envScene.dispose();
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  const key = new THREE.DirectionalLight(0xffffff, 2.2);
  key.position.set(3, 9, 7);
  key.castShadow = true;
  key.shadow.mapSize.set(512, 512);
  Object.assign(key.shadow.camera, { left: -12, right: 12, top: 8, bottom: -4 });
  const rim = new THREE.DirectionalLight(0x6fb0ff, 1.6);
  rim.position.set(-6, 5, -6);
  scene.add(key, rim, new THREE.HemisphereLight(0xeaf2ff, 0x0b1a3a, 0.5));
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 30), new THREE.ShadowMaterial({ opacity: 0.4 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor, floorGlow());

  // Dois lados: LinkedIn (esquerda) e GitHub (direita)
  const sides = [];
  for (const [side, color, face] of [[-1, 0x0a66c2, linkedinFace], [1, 0x161b22, githubFace]]) {
    const holder = new THREE.Group();
    const rig = await loadGlbAvatar();
    rig.root.scale.setScalar(0.55);
    rig.root.traverse((o) => { if (o.isMesh && !o.userData.noShadow && !o.isInstancedMesh) o.castShadow = true; });
    holder.add(rig.root);
    const block = makeBlock(color, face);
    const rope = makeRope();
    scene.add(holder, block, rope.mesh);
    sides.push({ side, holder, rig, block, rope, cur: { torso: 0, neckX: 0, neckY: 0, headX: 0, headY: 0, roll: 0 } });
  }

  const stats = [...section.querySelectorAll('.duel-stat')];
  const counters = [...section.querySelectorAll('[data-count]')];
  const fmt = new Intl.NumberFormat('pt-BR');

  let progress = 0;
  function updateProgress() {
    const r = section.getBoundingClientRect();
    const span = Math.max(1, r.height - window.innerHeight);
    progress = THREE.MathUtils.clamp(-r.top / span, 0, 1);
  }

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    updateProgress();
  }
  window.addEventListener('resize', resize, { passive: true });
  resize();

  let visible = false;
  let rafId = 0;
  const clock = new THREE.Clock();

  let scrollQueued = false;
  window.addEventListener('scroll', () => {
    if (!visible || scrollQueued) return;
    scrollQueued = true;
    requestAnimationFrame(() => {
      scrollQueued = false;
      updateProgress();
    });
  }, { passive: true });

  function startLoop() {
    if (rafId || !visible || document.hidden) return;
    updateProgress();
    clock.getDelta();
    rafId = requestAnimationFrame(tick);
  }
  function stopLoop() {
    if (!rafId) return;
    cancelAnimationFrame(rafId);
    rafId = 0;
  }

  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible) startLoop();
    else stopLoop();
  }, { rootMargin: '120px 0px' }).observe(sticky);

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopLoop();
    else if (visible) startLoop();
  });

  const a = new THREE.Vector3(), b = new THREE.Vector3(), v = new THREE.Vector3();
  const toScreen = (vec) => { v.copy(vec).project(camera); return [(v.x + 1) / 2 * 100, (1 - v.y) / 2 * 100]; };
  const damp = (x, y, k, dt) => x + (y - x) * (1 - Math.exp(-k * dt));
  let lastHeadIn = '', lastStatIn = '', lastVerdictIn = '';

  function tick() {
    if (!visible || document.hidden) { rafId = 0; return; }
    rafId = requestAnimationFrame(tick);
    if (!gate()) return;
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;
    const p = progress;

    const narrow = camera.aspect < 1;
    const END = narrow ? 0.95 : 1.35, OFF = narrow ? 2.15 : 2.55;
    const tanH = Math.tan(THREE.MathUtils.degToRad(15));
    const dist = Math.max(17, (END + OFF + 1.45) / (tanH * camera.aspect));
    const zoomIn = smooth(...P.stats, p) * dist * 0.08;
    camera.position.set(0, 1.6 + 1.6 * dist / 17, dist - zoomIn);
    camera.lookAt(0, 1.6, 0);

    const walk = smooth(...P.walk, p);
    const turn = smooth(...P.turn, p);
    const verdict = smooth(...P.verdict, p);
    const halfW = tanH * dist * camera.aspect;

    for (const s of sides) {
      const { side, holder, rig, block, rope, cur } = s;
      const start = side * (halfW + 2.5), end = side * END;
      const x = lerp(start, end, walk);
      const walking = walk > 0 && walk < 1;
      const stride = (x - start) * 2.6;

      holder.position.set(x, walking ? Math.abs(Math.sin(stride)) * 0.12 : 0, 0.6);
      holder.rotation.y = lerp(-side * Math.PI / 2, 0, turn);
      rig.root.rotation.x = walking ? 0.22 : lerp(0.22, 0, turn);
      rig.root.rotation.z = walking ? Math.sin(stride) * 0.06 : 0;

      const bx = x + side * OFF;
      block.position.set(bx, 0, -0.3);
      block.userData.block.rotation.z = walking ? Math.sin(stride * 0.5) * 0.03 : 0;
      block.userData.block.rotation.y = side * 0.18;

      a.set(0, 1.15, -0.22);
      holder.localToWorld(a);
      b.set(bx - side * block.userData.size * 0.5, 1.05, -0.3);
      rope.update(a, b, walking ? 0.05 : lerp(0.05, 0.3, turn));

      // Ao final da rolagem, ambos os avatares acenam/saltam levemente em sintonia
      let pitch = Math.sin(t * 0.8 + side) * 0.04, yaw = Math.sin(t * 0.6 + side) * 0.08;
      if (verdict > 0) {
        holder.position.y = Math.abs(Math.sin(t * 4.5 + (side > 0 ? 0.8 : 0))) * 0.22 * verdict;
        pitch = -0.1 * verdict;
      }
      cur.headY = damp(cur.headY, yaw, 5, dt);
      cur.headX = damp(cur.headX, pitch, 5, dt);
      rig.update(cur, t);
    }

    const headIn = smooth(0, 0.08, p).toFixed(3);
    if (headIn !== lastHeadIn) {
      lastHeadIn = headIn;
      section.style.setProperty('--head-in', headIn);
    }
    const statInNum = smooth(...P.stats, p);
    const statIn = statInNum.toFixed(3);
    stats.forEach((el, i) => {
      const x = narrow ? (i ? 75 : 25) : toScreen(b.set(sides[i].block.position.x, 0, 0))[0];
      el.style.setProperty('--x', `${x.toFixed(1)}%`);
      if (statIn !== lastStatIn) el.style.setProperty('--stat-in', statIn);
    });
    lastStatIn = statIn;
    counters.forEach((el) => { el.textContent = fmt.format(Math.round(Number(el.dataset.count) * ease(statInNum))); });

    const verdictIn = verdict.toFixed(3);
    if (verdictIn !== lastVerdictIn) {
      lastVerdictIn = verdictIn;
      section.style.setProperty('--verdict-in', verdictIn);
    }

    renderer.render(scene, camera);
  }
}
