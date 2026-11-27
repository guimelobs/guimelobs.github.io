import * as THREE from 'three';
import { taperedTube } from './avatar.js';
import { LOW } from './perf.js';

// Personaliza o modelo "BONECO" (DAPENHA, CC BY 4.0) — models/avatar.glb
// Versão otimizada: geometrias cacheadas uma única vez e malhas de cabelo leves
// (mantém o visual cacheado reduzindo ~10x a contagem de triângulos).
const C = {
  skin: 0x8a5637,
  hoodie: 0x2a6fdb,
  rib: 0x2058b3,      // punhos, barra e bolso (canelado)
  lining: 0xe9eef7,   // forro do capuz
  string: 0xf1f1ec,
  aglet: 0x1d2320,
  shorts: 0x1f2328,
  belt: 0x111315,
  boots: 0xe9e9e4,
  brow: 0x120e0c,
  eye: 0x0b0a0d,
  hair: 0x100c0a,
  hairLight: 0x2a1f19,
};

// MeshStandardMaterial é bem mais leve no shader que MeshPhysicalMaterial (sem sheen/clearcoat em excesso)
const skinMat = (extra = {}) => new THREE.MeshStandardMaterial({
  color: C.skin, roughness: 0.62, metalness: 0.02, ...extra,
});
const fabric = (color) => new THREE.MeshStandardMaterial({
  color, roughness: 0.88, metalness: 0.0,
});

// Pinta uma malha por vértice: colorOf(x, yf, z) devolve a cor de cada vértice
function paintGeometry(geo, H, colorOf) {
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const col = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    col.set(colorOf(pos.getX(i), pos.getY(i) / H, pos.getZ(i)));
    colors[i * 3] = col.r;
    colors[i * 3 + 1] = col.g;
    colors[i * 3 + 2] = col.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
}

// "Infla" vértices ao longo da normal (dá volume de tecido)
function inflateGeometry(geo, H, amount) {
  const pos = geo.attributes.position, nor = geo.attributes.normal;
  for (let i = 0; i < pos.count; i++) {
    const a = amount(pos.getX(i), pos.getY(i) / H);
    if (!a) continue;
    pos.setXYZ(i, pos.getX(i) + nor.getX(i) * a, pos.getY(i) + nor.getY(i) * a, pos.getZ(i) + nor.getZ(i) * a);
  }
  pos.needsUpdate = true;
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
}

// Cacho pequeno e bem enrolado — segmentos otimizados (~220 tris por cacho em vez de ~1440)
let sharedCurlGeo = null;
function curlGeometry() {
  if (sharedCurlGeo) return sharedCurlGeo;
  const pts = [];
  const STEPS = 20;
  for (let i = 0; i <= STEPS; i++) {
    const t = i / STEPS;
    const a = t * 2.5 * Math.PI * 2;
    const r = 1 - 0.58 * t;
    pts.push(new THREE.Vector3(r * Math.cos(a), r * Math.sin(a), 1.08 * t));
  }
  const taper = (u) => (1 - 0.35 * u) * Math.min(1, u * 8) ** 0.5 * Math.min(1, (1 - u) * 8) ** 0.6;
  sharedCurlGeo = taperedTube(new THREE.CatmullRomCurve3(pts), 0.43, null, taper, 22, 5).geometry;
  return sharedCurlGeo;
}

// Gerador pseudoaleatório determinístico (mulberry32)
function seeded(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Cache único da geometria/dados do boneco (evita rodar centenas de raycasts 4 vezes)
let bakedCache = null;

function bakeBonecoData(meshes, H) {
  if (bakedCache) return bakedCache;

  const [features, boots, hemFront, eyes, hemBack, body, shorts, headArms] = meshes;
  const w = (x) => x / H;
  const NECK = 0.735;

  // Clona e prepara cada geometria base uma única vez
  const geos = meshes.map((m) => m.geometry.clone());
  const [fGeo, , , , , bGeo, , haGeo] = geos;

  paintGeometry(fGeo, H, (x, yf) => (yf < 0.6 ? C.belt : yf > 0.912 ? C.brow : C.skin));

  // Medidas: pulso, ombros, pescoço e tronco
  const p = new THREE.Vector3();
  const hp = haGeo.attributes.position, bp = bGeo.attributes.position;
  let wristY = Infinity, shoulderY = 0;
  const neck = new THREE.Vector3(); let nNeck = 0, neckR = 0;
  const headBox = new THREE.Box3(), torso = new THREE.Box3();
  for (let i = 0; i < hp.count; i++) {
    p.fromBufferAttribute(hp, i);
    if (p.y < NECK * H) wristY = Math.min(wristY, p.y);
    if (p.y > 0.745 * H) headBox.expandByPoint(p);
    if (p.y > 0.725 * H && p.y < 0.742 * H && Math.abs(p.x) < 0.1 * H) { neck.add(p); nNeck++; }
  }
  neck.divideScalar(nNeck || 1);
  for (let i = 0; i < hp.count; i++) {
    p.fromBufferAttribute(hp, i);
    if (p.y > 0.725 * H && p.y < 0.742 * H && Math.abs(p.x) < 0.1 * H) {
      neckR = Math.max(neckR, Math.hypot(p.x - neck.x, p.z - neck.z));
    }
  }
  for (let i = 0; i < bp.count; i++) {
    p.fromBufferAttribute(bp, i);
    if (p.y < 0.745 * H) shoulderY = Math.max(shoulderY, p.y);
    if (p.y > 0.5 * H && p.y < 0.73 * H && Math.abs(w(p.x)) <= 0.17) torso.expandByPoint(p);
  }

  // Moletom: tronco + braços
  const isTop = (x, yf) => yf >= 0.28 && Math.abs(w(x)) <= 0.17;
  paintGeometry(bGeo, H, (x, yf) => (!isTop(x, yf) ? C.skin : yf < 0.535 ? C.rib : C.hoodie));
  inflateGeometry(bGeo, H, (x, yf) => (isTop(x, yf) ? 0.022 * H * THREE.MathUtils.smoothstep(yf, 0.5, 0.52) : 0));

  const cuffY = wristY / H + 0.035;
  paintGeometry(haGeo, H, (x, yf) => (yf >= NECK ? C.skin : yf < cuffY ? C.rib : C.hoodie));
  inflateGeometry(haGeo, H, (x, yf) => (yf < NECK ? 0.016 * H * (1 - THREE.MathUtils.smoothstep(yf, NECK - 0.02, NECK)) : 0));

  // Malhas temporárias só para o raycast único (capuz, bolso e cabelo)
  const tempMat = new THREE.MeshBasicMaterial();
  const tempBody = new THREE.Mesh(bGeo, tempMat);
  const tempHead = new THREE.Mesh(haGeo, tempMat);
  tempBody.updateMatrixWorld(true);
  tempHead.updateMatrixWorld(true);

  const hoodData = bakeHood(neck, neckR, shoulderY, torso, tempBody, H);
  const pocketGeo = bakePocket(tempBody, torso, H);
  const hairData = bakeHair(tempHead, headBox, H);
  tempMat.dispose();

  bakedCache = { geos, hoodData, pocketGeo, hairData };
  return bakedCache;
}

function bakeHood(neck, neckR, shoulderY, torso, body, H) {
  const R = Math.min(neckR * 1.45, (torso.max.x - torso.min.x) * 0.3);
  const tube = R * 0.3;
  const outerRingGeo = new THREE.TorusGeometry(R, tube, 14, 36);
  const innerRingGeo = new THREE.TorusGeometry(R * 0.86, tube * 0.55, 12, 36);
  const backGeo = new THREE.SphereGeometry(1, 20, 14);
  const tipGeo = new THREE.CylinderGeometry(0.0065 * H, 0.0065 * H, 0.022 * H, 10);

  const ray = new THREE.Raycaster();
  const origin = new THREE.Vector3();
  const dir = new THREE.Vector3(0, 0, -1);
  const front = (x, y) => {
    ray.set(origin.set(x, y, torso.max.z + H), dir);
    const hit = ray.intersectObject(body)[0];
    return hit ? hit.point.z : torso.max.z;
  };

  const strings = [];
  for (const s of [-1, 1]) {
    const x0 = neck.x + s * R * 0.42;
    const pts = [0, 0.06, 0.12, 0.17].map((d, i) => {
      const y = shoulderY - d * H;
      const x = x0 + s * (i % 2 ? 0.006 : 0) * H;
      return new THREE.Vector3(x, y, (i === 0 ? neck.z + R * 0.95 : front(x, y)) + 0.012 * H);
    });
    const tubeGeo = taperedTube(new THREE.CatmullRomCurve3(pts), 0.0055 * H, null, () => 1, 20, 8).geometry;
    const end = pts[pts.length - 1];
    strings.push({ tubeGeo, tipPos: [end.x, end.y - 0.01 * H, end.z] });
  }

  return { neck: neck.clone(), shoulderY, R, tube, outerRingGeo, innerRingGeo, backGeo, tipGeo, strings };
}

function bakePocket(body, torso, H) {
  const yTop = 0.6 * H, yBot = 0.54 * H;
  const halfTop = (torso.max.x - torso.min.x) * 0.3;
  const halfBot = (torso.max.x - torso.min.x) * 0.38;
  const geo = new THREE.PlaneGeometry(1, 1, 10, 6);
  const pos = geo.attributes.position;
  const ray = new THREE.Raycaster();
  const origin = new THREE.Vector3();
  const dir = new THREE.Vector3(0, 0, -1);
  const cx = (torso.min.x + torso.max.x) / 2;
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i) + 0.5, v = pos.getY(i) + 0.5;
    const y = yBot + v * (yTop - yBot);
    const half = halfBot + (halfTop - halfBot) * v;
    const x = cx + (u - 0.5) * 2 * half;
    ray.set(origin.set(x, y, torso.max.z + H), dir);
    const hit = ray.intersectObject(body)[0];
    pos.setXYZ(i, x, y, (hit ? hit.point.z : torso.max.z) + 0.006 * H);
  }
  geo.computeVertexNormals();
  return geo;
}

function bakeHair(headMesh, headBox, H) {
  const rand = seeded(20260411);
  const center = headBox.getCenter(new THREE.Vector3());
  const half = headBox.getSize(new THREE.Vector3()).multiplyScalar(0.5);
  const ray = new THREE.Raycaster();
  const rayOrigin = new THREE.Vector3();
  const rayDir = new THREE.Vector3();
  const surface = (dir) => {
    rayOrigin.copy(center).addScaledVector(dir, H);
    rayDir.copy(dir).negate();
    ray.set(rayOrigin, rayDir);
    return ray.intersectObject(headMesh)[0];
  };

  const THETA = 1.42, TILT = -0.65;
  // Quantidade balanceada: mantém o volume cacheado com ~10x menos triângulos totais
  const COUNT = LOW ? 120 : 210, FRINGE = LOW ? 20 : 32;
  const total = COUNT + FRINGE;
  const matrices = new Float32Array(total * 16);
  const colors = new Float32Array(total * 3);

  const dark = new THREE.Color(C.hair), light = new THREE.Color(C.hairLight), col = new THREE.Color();
  const tmp = new THREE.Object3D();
  const Z = new THREE.Vector3(0, 0, 1), X = new THREE.Vector3(1, 0, 0);
  const dir = new THREE.Vector3(), local = new THREE.Vector3(), n = new THREE.Vector3();
  const spin = new THREE.Quaternion();
  const size = Math.min(half.x, half.y, half.z);
  const cosMax = Math.cos(THETA);

  let i = 0, tries = 0;
  while (i < total && tries++ < 15000) {
    const fringe = i >= COUNT;
    const y = fringe ? Math.cos(THETA + TILT - 0.02 + rand() * 0.22) : cosMax + rand() * (1 - cosMax);
    const phi = rand() * Math.PI * 2;
    const r = Math.sqrt(1 - y * y);
    dir.set(r * Math.cos(phi), y, r * Math.sin(phi));
    if (!fringe) dir.applyAxisAngle(X, TILT);
    if (fringe && dir.z < 0.55) continue;
    const hit = surface(dir.multiply(half).normalize());
    if (!hit) continue;
    local.copy(hit.point).sub(center);
    if (Math.abs(local.x) > half.x * 0.75 && local.y < half.y * 0.15 && local.z > -half.z * 0.4) continue;
    n.copy(hit.face.normal).normalize();
    const u = Math.acos(THREE.MathUtils.clamp(local.y / half.y, -1, 1)) / Math.PI;
    tmp.position.copy(hit.point).addScaledVector(n, size * (0.05 + 0.16 * (1 - u)) * (0.5 + 0.5 * rand()));
    n.x += (rand() - 0.5) * 0.8;
    n.y += (rand() - 0.5) * 0.8;
    tmp.quaternion.setFromUnitVectors(Z, n.normalize());
    tmp.quaternion.multiply(spin.setFromAxisAngle(Z, rand() * Math.PI * 2));
    tmp.scale.setScalar(size * (0.17 + rand() * 0.08));
    tmp.updateMatrix();
    tmp.matrix.toArray(matrices, i * 16);
    col.copy(dark).lerp(light, rand() ** 2);
    colors[i * 3] = col.r;
    colors[i * 3 + 1] = col.g;
    colors[i * 3 + 2] = col.b;
    i++;
  }

  return { count: i, matrices, colors, geo: curlGeometry() };
}

function buildHoodFromCache(d) {
  const g = new THREE.Group();
  const outer = fabric(C.hoodie), lining = fabric(C.lining);

  const ring = new THREE.Group();
  ring.position.set(d.neck.x, d.shoulderY + d.tube * 0.2, d.neck.z - d.R * 0.12);
  ring.rotation.x = 0.28;
  const outerRing = new THREE.Mesh(d.outerRingGeo, outer);
  outerRing.rotation.x = Math.PI / 2;
  outerRing.scale.set(1.12, 1, 0.9);
  const innerRing = new THREE.Mesh(d.innerRingGeo, lining);
  innerRing.rotation.x = Math.PI / 2;
  innerRing.position.y = d.tube * 0.35;
  innerRing.scale.set(1.12, 1, 0.9);
  ring.add(outerRing, innerRing);

  const back = new THREE.Mesh(d.backGeo, outer);
  back.scale.set(d.R * 1.3, d.R * 1.0, d.R * 0.7);
  back.position.set(d.neck.x, d.shoulderY - d.R * 0.15, d.neck.z - d.R * 1.15);
  g.add(ring, back);

  const strMat = new THREE.MeshStandardMaterial({ color: C.string, roughness: 0.6 });
  const agMat = new THREE.MeshStandardMaterial({ color: C.aglet, roughness: 0.35, metalness: 0.4 });
  for (const s of d.strings) {
    g.add(new THREE.Mesh(s.tubeGeo, strMat));
    const tip = new THREE.Mesh(d.tipGeo, agMat);
    tip.position.set(...s.tipPos);
    g.add(tip);
  }
  return g;
}

function buildHairFromCache(d) {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, metalness: 0.0 });
  const curls = new THREE.InstancedMesh(d.geo, mat, d.count);
  const m = new THREE.Matrix4();
  const col = new THREE.Color();
  for (let i = 0; i < d.count; i++) {
    m.fromArray(d.matrices, i * 16);
    curls.setMatrixAt(i, m);
    col.setRGB(d.colors[i * 3], d.colors[i * 3 + 1], d.colors[i * 3 + 2]);
    curls.setColorAt(i, col);
  }
  curls.instanceMatrix.needsUpdate = true;
  if (curls.instanceColor) curls.instanceColor.needsUpdate = true;
  // Evita recalcular sombra de centenas de cachos por frame (a cabeça já projeta a sombra)
  curls.userData.noShadow = true;
  curls.castShadow = false;
  return curls;
}

export function customizeBoneco({ meshes, H, addToHead, addToBody }) {
  const data = bakeBonecoData(meshes, H);

  // Aplica as geometrias preparadas (com cores por vértice e volume) e materiais leves
  for (let i = 0; i < meshes.length; i++) meshes[i].geometry = data.geos[i];
  const [features, boots, hemFront, eyes, hemBack, body, shorts, headArms] = meshes;

  eyes.material = new THREE.MeshStandardMaterial({ color: C.eye, roughness: 0.12, metalness: 0.15 });
  boots.material = new THREE.MeshStandardMaterial({ color: C.boots, roughness: 0.65 });
  const shortsMat = fabric(C.shorts);
  for (const m of [hemFront, hemBack, shorts]) m.material = shortsMat;

  const featuresMat = skinMat({ color: 0xffffff, vertexColors: true });
  features.material = featuresMat;

  const bodyMat = fabric(0xffffff);
  bodyMat.vertexColors = true;
  body.material = bodyMat;

  const headArmsMat = skinMat({ color: 0xffffff, roughness: 0.72, vertexColors: true });
  headArms.material = headArmsMat;

  addToBody(buildHoodFromCache(data.hoodData));
  addToBody(new THREE.Mesh(data.pocketGeo, fabric(C.rib)));
  addToHead(buildHairFromCache(data.hairData));
}
