// O posto, a estrada, o céu e o clima.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from '../vendor/addons/geometries/RoundedBoxGeometry.js';
import { G, remenda } from './render.js';
import { mat, vidro, metro, funde, superficie } from './materiais.js';
export { mat };
remenda();
export const rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.random() * a.length | 0], clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const TL = new THREE.TextureLoader();
export const scene = new THREE.Scene(), cenaFx = new THREE.Scene(); // cenaFx: chuva e poeira, desenhadas depois do acúmulo temporal
export const muros = []; // colisão: [x0,z0,x1,z1]
export const P = {};     // peças que o jogo manipula
export const U = { nevoa: { value: .011 }, t: { value: 0 }, chuva: { value: 0 }, areia: { value: 0 }, cam: { value: new THREE.Vector3() }, vento: { value: 0 }, raio: { value: 0 }, aurora: { value: 0 }, nuvem: { value: .3 }, verm: { value: 0 } };
const V = (x, y, z) => new THREE.Vector3(x, y, z);

function tex(n, rx, ry, o = {}) {
  const f = (s, srgb) => { const t = TL.load(`assets/tex/${n}_${s}.webp`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t };
  const a = f('a'); const m = new THREE.MeshStandardMaterial({ map: f('d', 1), normalMap: f('n'), roughnessMap: a, roughness: 1, metalness: 1, ...o }); m.defines.ARM = ''; return m;
}
const emi = (c, i = 1) => mat(0x111111, .3, 0, { emissive: c, emissiveIntensity: i });
export function box(w, h, d, m, x, y, z, pai = scene, o = {}) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = !o.ns; b.receiveShadow = true; pai.add(b); if (o.c) muros.push([x - w / 2, z - d / 2, x + w / 2, z + d / 2]); return b }
function cil(r, h, m, x, y, z, pai = scene, r2 = r, s = 14) { const b = new THREE.Mesh(new THREE.CylinderGeometry(r2, r, h, s), m); b.position.set(x, y, z); b.castShadow = b.receiveShadow = true; pai.add(b); return b }
export function tela(w, h, f) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); f(g, w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.redesenha = q => { q(g, w, h); t.needsUpdate = true }; return t }

export function monta() {
  scene.fog = new THREE.FogExp2(0x070a12, .016);
  ceu(); terreno(); loja(); patio(); estrada(); clima(); luzes(); metro(scene);
}

function ceu() {
  const t = TL.load('assets/ceu.webp'); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping;
  const m = new THREE.Mesh(new THREE.SphereGeometry(400, 40, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { uC: { value: t }, uT: U.t, uTela: G.uTela, uVol: G.uVol, uRes: G.uRes, raio: U.raio, au: U.aurora, nv: U.nuvem, vm: U.verm, fg: { value: scene.fog.color }, fd: U.nevoa },
    vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 d;uniform sampler2D uC;uniform float fd,uT,raio,au,nv,vm,uTela;uniform vec3 fg;uniform sampler2D uVol;uniform vec4 uRes;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.03+7.;a*=.5;}return s;}
void main(){vec3 v=normalize(d);float y=max(v.y,0.);vec2 uv=vec2(atan(v.z,v.x)/6.28318+.5,asin(clamp(v.y,.01,1.))/3.14159+.5);
vec3 c=textureLod(uC,uv,0.).rgb;c=c/(1.02-min(c,vec3(.98)));float lc=dot(c,vec3(.3,.6,.1));c=mix(vec3(lc),c,1.25)*vec3(.52,.66,1.)*mix(.1,.34,smoothstep(.12,1.2,lc));
vec3 mo=normalize(vec3(-.45,.42,.79));float md=dot(v,mo);vec3 mc=mix(vec3(.85,.92,1.),vec3(1.,.16,.07),vm);
float disk=smoothstep(.99935,.9995,md);c+=mc*disk*(9.-5.*fb(v.xy*60.));c+=mc*pow(max(md,0.),700.)*.5+mc*pow(max(md,0.),60.)*.05+mc*pow(max(md,0.),10.)*(.02+vm*.08);
vec2 q=v.xz/(y+.12);float cl=smoothstep(.75-nv*.6,1.05-nv*.35,fb(q*.8+uT*.008)+.18);vec3 cc=mix(vec3(.012,.016,.028),mc*.07,pow(max(md,0.),6.))+raio*vec3(.5,.6,.9)*fb(q*1.6);
c=mix(c,cc,cl*smoothstep(0.,.2,y)*min(1.,nv*1.4));
float ea=max(dot(normalize(v.xz+1e-4),vec2(.8,.6)),0.);c+=au*(mix(vec3(.95,.36,.1),vec3(.2,.27,.5),smoothstep(0.,.45,y))*exp(-y*3.)*(.35+ea*.9)+vec3(.05,.08,.16));
c=mix(fg*(1.+raio*2.),c,smoothstep(-.01,.16,v.y)*(1.-smoothstep(.028,.075,fd)*mix(.96,.72,y)));if(uTela>.5)c+=textureLod(uVol,gl_FragCoord.xy*uRes.xy,0.).rgb;gl_FragColor=vec4(c,1.);}`
  })); m.renderOrder = 5; m.userData.ceu = 1; m.frustumCulled = false; scene.add(m); P.ceu = m;
}

function terreno() {
  const g = new THREE.PlaneGeometry(500, 500, 120, 120); g.rotateX(-Math.PI / 2); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), a = Math.max(0, Math.abs(z - 20) - 9), b = Math.max(0, Math.hypot(Math.max(0, Math.abs(x) - 17), Math.max(0, Math.abs(z - 3) - 15))); const k = clamp(Math.min(a, b) / 40); p.setY(i, -.06 + k * (Math.sin(x * .05 + z * .03) * 1.6 + Math.sin(z * .071 - x * .02) * 1.9 + 1.5 + Math.sin(x * .31) * Math.cos(z * .27) * .3)) }
  g.computeVertexNormals(); const m = new THREE.Mesh(g, tex('sand_01', 90, 90, { metalness: 0, color: 0xa8917a })); m.receiveShadow = true; scene.add(m);
  // mandacarus e pedras
  const cm = mat(0x24402c, .8, 0, { sup: 'planta' }), geos = []; const add = (r, h, x, y, z, rz = 0) => { const q = new THREE.CapsuleGeometry(r, h, 3, 8); q.rotateZ(rz); q.translate(x, y, z); geos.push(q) };
  add(.17, 2.4, 0, 1.3, 0); add(.11, .5, .32, 1.35, 0, 1.4); add(.12, 1.1, .6, 1.95, 0); add(.1, .4, -.26, 1.75, 0, 1.5); add(.11, .8, -.5, 2.2, 0);
  const cg = mergeGeometries(geos), im = new THREE.InstancedMesh(cg, cm, 90), M = new THREE.Matrix4(), rg = new THREE.DodecahedronGeometry(.5, 0), rk = new THREE.InstancedMesh(rg, mat(0x5c4d40, 1, 0, { sup: 'pedra' }), 160), E = new THREE.Euler(), Q = new THREE.Quaternion();
  const lugar = (mi) => { let x, z; do { x = rnd(-90, 90); z = rnd(-60, 90) } while ((Math.abs(x) < 18 && z > -12 && z < 16) || Math.abs(z - 20) < 7 + mi); return [x, z] };
  for (let i = 0; i < 90; i++) { const [x, z] = lugar(2); M.compose(V(x, -.1, z), Q.setFromEuler(E.set(0, rnd(0, 6), 0)), V(1, 1, 1).multiplyScalar(rnd(.6, 1.5))); im.setMatrixAt(i, M) }
  for (let i = 0; i < 160; i++) { const [x, z] = lugar(0); const s = rnd(.2, 1.3); M.compose(V(x, 0, z), Q.setFromEuler(E.set(rnd(0, 6), rnd(0, 6), 0)), V(s, s * .7, s)); rk.setMatrixAt(i, M) }
  scene.add(im, rk);
}

function estrada() {
  const as = tex('asphalt_02', 75, 2, { metalness: 0, color: 0x9a9da6 }); as.defines.CHAO = ''; as.normalScale.setScalar(1.5);
  const e = new THREE.Mesh(new THREE.PlaneGeometry(500, 9), as); e.rotation.x = -Math.PI / 2; e.position.set(0, 0, 20); e.receiveShadow = true; scene.add(e);
  const am = mat(0xc89a2a, .8), br = mat(0xb9b9b0, .8);
  const d = new THREE.InstancedMesh(new THREE.PlaneGeometry(2.6, .13).rotateX(-Math.PI / 2), am, 60), M = new THREE.Matrix4(); for (let i = 0; i < 60; i++)d.setMatrixAt(i, M.makeTranslation(-180 + i * 6, .012, 20)); d.receiveShadow = true; scene.add(d);
  for (const z of [16, 24]) { const l = new THREE.Mesh(new THREE.PlaneGeometry(500, .12), br); l.rotation.x = -Math.PI / 2; l.position.set(0, .012, z); scene.add(l) }
  // postes de energia
  const w = mat(0x4a3a2c, .95, 0, { sup: 'papelao' }), g = new THREE.Group(); const pts = [];
  for (let i = -6; i <= 6; i++) { const x = i * 24 + 6; cil(.13, 8, w, x, 4, 28, g, .1, 8); box(2.2, .12, .12, w, x, 7.4, 28, g).rotation.y = Math.PI / 2; if (i < 6) for (const o of [-.9, 0, .9]) for (let k = 0; k < 10; k++) { const f = q => V(x + q * 24, 7.5 - Math.sin(q * Math.PI) * .9, 28 + o); pts.push(f(k / 10), f((k + 1) / 10)) } }
  g.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0x05060a }))); scene.add(g);
  // placa verde da rodovia
  const pl = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 2), new THREE.MeshStandardMaterial({ roughness: .5, map: tela(660, 300, (c, a, b) => { c.fillStyle = '#0c5a36'; c.fillRect(0, 0, a, b); c.strokeStyle = '#e8eee8'; c.lineWidth = 8; c.strokeRect(12, 12, a - 24, b - 24); c.fillStyle = '#eef4ee'; c.font = '700 58px Barlow Condensed,sans-serif'; c.fillText('PRÓXIMO POSTO', 44, 100); c.font = '700 88px Barlow Condensed,sans-serif'; c.fillText('333 km', 44, 220); c.font = '600 44px Barlow Condensed,sans-serif'; c.fillText('BR-000', 480, 220) }) })); pl.position.set(-19, 3, 14.6); pl.rotation.y = -.35; scene.add(pl); box(4.4, 2, .04, mat(0x5b6166, .5, .7), -19 + Math.sin(.35) * .03, 3, 14.6 - Math.cos(.35) * .03).rotation.y = -.35; cil(.07, 3, mat(0x555a60, .5, .7), -19, 1.5, 14.5);
}

// caixas e pacotes com arte de rótulo: 16 desenhos em um atlas, tingidos pela cor de cada produto
function embalagem() {
  const NM = ['BISCOITO', 'CAFÉ', 'MATE', 'SABÃO', 'MILHO', 'BALA', 'ARROZ', 'CHÁ', 'WAFER', 'PILHA', 'SAL', 'GOMA', 'AVEIA', 'COCO', 'FUBÁ', 'CHIPS'];
  const t = tela(1024, 1024, c => { for (let i = 0; i < 16; i++) { c.save(); c.translate((i % 4) * 256, (i >> 2) * 256); c.beginPath(); c.rect(0, 0, 256, 256); c.clip(); c.fillStyle = '#e9e9e9'; c.fillRect(0, 0, 256, 256); c.fillStyle = ['#fff', '#8a8a8a', '#c9c9c9', '#5d5d5d'][i % 4]; if (i % 3 === 0) c.fillRect(0, 150, 256, 70); else if (i % 3 === 1) { c.beginPath(); c.arc(128, 160, 74, 0, 7); c.fill() } else { c.beginPath(); c.moveTo(0, 256); c.lineTo(256, 120); c.lineTo(256, 256); c.fill() } c.fillStyle = '#151515'; c.font = '800 58px Barlow Condensed,sans-serif'; c.textAlign = 'center'; c.fillText(NM[i], 128, 84, 236); c.font = '700 22px Barlow Condensed,sans-serif'; c.fillText(['200 g', '500 g', '1 kg', '12 un.'][i >> 2], 128, 112); for (let k = 0; k < 22; k++)c.fillRect(178 + k * 3, 226, 1 + k % 3 * .6, 20); c.strokeStyle = '#0002'; c.lineWidth = 6; c.strokeRect(0, 0, 256, 256); c.restore() } });
  const s = superficie('papelao'), m = new THREE.MeshStandardMaterial({ map: t, normalMap: s.normalMap, roughnessMap: s.roughnessMap, roughness: .62 }), base = m.onBeforeCompile; m.defines.ARM = '';
  m.onBeforeCompile = function (q, R) { base.call(this, q, R); q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 cel;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv=(uv*.985+.0075+cel)*.25;') }; m.customProgramCacheKey = () => 'embalagem'; return m;
}
// caixa de cantos arredondados, para o que se vê de perto
function macio(w, h, d, m, x, y, z, pai, r = Math.min(w, h, d) * .22) { const g = new RoundedBoxGeometry(w, h, d, 3, r), u = g.attributes.uv; for (let i = 0; i < u.count; i++)u.setXY(i, u.getX(i) * .3, u.getY(i) * .3); g.userData.metro = 1; const q = new THREE.Mesh(g, m); q.position.set(x, y, z); q.castShadow = q.receiveShadow = true; pai.add(q); return q }
const papel = () => new THREE.MeshStandardMaterial({ roughness: .9 }); // a arte ocupa a folha inteira
function loja() {
  const L = new THREE.Group(); scene.add(L); P.loja = L;
  const piso = new THREE.Mesh(new THREE.PlaneGeometry(12, 7), tex('long_white_tiles', 6, 3.5, { metalness: 0, color: 0xb9beb4, roughness: .55 })); piso.rotation.x = -Math.PI / 2; piso.position.set(0, .03, -3.5); piso.receiveShadow = true; L.add(piso);
  const pa = tex('white_plaster_02', .4, .4, { metalness: 0, color: 0xe6e8da }), pe = tex('white_plaster_02', .5, .5, { metalness: 0, color: 0xb9ab95 }), faixa = mat(0x8e2219, .6); pa.color.multiplyScalar(1.35); pa.userData.metro = pe.userData.metro = 1;
  box(12.4, 3.4, .2, pa, 0, 1.7, -7.1, L, { c: 1 }); box(.2, 3.4, 7.2, pa, -6.1, 1.7, -3.5, L, { c: 1 }); box(.2, 3.4, 7.2, pa, 6.1, 1.7, -3.5, L, { c: 1 });
  const zn = tex('worn_corrugated_iron', .42, .42); zn.userData.metro = 1; box(12.8, .22, 7.9, zn, 0, 3.5, -3.4, L); box(12.8, .7, .16, faixa, 0, 3.5, .62, L, { ns: 1 });
  // frente: mureta, vidro e porta (vão de x 3 a 4.8)
  box(9, .8, .2, pe, -1.5, .4, 0, L, { c: 1 }); box(1.3, .8, .2, pe, 5.45, .4, 0, L, { c: 1 }); box(12.4, .5, .2, pe, 0, 3.15, 0, L, { ns: 1 });
  const vd = vidro(0x86a0a8, .05), al = mat(0x3c4246, .4, .8);
  for (let i = 0; i < 4; i++) { const v = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.1), vd); v.position.set(-4.85 + i * 2.25, 1.85, 0); L.add(v) }
  for (const x of [-6, -3.72, -1.48, .78, 2.98, 4.82, 6]) box(.09, 2.9, .13, al, x, 1.45, 0, L);
  P.porta = new THREE.Group(); P.porta.position.set(3.02, 0, 0); L.add(P.porta); const dv = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 2.6), vd); dv.position.set(.88, 1.45, 0); P.porta.add(dv); for (const [w, h, x, y] of [[1.75, .1, .88, .1], [1.75, .1, .88, 2.8], [.08, 2.8, .05, 1.45], [.08, 2.8, 1.72, 1.45], [1.7, .05, .88, 1.1]]) box(w, h, .06, al, x, y, 0, P.porta, { ns: 1 });
  const ab = new THREE.Mesh(new THREE.PlaneGeometry(.6, .3), new THREE.MeshBasicMaterial({ map: tela(256, 128, (c, a, b) => { c.fillStyle = '#1a0504'; c.fillRect(0, 0, a, b); c.fillStyle = '#ff5a3c'; c.font = '700 62px Barlow Condensed'; c.textAlign = 'center'; c.fillText('ABERTO', a / 2, 60); c.font = '600 44px Barlow Condensed'; c.fillText('24 HORAS', a / 2, 108) }), side: 2 })); ab.position.set(-1.0, 2.55, .03); L.add(ab); P.aberto = ab;
  // balcão
  const md = tex('wood_floor_worn', 1.1, 1.1, { metalness: 0, color: 0x7a5a44 }), tp = mat(0x2b2f34, .2, 0, { sup: 'vidro' });
  box(.7, .98, 3.8, md, -2.9, .5, -2.75, L, { c: 1 }); box(.84, .06, 3.95, tp, -2.9, 1.02, -2.75, L); box(2.9, .98, .5, md, -4.5, .5, -.42, L, { c: 1 }); box(2.9, .06, .6, tp, -4.5, 1.02, -.42, L);
  // caixa registradora
  const cx = new THREE.Group(); cx.position.set(-2.95, 1.05, -1.25); L.add(cx); P.caixa = cx; const pc = mat(0x34373b, .55, 0, { limpo: 1 }), pe2 = mat(0x1d1f22, .5, 0, { limpo: 1 }), tc = mat(0xd8d4c8, .5, 0, { limpo: 1 });
  macio(.42, .13, .44, pc, 0, .065, 0, cx); macio(.012, .075, .39, pe2, -.211, .06, 0, cx, .004); cil(.012, .01, mat(0xb8b8b0, .3, .9), -.22, .085, 0, cx).rotation.z = Math.PI / 2; // gaveta e fechadura
  const te = new THREE.Group(); te.position.set(-.03, .175, 0); te.rotation.z = .3; cx.add(te); macio(.32, .06, .4, pc, 0, 0, 0, te); for (let a = 0; a < 4; a++)for (let b = 0; b < 6; b++)macio(.042, .02, .042, b === 5 ? (a === 0 ? mat(0x2f8a4a, .5, 0, { limpo: 1 }) : mat(0xa8322a, .5, 0, { limpo: 1 })) : tc, -.1 + a * .055, .035, -.15 + b * .06, te, .005);
  macio(.05, .14, .06, pc, .16, .28, 0, cx); macio(.05, .13, .3, pe2, .15, .39, 0, cx); P.caixaT = tela(256, 96, (c, a, b) => { c.fillStyle = '#04140c'; c.fillRect(0, 0, a, b); c.fillStyle = '#6dffb4'; c.font = '700 62px Barlow Condensed'; c.textAlign = 'right'; c.fillText('0,00', a - 18, 70) });
  const vis = new THREE.Mesh(new THREE.PlaneGeometry(.25, .09), new THREE.MeshBasicMaterial({ map: P.caixaT })); vis.position.set(.123, .39, 0); vis.rotation.y = -Math.PI / 2; cx.add(vis);
  // monitor das câmeras
  P.rt = new THREE.WebGLRenderTarget(384, 216); const mon = new THREE.Group(); mon.position.set(-3.6, 1.05, -.5); mon.rotation.y = .5; L.add(mon); const pm = mat(0x26282b, .5, 0, { limpo: 1 }); macio(.74, .52, .42, pm, 0, .32, .06, mon, .035); macio(.3, .06, .3, pm, 0, .03, .06, mon); const sc = new THREE.Mesh(new THREE.PlaneGeometry(.62, .4), new THREE.MeshBasicMaterial({ map: P.rt.texture, color: 0xb8ffd0 })); sc.position.set(0, .33, -.153); sc.rotation.y = Math.PI; mon.add(sc); P.monitor = mon; P.telinha = sc;
  // telefone vermelho
  const fo = new THREE.Group(); fo.position.set(-2.95, 1.05, -3.3); L.add(fo); const vm = mat(0xa01713, .22, 0, { limpo: 1 }), pf = mat(0x151515, .4, 0, { limpo: 1 }), bf = mat(0xe6e2d6, .45, 0, { limpo: 1 }); macio(.24, .06, .26, vm, 0, .03, 0, fo); { const q = macio(.2, .06, .24, vm, .012, .075, 0, fo); q.rotation.z = .16 }
  for (let a = 0; a < 4; a++)for (let b = 0; b < 3; b++)macio(.018, .012, .022, bf, -.066 + a * .024, .1 + a * .0038, -.03 + b * .03, fo, .003); for (const z of [-.085, .085]) macio(.05, .03, .03, pf, .055, .118, z, fo, .006);
  P.gancho = new THREE.Group(); P.gancho.position.y = .15; fo.add(P.gancho); { const h = new THREE.Mesh(new THREE.CapsuleGeometry(.021, .2, 6, 16), vm); h.rotation.x = Math.PI / 2; h.position.set(.055, .012, 0); h.castShadow = true; P.gancho.add(h); for (const z of [-.115, .115]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(.03, .036, .04, 20), vm); c.position.set(.055, -.006, z); c.castShadow = true; P.gancho.add(c) } } P.fone = fo; P.luzFone = box(.03, .02, .03, emi(0xff2211, 0), .1, .11, .1, fo, { ns: 1 });
  // rádio
  const ra = new THREE.Group(); ra.position.set(-5.2, 1.05, -.45); ra.rotation.y = -.25; L.add(ra); box(.5, .28, .16, mat(0x6b4a2c, .5), 0, .15, 0, ra); box(.2, .2, .02, mat(0x18130f, .9), -.11, .15, -.085, ra); P.dial = box(.2, .06, .02, emi(0xffa63a, 1.4), .12, .2, -.085, ra, { ns: 1 }); cil(.02, .03, mat(0xccbb99, .3, .8), .06, .09, -.09, ra).rotation.x = 1.57; const ant = cil(.004, .5, mat(0xaaaaaa, .3, .9), .2, .5, 0, ra); ant.rotation.z = -.35; P.radio = ra;
  // cafeteira
  const ca = new THREE.Group(); ca.position.set(-4.7, .95, -6.7); L.add(ca); box(1.5, .95, .6, md, 0, -.475, 0, ca); muros.push([-5.45, -7, -3.95, -6.4]); box(.36, .5, .34, mat(0x202224, .3, .5), 0, .25, 0, ca); cil(.1, .16, mat(0x2a1408, .1), 0, .11, .1, ca); box(.05, .02, .01, emi(0xff3311, 2), .1, .42, .175, ca, { ns: 1 }); for (let i = 0; i < 3; i++)cil(.035, .09, mat(0xe4ddd0, .8), .34 + i * .1, .05, .05, ca, .045); P.cafe = ca;
  // quadro de luz
  const ql = new THREE.Group(); ql.position.set(-5.93, 1.6, -5.3); L.add(ql); box(.12, .8, .6, tex('rusty_metal_02', 1, 1), 0, 0, 0, ql); for (let i = 0; i < 8; i++)box(.03, .07, .1, mat(0x111111, .5), .075, .2 - (i >> 1) * .13, i % 2 ? -.12 : .12, ql); P.led = box(.03, .04, .04, emi(0x33ff66, 2), .075, .32, 0, ql, { ns: 1 }); P.quadro = ql;
  // porta dos fundos
  P.fundos = new THREE.Group(); P.fundos.position.set(-2.75, 0, -6.97); L.add(P.fundos); box(1.05, 2.2, .07, tex('rusty_metal_02', 1, 2, { color: 0x8a9096 }), .52, 1.1, 0, P.fundos); box(.05, .05, .1, mat(0xb8b8b0, .3, .9), .92, 1.05, .07, P.fundos); box(1.3, .1, .12, al, -2.22, 2.27, -6.96, L); P.breu = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 2.2), new THREE.MeshBasicMaterial({ color: 0 })); P.breu.position.set(-2.22, 1.1, -6.985); L.add(P.breu); P.fundos.position.z = -6.94;
  // mural: regras e cartaz
  P.regras = new THREE.Mesh(new THREE.PlaneGeometry(.95, 1.25), papel()); P.regras.position.set(-5.98, 1.75, -2.2); P.regras.rotation.y = Math.PI / 2; L.add(P.regras);
  P.cartaz = new THREE.Mesh(new THREE.PlaneGeometry(.72, 1), papel()); P.cartaz.position.set(-5.98, 1.75, -3.35); P.cartaz.rotation.set(0, Math.PI / 2, .03); L.add(P.cartaz);
  // relógio
  P.relT = tela(256, 256, () => { }); P.relogio = new THREE.Mesh(new THREE.CircleGeometry(.3, 32), new THREE.MeshStandardMaterial({ map: P.relT, roughness: .5 })); P.relogio.position.set(-4.7, 2.6, -6.98); L.add(P.relogio);
  // geladeiras
  P.frio = mat(0xe8f4f4, .4, 0, { emissive: 0xbfe8f0, emissiveIntensity: .8 }); for (let i = 0; i < 4; i++) { const x = -.2 + i * 1.5; box(1.46, 2.3, .06, P.frio, x, 1.2, -6.95, L, { ns: 1 }); box(1.46, .3, .72, mat(0x9b2018, .5), x, 2.42, -6.65, L); box(1.46, .22, .72, tp, x, .12, -6.65, L); box(.06, 2.2, .72, al, x - .73, 1.2, -6.65, L); const v = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 2), vd); v.position.set(x, 1.25, -6.28); L.add(v) }
  box(.06, 2.2, .72, al, 5.03, 1.2, -6.65, L); muros.push([-.95, -7, 5.1, -6.25]);
  const cores = [0xc22b22, 0x2a8a45, 0xd98f1e, 0x2456a8, 0xe5e0d4, 0x6b2a80, 0x1f1f22, 0xe2c12c], M = new THREE.Matrix4(), C = new THREE.Color();
  const ga = new THREE.InstancedMesh(mergeGeometries([new THREE.CylinderGeometry(.045, .045, .2, 8), new THREE.CylinderGeometry(.016, .04, .1, 8).translate(0, .15, 0)]), mat(0xffffff, .12, 0, { sup: 'plastico', limpo: 1 }), 4 * 4 * 12); let n = 0; for (let i = 0; i < 4; i++)for (let y = 0; y < 4; y++) { const c = pick(cores); for (let k = 0; k < 12; k++) { ga.setMatrixAt(n, M.makeTranslation(-.8 + i * 1.5 + k * .108, .4 + y * .48, -6.55)); ga.setColorAt(n++, C.set(k < 6 ? c : pick(cores))) } } L.add(ga);
  // gôndolas
  const pr = [], prod = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), embalagem(), 700), cel = new Float32Array(1400); prod.castShadow = prod.receiveShadow = true; n = 0;
  for (const z of [-4.5, -2.6]) { box(3.6, .1, .8, tp, 1.4, .08, z, L); box(3.6, 1.5, .05, mat(0xb8b4a8, .7), 1.4, .8, z, L); muros.push([-.45, z - .45, 3.25, z + .45]); for (const y of [.42, .8, 1.18]) box(3.6, .03, .8, mat(0xc9c5b8, .5, .3), 1.4, y, z, L); for (const s of [-1, 1]) for (const y of [.13, .44, .82, 1.2]) { let x = -.33; while (x < 3.05 && n < 700) { const w = rnd(.09, .2), h = rnd(.13, .29), c = pick(cores), q = 1 + (Math.random() * 3 | 0); for (let k = 0; k < q && x < 3.05 && n < 700; k++) { M.makeScale(w, h, rnd(.12, .2)); M.setPosition(x + w / 2, y + h / 2, z + s * .24); prod.setMatrixAt(n, M); prod.setColorAt(n++, C.set(c)); x += w + .012 } x += Math.random() < .12 ? .25 : .02 } } }
  for (let i = 0; i < 700; i++) { cel[i * 2] = i * 7 % 13 % 4; cel[i * 2 + 1] = i * 5 % 11 % 4 } prod.geometry.setAttribute('cel', new THREE.InstancedBufferAttribute(cel, 2)); prod.count = n; L.add(prod);
  // lâmpadas de teto
  P.tubos = []; for (const x of [-4.4, 1.8]) for (const z of [-2, -5]) { const m = emi(0xdff5e4, 3); box(1.5, .05, .16, m, x, 3.34, z, L, { ns: 1 }); P.tubos.push(m) }
  // marcas de mão no vidro, sujeira e saco de lixo
  P.marcas = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.3), new THREE.MeshStandardMaterial({ transparent: true, depthWrite: false, roughness: .3, side: 2, map: tela(512, 400, (c) => { c.fillStyle = 'rgba(95,8,5,.9)'; for (let i = 0; i < 5; i++) { c.save(); c.translate(rnd(70, 440), rnd(80, 250)); c.rotate(rnd(-.5, .5)); c.scale(.8, .8); c.beginPath(); c.ellipse(0, 0, 26, 32, 0, 0, 7); c.fill(); for (let k = 0; k < 5; k++) { c.save(); c.rotate(-.9 + k * .42); c.beginPath(); c.ellipse(0, -56, 7, 27, 0, 0, 7); c.fill(); c.restore() } c.fillRect(-12, 20, 5, rnd(30, 150)); c.fillRect(6, 24, 4, rnd(20, 110)); c.restore() } }) })); P.marcas.position.set(-.35, 1.7, -.06); P.marcas.visible = false; L.add(P.marcas);
  P.poca = new THREE.Mesh(new THREE.CircleGeometry(.55, 24), mat(0x35240f, .05, 0, { transparent: true, opacity: .75 })); P.poca.rotation.x = -Math.PI / 2; P.poca.scale.set(1.3, .8, 1); P.poca.position.set(4.3, .045, -3.6); P.poca.visible = false; L.add(P.poca);
  P.saco = new THREE.Mesh(new THREE.SphereGeometry(.3, 12, 10), mat(0x0b0b0d, .22, 0, { sup: 'plastico', limpo: 1 })); { const p = P.saco.geometry.attributes.position; for (let i = 0; i < p.count; i++)if (p.getY(i) < .27) { p.setXYZ(i, p.getX(i) * rnd(.9, 1.1), p.getY(i) * rnd(.9, 1.05), p.getZ(i) * rnd(.9, 1.1)) } P.saco.geometry.computeVertexNormals() } P.saco.position.set(4.9, .3, -5.4); P.saco.visible = false; scene.add(P.saco);
}

export function patioLuzMat() { return P.lamp }
function patio() {
  const cp = tex('concrete_floor_worn_001', 12, 7, { metalness: 0, color: 0x9c9a94 }); cp.defines.CHAO = ''; cp.normalScale.setScalar(1.4);
  const c = new THREE.Mesh(new THREE.PlaneGeometry(34, 16), cp); c.rotation.x = -Math.PI / 2; c.position.set(0, .005, 7.7); c.receiveShadow = true; scene.add(c); P.chao = cp;
  const f = new THREE.Mesh(new THREE.PlaneGeometry(26, 14), cp); f.rotation.x = -Math.PI / 2; f.position.set(-2, .002, -6); f.receiveShadow = true; scene.add(f);
  // cobertura
  const br = mat(0xcfcabb, .45, 0, { sup: 'pintura' }), vm = mat(0x9b1c14, .38, 0, { sup: 'pintura' }), fe = tex('rusty_painted_metal', 1, 1, { metalness: .15, color: 0x8c9294, roughness: .75 });
  box(14, .5, 7.4, br, 0, 4.95, 8, scene, { ns: 1 }); box(14.1, .28, 7.5, vm, 0, 4.86, 8, scene, { ns: 1 }); P.friso = new THREE.MeshBasicMaterial({ color: 0xff3a20 }); for (const z of [4.23, 11.77]) box(14.1, .05, .03, P.friso, 0, 4.69, z, scene, { ns: 1 }); for (const x of [-7.07, 7.07]) box(.03, .05, 7.5, P.friso, x, 4.69, 8, scene, { ns: 1 });
  P.lamp = emi(0xfff0cf, 5); for (const x of [-4.4, 0, 4.4]) for (const z of [6.2, 9.8]) box(1.1, .06, .5, P.lamp, x, 4.68, z, scene, { ns: 1 });
  P.bombas = [];
  for (const x of [-2.6, 2.6]) {
    box(3.2, .16, 1.1, mat(0xb7a93a, .7, 0, { sup: 'pintura' }), x, .08, 8, scene, { c: 1 }); box(.32, 4.7, .32, fe, x + (x > 0 ? 1.2 : -1.2), 2.4, 8);
    const b = new THREE.Group(); b.position.set(x, .16, 8); scene.add(b); box(.72, 1.7, .5, br, 0, .85, 0, b); box(.74, .3, .52, vm, 0, 1.75, 0, b); box(.74, .14, .52, fe, 0, .1, 0, b);
    const t = tela(256, 160, () => { }), mm = new THREE.MeshBasicMaterial({ map: t }); for (const s of [1, -1]) { const q = new THREE.Mesh(new THREE.PlaneGeometry(.5, .31), mm); q.position.set(0, 1.32, s * .255); if (s < 0) q.rotation.y = Math.PI; b.add(q); box(.1, .3, .08, mat(0x141414, .5), .27, .85, s * .27, b); const cv = new THREE.CatmullRomCurve3([V(.27, 1, s * .3), V(.42, .5, s * .45), V(.4, .2, s * .36), V(.34, .5, s * .27)]); const h = new THREE.Mesh(new THREE.TubeGeometry(cv, 16, .02, 6), mat(0x0c0c0c, .6)); b.add(h) }
    P.bombas.push({ g: b, t, x });
  }
  // letreiro
  const tt = new THREE.Group(); tt.position.set(10.5, 0, 12.6); tt.rotation.y = -.22; scene.add(tt); for (const x of [-1.1, 1.1]) cil(.12, 8.2, fe, x, 4.1, 0, tt); muros.push([9.2, 12.2, 11.8, 13]);
  P.letra = new THREE.MeshBasicMaterial({ side: 2, map: tela(512, 640, (c, a, b) => { c.fillStyle = '#2a0503'; c.fillRect(0, 0, a, b); c.fillStyle = '#ff4a26'; c.fillRect(0, 0, a, 14); c.fillRect(0, b - 14, a, 14); c.textAlign = 'center'; c.fillStyle = '#ffd9a8'; c.font = '700 96px Barlow Condensed,sans-serif'; c.fillText('POSTO', a / 2, 118); c.fillStyle = '#ff5a30'; c.font = '800 150px Barlow Condensed,sans-serif'; c.fillText('ÚLTIMA', a / 2, 262); c.fillText('LUZ', a / 2, 396); c.fillStyle = '#120201'; c.fillRect(40, 430, a - 80, 170); c.fillStyle = '#ffcf7a'; c.font = '700 60px Barlow Condensed,sans-serif'; c.textAlign = 'left'; c.fillText('COMUM', 62, 500); c.fillText('DIESEL', 62, 575); c.textAlign = 'right'; c.fillText('6,66', a - 62, 500); c.fillText('5,99', a - 62, 575) }) }); const lt = new THREE.Mesh(new THREE.BoxGeometry(3.2, 4, .4), [vm, vm, vm, vm, P.letra, P.letra]); lt.position.y = 7; tt.add(lt);
  // caçamba
  const ca = tex('rusty_metal_02', 2, 1, { color: 0x6f9a78 }); box(2, 1.1, 1.2, ca, -8.6, .6, -3.4, scene, { c: 1 }); const tp = box(2.04, .08, 1.24, mat(0x15171a, .7), -8.6, 1.24, -3.55); tp.rotation.x = -.25; P.cacamba = V(-8.6, 1, -3.4);
}

// intensidades em candela, queda com o quadrado da distância. raio = alcance inteiro + tamanho da fonte (penumbra)
function foco(cor, i, alc, ang, pen, tam, mapa, x, y, z, tx = x, ty = 0, tz = z) {
  const l = new THREE.SpotLight(cor, i, alc, ang, pen, 2); l.position.set(x, y, z); l.target.position.set(tx, ty, tz); l.castShadow = !!mapa; l.shadow.autoUpdate = false; l.shadow.needsUpdate = true; l.shadow.camera.near = .3; l.shadow.mapSize.set(mapa || 512, mapa || 512); l.shadow.bias = 0; l.shadow.normalBias = .018; l.shadow.radius = alc + tam; scene.add(l, l.target); return l;
}
function luzes() {
  const h = new THREE.HemisphereLight(0x5b74a8, 0x1a1512, .12); scene.add(h); P.hemi = h;
  const lua = new THREE.DirectionalLight(0x8fb0e8, .3); lua.position.set(-45, 42, 79); scene.add(lua); P.lua = lua;
  P.spots = [-3.4, 3.4].map(x => foco(0xffdcA6, 190, 22, 1.12, .7, .13, 1024, x, 4.6, 8));
  P.pontos = [-4.2, 1.8].map(x => foco(0xe2f4e2, 44, 13, 1.27, .75, .1, 1024, x, 3.28, -3.4)); 
  P.neon = new THREE.PointLight(0xff3d1c, 95, 28, 2); P.neon.position.set(9.8, 6, 10.6); scene.add(P.neon);
  P.beco = new THREE.PointLight(0xffb060, 9, 9, 2); P.beco.position.set(-3, 2.9, -8); scene.add(P.beco); box(.3, .12, .16, emi(0xffb060, 8), -2.2, 2.75, -7.28, scene, { ns: 1 });
  P.farol = foco(0xfff0d0, 0, 45, .5, .6, .08, 1024, 0, .8, 0); P.lanterna = foco(0xf4f0e0, 0, 26, .42, .55, .03, 1024, 0, 1, 0);
  P.comSombra = [...P.spots, ...P.pontos, P.farol, P.lanterna]; P.todas = [...P.comSombra, P.neon, P.beco]; P.noAr = [...P.spots, P.farol, P.lanterna, P.neon];
}
// energia: 0 a 1 para cada grupo de luz
export const luz = { loja: 1, patio: 1, letra: 1 };
export function aplicaLuz(verm = 0) {
  const { loja: a, patio: b, letra: c } = luz;
  G.uReb.value.set(.62, .68, .62).multiplyScalar(a); if (verm) G.uReb.value.set(.4 * a, .05 * a, .03 * a); P.frio.emissiveIntensity = .8 * a; for (const m of P.tubos) { m.emissiveIntensity = 11 * a; m.emissive.setHex(verm ? 0xff2a18 : 0xdff5e4) } for (const l of P.pontos) { l.intensity = 44 * a * (verm ? .5 : 1); l.color.setHex(verm ? 0xff2a18 : 0xe2f4e2) }
  P.lamp.emissiveIntensity = 20 * b; for (const l of P.spots) l.intensity = 190 * b; P.friso.color.setRGB(b * 3.4, b * .5, b * .16);
  P.letra.color.setScalar(c * 2.1 + .01); P.neon.intensity = 95 * c; P.aberto.material.color.setScalar(a * 1.8);
}

function clima() {
  // gotas e grãos acompanham a câmera, somem sob os telhados e são iluminados pelas lâmpadas do posto
  const N = 5200, p = new Float32Array(N * 6), k = new Float32Array(N * 2); for (let i = 0; i < N; i++) { const x = rnd(0, 36), y = rnd(0, 14), z = rnd(0, 36); p.set([x, y, z, x, y, z], i * 6); k[i * 2 + 1] = 1 }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('k', new THREE.BufferAttribute(k, 1));
  const L = { patio: { value: 1 }, letra: { value: 1 }, faP: { value: new THREE.Vector4() }, faD: { value: new THREE.Vector3(1, 0, 0) } }; P.luzFx = L; const uni = { t: U.t, c: U.cam, r: U.raio, uZ: G.uZ, uS: G.uSaida, nv: { value: 1 }, ...L };
  const comum = `uniform float t,r,patio,letra;uniform vec3 c,faD;uniform vec4 faP;varying float o,vz;varying vec3 lu;
float cob(vec3 w){return max(step(abs(w.x),6.4)*step(abs(w.z+3.4),4.)*step(w.y,3.6),step(abs(w.x),7.)*step(abs(w.z-8.),3.7)*step(w.y,4.9));}
vec3 ilum(vec3 w){vec3 a=vec3(abs(w.x)-4.,w.y-4.6,w.z-8.);a.x=max(a.x,0.);vec3 b=w-vec3(9.8,6.4,11.2),f=w-faP.xyz;float d=length(f);return vec3(1.,.8,.52)*patio*5./(3.+dot(a,a))+vec3(1.,.16,.05)*letra*5./(4.+dot(b,b))+vec3(1.,.92,.75)*faP.w*smoothstep(.86,.95,dot(f/max(d,.1),faD))*9./(3.+d*d)+vec3(.018,.024,.036)+r*vec3(.5,.6,.9);}
`, fr = 'uniform sampler2D uZ;uniform vec2 uS;varying float o,vz;varying vec3 lu;uniform float a;float macio(){return smoothstep(0.,.35,textureLod(uZ,gl_FragCoord.xy*uS,0.).r-vz);}';
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, uniforms: { ...uni, a: U.chuva }, vertexShader: 'attribute float k;' + comum + `void main(){vec3 q=position;q.y-=t*(13.+fract(q.x*7.)*4.);q.x+=t*1.5;vec3 b=c-vec3(18.,5.,18.);q=mod(q-b,vec3(36.,14.,36.))+b;o=(1.-cob(q))*(1.-k*.7);lu=ilum(q);q.y+=k*.42;q.x-=k*.05;vec4 m=viewMatrix*vec4(q,1.);vz=-m.z;o*=smoothstep(.3,1.4,vz);gl_Position=projectionMatrix*m;}`, fragmentShader: fr + 'void main(){gl_FragColor=vec4(lu*o*a*.42*macio(),1.);}' });
  const c = new THREE.LineSegments(g, m); c.frustumCulled = false; cenaFx.add(c); P.chuva = c;
  const D = 2600, dp = new Float32Array(D * 3); for (let i = 0; i < D * 3; i++)dp[i] = rnd(0, 40); const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(dp, 3));
  const dm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, uniforms: { ...uni, a: U.areia, v: U.vento }, vertexShader: 'uniform float v;' + comum + `void main(){vec3 q=position;q.x+=v*3.;q.y=q.y*.22+sin(t*.8+q.z*3.)*.3;q.z+=sin(t*.5+q.x)*.5;vec3 b=c-vec3(20.,1.6,20.);q=mod(q-b,vec3(40.,9.,40.))+b;vec4 m=viewMatrix*vec4(q,1.);vz=-m.z;o=(1.-step(abs(q.x),6.2)*step(abs(q.z+3.4),3.6)*step(q.y,3.6))*smoothstep(.4,1.6,vz);lu=ilum(q);gl_Position=projectionMatrix*m;gl_PointSize=clamp(46./vz,1.5,20.);}`, fragmentShader: fr + 'void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(vec3(.8,.62,.44)*lu,(1.-smoothstep(0.,.5,d))*o*(.06+a*.34)*macio());}' });
  const d = new THREE.Points(dg, dm); d.frustumCulled = false; cenaFx.add(d);
}

// Objetos do Poly Haven, reduzidos
export async function objetos() {
  const [J, B] = await Promise.all([fetch('assets/obj/pecas.json').then(r => r.json()), fetch('assets/obj/pecas.bin').then(r => r.arrayBuffer())]);
  const cache = {}, faz = (k, x, y, z, ry = 0, s = 1, cor = 0xffffff) => {
    const g = new THREE.Group(); for (const p of J[k].p) {
      if (/_(glass|bulb)$/.test(p.m)) continue; const q = cache[p.m] || (cache[p.m] = (() => {
        const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(new Float32Array(B.slice(p.P, p.P + p.nv * 12)), 3)); q.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(B.slice(p.N, p.N + p.nv * 3)), 3, true)); const u = new Float32Array(B.slice(p.U, p.U + p.nv * 8)); for (let i = 1; i < u.length; i += 2)u[i] = 1 - u[i]; q.setAttribute('uv', new THREE.BufferAttribute(u, 2)); q.setIndex(new THREE.BufferAttribute(new Uint16Array(B.slice(p.I, p.I + p.ni * 2)), 1));
        const f = (s, c) => { const t = TL.load(`assets/obj/${p.m}_${s}.webp`); if (c) t.colorSpace = THREE.SRGBColorSpace; return t }, a = f('a'); const mm = new THREE.MeshStandardMaterial({ map: f('d', 1), normalMap: f('n'), roughnessMap: a, metalness: 1 }); mm.defines.ARM = ''; return { q, m: mm }
      })()); const m = new THREE.Mesh(q.q, cor === 0xffffff ? q.m : Object.assign(q.m.clone(), { color: new THREE.Color(cor) })); m.castShadow = m.receiveShadow = true; g.add(m)
    }
    const b = new THREE.Box3().setFromObject(g); g.children.forEach(m => m.position.y -= b.min.y); g.position.set(x, y, z); g.rotation.y = ry; g.scale.setScalar(s); scene.add(g); return g;
  };
  P.coberto = faz('carro', -13, 0, 1, .3); muros.push(P.muroCob = [-14.2, -1.4, -11.8, 3.4]);
  faz('barril', -7, 0, -5.8); faz('barril', -7.5, 0, -6.3, 2); faz('barril', 7.2, 0, -.6, 1); muros.push([6.9, -.9, 7.5, -.3]);
  for (let i = 0; i < 4; i++)faz('pneu', 7.4, .16 * i, -2 + i * .02, i).children.forEach(m => { m.rotation.x = Math.PI / 2; m.position.y = .08 }); muros.push([7, -2.4, 7.8, -1.6]);
  faz('lixeira', 5.6, 0, .75); faz('banco', -4.6, 0, .75, 0); muros.push([-5.3, .4, -3.9, 1.1]); faz('caixote', -5.2, 0, -7.9, .2); faz('caixote', -5.1, .46, -7.9, -.1);
  faz('quadro', 7, 0, -4.6, Math.PI / 2);
  P.postes = [[-16, 14, 1], [16, 13.8, 1]].map(([x, z]) => faz('poste', x, 0, z, 0, 1.4));
  P.fundidos = funde(scene, [P.porta, P.fundos, P.gancho, P.breu, P.marcas, P.poca, P.saco, P.telinha, P.regras, P.cartaz, P.relogio, P.aberto, P.led, P.dial, P.luzFone, P.coberto]);
}

const TR = [.6, .3, .85];
export function pessoa(o = {}) {
  const g = new THREE.Group(), pele = mat(o.pele ?? 0xb98a68, .52, 0, { sup: 'pele' }), cam = mat(o.camisa ?? 0x555555, .9, 0, { sup: 'tecido' }), cal = mat(o.calca ?? 0x23262e, .92, 0, { sup: 'tecido' }), cab = mat(o.cabelo ?? 0x17110d, .55, 0, { sup: 'escovado', limpo: 1 }), sap = mat(0x15110e, .4);
  const add = (geo, m, x, y, z, pai = g) => { const q = new THREE.Mesh(geo, m); q.position.set(x, y, z); q.castShadow = true; pai.add(q); return q }, cap = (r, h) => new THREE.CapsuleGeometry(r, h, 7, 18);
  const larg = o.larg ?? 1, membro = (x, y, r, h, m) => { const j = new THREE.Group(); j.position.set(x, y, 0); g.add(j); add(cap(r, h), m, 0, -h / 2 - r * .4, 0, j); const k = new THREE.Group(); k.position.y = -h - r; j.add(k); add(cap(r * .84, h), m, 0, -h / 2 - r * .2, 0, k); return { j, k, h } };
  g.pe = membro(-.1 * larg, .92, .085, .3, cal); g.pd = membro(.1 * larg, .92, .085, .3, cal); for (const p of [g.pe, g.pd]) { const s = add(cap(.055, .13), sap, 0, -.44, .05, p.k); s.rotation.x = Math.PI / 2 }
  // tronco torneado: a barra da camisa cai por fora da calça, sem peça atravessando peça
  const torno = pts => { const q = new THREE.LatheGeometry(new THREE.SplineCurve(pts.map(p => new THREE.Vector2(p[0], p[1]))).getPoints(22), 28), u = q.attributes.uv; for (let i = 0; i < u.count; i++)u.setXY(i, u.getX(i), u.getY(i) * .7); return q };
  add(torno([[.158, .9], [.156, .96], [.15, 1.06], [.162, 1.18], [.18, 1.3], [.186, 1.38], [.168, 1.44], [.11, 1.48], [.05, 1.5]]), cam, 0, 0, 0).scale.set(1.14 * larg, 1, .74 * larg); add(torno([[.001, .77], [.09, .79], [.138, .86], [.145, .94], [.138, 1.02]]), cal, 0, 0, 0).scale.set(1.14 * larg, 1, .74 * larg);
  g.be = membro(-.2 * larg, 1.4, .064, .2, cam); g.bd = membro(.2 * larg, 1.4, .064, .2, cam); for (const b of [g.be, g.bd]) { const m = add(new THREE.SphereGeometry(.05, 10, 8), pele, 0, -.32, .01, b.k); m.scale.set(.8, 1.4, .6); b.j.rotation.z = b === g.be ? -.07 : .07 }
  add(new THREE.CylinderGeometry(.05, .064, .14, 18), pele, 0, 1.52, 0);
  const c = new THREE.Group(); c.position.y = 1.67; g.add(c); g.cabeca = c;
  const hd = add(new THREE.SphereGeometry(.115, 22, 18), pele, 0, 0, 0, c); hd.scale.set(.88, 1.18, .98); add(new THREE.SphereGeometry(.07, 14, 10), pele, 0, -.075, .03, c).scale.set(.95, .75, .9); add(new THREE.ConeGeometry(.02, .055, 8), pele, 0, -.012, .115, c).rotation.x = -.35;
  const preto = o.olhos === 'preto'; for (const s of [-1, 1]) { const e = add(new THREE.SphereGeometry(preto ? .022 : .0165, 12, 10), preto ? mat(0x000000, .05, 0, { limpo: 1 }) : mat(0xe9e4da, .14, 0, { limpo: 1 }), s * .04, .018, .099, c); e.scale.z = .6; if (!preto) add(new THREE.SphereGeometry(.0085, 8, 8), mat(0x140c06, .1), s * .04, .018, .1085, c).scale.z = .5; const b = add(new THREE.BoxGeometry(.04, .008, .01), cab, s * .041, .05, .106, c); b.rotation.z = s * (o.sob ?? -.08); add(new THREE.SphereGeometry(.022, 8, 8), pele, s * .102, -.005, 0, c).scale.set(.4, 1, .7) }
  const bo = add(new THREE.BoxGeometry(o.sorri ? .085 : .042, o.sorri ? .014 : .007, .01), mat(o.sorri ? 0x120202 : 0x6a3a30, .6), 0, -.066, .096, c); g.boca = bo; if (o.sorri) for (const s of [-1, 1]) { const q = add(new THREE.BoxGeometry(.034, .01, .01), mat(0x120202, .6), s * .05, -.053, .085, c); q.rotation.set(0, s * .5, s * .75) }
  if (o.cab !== 'careca') { const h = add(new THREE.SphereGeometry(.122, 18, 12, 0, 7, 0, 1.65), cab, 0, .022, -.012, c); h.scale.set(.93, 1.12, 1.02); h.rotation.x = -.35; if (o.cab === 'longo') { const l = add(cap(.09, .2), cab, 0, -.1, -.055, c); l.scale.set(1.15, 1, .55) } }
  if (o.barba) { const b = add(new THREE.SphereGeometry(.078, 14, 10), cab, 0, -.088, .026, c); b.scale.set(1, .72, .92) }
  if (o.chapeu != null) { const m = mat(o.chapeu, .9, 0, { sup: o.aba ? 'papelao' : 'tecido' }); const d = add(new THREE.SphereGeometry(.128, 18, 10, 0, 7, 0, 1.5), m, 0, .045, -.004, c); d.scale.set(.95, .95, 1.03); if (o.aba) add(new THREE.CylinderGeometry(.22, .23, .012, 24), m, 0, .05, 0, c); else { const a = add(new THREE.CylinderGeometry(.095, .095, .012, 18, 1, false, -1.57, 3.14), m, 0, .048, .085, c); a.scale.z = 1.2 } }
  metro(g); g.scale.setScalar(o.alt ?? 1); g.fase = rnd(0, 6); g.o = o; scene.add(g); return g;
}
export function anima(g, dt, v, t) {
  g.vel = (g.vel ?? 0) + (v - (g.vel ?? 0)) * Math.min(1, dt * 8); g.fase += dt * g.vel * 4.6; const a = Math.min(1, g.vel) * .52, s = Math.sin(g.fase);
  g.pe.j.rotation.x = s * a; g.pd.j.rotation.x = -s * a; g.pe.k.rotation.x = Math.max(0, -Math.cos(g.fase)) * a * 1.5 * -1 * -1; g.pd.k.rotation.x = Math.max(0, Math.cos(g.fase)) * a * 1.5; g.be.j.rotation.x = -s * a * .8; g.bd.j.rotation.x = s * a * .8; g.be.k.rotation.x = g.bd.k.rotation.x = -.18 - a * .5;
  g.cabeca.rotation.z = Math.sin(t * .7 + g.fase * .1) * .025; if (!g.fixaY) g.position.y = Math.abs(Math.cos(g.fase)) * a * .05 + .03;
}
export const camadas = (g, n) => g.traverse(q => q.layers.set(n));
export function solta(g) { scene.remove(g); g.traverse(q => { if (q.isMesh) { q.geometry.dispose(); [].concat(q.material).forEach(m => m.dispose()) } }) }

export function carro(o = {}) {
  const g = new THREE.Group(), tipo = o.tipo || 'seda', lat = mat(o.cor ?? 0x444c55, .42, .35, { sup: 'pintura', fisico: 1, clearcoat: 1, clearcoatRoughness: .07 }), pr = mat(0x0a0b0c, .85, 0, { sup: 'borracha' }), vd = vidro(0x0c1216, .4), cr = mat(0xb9bcc0, .22, 1);
  const perf = { seda: [[[-2.1, .35], [-2.15, .75], [-1.95, .92], [-1.1, .98], [1.0, .98], [2.0, .86], [2.15, .65], [2.12, .35]], [[-1.55, .96], [-1.0, 1.42], [.35, 1.44], [1.05, .96]], 1.7], picape: [[[-2.5, .45], [-2.52, 1.05], [-.4, 1.08], [1.1, 1.08], [2.35, 1.0], [2.5, .8], [2.48, .45]], [[-.45, 1.06], [-.3, 1.68], [.65, 1.7], [1.25, 1.06]], 1.85], van: [[[-2.3, .35], [-2.35, 1.1], [1.75, 1.1], [2.3, .95], [2.35, .35]], [[-2.3, 1.08], [-2.2, 1.98], [1.15, 1.98], [1.85, 1.08]], 1.85] }[tipo], [corpo, cab, L] = perf;
  const ext = (pts, w, m, b) => { const s = new THREE.Shape(pts.map(p => new THREE.Vector2(...p))), e = new THREE.ExtrudeGeometry(s, { depth: w - b * 2, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 3 }); e.translate(0, 0, -w / 2 + b); const q = new THREE.Mesh(e, m); q.castShadow = true; g.add(q); return q };
  ext(corpo, L, lat, .07); ext(cab, L - .3, vd, .05); const [a, b, c, d] = cab; const tw = L - .24, teto = box(c[0] - b[0] + .12, .06, tw, lat, (b[0] + c[0]) / 2, b[1] + .05, 0, g); for (const s of [-1, 1]) for (const [p, q] of [[a, b], [d, c]]) { const x = q[0] - p[0], y = q[1] - p[1], h = box(.07, Math.hypot(x, y) + .04, .07, lat, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2 + .02, s * (L / 2 - .15), g); h.rotation.z = -Math.atan2(x, y) } for (const s of [-1, 1]) box(.07, b[1] - a[1], .05, lat, (b[0] + c[0]) / 2 - .1, (a[1] + b[1]) / 2, s * (L / 2 - .14), g);
  const f = corpo.at(-1)[0], t = corpo[0][0]; g.rodas = []; for (const x of [t + .75, f - .75]) for (const s of [-1, 1]) { const r = new THREE.Group(); r.position.set(x, .34, s * (L / 2 - .08)); g.add(r); const p = cil(.34, .24, pr, 0, 0, 0, r, .34, 20); p.rotation.x = Math.PI / 2; const q = cil(.19, .26, cr, 0, 0, 0, r, .19, 8); q.rotation.x = Math.PI / 2; g.rodas.push(r) }
  g.fa = emi(0xfff2d4, 6); g.fa.emissive.multiplyScalar(4); g.la = emi(0xff1408, 5); for (const s of [-1, 1]) { box(.08, .15, .34, g.fa, f + .06, corpo.at(-2)[1] - .02, s * (L / 2 - .3), g, { ns: 1 }); box(.06, .13, .3, g.la, t - .08, .72, s * (L / 2 - .26), g, { ns: 1 }) } box(.1, .14, L - .1, cr, f + .05, .42, 0, g); box(.1, .14, L - .1, cr, t - .05, .42, 0, g);
  const pt = tela(256, 84, (k, w, h) => { k.fillStyle = '#d8d8d2'; k.fillRect(0, 0, w, h); k.fillStyle = '#1b3f8c'; k.fillRect(0, 0, w, 16); k.fillStyle = '#111'; k.font = '700 62px Barlow Condensed,sans-serif'; k.textAlign = 'center'; k.fillText(o.placa || 'QXR 4C17', w / 2, 72) }); for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(.42, .14), mat(0xffffff, .6, 0, { map: pt })); p.position.set(s > 0 ? f + .11 : t - .11, .52, 0); p.rotation.y = s * Math.PI / 2; g.add(p) }
  if (o.motorista) { const m = pessoa(o.motorista); scene.remove(m); m.scale.setScalar(.86); m.position.set((b[0] + c[0]) / 2 + .15, tipo === 'picape' ? -.02 : tipo === 'van' ? .12 : -.22, -L * .2); m.rotation.y = Math.PI / 2; m.pe.j.visible = m.pd.j.visible = false; m.be.j.rotation.x = m.bd.j.rotation.x = -1.1; g.add(m); g.motorista = m }
  else { const l = new THREE.PointLight(0xffd9a0, 1.6, 3, 1.5); l.position.set(0, 1.25, 0); g.add(l); box(.5, .5, .4, pr, .1, .9, -L * .2, g) }
  metro(g); scene.add(g); return g;
}
