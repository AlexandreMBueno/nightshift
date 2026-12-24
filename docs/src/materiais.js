// Superfícies: relevo, rugosidade e desgaste para tudo que não usa foto, sempre em escala de metro.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/addons/utils/BufferGeometryUtils.js';
const N = 256, tabs = {};
function tab(p, s) { const k = p + '_' + s; if (tabs[k]) return tabs[k]; let q = s * 9301 + 49297; const t = new Float32Array(p * p); for (let i = 0; i < t.length; i++) { q = (q * 16807) % 2147483647; t[i] = q / 2147483647 } return tabs[k] = t }
function rv(x, y, p, s, py = p) { const m = Math.max(p, py), t = tab(m, s), xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), a = ((xi % p) + p) % p, b = (a + 1) % p, c = ((yi % py) + py) % py, d = (c + 1) % py; return (t[c * m + a] * (1 - u) + t[c * m + b] * u) * (1 - v) + (t[d * m + a] * (1 - u) + t[d * m + b] * u) * v }
const fb = (x, y, p, s, o = 4) => { let a = .5, r = 0, w = 0; for (let i = 0; i < o; i++) { r += a * rv(x * p, y * p, p, s + i); w += a; a *= .5; p *= 2 } return r / w };
const pi2 = Math.PI * 2, cl = v => Math.max(0, Math.min(1, v));
// cada receita devolve [altura, rugosidade 0 a 1] para x,y em 0..1; tam é o lado do ladrilho em metros
const REC = {
  tecido: { tam: .05, f: .7, h: (x, y) => { const a = Math.sin(x * pi2 * 14), b = Math.sin(y * pi2 * 14), t = ((x * 14 | 0) + (y * 14 | 0)) & 1; return [(t ? Math.abs(a) : Math.abs(b)) * .55 + rv(x * 64, y * 64, 64, 3) * .3 + fb(x, y, 4, 9) * .25, .86 + rv(x * 32, y * 32, 32, 5) * .14] } },
  pele: { tam: .06, f: .7, h: (x, y) => { let m = 9; const c = 18, xi = x * c, yi = y * c, t1 = tab(c, 11), t2 = tab(c, 12); for (let j = -1; j < 2; j++)for (let i = -1; i < 2; i++) { const a = Math.floor(xi) + i, b = Math.floor(yi) + j, k = ((b % c) + c) % c * c + ((a % c) + c) % c; m = Math.min(m, Math.hypot(a + t1[k] - xi, b + t2[k] - yi)) } return [cl(m * 1.2), .78 + fb(x, y, 4, 13) * .22] } },
  plastico: { tam: .4, f: .55, h: (x, y) => { const g = fb(x, y, 32, 21, 3), r = Math.abs(fb(x, y, 3, 25) - .5) < .012 ? 1 : 0; return [g * .3 - r * .03, .66 + fb(x, y, 5, 28) * .34 + r * .1] } },
  pintura: { tam: .5, f: .28, h: (x, y) => { const o = fb(x, y, 20, 31, 2), l = cl((fb(x, y, 5, 35, 5) - .66) * 14); return [o * .5 - l * .15, .6 + fb(x, y, 6, 37) * .25 + l * .3] } },
  escovado: { tam: .35, f: .2, h: (x, y) => { const a = rv(x * 4, y * 128, 4, 41, 128) * .6 + rv(x * 8, y * 64, 8, 43, 64) * .4; return [a * .5, .55 + a * .25 + fb(x, y, 4, 45) * .3] } },
  borracha: { tam: .16, f: .45, h: (x, y) => [rv(x * 64, y * 64, 64, 51) * .7 + fb(x, y, 8, 52) * .15, .8 + fb(x, y, 6, 54) * .2] },
  vidro: { tam: 1.3, f: .05, h: (x, y) => { const m = cl((fb(x, y, 4, 61, 5) - .46) * 3.4); return [.5, .72 + m * .28] } },
  papelao: { tam: .3, f: .6, h: (x, y) => [fb(x, y, 24, 71, 3) * .5 + rv(x * 8, y * 128, 8, 74, 128) * .25, .74 + fb(x, y, 8, 73) * .26] },
  pedra: { tam: .9, f: 3, h: (x, y) => [fb(x, y, 5, 81, 6), .8 + fb(x, y, 9, 87) * .2] },
  planta: { tam: .14, f: 1.6, h: (x, y) => [Math.abs(Math.sin(x * pi2 * 1)) * .9 + fb(x, y, 16, 91, 2) * .2, .62 + fb(x, y, 8, 93) * .38] },
};
const feitas = {}; let SUJO;
export function superficie(n) {
  if (feitas[n]) return feitas[n]; const R = REC[n], H = new Float32Array(N * N), nd = new Uint8Array(N * N * 4), ad = new Uint8Array(N * N * 4); let rs = 0;
  for (let j = 0; j < N; j++)for (let i = 0; i < N; i++) { const [h, r] = R.h(i / N, j / N), k = j * N + i; H[k] = h; ad[k * 4 + 1] = cl(r) * 255; rs += cl(r) }
  for (let j = 0; j < N; j++)for (let i = 0; i < N; i++) { const k = j * N + i, e = H[j * N + (i + 1) % N], w = H[j * N + (i + N - 1) % N], u = H[((j + 1) % N) * N + i], d = H[((j + N - 1) % N) * N + i]; let x = (w - e) * R.f * 2, y = (d - u) * R.f * 2; const l = Math.hypot(x, y, 1); nd[k * 4] = (x / l * .5 + .5) * 255; nd[k * 4 + 1] = (y / l * .5 + .5) * 255; nd[k * 4 + 2] = (1 / l * .5 + .5) * 255; nd[k * 4 + 3] = 255; const c = cl(1 + (H[k] - (e + w + u + d) / 4) * 2.4 * R.f); ad[k * 4] = c * 255; ad[k * 4 + 2] = ad[k * 4 + 3] = 255 }
  const t = d => { const q = new THREE.DataTexture(d, N, N); q.wrapS = q.wrapT = THREE.RepeatWrapping; q.minFilter = THREE.LinearMipmapLinearFilter; q.magFilter = THREE.LinearFilter; q.generateMipmaps = true; q.anisotropy = 4; q.repeat.setScalar(1 / R.tam); q.needsUpdate = true; return q };
  return feitas[n] = { normalMap: t(nd), roughnessMap: t(ad), media: rs / N / N };
}
export function sujeira() { // manchas largas que quebram a cor chapada
  if (SUJO) return SUJO; const d = new Uint8Array(N * N * 4); for (let j = 0; j < N; j++)for (let i = 0; i < N; i++) { const x = i / N, y = j / N, a = fb(x, y, 3, 101, 6), b = cl((fb(x, y, 6, 107, 5) - .56) * 5), v = cl(1 - (1 - a) * .12 - b * .1), k = (j * N + i) * 4; d[k] = 255 * v; d[k + 1] = 252 * v; d[k + 2] = 246 * v; d[k + 3] = 255 }
  SUJO = new THREE.DataTexture(d, N, N); SUJO.wrapS = SUJO.wrapT = THREE.RepeatWrapping; SUJO.minFilter = THREE.LinearMipmapLinearFilter; SUJO.magFilter = THREE.LinearFilter; SUJO.generateMipmaps = true; SUJO.colorSpace = THREE.SRGBColorSpace; SUJO.repeat.setScalar(1 / 1.7); SUJO.needsUpdate = true; return SUJO;
}
const auto = (r, m) => m > .55 ? 'escovado' : m > .2 ? 'pintura' : r >= .88 ? 'borracha' : 'plastico';
export function mat(c, r = .7, m = 0, o = {}) {
  const { sup = auto(r, m), limpo, fisico, ...x } = o, s = superficie(sup), M = new (fisico ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial)({ color: c, roughness: Math.min(1, r / s.media), metalness: m, ...x });
  if (x.map) { M.roughness = r; return M } M.normalMap = s.normalMap; M.roughnessMap = s.roughnessMap; M.defines.ARM = ''; if (!limpo && sup !== 'pele') M.map = sujeira(); if (sup === 'pele') M.defines.PELE = ''; M.userData.metro = 1;
  if (!Object.keys(x).length && !fisico) M.userData.sig = [r, m, sup, limpo ? 1 : 0].join('|'); return M;
}
export function vidro(cor, op, r = .05) { const M = new THREE.MeshStandardMaterial({ color: cor, roughness: r / .8, metalness: 0, transparent: true, opacity: op, depthWrite: false, side: 2, forceSinglePass: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, roughnessMap: superficie('vidro').roughnessMap }); M.defines.VIDRO = ''; M.defines.ARM = ''; M.userData.metro = 1; return M }
// leva as coordenadas de textura para metros
export function metro(obj) {
  obj.traverse(q => {
    if (!q.isMesh || !q.material.userData?.metro || q.geometry.userData.metro) return; const g = q.geometry, p = g.parameters || {}, u = g.attributes.uv; g.userData.metro = 1; if (!u) return; const s = q.scale.x || 1;
    if (g.type === 'BoxGeometry') { const f = [[p.depth, p.height], [p.depth, p.height], [p.width, p.depth], [p.width, p.depth], [p.width, p.height], [p.width, p.height]]; for (let i = 0; i < u.count; i++) { const [a, b] = f[(i / 4 | 0) % 6]; u.setXY(i, u.getX(i) * a + i * .0001, u.getY(i) * b) } return }
    const r = p.radius ?? p.radiusTop ?? 0, R = Math.max(r, p.radiusBottom ?? 0), e = { SphereGeometry: [pi2 * R, Math.PI * R], CylinderGeometry: [pi2 * R, p.height], ConeGeometry: [pi2 * R, p.height], CapsuleGeometry: [pi2 * R, (p.length || 0) + Math.PI * R], CircleGeometry: [2 * R, 2 * R], PlaneGeometry: [p.width, p.height], TubeGeometry: [1, .12] }[g.type]; if (e) for (let i = 0; i < u.count; i++)u.setXY(i, u.getX(i) * e[0] * s, u.getY(i) * e[1] * s);
  });
}
// junta tudo que nunca se move: menos chamadas de desenho, mesma imagem
export function funde(cena, vivos) {
  cena.updateMatrixWorld(true); const V = new Set(vivos.filter(Boolean)), gr = new Map(), C = new THREE.Color(), B = new THREE.Box3();
  const anda = o => { if (V.has(o) || !o.visible) return; if (o.isMesh && !o.isInstancedMesh && !o.material.transparent && !Array.isArray(o.material) && !o.children.length && o.material.isMeshStandardMaterial && o.geometry.attributes.uv) { B.setFromObject(o); const dentro = B.max.z < .7 && B.min.z > -7.3 && B.max.x < 6.4 && B.min.x > -6.4, k = [o.material.userData.sig || o.material.uuid, o.castShadow, o.receiveShadow, dentro].join('#'); if (!gr.has(k)) gr.set(k, []); gr.get(k).push(o) } for (const c of [...o.children]) anda(c) }; anda(cena);
  let antes = 0, depois = 0; for (const l of gr.values()) {
    if (l.length < 2) continue; antes += l.length; depois++; const sig = l[0].material.userData.sig, gs = l.map(o => { let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); for (const a in g.attributes) if (!['position', 'normal', 'uv'].includes(a)) g.deleteAttribute(a); for (const a in g.attributes) { const q = g.attributes[a]; if (!(q.array instanceof Float32Array)) { const f = new Float32Array(q.count * q.itemSize); for (let i = 0; i < q.count; i++)for (let j = 0; j < q.itemSize; j++)f[i * q.itemSize + j] = q.getComponent(i, j); g.setAttribute(a, new THREE.BufferAttribute(f, q.itemSize)) } } g.applyMatrix4(o.matrixWorld); if (sig) { C.copy(o.material.color); const c = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < c.length; i += 3)c.set([C.r, C.g, C.b], i); g.setAttribute('color', new THREE.BufferAttribute(c, 3)) } g.groups = []; g.morphAttributes = {}; return g });
    const g = mergeGeometries(gs); let m = l[0].material; if (sig) { m = m.clone(); m.color.set(0xffffff); m.vertexColors = true } const r = new THREE.Mesh(g, m); r.castShadow = l[0].castShadow; r.receiveShadow = l[0].receiveShadow; cena.add(r); for (const o of l) o.parent.remove(o);
  } return [antes, depois];
}
