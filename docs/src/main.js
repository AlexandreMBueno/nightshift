// O turno: câmera, interações, eventos e finais.
import * as THREE from 'three';
import { Imagem, G as GU } from './render.js';
import { scene, cenaFx, muros, P, U, monta, objetos, pessoa, anima, camadas, solta, carro, luz, aplicaLuz, tela, box, mat, rnd, pick, clamp } from './world.js';
import { Som } from './audio.js';
import { REGRAS, OSMAR, DAVI, FONE, FONE_RUIM, CLIENTES, REPETE, RUINS, MOTOR, FIM } from './dados.js';
let carregou = false; THREE.DefaultLoadingManager.onLoad = () => carregou = true; THREE.DefaultLoadingManager.onStart = () => carregou = false;
const $ = s => document.querySelector(s), V = (x, y, z) => new THREE.Vector3(x, y, z), lerp = (a, b, t) => a + (b - a) * t;
const le = (k, d) => { try { return { ...d, ...JSON.parse(localStorage.getItem('nightshift.' + k) || '{}') } } catch { return { ...d } } }, grava = (k, v) => { try { localStorage.setItem('nightshift.' + k, JSON.stringify(v)) } catch { } };
const movel = matchMedia('(pointer:coarse)').matches;

/* ---------- Configurações ---------- */
const A = le('ajustes', { geral: 80, fx: 90, amb: 80, mus: 45, sens: 100, invY: false, fov: 72, brilho: 100, quali: movel ? 'baixa' : 'alta', auto: true, fita: 'leve', mov: 25, flash: false, balanco: true, dicas: true, fps: false });
if (!A.v) { A.v = 2; A.mov = Math.min(A.mov, 25) } // quem jogou a versão anterior fica com o borrão de movimento mais leve
const J = le('jogo', { noite: 1, dif: 'padrao', recorde: 0, finais: [] });
const DIFS = {
  leve: { n: 'Turno leve', d: 'Erros custam pouco, a madrugada é tranquila e o jogo avisa quando algo está errado.', dano: .55, dur: 330, gap: 9, p: -.08, luz: 40 },
  padrao: { n: 'Madrugada', d: 'Do jeito que foi pensado.', dano: 1, dur: 320, gap: 6.5, p: 0, luz: 30 },
  sombrio: { n: 'Lua nova', d: 'Mais visitas erradas, menos tempo para pensar e erros que doem.', dano: 1.45, dur: 330, gap: 4, p: .12, luz: 22 },
  pesadelo: { n: 'Três e trinta e três', d: 'Sem relógio, sem barra de calma e sem avisos. Só você e o papel.', dano: 1.9, dur: 340, gap: 3, p: .2, luz: 18, cego: 1 },
};

/* ---------- Render ---------- */
const R = new THREE.WebGLRenderer({ canvas: $('#c'), powerPreference: 'high-performance', antialias: false, depth: false, stencil: false }); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.shadowMap.autoUpdate = false; R.toneMapping = THREE.NoToneMapping;
const cam = new THREE.PerspectiveCamera(72, 1, .06, 900); cam.rotation.order = 'YXZ'; cam.layers.enable(1);
const cctv = [['CAM 1  LOJA', [5.7, 3.1, -.6], [-3, .9, -3.4], 74], ['CAM 2  PORTA', [2.2, 3.05, .3], [4.6, .9, 3.4], 82], ['CAM 3  BOMBAS', [-6.6, 4.3, 2.2], [1.6, .3, 9.4], 74], ['CAM 4  FUNDOS', [-3.9, 2.75, -7.25], [-1.8, 1.05, -9.3], 84]].map(([n, p, a, f]) => { const c = new THREE.PerspectiveCamera(f, 16 / 9, .06, 900); c.position.set(...p); c.lookAt(...a); c.layers.enable(2); c.n = n; return c });
const img = new Imagem(R, scene, cenaFx), FX = { uniforms: img.FX };
// escala: resolução interna. O acúmulo temporal reconstrói a imagem na resolução da tela.
// px: teto de pontos na tela. min: até onde a resolução dinâmica pode descer.
const QUALI = {
  baixa: { px: 1.5e6, escala: .62, min: .5, passos: 0, vol: 0, ao: 1, somb: [4, 5] }, media: { px: 2.7e6, escala: .67, min: .5, passos: 10, vol: 6, ao: 1, somb: [4, 6] },
  alta: { px: 3.2e6, escala: .77, min: .55, passos: 14, vol: 8, ao: 2, somb: [5, 8] }, ultra: { px: 6e6, escala: 1, min: .7, passos: 28, vol: 14, ao: 3, somb: [6, 12] } };
let esc = 1, teto = 1, tetoT = 0;
function ajusta() {
  const q = QUALI[A.quali] || QUALI.alta, pr = Math.min(devicePixelRatio, Math.sqrt(q.px / (innerWidth * innerHeight))), w = Math.max(320, innerWidth * pr | 0), h = Math.max(180, innerHeight * pr | 0); R.setPixelRatio(1); R.setSize(w, h, false); const nova = [w, h, A.quali].join(); if (nova !== ajusta.u) { ajusta.u = nova; esc = teto = 1; img.tamanho(w, h, q) } img.op.mb = A.mov / 50;
  cam.aspect = innerWidth / innerHeight; cam.fov = A.fov; cam.updateProjectionMatrix(); for (const c of cctv) { c.aspect = cam.aspect; c.updateProjectionMatrix() }
  const sm = A.quali === 'ultra' ? 2048 : 1024; for (const l of P.comSombra || []) { const v = A.quali !== 'baixa' || P.spots.includes(l); if (l.castShadow !== v) l.castShadow = v; if (l.shadow.mapSize.x !== sm) { l.shadow.mapSize.set(sm, sm); l.shadow.map?.dispose(); l.shadow.map = null } l.shadow.needsUpdate = true }
  FX.uniforms.br.value = A.brilho / 100; FX.uniforms.fita.value = { nao: 0, leve: .4, forte: 1.3 }[A.fita]; $('#fps').hidden = !A.fps;
  Som.volumes({ geral: A.geral / 100, fx: A.fx / 100, amb: A.amb / 100, mus: A.mus / 100 });
}
addEventListener('resize', ajusta);

/* ---------- Estado ---------- */
const eu = { x: -4.4, z: -2.6, yaw: -Math.PI / 2, pit: 0, passo: 0, vel: 0 }; const K = {};
let G = null, modo = 'menu', alvo = null, seg = 0, camI = -1, luzMao = false, tremor = 0, golpe = 0, saco = false, papel = false, T = 0;
const dentro = (x = eu.x, z = eu.z) => Math.abs(x) < 6 && z < 0 && z > -7;
const D = () => DIFS[J.dif] || DIFS.padrao;

/* ---------- Avisos e conversa ---------- */
let avT; const aviso = (t, ruim, s = 4.5) => { const e = $('#aviso'); e.textContent = t; e.className = 'on' + (ruim ? ' ruim' : ''); clearTimeout(avT); avT = setTimeout(() => e.className = '', s * 1000) };
const dica = t => { if (A.dicas && !D().cego) aviso(t) };
let fala = null;
function diz(nome, txt, ops, o = {}) { // ops: [[rótulo, fn]]
  fala = { ops: ops || [], pos: o.pos, t: o.t ?? (ops && ops.length ? 99 : 2.2 + txt.length * .06), fim: o.fim }; const f = $('#fala'); f.hidden = false; f.querySelector('b').textContent = nome; const p = f.querySelector('p'), dv = f.querySelector('div'); p.textContent = ''; dv.textContent = '';
  fala.txt = txt; fala.i = 0; fala.p = p; fala.ops.forEach(([r, fn], i) => { const b = document.createElement('button'); const k = document.createElement('kbd'); k.textContent = i + 1; b.append(k, r); b.onclick = e => { e.stopPropagation(); escolhe(i) }; dv.append(b) });
  if (txt && txt !== '…') Som.toca(o.voz || 'fala', o.pos, .8);
}
function escolhe(i) { if (!fala || !fala.ops[i]) return; const f = fala.ops[i][1]; Som.toca('clique'); cala(); f() }
function cala() { fala = null; $('#fala').hidden = true }

/* ---------- Calma, regras e dinheiro ---------- */
function calma(v, motivo) { if (!G || G.fim) return; if (v < 0) { v *= D().dano; if (motivo) G.motivo = motivo } G.calma = clamp(G.calma + v, 0, 100); if (G.calma <= 0) perde() }
function ganha(v, t) { G.caixa += v; Som.toca(v >= 0 ? 'caixa' : 'erro'); if (t) aviso(t, v < 0, 3) }
function certo(t) { G.certas++; calma(6); if (t) dica(t) }
function quebra(t, d) { G.erradas++; susto(); calma(-d, t); aviso(t, 1, 5); pisca(1.6) }
function susto(forte = 1) {
  Som.toca('susto', null, .9); if (A.flash) return; tremor = .7; golpe = 1;
  const p = pessoa({ olhos: 'preto', sorri: 1, pele: 0x9c9388, camisa: 0x121212, calca: 0x0c0c0c, cab: 'careca', alt: 1.08 }), dx = -Math.sin(cam.rotation.y), dz = -Math.cos(cam.rotation.y); p.position.set(cam.position.x + dx * .62, cam.position.y - 1.84, cam.position.z + dz * .62); p.rotation.y = Math.atan2(-dx, -dz); p.be.j.rotation.x = p.bd.j.rotation.x = -1.5; p.boca.scale.set(1.2, 5, 1); const l = new THREE.PointLight(0xffb8a0, 1.3, 2); l.position.set(cam.position.x, cam.position.y - .25, cam.position.z); scene.add(l);
  G.efeitos.push({ t: .5 * forte, up(dt) { p.position.x += rnd(-.012, .012); p.position.y += rnd(-.01, .012) }, fim() { solta(p); scene.remove(l) } });
}
let piscT = 0; const pisca = s => { piscT = Math.max(piscT, s); Som.toca('pisca') };

/* ---------- Clima ---------- */
const CL = { limpo: { n: 'Céu aberto', c: 0, a: 0, v: .15, f: .011, nv: .15 }, vento: { n: 'Vento forte', c: 0, a: .35, v: .75, f: .017, nv: .4 }, poeira: { n: 'Tempestade de areia', c: 0, a: 1, v: 1, f: .036, nv: .6 }, neblina: { n: 'Neblina', c: 0, a: 0, v: .06, f: .085, nv: .8 }, chuva: { n: 'Chuva', c: .75, a: 0, v: .4, f: .024, nv: 1 }, tempestade: { n: 'Temporal', c: 1, a: 0, v: .9, f: .03, nv: 1.1 }, vermelha: { n: 'Lua vermelha', c: 0, a: .1, v: .2, f: .014, nv: .05, vm: 1 } };
const W = { k: 'limpo', c: 0, a: 0, v: .15, f: .011, nv: .15, vm: 0, molhado: 0, raio: 0, t: 0 };
function clima(k) { W.k = k; if (G && modo === 'jogo') { if (k === 'neblina' && G.noite >= 3) aviso('A neblina chegou ao posto.', 1); if (k === 'vermelha') { aviso('A lua mudou de cor.', 1); Som.toca('tensao') } } }
function upClima(dt) {
  const o = CL[W.k]; for (const k of ['c', 'a', 'v', 'f', 'nv']) W[k] += (o[k] - W[k]) * Math.min(1, dt * .22); W.vm += ((o.vm || 0) - W.vm) * Math.min(1, dt * .3); W.molhado = clamp(W.molhado + dt * (W.c > .3 ? .05 : -.012));
  U.chuva.value = W.c; U.areia.value = W.a; U.vento.value += dt * W.v * 3; U.nuvem.value = W.nv; U.verm.value = W.vm; scene.fog.density = W.f;
  W.t -= dt; if (W.t < 0) { W.t = rnd(45, 80); const n = G ? G.noite : 1; const l = ['limpo', 'vento', 'chuva', 'limpo', 'poeira', 'tempestade']; if (n >= 2) l.push('neblina', 'tempestade'); if (n >= 3) l.push('neblina', 'vermelha'); let k; do k = pick(l); while (k === W.k); clima(k) }
  if (W.k === 'tempestade' && W.c > .6 && Math.random() < dt / 9) { W.raio = 1; const d = rnd(.3, 2); setTimeout(() => Som.toca('trovao', [rnd(-30, 30), 40], 1.2), d * 1000); if (G && !G.escuro && Math.random() < .12) pisca(1) }
  W.raio = Math.max(0, W.raio - dt * 2.6); const r = A.flash ? 0 : W.raio * (W.raio > .75 || W.raio < .5 ? 1 : .2); U.raio.value = r; U.nevoa.value = W.f;
  const au = U.aurora.value; scene.fog.color.setRGB(.013 + W.a * .06 + W.vm * .03 + r * .07 + au * .3 + W.f * .28, .019 + W.a * .037 + r * .09 + au * .2 + W.f * .3, .034 + W.a * .012 - W.vm * .015 + r * .15 + au * .2 + W.f * .36); P.hemi.intensity = .12 + r * 2.4 + au * .7; P.hemi.color.setRGB(.36 + W.vm * .5 + au * .5, .45 - W.vm * .25 + au * .2, .66 - W.vm * .45); P.lua.intensity = .3 * (1 - W.nv * .6) + r * 2.4 + W.vm * .4; P.lua.color.setRGB(.56 + W.vm * .44, .69 - W.vm * .5, .91 - W.vm * .8);
  GU.uMolh.value = W.molhado; GU.uPingo.value = W.c; GU.uLuaC.value.set(.05 + W.vm * .1, .062 - W.vm * .03, .085 - W.vm * .06).multiplyScalar(1 - Math.min(.7, W.nv * .5));
  const i = dentro() ? .32 : 1, m = G && G.para ? 0 : 1; Som.nivel('vento', (W.v * .9 + .08) * (dentro() ? .45 : 1) * m); Som.nivel('chuva', W.c * i * m); Som.nivel('areia', W.a * i * m); Som.nivel('grilos', (W.c < .1 && W.a < .2 && !(G && G.obs) ? 1 : 0) * i * m); Som.nivel('luz', dentro() ? luz.loja : luz.patio * .5); Som.nivel('geladeira', dentro() ? luz.loja : 0);
}

/* ---------- Pessoas e carros ---------- */
const PEL = [0xc99b78, 0x8d5f41, 0x5f3d2a, 0xd9b08f, 0xa87350], CAB = [0x17110d, 0x3b2415, 0x777069, 0x0c0a0a, 0x6a3d1a], CAM = [0x7a2f2a, 0x2f4a6b, 0x4a5a3a, 0x8a8478, 0x33343a, 0xb08a3a, 0x5a3a5f, 0xc2beb2], CHP = [0xa32a20, 0x24425f, 0x22231f, 0x8b7748];
const spec = o => ({ pele: pick(PEL), camisa: pick(CAM), calca: pick([0x23262e, 0x3a3a34, 0x2a3850, 0x4b3e2f]), cabelo: pick(CAB), cab: pick(['curto', 'curto', 'longo', 'careca']), barba: Math.random() < .35, chapeu: Math.random() < .4 ? pick(CHP) : null, aba: Math.random() < .35, alt: rnd(.94, 1.07), larg: rnd(.94, 1.2), sob: rnd(-.25, .2), ...o });
const PROC = [ // rosto de cada cartaz
  { nome: 'JONAS A.', c: spec({ camisa: 0xc9a227, chapeu: 0xa32a20, aba: false, barba: true, cabelo: 0x17110d, pele: 0xb98a68 }), d: 'Camisa amarela, boné vermelho e barba.' },
  { nome: 'MARLENE S.', c: spec({ camisa: 0x7a2f8a, chapeu: null, cab: 'longo', barba: false, cabelo: 0x8d3a16, pele: 0xd9b08f }), d: 'Blusa roxa, cabelo ruivo comprido.' },
  { nome: 'SEU TADEU', c: spec({ camisa: 0xe0ddd2, chapeu: 0x8b7748, aba: true, barba: true, cabelo: 0xbdb7ad, pele: 0x8d5f41 }), d: 'Camisa branca, chapéu de palha e barba grisalha.' }];
const parece = c => PROC.some(p => p.c.camisa === c.camisa);
const novo = o => { let s; do s = spec(o); while (parece(s)); return s };
function anda(p, dt, v = 1.25) { // segue p.rota
  const q = p.rota && p.rota[0]; if (!q) { anima(p, dt, 0, T); return true } const dx = q[0] - p.position.x, dz = q[1] - p.position.z, d = Math.hypot(dx, dz); if (d < .12) { p.rota.shift(); return !p.rota.length }
  p.position.x += dx / d * v * dt; p.position.z += dz / d * v * dt; vira(p, Math.atan2(dx, dz), dt); const a = p.fase; anima(p, dt, v * .8, T); if ((a / Math.PI | 0) !== (p.fase / Math.PI | 0)) Som.toca('passo', [p.position.x, p.position.z], p.mudo ? 0 : .6); return false
}
function vira(p, a, dt, k = 6) { let d = a - p.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); p.rotation.y += d * Math.min(1, dt * k) }
const olha = (p, dt) => vira(p, Math.atan2(eu.x - p.position.x, eu.z - p.position.z), dt);
const ate = p => Math.hypot(p.x - eu.x, p.z - eu.z);
const ENTRA = [[8.5, 5], [3.95, 1.4], [3.95, -1.25], [-1.5, -1.25], [-1.95, -2.35]], SAI = [[-1.5, -1.25], [3.95, -1.25], [3.95, 1.4], [9, 5], [20, 15]];

/* ---------- Eventos ---------- */
// Cada evento ocupa um canal. up(dt) roda sempre; itens() devolve o que dá para usar.
function cliente(tipo) {
  const vez = tipo === 'repete' ? G.rep++ : 0, ruim = tipo !== 'normal' && tipo !== 'repete' || vez >= 2; let q, s;
  if (tipo === 'repete') { s = G.repS ||= novo(); q = { ...REPETE, p: REPETE.p[Math.min(2, vez)] } }
  else if (tipo === 'normal') { q = G.saca('cli', CLIENTES); s = novo() }
  else { const [f, p] = pick(RUINS[tipo]); q = { f, p, v: 0 }; s = tipo === 'cartaz' ? { ...G.proc.c } : novo(tipo === 'olhos' ? { olhos: 'preto', chapeu: null } : {}) }
  const p = pessoa(s); p.position.set(16, 0, 13); p.rota = ENTRA.map(a => [...a]); if (tipo === 'camera') camadas(p, 1);
  let f = 'vem', t = 0, sino = 0; const pos = () => [p.position.x, p.position.z], sai = () => { f = 'vai'; p.rota = SAI.map(a => [...a]) };
  const some = () => { f = 'some'; t = 0; pisca(1.1); Som.toca('grave') };
  const conversa = (txt = q.f) => diz('Cliente', txt, [['Atender', () => { if (ruim) { quebra({ olhos: 'Os olhos eram pretos. Você atendeu mesmo assim.', camera: 'Não havia ninguém na câmera 1.', cartaz: 'Era o rosto do cartaz.', dinheiro: 'As notas viram terra na sua mão.', repete: 'Era a terceira vez dele esta noite.' }[tipo], 34); f = 'fim' } else { G.atend++; ganha(q.v, `Venda de R$ ${q.v}`); calma(3); sai() } }], ...(txt === q.p ? [] : [['Perguntar', () => { G.efeitos.push({ t: .15, fim: () => conversa(q.p) }) }]]), ['Recusar', () => {
    if (ruim) { certo('Ele sorri, dá um passo para trás e não está mais lá.'); some() } else { G.recusas++; ganha(-5, 'Era só um cliente. Reclamação: menos R$ 5'); sai() }
  }]], { pos: pos(), voz: ruim && tipo !== 'camera' ? 'falaRuim' : s.cab === 'longo' ? 'falaAguda' : 'fala' });
  return {
    canal: 'loja', ruim, p, up(dt) {
      t += dt; if (f === 'vem') { if (!sino && p.position.z < .8 && p.position.x < 4.5) { sino = 1; Som.toca('sino', [3.9, 0]); Som.toca('porta', [3.9, 0], .6) } if (anda(p, dt)) { f = 'espera'; t = 0; if (tipo === 'olhos' || tipo === 'cartaz') Som.toca('tensao', null, .7) } }
      else if (f === 'espera') { anima(p, dt, 0, T); olha(p, dt); if (ruim) { calma(-dt * .35); p.cabeca.rotation.z = Math.sin(T * .4) * .22 } if (t > (ruim ? 38 : 50) && !fala) { if (ruim) { calma(-10, 'Ele ficou tempo demais olhando para você.'); aviso('Ele cansou de esperar. As luzes também.', 1); some() } else { ganha(-5, 'O cliente cansou de esperar: menos R$ 5'); sai() } } }
      else if (f === 'vai') { if (anda(p, dt, 1.4)) return true; if (sino < 2 && p.position.z > -.5 && p.position.x > 3) { sino = 2; Som.toca('sino', [3.9, 0]) } }
      else if (f === 'some') { anima(p, dt, 0, T); return t > .5 } else return true;
    }, itens: () => f === 'espera' && !fala ? [{ p: V(p.position.x, 1.45, p.position.z), r: 2.9, l: 'Falar com o cliente', f: () => conversa() }] : [], fim() { solta(p); if (fala && fala.pos) cala() }
  }
}
const curva = (x, z) => new THREE.CatmullRomCurve3([V(-95, 0, 18), V(-34, 0, 18), V(-17, 0, lerp(18, z, .55)), V(x - 5, 0, z), V(x, 0, z), V(x + 5, 0, z), V(17, 0, lerp(18, z, .5)), V(34, 0, 18), V(95, 0, 18)], false, 'centripetal');
function veiculo(tipo) {
  const vazio = tipo === 'vazio', olhos = tipo === 'olhos', ruim = vazio || olhos, i = Math.random() * 2 | 0, z = i ? 5.35 : 10.65, q = G.saca('mot', MOTOR), valor = pick([30, 40, 50, 80]);
  const g = carro({ tipo: pick(['seda', 'seda', 'picape', 'van']), cor: vazio ? 0x14171a : pick([0x6b2420, 0x2b3f55, 0x9a9a94, 0x33382f, 0xa88a4a, 0x1d2024]), placa: vazio ? 'NNG 0333' : undefined, motorista: vazio ? null : novo(olhos ? { olhos: 'preto', chapeu: null, sorri: 1 } : {}) }), cv = curva(P.bombas[i].x, z), L = cv.getLength();
  let s = 0, v = 15, f = 'vem', t = 0, pago = 0, pedido = 0, ench = 0, muro = null, hon = 0; const alvoS = (() => { let b = 0, m = 9; for (let k = 0; k < 400; k++) { const p = cv.getPointAt(k / 400), d = Math.hypot(p.x - P.bombas[i].x, p.z - z); if (d < m) { m = d; b = k / 400 } } return b * L })();
  const visor = () => P.bombas[i].t.redesenha((c, w, h) => { c.fillStyle = '#1c2a18'; c.fillRect(0, 0, w, h); c.fillStyle = '#c9ff8a'; c.font = '700 26px Barlow Condensed'; c.fillText('TOTAL R$', 14, 32); c.font = '800 76px Barlow Condensed'; c.fillText(ench.toFixed(2).replace('.', ','), 14, 100); c.font = '700 26px Barlow Condensed'; c.fillText('PEDIDO ' + (pedido || 0) + ',00', 14, 144) }); visor();
  const vai = () => { f = 'vai'; t = 0; muros.splice(muros.indexOf(muro), 1); muro = null; Som.nivel('bomba', 0) }, jan = V(P.bombas[i].x + .1, 1.2, z + (i ? 1.1 : -1.1) * 0);
  const conversa = (txt = q.f) => diz('Motorista', txt.replace('{v}', 'R$ ' + valor), [['Abastecer', () => { if (olhos) { quebra('Os olhos do motorista eram pretos.', 34); vai(); return } pedido = valor; visor(); f = 'bomba'; dica(`Segure E na bomba e solte em R$ ${valor}.`) }], ...(txt === q.p ? [] : [['Perguntar', () => G.efeitos.push({ t: .15, fim: () => conversa(olhos ? 'Para onde você acha que essa estrada vai?' : q.p) })]]), ['Recusar', () => { if (olhos) certo('O carro sai sem fazer barulho de motor.'); else { G.recusas++; ganha(-5, 'Motorista irritado: menos R$ 5') } vai() }]], { pos: [g.position.x, g.position.z], voz: olhos ? 'falaRuim' : 'fala' });
  return {
    canal: 'carro', ruim, g, up(dt) {
      t += dt; if (f === 'vem') { v = clamp(Math.sqrt(Math.max(0, (alvoS - s) * 5)), .3, 15); s += v * dt; if (s >= alvoS - .06) { f = 'para'; t = 0; muro = [g.position.x - 2.3, z - .95, g.position.x + 2.3, z + .95]; muros.push(muro) } }
      else if (f === 'para') { v = 0; if (t > 1.5 && !hon) { hon = 1; Som.toca('buzina', [g.position.x, z]); if (!vazio) dica('Um carro parou na bomba.') } if (vazio) { if (hon < 4 && t > hon * 8) { hon++; Som.toca('buzina', [g.position.x, z]) } g.fa.emissiveIntensity = Math.sin(t * 1.3) > -.7 ? 6 : 0; if (!dentro()) { const d = ate(g.position); if (d < 9) calma(-dt * (10 - d) * .5, 'Você chegou perto demais do carro vazio.') } if (t > 30) { if (dentro()) certo('O carro foi embora. Ninguém dirigia.'); vai() } } else if (t > 50 && !fala) { if (!olhos) ganha(-5, 'O carro foi embora sem abastecer: menos R$ 5'); vai() } }
      else if (f === 'bomba') { if (ench > 0 && !K.KeyE && !this.uso) { const e = ench - pedido; if (e >= -.5) { G.atend++; if (e <= 3) ganha(pedido + 8, `Na conta certa: R$ ${pedido} e R$ 8 de gorjeta`); else ganha(pedido - 10, `Passou do ponto: R$ ${pedido} menos R$ 10`); calma(3); vai() } } this.uso = 0; if (t > 80) { ganha(-5, 'O motorista desistiu: menos R$ 5'); vai() } }
      else if (f === 'vai') { v = Math.min(16, v + dt * 3.2); s += v * dt; if (s > L * .985) return true }
      const u = clamp(s / L, 0, 1), p = cv.getPointAt(u), a = cv.getTangentAt(u); g.position.set(p.x, 0, p.z); g.rotation.y = Math.atan2(-a.z, a.x); for (const r of g.rodas) r.rotation.z -= v * dt / .34;
      Som.local('motor', p.x, p.z); Som.freq('motor', 38 + v * 4.4); Som.nivel('motor', olhos && f === 'vai' ? 0 : f === 'bomba' ? .1 : .55 + v * .03, .2); P.farol.intensity = f === 'bomba' ? 0 : 420 * (g.fa.emissiveIntensity / 6); P.farol.position.set(p.x + a.x * 2.4, .8, p.z + a.z * 2.4); P.farol.target.position.set(p.x + a.x * 14, 0, p.z + a.z * 14); if (g.motorista) { let d = Math.atan2(eu.x - p.x, eu.z - p.z) - g.rotation.y - Math.PI / 2; d = Math.atan2(Math.sin(d), Math.cos(d)); g.motorista.cabeca.rotation.y = f === 'para' ? clamp(d, -1.3, 1.3) : 0 }
    }, itens() {
      if (fala) return []; const b = P.bombas[i]; if (f === 'para') return vazio ? [{ p: V(b.x, 1.2, 8), r: 2.6, l: 'Abastecer', f: () => { quebra('Não havia ninguém ao volante. Agora há.', 36); vai() } }] : [{ p: V(g.position.x + .2, 1.2, z), r: 3.2, l: 'Falar com o motorista', f: () => conversa() }];
      if (f === 'bomba') return [{ p: V(b.x, 1.2, 8), r: 2.6, l: `Abastecer (R$ ${ench.toFixed(0)} de ${pedido})`, segura: dt => { this.uso = 1; ench = Math.min(pedido + 25, ench + dt * 13); visor(); Som.local('bomba', b.x, 8); Som.nivel('bomba', 1, .05) }, solta: () => Som.nivel('bomba', 0, .1) }]; return []
    }, fim() { if (muro) muros.splice(muros.indexOf(muro), 1); solta(g); Som.nivel('motor', 0); Som.nivel('bomba', 0); P.farol.intensity = 0; if (fala && fala.pos) cala() }
  }
}
function fone(tipo) {
  let t = 2.4, n = 0, f = 'toca', max = tipo === 'ruim' ? 8 : tipo === 'osmar' || tipo === 'davi' ? 12 : 7; const pos = [-2.95, -3.3], fecha = () => { Som.toca('gancho', pos); f = 'fim' };
  const atende = () => {
    f = 'fala'; Som.toca('gancho', pos); P.gancho.visible = false;
    if (tipo === 'osmar') diz('Osmar', OSMAR[G.noite] || 'Osmar. Continue. Só continue.', [['Certo', fecha]]); else if (tipo === 'davi') { G.davi++; const [a, b] = DAVI[G.noite]; Som.toca('estatica', pos); diz('Ligação com chiado', a, [['Quem é você?', () => diz('Davi', b, [['Desligar', () => { calma(4); fecha() }]])], ['Desligar', fecha]]) }
    else if (tipo === 'ruim') { Som.toca('respira', pos, 1.5); diz('Telefone', pick(FONE_RUIM), [['Desligar', () => { quebra('O telefone tocou depois das três. Não era para você.', 26); fecha() }]], { voz: 'falaRuim' }) }
    else { const c = G.saca('fone', FONE); diz(c.n, c.f, c.o.map(([r, x, v]) => [r, () => { calma(v); if (v < -3) Som.toca('tensao'); if (x) diz(c.n, x, [['Desligar', fecha]]); else fecha() }]), { voz: c.n === 'Criança' || c.n === 'Senhora' ? 'falaAguda' : 'fala' }) }
  };
  return { canal: 'fone', ruim: tipo === 'ruim', up(dt) { P.luzFone.material.emissiveIntensity = f === 'toca' && Math.sin(T * 20) > 0 ? 4 : 0; if (f === 'toca') { t += dt; P.gancho.position.y = .15 + (t < 1.3 ? Math.random() * .012 : 0); if (t > 2.9) { t = 0; if (++n > max) { if (tipo === 'ruim') certo('O telefone parou.'); else if (tipo === 'normal') ganha(-3, 'Você perdeu uma ligação: menos R$ 3'); return true } Som.toca('telefone', pos, 1.1) } } else if (f === 'fala' && !fala) f = 'fim'; return f === 'fim' }, itens: () => f === 'toca' && n ? [{ p: V(-2.95, 1.15, -3.3), r: 2.4, l: 'Atender o telefone', f: atende }] : [], fim() { P.gancho.visible = true; P.luzFone.material.emissiveIntensity = 0 } }
}
function batida(tipo) { // normal: entregador; vazio: ninguém; olhos: alguém que não deveria
  const p = tipo === 'vazio' ? null : pessoa(tipo === 'olhos' ? novo({ olhos: 'preto', sorri: 1, chapeu: null, alt: 1.14 }) : novo({ camisa: 0xc77a2a, chapeu: 0x24425f, aba: false })); if (p) { p.position.set(-2.2, 0, -8.55); camadas(p, 0) }
  let t = 3, n = 0, f = 'bate', cx = null; if (p && tipo === 'normal') { cx = box(.45, .35, .35, mat(0x8a6a42, .9), 0, 1.12, .34, p); p.be.j.rotation.x = p.bd.j.rotation.x = -.9 }
  const abre = () => { if (tipo === 'normal') { f = 'fala'; Som.toca('tranca', [-2.2, -7]); Som.toca('porta', [-2.2, -7]); diz('Entregador', pick(['Entrega do pão. Assina aqui? Rapaz, que escuro aí atrás.', 'Gelo e pão de queijo. Você trancou? Fez bem.']), [['Assinar', () => { G.atend++; G.cafe = 0; ganha(15, 'Mercadoria recebida: R$ 15'); calma(6); f = 'fim' }]], { pos: [-2.2, -8] }) } else { Som.toca('porta', [-2.2, -7]); quebra(tipo === 'vazio' ? 'Não havia ninguém. Agora está aqui dentro.' : 'A câmera mostrava o rosto dele. Você abriu.', 38); f = 'fim' } };
  return { canal: 'fundos', ruim: tipo !== 'normal', up(dt) { if (p) { p.cabeca.rotation.z = tipo === 'olhos' ? Math.sin(T * .5) * .3 : 0 } P.fundos.rotation.y = f === 'fala' ? Math.min(1.5, P.fundos.rotation.y + dt * 3) : 0; P.breu.visible = f !== 'fala'; if (f === 'bate') { t += dt; if (t > 6) { t = 0; if (++n > 5) { if (tipo === 'normal') ganha(-8, 'O entregador foi embora: menos R$ 8'); else certo('As batidas pararam.'); return true } Som.toca(tipo !== 'normal' && n > 3 ? 'unhas' : 'batida', [-2.2, -7.2], 1.3); if (n === 1) dica('Bateram na porta dos fundos.') } } else if (f === 'fala' && !fala) f = 'fim'; return f === 'fim' }, itens: () => f === 'bate' ? [{ p: V(-2.2, 1.1, -6.9), r: 2.2, l: 'Abrir a porta dos fundos', f: abre }] : [], fim() { if (p) solta(p); P.fundos.rotation.y = 0; P.breu.visible = true } }
}
function apagao() {
  let t = 0, c = 0, p = null, k = 0; G.escuro = 1; Som.toca('apaga', null, 1.2); aviso('A energia caiu. O quadro de luz fica atrás do balcão.', 1);
  const volta = () => { G.escuro = 0; Som.toca('liga', [-5.9, -5.3], 1.3); P.led.material.emissive.setHex(0x33ff66); certo('Luz de volta.') }; P.led.material.emissive.setHex(0xff2211);
  return { canal: 'luz', ruim: true, up(dt) { t += dt; calma(-dt * .7, 'A escuridão durou demais.'); const n = Math.floor(t / (D().luz / 4)); if (n > k) { k = n; if (n === 1) { p = pessoa({ olhos: 'preto', sorri: 1, camisa: 0x0a0a0a, calca: 0x0a0a0a, pele: 0x8b8378, cab: 'careca', alt: 1.15 }) } if (p) { const q = [[0, 0], [2, 9], [0, 3.4], [-1.6, .7]][Math.min(3, n)]; p.position.set(q[0], 0, q[1]); p.rotation.y = Math.atan2(eu.x - q[0], eu.z - q[1]); Som.toca(n > 2 ? 'unhas' : 'passo', q, 1.6); if (n > 2) Som.toca('batida', q) } } if (t > D().luz && G.escuro) { quebra('Você ficou no escuro tempo demais. Ele entrou.', 40); volta() } return !G.escuro }, itens: () => [{ p: V(-5.9, 1.6, -5.3), r: 2, l: 'Religar a energia', dur: 2.2, f: volta }], fim() { if (p) solta(p) } }
}
function observador() {
  const p = pessoa({ camisa: 0x0b0b0d, calca: 0x0b0b0d, pele: 0xa39a8e, cab: 'careca', olhos: 'preto', alt: 1.18 }), et = [[2, 25.5], [0, 15.5], [-1.5, 12.7], [-3, 3.6], [-3.4, .5]]; let i = 0, t = 0, vi = 0; const poe = () => { p.position.set(et[i][0], 0, et[i][1]); p.rotation.y = Math.atan2(eu.x - et[i][0], eu.z - et[i][1]) }; poe(); G.obs = 1; Som.toca('tensao'); dica('Os grilos pararam.');
  return { canal: 'fora', ruim: true, up(dt) { const d = V(p.position.x - cam.position.x, 1.5 - cam.position.y, p.position.z - cam.position.z).normalize(), v = camI < 0 && d.dot(cam.getWorldDirection(V())) > .93 && !(dentro() && eu.x > 6); olha(p, dt); if (v) { vi += dt; t = Math.max(0, t - dt); calma(-dt * .5); if (vi > 4.5) { certo('Ele abaixou a cabeça e foi embora.'); pisca(.5); return true } } else { t += dt; if (t > 7) { t = 0; vi = Math.max(0, vi - 1.5); if (++i >= et.length) { quebra('Você parou de olhar para ele.', 36); return true } poe(); Som.toca('grave', et[i]) } } }, itens: () => [], fim() { solta(p); G.obs = 0 } }
}
function para333() {
  let t = 0, px = eu.x, pz = eu.z, a = 0, ps = 0, mex = 0; G.para = 1; Som.toca('grave', null, 1.4); aviso('3:33. Não se mexa.', 1, 5);
  return { canal: '333', ruim: true, up(dt) { t += dt; const m = Math.hypot(eu.x - px, eu.z - pz); px = eu.x; pz = eu.z; if (t > 1.8 && m > .002) { mex += dt; calma(-dt * 26, 'Você se mexeu às 3:33.'); golpe = Math.max(golpe, .25) } a += dt * .75; ps -= dt; if (ps < 0) { ps = .62; const r = Math.max(.7, 3.4 - t * .2); Som.toca('passo', [eu.x + Math.sin(a) * r, eu.z + Math.cos(a) * r], 1.9); if (Math.random() < .12) Som.toca('sussurro', [eu.x + Math.sin(a), eu.z + Math.cos(a)], 1.6) } if (t > 15) { if (mex < .4) certo('O ponteiro voltou a andar.'); else G.erradas++; pisca(.8); return true } }, itens: () => [], fim() { G.para = 0 } }
}
function radioRuim() {
  let t = 0, u = 0, era = G.radio; G.radio = 0; G.chia = 1; Som.toca('estatica', [-5.2, -.45]); dica('O rádio mudou de estação sozinho.');
  return { canal: 'radio', ruim: true, up(dt) { t += dt; u -= dt; P.dial.material.emissiveIntensity = 1 + Math.random() * 3; if (u < 0) { u = rnd(1.6, 3); Som.toca(Math.random() < .5 ? 'falaRuim' : 'sussurro', [-5.2, -.45], .9) } if (t > 14) calma(-dt * 1.5, 'O rádio disse o seu nome por tempo demais.'); if (t > 40) return true; return !G.chia }, itens: () => [{ p: V(-5.2, 1.2, -.45), r: 2.1, l: 'Desligar o rádio', f: () => { G.chia = 0; Som.toca('clique'); certo() } }], fim() { G.chia = 0; P.dial.material.emissiveIntensity = 0 } }
}
function tarefa(k) {
  let ok = 0; const m = k === 'marcas' ? P.marcas : k === 'poca' ? P.poca : P.saco; m.visible = true; if (k === 'saco') P.saco.position.set(4.9, .3, -5.4); if (k === 'marcas') { Som.toca('unhas', [-.3, 0], .6); dica('Há marcas no vidro. Do lado de dentro.') } else dica(k === 'poca' ? 'Alguém derramou café no corredor.' : 'O lixo está cheio. A caçamba fica do lado de fora, à esquerda.');
  const feito = v => { ok = 1; G.atend++; ganha(v, `Tarefa feita: R$ ${v}`); calma(3) };
  return { canal: 'tarefa', ruim: false, up(dt) { if (k === 'marcas') calma(-dt * .12); if (saco) { P.saco.position.set(eu.x - Math.sin(eu.yaw + .5) * .55, .55, eu.z - Math.cos(eu.yaw + .5) * .55) } return ok }, itens: () => k === 'saco' ? saco ? [{ p: P.cacamba, r: 2.4, l: 'Jogar o lixo', f: () => { saco = false; Som.toca('pancada', [-8.6, -3.4], .5); feito(12) } }] : [{ p: P.saco.position, r: 1.9, l: 'Pegar o saco de lixo', f: () => { saco = true; Som.toca('saco') } }] : [{ p: k === 'marcas' ? V(-.35, 1.6, -.1) : V(4.3, .1, -3.6), r: 2.4, l: 'Limpar', dur: 2.4, som: 'limpa', f: () => feito(k === 'marcas' ? 10 : 8) }], fim() { m.visible = false; saco = false } }
}
function passagem() { const g = carro({ tipo: pick(['seda', 'van', 'picape']), cor: pick([0x333a44, 0x55504a, 0x5a2620]), motorista: spec() }); let x = 110; g.rotation.y = Math.PI; return { canal: 'pista', up(dt) { x -= dt * 24; g.position.set(x, 0, 22); if (Math.abs(x - 30) < .4) Som.toca('grave', [x, 22], .3); return x < -110 }, itens: () => [], fim: () => solta(g) } }
function vulto() { // só a câmera vê: alguém atrás de você
  const p = pessoa({ camisa: 0x0a0a0a, calca: 0x0a0a0a, pele: 0x9a9186, olhos: 'preto', sorri: 1, cab: 'careca', alt: 1.12 }); camadas(p, 2); let t = 0; return { canal: 'vulto', up(dt) { p.position.set(-5.5, 0, clamp(eu.z - .5, -5, -1)); p.rotation.y = Math.PI / 2; if (camI === 0) { t += dt; if (t < dt * 1.5) Som.toca('tensao'); calma(-dt * .8) } else if (t > .5) { Som.toca('sussurro', [eu.x - .6, eu.z], 1.6); return true } G.vt = (G.vt || 0) + dt; return G.vt > 60 }, itens: () => [], fim() { solta(p); G.vt = 0 } }
}
function final() {
  G.finalOn = 1; for (const e of G.ev) { e.fim() } G.ev.length = 0; cala(); fechaCam(); luz.loja = luz.patio = 0; G.breu = 1; Som.toca('apaga', null, 1.3); if (P.coberto) P.coberto.visible = false; muros.splice(muros.indexOf(P.muroCob), 1); aviso('Só o letreiro continua aceso.', 1, 6);
  const g = carro({ tipo: 'seda', cor: 0x8a8272, placa: 'DAVI 333' }); let x = -70, t = 0; g.position.set(x, 0, 10.65);
  return { canal: 'final', up(dt) { t += dt; if (x < -.5) { const v = clamp((-.4 - x) * .8, .4, 13); x += v * dt; for (const r of g.rodas) r.rotation.z -= v * dt / .34; g.position.set(x, 0, lerp(10.65, 18, clamp((-x - 14) / 30))); Som.local('motor', x, 11); Som.nivel('motor', .7, .2); Som.freq('motor', 40 + v * 4); if (x >= -.5) { Som.toca('buzina', [x, 10.6]); aviso('A porta do carro está aberta.', 1, 6) } } P.farol.intensity = 420; P.farol.position.set(x + 2.4, .8, g.position.z); P.farol.target.position.set(x + 14, 0, g.position.z); if (t % 9 < dt) Som.toca('telefone', [-2.95, -3.3]) }, itens: () => [...(x > -1 ? [{ p: V(x, 1.1, 10.65), r: 3.1, l: 'Entrar no carro', dur: 1.5, f: () => encerra('carona') }] : []), { p: V(-5.9, 1.6, -5.3), r: 2, l: 'Desligar o letreiro', dur: 2.5, f: () => { luz.letra = 0; Som.toca('apaga'); encerra('luz') } }], fim() { solta(g); Som.nivel('motor', 0); P.farol.intensity = 0 } }
}

/* ---------- Direção da noite ---------- */
function sorteia() {
  const n = G.noite, h = G.h, livre = c => !G.ev.some(e => e.canal === c), so = G.feitos < 2, neb = W.k === 'neblina'; let p = so ? 0 : clamp(.34 + n * .045 + D().p, .15, .68); if (G.seqR > 2) p = 0; if (G.seqN > 2) p = 1; const ruim = Math.random() < p, l = [];
  if (ruim) {
    if (livre('loja')) { l.push('cliente:olhos'); if (n >= 2) l.push('cliente:camera', 'cliente:camera'); if (n >= 3) l.push('cliente:cartaz', 'cliente:cartaz'); if (n >= 4) l.push('cliente:dinheiro'); if (n >= 4 && G.rep === 2) l.push('cliente:repete', 'cliente:repete', 'cliente:repete') }
    if (livre('carro')) l.push('veiculo:vazio', 'veiculo:olhos'); if (livre('fundos')) { l.push('batida:vazio', 'batida:vazio'); if (n >= 2) l.push('batida:olhos') } if (n >= 2 && h > 3 && h < 5.6 && livre('fone')) l.push('fone:ruim', 'fone:ruim'); if (n >= 3 && livre('fora')) l.push('observador', 'observador'); if (livre('luz') && h > .8) l.push('apagao'); if (livre('radio')) l.push('radioRuim');
  } else {
    if (livre('loja')) { l.push('cliente:normal', 'cliente:normal', 'cliente:normal'); if (G.rep < 2) l.push('cliente:repete', 'cliente:repete') } if (livre('carro') && !neb) l.push('veiculo:normal', 'veiculo:normal', 'veiculo:normal'); if (livre('fundos')) l.push('batida:normal'); if (livre('fone') && (h < 2.6 || n < 2)) l.push('fone:normal'); if (livre('tarefa')) l.push('tarefa:poca', ...(neb ? [] : ['tarefa:saco']), 'tarefa:marcas');
  }
  const o = l.filter(x => x !== G.ult); if (!o.length) return; const e = pick(o); G.ult = e; G.feitos++; if (ruim) { G.seqR++; G.seqN = 0 } else { G.seqN++; G.seqR = 0 } lanca(e);
}
const EV = { cliente, veiculo, fone, batida, apagao, observador, para333, radioRuim, tarefa, passagem, vulto, final };
function lanca(s) { const [k, a] = s.split(':'), e = EV[k](a); G.ev.push(e); return e }
function direcao(dt) {
  const dur = D().dur; if (!G.para) G.h += dt * 6 / dur * (G.finalOn ? .22 : 1); const h = G.h, n = G.noite;
  if (!G.m.osmar && G.t > 3) { G.m.osmar = 1; lanca('fone:osmar') }
  if (G.finalOn) { if (h >= 6) encerra('efetivado'); return }
  if (!G.semfim && n === 5 && h > 5.72 && !G.ev.some(e => e.canal === 'loja')) { G.ev.push(final()); return }
  if (h >= 6) { fimNoite(); return } if (!G.semfim && DAVI[n] && !G.m.davi && h > 1.5 && h < 2.9 && !G.ev.some(e => e.canal === 'fone') && !fala) { G.m.davi = 1; lanca('fone:davi') }
  if (n >= 2 && !G.m.tres && h >= 3.55) { G.m.tres = 1; if (!fala) lanca('para333') }
  G.prox -= dt; const at = G.ev.filter(e => !['pista', 'vulto', 'tarefa'].includes(e.canal)).length; if (G.prox < 0 && !G.para && h < 5.75) { if (at < (n > 2 ? 2 : 1) + (J.dif === 'pesadelo' ? 1 : 0)) { sorteia(); G.prox = D().gap * rnd(.7, 1.4) + (at ? 9 : 0) } else G.prox = 2 }
  if (Math.random() < dt / 26 && !G.ev.some(e => e.canal === 'pista')) lanca('passagem'); if (n >= 2 && Math.random() < dt / 70 && !G.ev.some(e => e.canal === 'vulto')) lanca('vulto'); if (Math.random() < dt / 34) Som.toca(pick(['coiote', 'grave', 'sirene', 'coiote']), [rnd(-40, 40), 45], .8); if (Math.random() < dt / 45) pisca(rnd(.3, 1));
}

/* ---------- Início e fim ---------- */
function papelT(c, w, h) { c.fillStyle = '#cfc4a8'; c.fillRect(0, 0, w, h); c.fillStyle = '#2a2118'; c.font = '700 34px Courier Prime'; c.fillText('REGRAS DO TURNO', 34, 58); c.font = '400 19px Courier Prime'; let y = 96; REGRAS.filter(r => r[0] <= G.noite).forEach((r, i) => { let l = i + 1 + '. '; for (const p of r[1].split(' ')) { if (c.measureText(l + p).width > w - 66) { c.fillText(l, 34, y); y += 23; l = '   ' } l += p + ' ' } c.fillText(l, 34, y); y += 30 }) }
const estS = new THREE.Scene(); { const a = new THREE.DirectionalLight(0xfff0e0, 3); a.position.set(1, 1.5, 2); estS.add(a, new THREE.HemisphereLight(0xb8c0d0, 0x40362c, 1.6)); estS.background = new THREE.Color(0x6e6a60) }
const fotoRT = new THREE.WebGLRenderTarget(640, 640, { samples: 4 });
function cartaz(p) { const m = pessoa(p.c); scene.remove(m); estS.add(m); const c = new THREE.PerspectiveCamera(24, 1, .1, 10); c.position.set(.1, 1.62, 1.75); c.lookAt(0, 1.55, 0); img.avulso(estS, c, fotoRT, 1); estS.remove(m); solta(m);
  P.cartaz.material.map = tela(360, 500, (g, w, h) => { g.fillStyle = '#d8d3c4'; g.fillRect(0, 0, w, h); g.fillStyle = '#8f1a10'; g.textAlign = 'center'; g.font = '800 50px Barlow Condensed'; g.fillText('DESAPARECIDO', w / 2, 56); g.fillStyle = '#1c1814'; g.font = '700 38px Barlow Condensed'; g.fillText(p.nome, w / 2, 402); g.font = '500 23px Barlow Condensed'; const q = p.d.split(' '); let l = '', y = 436; for (const s of q) { if (g.measureText(l + s).width > w - 40) { g.fillText(l, w / 2, y); y += 26; l = '' } l += s + ' ' } g.fillText(l, w / 2, y) }); P.cartaz.material.needsUpdate = true; if (!P.foto) { P.foto = new THREE.Mesh(new THREE.PlaneGeometry(.52, .54), new THREE.MeshStandardMaterial({ map: fotoRT.texture, roughness: .8 })); P.foto.position.set(0, .06, .006); P.cartaz.add(P.foto) } }
function comeca(noite, semfim) {
  Som.liga(); limpa(); const sacos = {}; G = { noite, semfim, h: 0, t: 0, calma: 100, caixa: 0, atend: 0, certas: 0, erradas: 0, recusas: 0, davi: 0, rep: 0, feitos: 0, seqR: 0, seqN: 0, prox: 9, ev: [], efeitos: [], m: {}, radio: 1, cafe: 0, proc: PROC[noite % 3], saca: (k, l) => { if (!sacos[k] || !sacos[k].length) sacos[k] = [...l].sort(() => Math.random() - .5); return sacos[k].pop() } };
  if (semfim) G.prox = 5; Object.assign(eu, { x: -4.5, z: -2.7, yaw: -Math.PI / 2, pit: -.02 }); luz.loja = luz.patio = luz.letra = 1; luzMao = false; Object.assign(W, { k: noite > 1 ? pick(['limpo', 'vento', 'chuva']) : 'limpo', t: noite === 1 ? 45 : 30 }); U.aurora.value = 0;
  P.regras.material.map = tela(520, 684, papelT); P.regras.material.needsUpdate = true; cartaz(G.proc); if (P.coberto) { P.coberto.visible = true; const k = Math.min(5, noite); P.coberto.position.set(-13 + k * .35, 0, -1 + k * 1.5); P.coberto.rotation.y = .2 + k * .22; muros.splice(muros.indexOf(P.muroCob), 1); const c = P.coberto.position; muros.push(P.muroCob = [c.x - 1.7, c.z - 2, c.x + 1.7, c.z + 2]) }
  telas(null); modo = 'jogo'; $('#hud').hidden = false; $('#toque').hidden = !movel; $('#hud').classList.toggle('cego', !!D().cego); $('#calma').hidden = $('#hora').hidden = !!D().cego; prende(); veu(1); setTimeout(() => veu(0), 900); setTimeout(() => aviso(semfim ? `Plantão sem fim. Madrugada ${noite}` : `Noite ${noite} de 5`, 0, 4), 1200);
}
function limpa() { if (!G) return; for (const e of G.ev) e.fim(); for (const e of G.efeitos) if (e.fim && e.up) e.fim(); G = null; cala(); fechaCam(); mostraPapel(false); saco = false; Som.nivel('radio', 0); Som.nivel('medo', 0); Som.nivel('estatica', 0) }
const veu = v => $('#veu').style.opacity = v;
function relatorio(t, txt, bot, fn, mau) {
  G.fim = 1; modo = 'fim'; solta0(); const g = G, tot = g.certas + g.erradas, nt = mau ? 'F' : g.erradas === 0 && g.recusas === 0 ? 'S' : g.erradas === 0 ? 'A' : g.erradas <= 2 ? 'B' : g.erradas <= 4 ? 'C' : 'D'; veu(1); setTimeout(() => { limpa(); veu(0); telas('fim'); $('#hud').hidden = $('#toque').hidden = true; const b = $('#fim'); b.querySelector('h2').textContent = t; b.querySelector('p').textContent = txt; $('#nota').innerHTML = [['Caixa', 'R$ ' + g.caixa], ['Atendimentos', g.atend], ['Regras cumpridas', g.certas], ['Regras quebradas', g.erradas], ['Clientes recusados à toa', g.recusas], ['Nota do turno', nt]].map(([a, b]) => `<div class="row"><span>${a}</span><b>${b}</b></div>`).join(''); $('#seg').textContent = bot; $('#seg').onclick = fn }, 1300);
}
const solta0 = () => { document.pointerLockElement && document.exitPointerLock() };
function perde() { const n = G.noite, s = G.semfim, m = G.motivo || 'Sua calma acabou.'; susto(2); Som.toca('fim'); relatorio('Você não terminou o turno', m, 'Tentar de novo', () => comeca(s ? 1 : n, s), 1) }
function fimNoite() { const n = G.noite, s = G.semfim; Som.toca('sol'); if (s) { J.recorde = Math.max(J.recorde, n); grava('jogo', J); relatorio('Seis horas', `Madrugada ${n} vencida. Seu recorde é ${J.recorde}.`, 'Próxima madrugada', () => comeca(n + 1, 1)) } else { J.noite = Math.min(5, n + 1); grava('jogo', J); relatorio('Seis horas', pick(['O sol aparece atrás dos postes. O carro coberto está mais perto do que ontem.', 'Você tranca o caixa e vai para casa. O telefone toca atrás de você.', 'A luz do dia deixa tudo com cara de posto comum.']), `Ir para a noite ${n + 1}`, () => comeca(n + 1)) } }
function encerra(k) { if (G.fim) return; if (!J.finais.includes(k)) J.finais.push(k); J.noite = 1; grava('jogo', J); Som.toca(k === 'luz' ? 'sol' : 'fim'); relatorio(FIM[k][0], FIM[k][1] + ` (Final ${J.finais.length} de 3)`, 'Recomeçar da noite 1', () => comeca(1), k !== 'luz' && G.erradas > 4) }

/* ---------- Menus ---------- */
const pilha = []; function telas(id) { for (const s of document.querySelectorAll('.screen')) s.hidden = s.id !== id; if (id === 'main') menu() }
function menu() { $('#cont').hidden = J.noite < 2; $('#cont').textContent = `Continuar na noite ${J.noite}`; $('#novo').textContent = J.noite > 1 ? 'Começar da noite 1' : 'Começar o turno'; $('#novo').classList.toggle('p', J.noite < 2); $('#semfim').textContent = 'Plantão sem fim' + (J.recorde ? ` (recorde: ${J.recorde})` : ''); $('#difN').textContent = D().n }
const abre = id => { pilha.push([...document.querySelectorAll('.screen')].find(s => !s.hidden)?.id); telas(id); if (id === 'dif') difs(); if (id === 'settings') ajustes() }, volta = () => telas(pilha.pop() || 'main');
document.querySelectorAll('[data-abre]').forEach(b => b.onclick = () => abre(b.dataset.abre)); document.querySelectorAll('[data-back]').forEach(b => b.onclick = volta);
$('#cont').onclick = () => comeca(J.noite); $('#novo').onclick = () => comeca(1); $('#semfim').onclick = () => comeca(1, 1); $('#volta').onclick = () => { telas(null); modo = 'jogo'; Som.pausa(false); prende() }; $('#sair').onclick = $('#menu').onclick = () => { Som.pausa(false); limpa(); modo = 'menu'; luz.loja = luz.patio = luz.letra = 1; $('#hud').hidden = $('#toque').hidden = true; telas('main') };
function pausa() { if (modo !== 'jogo' || !G || G.fim) return; modo = 'pausa'; for (const k in K) K[k] = 0; solta0(); Som.pausa(true); telas('pausa') }
function difs() { $('#difs').textContent = ''; for (const k in DIFS) { const b = document.createElement('button'); b.className = 'd' + (J.dif === k ? ' on' : ''); const t = document.createElement('b'); t.textContent = DIFS[k].n; b.append(t, DIFS[k].d); b.onclick = () => { J.dif = k; grava('jogo', J); Som.toca('clique'); difs() }; $('#difs').append(b) } }
function ajustes() {
  const L = [['geral', 'Volume geral', 0, 100], ['fx', 'Efeitos e vozes', 0, 100], ['amb', 'Ambiente e clima', 0, 100], ['mus', 'Rádio', 0, 100], ['sens', 'Sensibilidade do mouse', 20, 300], ['invY', 'Inverter eixo vertical'], ['fov', 'Campo de visão', 55, 100], ['brilho', 'Brilho', 60, 180], ['quali', 'Qualidade', { baixa: 'Baixa', media: 'Média', alta: 'Alta', ultra: 'Ultra' }], ['mov', 'Borrão de movimento', 0, 100], ['fita', 'Filtro de fita', { nao: 'Desligado', leve: 'Leve', forte: 'Forte' }], ['balanco', 'Balanço ao andar'], ['flash', 'Reduzir clarões e sustos'], ['dicas', 'Mostrar dicas'], ['cheia', 'Tela cheia'], ['fps', 'Mostrar FPS']], d = $('#ajustes'); d.textContent = '';
  for (const [k, n, a, b] of L) { const r = document.createElement('div'); r.className = 'row'; const l = document.createElement('label'); l.textContent = n; l.htmlFor = 'a_' + k; r.append(l); let i; const muda = v => { A[k] = v; if (k === 'quali') A.auto = false; grava('ajustes', A); ajusta() }; if (a && typeof a === 'object') { i = document.createElement('select'); for (const o in a) i.add(new Option(a[o], o)); i.value = A[k]; i.onchange = () => muda(i.value); r.append(i) } else if (b) { const v = document.createElement('div'); v.className = 'v'; i = document.createElement('input'); i.type = 'range'; i.min = a; i.max = b; i.value = A[k]; const o = document.createElement('output'); o.textContent = A[k]; i.oninput = () => { o.textContent = i.value; muda(+i.value) }; v.append(i, o); r.append(v) } else { i = document.createElement('input'); i.type = 'checkbox'; i.checked = k === 'cheia' ? !!document.fullscreenElement : A[k]; i.onchange = () => k === 'cheia' ? (i.checked ? document.documentElement.requestFullscreen?.().catch(() => i.checked = false) : document.exitFullscreen?.()) : muda(i.checked); r.append(i) } i.id = 'a_' + k; d.append(r) }
}
function mostraPapel(v) { papel = v; $('#papel').hidden = !v; if (v && G) { const o = $('#papel ol'); o.textContent = ''; for (const [n, t] of REGRAS) if (n <= G.noite) { const l = document.createElement('li'); l.textContent = t; if (n === G.noite && n > 1) l.className = 'nova'; o.append(l) } $('#papel p').textContent = G.noite >= 3 ? `Cartaz de hoje: ${G.proc.d}` : '' } }

/* ---------- Entrada ---------- */
const prende = () => { if (!movel) try { R.domElement.requestPointerLock()?.catch?.(() => { }) } catch { } };
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && modo === 'jogo' && !document.hidden && preso) { if (camI >= 0) fechaCam(); else if (papel) mostraPapel(false); else pausa() }; preso = !!document.pointerLockElement }); let preso = false;
document.addEventListener('visibilitychange', () => document.hidden && pausa());
R.domElement.addEventListener('click', () => { if (modo === 'jogo' && !preso) prende() });
const gira = (x, y, k = .0021) => { if (modo !== 'jogo' || camI >= 0) return; k *= A.sens / 100; eu.yaw -= x * k; eu.pit = clamp(eu.pit - y * k * (A.invY ? -1 : 1), -1.45, 1.45) };
addEventListener('mousemove', e => { if (preso) gira(clamp(e.movementX, -200, 200), clamp(e.movementY, -200, 200)); else if (e.buttons & 1 && !movel) gira(-e.movementX, -e.movementY) });
function tecla(c) {
  if (c === 'Escape') { if (modo === 'jogo') { if (camI >= 0) fechaCam(); else if (papel) mostraPapel(false); else pausa() } else if (modo === 'pausa') { if (!$('#pausa').hidden) $('#volta').click(); else volta() } else if ($('#main').hidden && modo === 'menu') volta(); return }
  if (modo !== 'jogo') return; const n = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3, Numpad1: 0, Numpad2: 1, Numpad3: 2, Numpad4: 3 }[c];
  if (camI >= 0) { if (n != null) troca(n); else if (c === 'ArrowRight' || c === 'KeyD') troca((camI + 1) % 4); else if (c === 'ArrowLeft' || c === 'KeyA') troca((camI + 3) % 4); else if (c === 'KeyE' || c === 'KeyC') { fechaCam(); trava = 1 } return }
  if (n != null) escolhe(n); if (c === 'Tab') mostraPapel(!papel); if (c === 'KeyF') { luzMao = !luzMao; Som.toca('clique') } if (c === 'KeyC') { if (eu.x < -3.1 && dentro()) troca(0); else dica('As câmeras ficam no monitor, atrás do balcão.') } if (c === 'KeyE') usa()
}
let trava = 0; addEventListener('keydown', e => { if (['Tab', 'Space', 'ArrowUp', 'ArrowDown'].includes(e.code) && modo === 'jogo') e.preventDefault(); if (e.repeat) return; K[e.code] = 1; tecla(e.code) }); addEventListener('keyup', e => { K[e.code] = 0; if (e.code === 'KeyE') trava = 0 }); addEventListener('blur', () => { for (const k in K) K[k] = 0 });
function troca(i) { camI = i; $('#cam').hidden = false; $('#cam b').textContent = cctv[i].n; Som.toca('canal'); $('#mira').hidden = true; $('#hud').classList.add('vendo') } function fechaCam() { camI = -1; $('#cam').hidden = true; $('#mira').hidden = false; $('#hud').classList.remove('vendo') }
if (movel) { const pad = $('#pad'), bo = pad.firstElementChild; const mv = e => { const r = pad.getBoundingClientRect(), t = e.targetTouches[0]; let x = (t.clientX - r.left) / 60 - 1, y = (t.clientY - r.top) / 60 - 1; const d = Math.hypot(x, y); if (d > 1) { x /= d; y /= d } K.jx = x; K.jy = y; bo.style.transform = `translate(${x * 38}px,${y * 38}px)`; e.preventDefault() }; pad.addEventListener('touchstart', mv, { passive: false }); pad.addEventListener('touchmove', mv, { passive: false }); pad.addEventListener('touchend', () => { K.jx = K.jy = 0; bo.style.transform = '' }); let l = null; const c = R.domElement; c.addEventListener('touchstart', e => { const t = e.changedTouches[0]; l = [t.identifier, t.clientX, t.clientY]; if (camI >= 0) troca((camI + 1) % 4) }); c.addEventListener('touchmove', e => { for (const t of e.changedTouches) if (l && t.identifier === l[0]) { gira(t.clientX - l[1], t.clientY - l[2], .0052); l[1] = t.clientX; l[2] = t.clientY } e.preventDefault() }, { passive: false }); document.querySelectorAll('#toque button').forEach(b => { b.addEventListener('touchstart', e => { e.preventDefault(); K[b.dataset.k] = 1; tecla(b.dataset.k) }); b.addEventListener('touchend', () => { K[b.dataset.k] = 0; trava = 0 }) }) }

/* ---------- Interação ---------- */
function fixos() { const l = [{ p: V(-3.6, 1.35, -.5), r: 2, l: 'Ver as câmeras', f: () => { troca(0) } }, { p: V(-5.9, 1.75, -2.2), r: 2.2, l: 'Ler as regras', f: () => mostraPapel(!papel) }, { p: V(-4.7, 1.2, -6.6), r: 2.1, l: G.t < G.cafe ? `Café passando (${Math.ceil(G.cafe - G.t)} s)` : 'Tomar um café', f: () => { if (G.t < G.cafe) return; G.cafe = G.t + 70; Som.toca('cafe', [-4.7, -6.6]); calma(20); aviso('Quente, forte e requentado. Ajuda.', 0, 2.5) } }]; if (!G.chia) l.push({ p: V(-5.2, 1.2, -.45), r: 2, l: G.radio ? 'Desligar o rádio' : 'Ligar o rádio', f: () => { G.radio = !G.radio; Som.toca('clique') } }); if (P.coberto?.visible) l.push({ p: V(P.coberto.position.x, .9, P.coberto.position.z), r: 3, l: 'Levantar a capa', f: () => { Som.toca('batida', [P.coberto.position.x, P.coberto.position.z], 1.4); calma(-6, 'Você levantou a capa.'); aviso('Alguém bate no vidro, por dentro.', 1) } }); return G.finalOn ? l.slice(1, 2) : l }
function procura() { const d = cam.getWorldDirection(V()); let b = null, m = .8; for (const i of [...G.ev.flatMap(e => e.itens()), ...fixos()]) { const q = i.p.clone().sub(cam.position), l = q.length(); if (Math.hypot(q.x, q.z) > i.r) continue; const k = q.normalize().dot(d) + (l < 1 ? .1 : 0); if (k > m) { m = k; b = i } } return b }
function usa() { if (papel) { mostraPapel(false); trava = 1; return } if (alvo && alvo.f && !alvo.dur) { trava = 1; alvo.f() } }
let ultL = '', somS = 0;
function interage(dt) {
  const era = alvo; alvo = camI < 0 && !papel ? procura() : null; const a = $('#acao'); a.hidden = !alvo; if (era && era.solta && !(alvo && alvo.segura && K.KeyE)) era.solta(); if (!alvo) { seg = 0; ultL = ''; return } if (alvo.l !== ultL) { if (ultL.slice(0, 5) !== alvo.l.slice(0, 5)) seg = 0; ultL = alvo.l; a.querySelector('span').textContent = alvo.l } const bar = a.querySelector('i'); bar.hidden = !alvo.dur;
  if (K.KeyE && !trava) { if (alvo.segura) alvo.segura(dt); else if (alvo.dur) { seg += dt; somS -= dt; if (somS < 0) { somS = .45; Som.toca(alvo.som || 'clique', null, .7) } if (seg > alvo.dur) { seg = 0; trava = 1; alvo.f() } } } else seg = 0; bar.firstElementChild.style.width = alvo?.dur ? seg / alvo.dur * 100 + '%' : 0
}
function move(dt) {
  let x = (K.KeyD || K.ArrowRight ? 1 : 0) - (K.KeyA || K.ArrowLeft ? 1 : 0) + (K.jx || 0), z = (K.KeyS || K.ArrowDown ? 1 : 0) - (K.KeyW || K.ArrowUp ? 1 : 0) + (K.jy || 0); const l = Math.hypot(x, z); if (l > 1) { x /= l; z /= l } if (camI >= 0 || papel) x = z = 0;
  const v = K.ShiftLeft ? 4.4 : 2.7, s = Math.sin(eu.yaw), c = Math.cos(eu.yaw); eu.vx = lerp(eu.vx || 0, (x * c + z * s) * v, Math.min(1, dt * 11)); eu.vz = lerp(eu.vz || 0, (z * c - x * s) * v, Math.min(1, dt * 11)); const hit = (px, pz) => muros.some(m => px > m[0] - .27 && px < m[2] + .27 && pz > m[1] - .27 && pz < m[3] + .27);
  const nx = clamp(eu.x + eu.vx * dt, -22, 22), nz = clamp(eu.z + eu.vz * dt, -11.5, 17); if (!hit(nx, eu.z)) eu.x = nx; if (!hit(eu.x, nz)) eu.z = nz; const sp = Math.hypot(eu.vx, eu.vz), a = eu.passo; eu.passo += sp * dt * 1.25; if (sp > .5 && (a | 0) !== (eu.passo | 0)) Som.toca('passo', null, dentro() ? .55 : .8);
  const b = A.balanco ? Math.min(1, sp / 3) : 0; cam.position.set(eu.x, 1.66 + Math.sin(eu.passo * Math.PI * 2) * .022 * b, eu.z); tremor = Math.max(0, tremor - dt); const t = tremor * .05; cam.rotation.set(eu.pit + rnd(-t, t), eu.yaw + rnd(-t, t), Math.sin(eu.passo * Math.PI) * .004 * b + rnd(-t, t));
}

/* ---------- Quadro ---------- */
let dtQ = .016, lento = 0, auE = 0, auT = 0, auN = 0, auP = 0, ul = performance.now(), fr = 0, bat = 0, fpsT = 0, fpsN = 0, relM = -1; const vazioR = [];
function atualiza(dt) {
  G.t += dt; direcao(dt); if (!G || G.fim) return; move(dt); for (let i = G.ev.length - 1; i >= 0; i--) { const e = G.ev[i]; if (e && e.up(dt)) { e.fim(); G?.ev.splice(G.ev.indexOf(e), 1) } if (!G || G.fim) return } interage(dt); if (!G || G.fim) return;
  if (fala) { if (fala.i < fala.txt.length) { fala.i += dt * 48; fala.p.textContent = fala.txt.slice(0, fala.i | 0) } fala.t -= dt; if (fala.t < 0 || (fala.pos && Math.hypot(fala.pos[0] - eu.x, fala.pos[1] - eu.z) > 5.5)) cala() }
  if (!dentro()) { if (W.k === 'neblina' && W.f > .05 && G.noite >= 3) calma(-dt * 4, 'Você ficou do lado de fora com a neblina.') } if (G.radio && !G.escuro && !G.breu && dentro()) calma(dt * .22);
  const m = 1 - G.calma / 100; Som.nivel('radio', G.radio && !G.escuro && !G.breu && !G.para ? 1 : 0, .3); Som.local('radio', -5.2, -.45); Som.nivel('estatica', G.chia ? .7 : 0, .1); Som.local('estatica', -5.2, -.45); if (!G.chia) P.dial.material.emissiveIntensity = G.radio && !G.escuro ? 1.4 : 0; Som.nivel('medo', clamp(m * 1.3 + (G.para ? .8 : 0) + (G.escuro ? .4 : 0)), .6);
  bat -= dt; if (bat < 0 && m > .45) { bat = lerp(1.25, .55, m); Som.toca('coracao', null, m) } if (m > .6 && Math.random() < dt / 9) Som.toca('sussurro', [eu.x + rnd(-1, 1), eu.z + rnd(-1, 1)], 1.2);
  let k = 1; if (piscT > 0) { piscT -= dt; k = A.flash ? .6 : Math.random() < .5 ? rnd(0, .35) : 1; if (Math.random() < .06) Som.toca('pisca', null, .5) } const g = G.escuro || G.breu ? 0 : k; luz.loja = g * (G.para ? .5 : 1); luz.patio = g * (G.para ? .12 : 1); luz.letra = G.escuro ? 0 : G.breu ? (Math.random() < .04 ? .3 : 1) : 1; if (!G.breu) U.aurora.value = clamp((G.h - 5.3) / .7) * .8;
  const hh = G.para ? 3 : G.h | 0, mm = G.para ? 33 : (G.h % 1) * 60 | 0; if (mm !== relM) { relM = mm; $('#hora b').textContent = hh + ':' + String(mm).padStart(2, '0'); P.relT.redesenha((c, w) => { c.fillStyle = '#e6e0d0'; c.fillRect(0, 0, w, w); c.strokeStyle = '#1a1512'; c.lineWidth = 12; c.beginPath(); c.arc(128, 128, 118, 0, 7); c.stroke(); for (let i = 0; i < 12; i++) { c.save(); c.translate(128, 128); c.rotate(i * Math.PI / 6); c.fillStyle = '#1a1512'; c.fillRect(-3, -106, 6, 18); c.restore() } const p = (a, l, e) => { c.save(); c.translate(128, 128); c.rotate(a); c.fillRect(-e / 2, -l, e, l + 12); c.restore() }; p((hh + mm / 60) * Math.PI / 6, 58, 10); p(mm * Math.PI / 30, 88, 6) }) }
  $('#hora span').textContent = (G.semfim ? 'Madrugada ' : 'Noite ') + G.noite + ', ' + CL[W.k].n.toLowerCase(); if (P.caixaV !== G.caixa) { P.caixaV = G.caixa; P.caixaT.redesenha((c, w, h) => { c.fillStyle = '#04140c'; c.fillRect(0, 0, w, h); c.fillStyle = '#6dffb4'; c.font = '700 62px Barlow Condensed'; c.textAlign = 'right'; c.fillText(G.caixa + ',00', w - 18, 70) }) } $('#caixa').textContent = (G.caixa < 0 ? '-' : '') + 'R$ ' + Math.abs(G.caixa); $('#calma u').style.width = G.calma + '%'; $('#calma').className = G.calma < 35 ? 'mal' : ''; if (camI >= 0) $('#cam em').textContent = `23/12  0${hh}:${String(mm).padStart(2, '0')}:${String(T * 1.0 % 60 | 0).padStart(2, '0')}`; FX.uniforms.medo.value = lerp(FX.uniforms.medo.value, clamp(m * 1.1 - .15) + (G.para ? .35 : 0), Math.min(1, dt * 2));
}
function quadro(agora) {
  requestAnimationFrame(quadro); const dt = Math.min(.05, (agora - ul) / 1000); ul = agora; dtQ = dt; fr++; if (A.fps) { fpsT += dt; fpsN++; if (fpsT > .5) { $('#fps').textContent = Math.round(fpsN / fpsT); fpsT = fpsN = 0 } }
  if (modo === 'jogo' && !document.hidden) { if (dt < .045 || ++auE > 4) { auT += dt; auN++ } if (auT > 1.2) { const f = auN / auT, q = QUALI[A.quali], mn = q.min / q.escala; auT = auN = auE = 0; lento = f < 52 ? lento + 1 : 0; // resolução dinâmica: cede pontos antes de perder quadros
    if (lento) { if (lento < 2) { } else if (esc > mn) { auP = 0; esc = Math.max(mn, esc * clamp(f / 58, .82, .96)); teto = esc; tetoT = T + 14; img.interno(q.escala * esc) } else if (A.auto && f < 42 && ++auP > 3) { const l = ['baixa', 'media', 'alta', 'ultra'], i = l.indexOf(A.quali); auP = 0; if (i > 0) { A.quali = l[i - 1]; grava('ajustes', A); ajusta() } } }
    else { auP = 0; if (f > 58.5 && esc < 1 && (esc * 1.05 < teto || T > tetoT)) { esc = Math.min(1, esc * 1.05); img.interno(q.escala * esc) } } } }
  if (modo !== 'pausa') passo(dt); desenha()
}
function passo(dt) {
  T += dt; U.t.value = T; upClima(dt); if (modo === 'jogo' && G) atualiza(dt); if (G) for (let i = G.efeitos.length - 1; i >= 0; i--) { const e = G.efeitos[i]; if (!e) continue; e.t -= dt; e.up && e.up(dt); if (e.t < 0) { G.efeitos.splice(i, 1); e.fim && e.fim(); if (!G) break } }
  if (modo === 'menu') { const a = T * .05; cam.position.set(13.500 + Math.sin(a) * 1.6, 1.7, 25 + Math.cos(a * .7) * .6); cam.lookAt(-1.5 + Math.sin(a * .6), 4.4, 3); FX.uniforms.medo.value = .12; if (Math.random() < dt / 7) piscT = .5; let k = 1; if (piscT > 0) { piscT -= dt; k = Math.random() < .5 && !A.flash ? .3 : 1 } luz.loja = k; luz.patio = k; luz.letra = 1 }
  golpe = Math.max(0, golpe - dt * 1.5); FX.uniforms.golpe.value = golpe; aplicaLuz(G && G.para ? 1 : 0);
  let a = 0; if (G) for (const e of G.ev) if (e.p && Math.hypot(e.p.position.x - 3.9, e.p.position.z) < 1.7) a = -1.35; if (Math.hypot(cam.position.x - 3.9, cam.position.z) < 1.6 && modo === 'jogo') a = -1.35; P.porta.rotation.y = lerp(P.porta.rotation.y, a, Math.min(1, dt * 5));
  P.lanterna.intensity = luzMao && modo === 'jogo' ? 85 : 0; const d = cam.getWorldDirection(V()); P.lanterna.position.copy(cam.position).add(V(d.z * -.2, -.2, d.x * .2)); P.lanterna.target.position.copy(cam.position).addScaledVector(d, 8); Som.ouvinte(cam.position.x, cam.position.z, d.x, d.z);
}
function desenha() {
  const c = camI >= 0 ? cctv[camI] : cam, dt = dtQ, o = P.luzFx; U.cam.value.copy(c.position); U.cam.value.y = c.position.y; GU.uTempo.value = T; o.patio.value = luz.patio; o.letra.value = luz.letra; const f = P.farol; o.faP.value.set(f.position.x, f.position.y, f.position.z, f.intensity / 420); o.faD.value.copy(f.target.position).sub(f.position).normalize();
  iluminacao(); sombras();
  if (modo === 'jogo' && camI < 0 && fr % 20 === 0 && dentro() && Math.hypot(eu.x + 3.6, eu.z + .5) < 5 && P.telinha) { P.telinha.visible = false; img.avulso(scene, cctv[(T / 4 | 0) % 4], P.rt); P.telinha.visible = true }
  img.desenha(c, dt, { cv: camI >= 0, dens: Math.min(.03, .006 + W.f * .3 + W.c * .003 + W.a * .006) });
}
// quem se mexe: pessoas, carros, porta. As sondas ignoram, as sombras acompanham.
const moveis = () => scene.children.filter(x => x.isGroup && (x.fase != null || x.rodas));
const cap = [1, 1, 1], capN = [1, 1, 1]; let assin = '', espera = 0;
function iluminacao() { // refaz as sondas quando a luz do mundo muda de verdade, e acompanha as piscadas enquanto isso
  const v = [luz.letra, luz.patio, luz.loja], s = [luz.loja > .5, luz.patio > .3, luz.letra > .5, !!G?.para, Math.round(W.f * 45), Math.round(W.nv * 3), Math.round(W.vm * 3), Math.round(U.aurora.value * 8), Math.round(W.molhado * 3)].join();
  if (s !== assin && piscT <= 0 && !img.fila.length && T > espera) { assin = s; espera = T + .6; for (let i = 0; i < 3; i++)capN[i] = v[i]; img.pedeSondas([2, 1, 0]) }
  const k = i => Math.min(1.4, (.06 + v[i]) / (.06 + cap[i])), rr = U.raio.value; GU.uEnvK.value.set((.55 + .45 * k(0)) * (1 + rr * 9), k(1) * (1 + rr * 3), k(2)); if (img.fila.length) img.sonda1(moveis());
}
img.aoFim = k => cap[k] = capN[k];
let sv = 0; function sombras() {
  const m = moveis(), perto = (x0, x1, z0, z1) => m.some(x => x.position.x > x0 && x.position.x < x1 && x.position.z > z0 && x.position.z < z1), ab = Math.abs(P.porta.rotation.y - (P.portaU || 0)) > .001; P.portaU = P.porta.rotation.y; sv++; const pt = perto(-14, 14, -1, 17), lj = perto(-7, 7, -8, 1.5) || ab || saco;
  P.spots.forEach((l, i) => { if (l.intensity > .1 && ((pt && (sv & 1) === i) || !l.shadow.map || sv % 90 === i)) l.shadow.needsUpdate = true }); P.pontos.forEach((l, i) => { if (l.intensity > .1 && ((lj && (sv & 1) === i) || !l.shadow.map || sv % 90 === 9 + i)) l.shadow.needsUpdate = true });
  for (const l of [P.farol, P.lanterna]) if (l.intensity > .1 || !l.shadow.map) l.shadow.needsUpdate = true; R.shadowMap.needsUpdate = true;
}
addEventListener('beforeunload', () => grava('jogo', J));
// compila pessoa e carro durante a carga, para o primeiro cliente não travar o jogo. Ficam guardados fora da cena.
const reserva = []; function aquece() {
  const m = novo({ chapeu: 0xa32a20, aba: true }), a = pessoa(m), b = pessoa(novo({ olhos: 'preto', chapeu: null })), c = carro({ tipo: 'seda', cor: 0x2b3f55, motorista: m }); cam.position.set(0, 1.7, 16); cam.rotation.set(0, 0, 0); a.position.set(-1, 0, 12); b.position.set(1, 0, 12); c.position.set(0, 0, 9);
  img.desenha(cam, .016, { cv: false, dens: .01 }); img.corte = true; reserva.push(a, b, c); for (const x of reserva) scene.remove(x);
}
const texturas = () => new Promise(f => { const m = THREE.DefaultLoadingManager; let t = setTimeout(f, 9000); const v = () => { clearTimeout(t); setTimeout(f, 60) }; if (carregou) v(); else m.onLoad = v });
(async () => {
  try { await Promise.all(['500 20px', '700 20px', '800 20px'].map(f => document.fonts.load(f + ' "Barlow Condensed"')).concat(document.fonts.load('400 20px "Courier Prime"'), document.fonts.load('700 20px "Courier Prime"'))) } catch { }
  monta(); await objetos().catch(e => console.warn('objetos', e)); img.luzes = P.todas; img.vols = P.noAr; ajusta(); telas('main'); await texturas(); aplicaLuz(); R.shadowMap.needsUpdate = true; img.prontas([]); assin = ''; aquece(); requestAnimationFrame(quadro); setTimeout(() => { $('#load').style.opacity = 0; setTimeout(() => $('#load').remove(), 900) }, 500);
})();
// ajuda para testes: window.NS
window.NS = { img, R, scene, get G() { return G }, eu, W, J, A, K, luz, P, cam, muros, clima, lanca: s => lanca(s), comeca, troca, fechaCam, tecla, escolhe, passo, desenha, get modo() { return modo }, get fala() { return fala }, get alvo() { return alvo }, aur: U.aurora };
