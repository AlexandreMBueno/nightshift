// Todo o som é sintetizado na hora com Web Audio. Nenhum arquivo é baixado.
let C, master, fx, amb, mus, rev, noise, brown;
const vol = { geral: .8, fx: .9, amb: .8, mus: .5 };
const r = (a, b) => a + Math.random() * (b - a);
const loops = {};
let L = { x: 0, z: 0, fx: 0, fz: -1 };

export const Som = {
  get pronto() { return !!C },
  get ctx() { return C },
  liga() {
    if (C) { C.resume(); return }
    C = new (window.AudioContext || window.webkitAudioContext)();
    const comp = C.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5;
    master = G(0.8); master.connect(comp); comp.connect(C.destination);
    fx = G(1, master); amb = G(1, master); mus = G(1, master);
    noise = buf(3, () => Math.random() * 2 - 1);
    let b = 0; brown = buf(6, () => (b = (b + .02 * (Math.random() * 2 - 1)) / 1.02) * 3.5);
    rev = C.createConvolver();
    const ir = C.createBuffer(2, C.sampleRate * 2.6, C.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < d.length; i++)d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3.2) }
    rev.buffer = ir; const rg = G(.32, master); rev.connect(rg);
    this.volumes(vol); ambiente(); musica();
  },
  volumes(v) { Object.assign(vol, v); if (!C) return; master.gain.value = vol.geral; fx.gain.value = vol.fx; amb.gain.value = vol.amb; mus.gain.value = vol.mus },
  pausa(p) { if (C) p ? C.suspend() : C.resume() },
  ouvinte(x, z, dx, dz) { L = { x, z, fx: dx, fz: dz }; for (const k in loops) { const l = loops[k]; if (l.pos) poe(l) } },
  // níveis dos sons contínuos, 0 a 1
  nivel(k, v, t = .8) { const l = loops[k]; if (l && C) { l.v = v; l.g.gain.setTargetAtTime(v * l.max, C.currentTime, t) } },
  local(k, x, z) { const l = loops[k]; if (l) { l.pos = [x, z]; poe(l) } },
  freq(k, f) { const l = loops[k]; if (l && l.f) l.f.setTargetAtTime(f, C.currentTime, .15) },
  toca(n, p, v = 1) { if (C && C.state === 'running' && S[n]) return S[n](saida(p, v), v, p) },
};
function G(v, to) { const g = C.createGain(); g.gain.value = v; if (to) g.connect(to); return g }
function buf(s, f) { const b = C.createBuffer(1, C.sampleRate * s, C.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++)d[i] = f(i); return b }
function pan(p) { const dx = p[0] - L.x, dz = p[1] - L.z, d = Math.hypot(dx, dz) || .01; return { d, s: Math.max(-1, Math.min(1, (dx * -L.fz + dz * L.fx) / d)) * Math.min(1, d / 1.5) * .85 } }
function saida(p, v) {
  const g = G(v), s = C.createStereoPanner(); g.connect(s); s.connect(fx); const w = G(.35); s.connect(w); w.connect(rev);
  if (p) { const q = pan(p); s.pan.value = q.s; g.gain.value = v * Math.min(1, 3.2 / (1.4 + q.d * .42)); w.gain.value = Math.min(.9, .25 + q.d * .03) }
  return g;
}
function poe(l) { const q = pan(l.pos); l.p.pan.setTargetAtTime(q.s, C.currentTime, .05); l.dg.gain.setTargetAtTime(Math.min(1, 3 / (1 + q.d * .5)), C.currentTime, .08) }
function env(g, t, a, d, v = 1) { g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d) }
function osc(o, f, t, a, d, v, type = 'sine', f2) { const s = C.createOscillator(), g = G(0, o); s.type = type; s.frequency.setValueAtTime(f, t); if (f2) s.frequency.exponentialRampToValueAtTime(f2, t + a + d); s.connect(g); env(g, t, a, d, v); s.start(t); s.stop(t + a + d + .05); return s }
function ns(o, t, a, d, v, type, f, q = 1, f2, b = noise) { const s = C.createBufferSource(), fl = C.createBiquadFilter(), g = G(0, o); s.buffer = b; s.loop = true; fl.type = type; fl.frequency.setValueAtTime(f, t); if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + a + d); fl.Q.value = q; s.connect(fl); fl.connect(g); env(g, t, a, d, v); s.start(t, Math.random() * 2); s.stop(t + a + d + .05); return s }
const T = () => C.currentTime + .005;

const S = {
  clique(o) { ns(o, T(), .001, .04, .5, 'highpass', 2500) },
  passo(o, v, p) { const t = T(); ns(o, t, .004, .08, .55, 'lowpass', r(280, 420), 1); ns(o, t + .03, .01, .07, .13, 'bandpass', r(1500, 2600), 1) },
  sino(o) { const t = T(); for (const [f, d] of [[1975, 0], [1568, .17]]) { osc(o, f, t + d, .003, 1.1, .16); osc(o, f * 2.76, t + d, .002, .4, .05) } },
  porta(o) { const t = T(); ns(o, t, .15, .5, .12, 'bandpass', 700, 6, 420); ns(o, t + .55, .003, .16, .5, 'lowpass', 260) },
  tranca(o) { const t = T(); ns(o, t, .001, .05, .8, 'bandpass', 1900, 3); ns(o, t + .11, .001, .09, .9, 'bandpass', 800, 3) },
  telefone(o) { const t = T(); for (let k = 0; k < 2; k++)for (let i = 0; i < 12; i++) { const u = t + k * .75 + i * .042; osc(o, i % 2 ? 1180 : 1420, u, .002, .09, .14, 'triangle'); osc(o, i % 2 ? 2790 : 3300, u, .001, .05, .05) } },
  gancho(o) { const t = T(); ns(o, t, .001, .07, .7, 'bandpass', 1200, 2); ns(o, t + .09, .001, .05, .5, 'bandpass', 700, 2) },
  batida(o, v) { const t = T(), n = Math.random() < .6 ? 3 : 4; for (let i = 0; i < n; i++) { const u = t + i * r(.3, .36); ns(o, u, .002, .13, 1.2, 'lowpass', 340, 2); osc(o, 105, u, .002, .14, .8, 'sine', 62) } },
  pancada(o) { const t = T(); ns(o, t, .002, .5, 1.6, 'lowpass', 300, 1); osc(o, 70, t, .002, .6, 1.2, 'sine', 32); ns(o, t + .02, .01, .4, .2, 'highpass', 3000) },
  buzina(o) { const t = T(); for (const d of [0, .32])for (const f of [392, 494]) { const g = d ? .7 : .16; osc(o, f, t + d, .015, g, .12, 'sawtooth') } },
  caixa(o) { const t = T(); ns(o, t, .001, .06, .6, 'bandpass', 2300, 2); osc(o, 2093, t + .07, .002, .5, .15); osc(o, 2637, t + .15, .002, .8, .15); ns(o, t + .3, .02, .16, .22, 'bandpass', 900, 2) },
  erro(o) { const t = T(); osc(o, 150, t, .01, .3, .25, 'square', 90); osc(o, 157, t, .01, .35, .2, 'sawtooth', 84) },
  bip(o) { osc(o, 880, T(), .002, .07, .1, 'square') },
  canal(o) { const t = T(); ns(o, t, .002, .13, .35, 'highpass', 1500); osc(o, 9000, t, .002, .1, .02) },
  pisca(o) { const t = T(); for (let i = 0; i < 4; i++)ns(o, t + r(0, .35), .001, r(.02, .07), r(.2, .6), 'bandpass', r(2500, 5500), 3) },
  apaga(o) { const t = T(); ns(o, t, .001, .12, 1, 'bandpass', 500, 1); osc(o, 120, t, .005, 1.6, .5, 'sawtooth', 24) },
  liga(o) { const t = T(); ns(o, t, .001, .1, 1.1, 'bandpass', 900, 1); osc(o, 34, t, .5, .6, .3, 'sawtooth', 118) },
  trovao(o, v) { const t = T(); ns(o, t, .02, .3, .8, 'lowpass', 1600, .5, 200); ns(o, t + .1, .35, 4.5, 2.6, 'lowpass', 240, .4, 50, brown); ns(o, t + .9, .3, 2.6, 1.7, 'lowpass', 150, .4, 50, brown) },
  susto(o) { const t = T(); for (const f of [311, 330, 349, 740, 784, 1046, 1108]) { const s = osc(o, f * r(.98, 1.02), t, .012, 1.9, .13, 'sawtooth', f * r(1.05, 1.35)) } ns(o, t, .004, 1.2, .8, 'bandpass', 1900, .7, 500); osc(o, 58, t, .005, 1.5, 1.2, 'sine', 28) },
  tensao(o) { const t = T(); for (const f of [98, 104, 147, 208, 220]) osc(o, f, t, 1.8, 3, .07, 'sawtooth', f * 1.06); ns(o, t, 1.5, 2, .12, 'bandpass', 900, 4, 2400) },
  grave(o) { const t = T(); osc(o, 48, t, .1, 2.8, .9, 'sine', 30); ns(o, t, .3, 2.2, .7, 'lowpass', 160, 1, 60, brown) },
  coracao(o) { const t = T(); osc(o, 62, t, .008, .14, .95, 'sine', 40); osc(o, 54, t + .22, .008, .17, .7, 'sine', 36) },
  respira(o) { const t = T(); ns(o, t, .7, .7, .28, 'bandpass', 900, 1.4, 1500); ns(o, t + 1.6, .25, 1.4, .33, 'bandpass', 1300, 1.2, 480) },
  sussurro(o) { const t = T(); let u = 0; for (let i = 0; i < 11; i++) { ns(o, t + u, .03, r(.06, .17), r(.1, .32), 'bandpass', r(1100, 4200), r(2, 7)); u += r(.08, .23) } },
  estatica(o) { const t = T(); ns(o, t, .01, .7, .3, 'bandpass', 2400, .6); for (let i = 0; i < 5; i++)ns(o, t + r(0, .6), .001, .05, .5, 'highpass', 3000) },
  unhas(o) { const t = T(); for (let i = 0; i < 4; i++)ns(o, t + i * .38, .05, .28, .2, 'bandpass', r(2700, 3500), 16, r(3800, 5000)) },
  cafe(o) { const t = T(); ns(o, t, .1, .9, .16, 'bandpass', 1400, 3, 2200); ns(o, t + 1.1, .03, .25, .13, 'bandpass', 600, 4, 900) },
  limpa(o) { const t = T(); for (let i = 0; i < 2; i++)osc(o, r(700, 900), t + i * .2, .04, .13, .05, 'triangle', r(1100, 1500)), ns(o, t + i * .2, .04, .14, .12, 'bandpass', 2600, 2) },
  saco(o) { const t = T(); for (let i = 0; i < 7; i++)ns(o, t + r(0, .4), .003, .07, r(.1, .35), 'highpass', r(1600, 4000)) },
  coiote(o) { const t = T(); for (const [f, a, b] of [[520, 0, 1.6], [640, .5, 1.3]]) { const s = C.createOscillator(), g = G(0, o); s.frequency.setValueAtTime(f * .7, t + a); s.frequency.linearRampToValueAtTime(f * 1.25, t + a + .5); s.frequency.linearRampToValueAtTime(f * .85, t + a + b); s.connect(g); env(g, t + a, .3, b, .11); s.start(t + a); s.stop(t + a + b + .4) } },
  sirene(o) { const t = T(); const s = C.createOscillator(), g = G(0, o); s.type = 'triangle'; for (let i = 0; i < 6; i++) { s.frequency.linearRampToValueAtTime(620, t + i * 1.6); s.frequency.linearRampToValueAtTime(980, t + i * 1.6 + .8) } s.connect(g); env(g, t, 2, 7, .09); s.start(t); s.stop(t + 9.5) },
  // fala murmurada: serra passando por formantes de vogais
  fala(o, tom = 1, p, n = 9) { voz(o, 118, n, 1) },
  falaAguda(o) { voz(o, 205, 9, 1) },
  falaRuim(o) { voz(o, 66, 10, .8); voz(o, 71, 10, .8) },
  sol(o) { const t = T(); [261.6, 329.6, 392, 523.2, 659.2].forEach((f, i) => osc(o, f, t + i * .5, 1, 4.5, .11, 'triangle')) },
  fim(o) { const t = T(); [220, 207.6, 174.6, 110].forEach((f, i) => { osc(o, f, t + i * .8, .2, 3, .16, 'triangle'); osc(o, f / 2, t + i * .8, .2, 3, .16, 'sine') }) },
};
function voz(o, base, n, v) {
  let t = T(); const F = [[730, 1090], [530, 1840], [390, 1990], [570, 840], [440, 1020]];
  const lp = C.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2600; lp.connect(o);
  for (let i = 0; i < n; i++) {
    const d = r(.07, .15), f = F[Math.random() * 5 | 0], s = C.createOscillator(); s.type = 'sawtooth'; const b = base * r(.9, 1.14) * (1 - i / n * .1); s.frequency.setValueAtTime(b, t); s.frequency.linearRampToValueAtTime(b * r(.9, 1.1), t + d);
    for (const [q, k] of [[f[0], .5], [f[1], .24]]) { const bp = C.createBiquadFilter(), g = G(0, lp); bp.type = 'bandpass'; bp.frequency.value = q; bp.Q.value = 7; s.connect(bp); bp.connect(g); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(k * v, t + .02); g.gain.linearRampToValueAtTime(0, t + d + .03) }
    s.start(t); s.stop(t + d + .05); t += d + (Math.random() < .2 ? .13 : .025);
  }
}
function laco(k, max, dest, faz) { const g = G(0), p = C.createStereoPanner(), dg = G(1); g.connect(dg); dg.connect(p); p.connect(dest); loops[k] = { g, p, dg, max, v: 0 }; loops[k].f = faz(g) }
function nl(g, type, f, q, b = noise, lfo) { const s = C.createBufferSource(), fl = C.createBiquadFilter(); s.buffer = b; s.loop = true; fl.type = type; fl.frequency.value = f; fl.Q.value = q; s.connect(fl); fl.connect(g); s.start(0, Math.random() * 2); if (lfo) { const o = C.createOscillator(), a = G(lfo[1]); o.frequency.value = lfo[0]; o.connect(a); a.connect(fl.frequency); o.start() } return fl.frequency }
function ol(g, f, v, type = 'sine') { const s = C.createOscillator(), a = G(v, g); s.type = type; s.frequency.value = f; s.connect(a); s.start(); return s.frequency }
function ambiente() {
  laco('vento', .55, amb, g => { nl(g, 'bandpass', 380, 1.3, brown, [.07, 170]); nl(g, 'bandpass', 760, 7, noise, [.11, 260]) });
  laco('chuva', .3, amb, g => { nl(g, 'highpass', 1500, .4); nl(g, 'lowpass', 500, .4, brown) });
  laco('areia', .3, amb, g => { nl(g, 'bandpass', 2600, .8, noise, [.23, 900]) });
  laco('luz', .035, amb, g => { ol(g, 120, .7, 'sawtooth'); ol(g, 240, .35, 'square'); ol(g, 2960, .06) });
  laco('geladeira', .1, amb, g => { ol(g, 58, .8, 'triangle'); ol(g, 116.5, .3); nl(g, 'lowpass', 210, 1, brown) });
  laco('grilos', .03, amb, g => { const a = G(0, g), m = C.createOscillator(), q = G(.5); m.type = 'square'; m.frequency.value = 13; m.connect(q); q.connect(a.gain); m.start(); ol(a, 4300, .6); ol(a, 4480, .4) });
  laco('medo', .2, amb, g => { ol(g, 41, .9); ol(g, 43.6, .8); ol(g, 61.5, .3, 'triangle'); nl(g, 'bandpass', 190, 3, brown, [.05, 80]) });
  laco('motor', .3, fx, g => { const f = C.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 210; f.connect(g); const a = ol(f, 46, .7, 'sawtooth'); nl(g, 'lowpass', 170, 1, brown); return a });
  laco('bomba', .16, fx, g => { ol(g, 96, .4, 'sawtooth'); nl(g, 'bandpass', 640, 2, noise, [6, 120]) });
  laco('estatica', .16, amb, g => { nl(g, 'bandpass', 2200, .5) });
}
// música do rádio: acordes lentos, gastos, tocados por um alto-falante pequeno
function musica() {
  laco('radio', .6, mus, g => {
    const bp = C.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1050; bp.Q.value = .55; const d = C.createWaveShaper(), cv = new Float32Array(257); for (let i = 0; i < 257; i++)cv[i] = Math.tanh((i / 128 - 1) * 2.2); d.curve = cv; bp.connect(d); d.connect(g);
    const w = C.createOscillator(), wg = G(5); w.frequency.value = .45; w.connect(wg); w.start(); loops.wow = null; delete loops.wow;
    const A = [[110, 164.8, 220, 261.6], [87.3, 130.8, 174.6, 220], [130.8, 196, 246.9, 329.6], [98, 146.8, 196, 246.9]], M = [0, 659, 587, 523, 440, 494, 523, 392]; let i = 0, t = C.currentTime + .3;
    const nota = (f, u, dur, v, ty) => { const s = C.createOscillator(), e = G(0, bp); s.type = ty; s.frequency.value = f; wg.connect(s.detune); s.connect(e); env(e, u, .02, dur, v); s.start(u); s.stop(u + dur + .1) };
    setInterval(() => { if (C.state !== 'running') return; if (t < C.currentTime) t = C.currentTime + .1; while (t < C.currentTime + 1.5) { const c = A[(i >> 3) % 4], k = i % 8; nota(c[k % 4] * (k > 3 ? 2 : 1), t, 1.4, .17, 'triangle'); if (k === 0) nota(c[0], t, 3, .28, 'sine'); if (i % 32 > 7 && (k % 3 === 0) && Math.random() < .75) nota(M[(Math.random() * 7 | 0) + 1], t, 1.8, .13, 'sine'); i++; t += .42 } }, 400);
    nl(g, 'highpass', 4200, .4).value = 4200;
  });
  loops.radio.g.gain.value = 0;
}
