// Sons sintetizados (WebAudio): nada para baixar.
let ctx = null, mestre = null, musGain = null, ligado = true, musica = null;

export function iniciar() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    mestre = ctx.createGain(); mestre.gain.value = ligado ? 0.55 : 0; mestre.connect(ctx.destination);
    musGain = ctx.createGain(); musGain.gain.value = 0.22; musGain.connect(mestre);
  } catch { ctx = null; }
}
export function setLigado(v) { ligado = v; if (mestre) mestre.gain.setTargetAtTime(v ? 0.55 : 0, ctx.currentTime, 0.05); }

let ruidoBuf = null;
function ruido() {
  if (!ruidoBuf) { ruidoBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = ruidoBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const s = ctx.createBufferSource(); s.buffer = ruidoBuf; return s;
}
function env(g, t, a, d, v = 1) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
function tom(tipo, f0, f1, dur, vol = 0.3, at = 0.005, destino = mestre, quando = 0) {
  const t = ctx.currentTime + quando, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = tipo; o.frequency.setValueAtTime(f0, t); if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  env(g, t, at, dur, vol); o.connect(g); g.connect(destino); o.start(t); o.stop(t + at + dur + 0.05);
}
function chiado(dur, f, q = 1, vol = 0.3, tipo = 'bandpass', at = 0.005, f1) {
  const t = ctx.currentTime, s = ruido(), fl = ctx.createBiquadFilter(), g = ctx.createGain();
  fl.type = tipo; fl.frequency.setValueAtTime(f, t); if (f1) fl.frequency.exponentialRampToValueAtTime(f1, t + dur); fl.Q.value = q;
  env(g, t, at, dur, vol); s.connect(fl); fl.connect(g); g.connect(mestre); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.1);
}
const limite = {};
function pode(nome, ms) { const a = performance.now(); if (limite[nome] && a - limite[nome] < ms) return false; limite[nome] = a; return true; }

export const sfx = {
  flecha() { if (!ctx || !pode('fl', 60)) return; chiado(0.12, 2400, 2, 0.18, 'bandpass', 0.002, 900); tom('triangle', 520, 260, 0.06, 0.08); },
  fogo() { if (!ctx || !pode('fo', 90)) return; chiado(0.35, 600, 0.8, 0.3, 'lowpass', 0.02, 2400); tom('sawtooth', 180, 90, 0.25, 0.06); },
  gelo() { if (!ctx || !pode('ge', 90)) return; for (let i = 0; i < 3; i++) tom('sine', 1800 + i * 600, 2400 + i * 500, 0.2, 0.06, 0.002, mestre, i * 0.04); chiado(0.2, 5000, 3, 0.06); },
  canhao() { if (!ctx || !pode('ca', 120)) return; tom('sine', 140, 40, 0.4, 0.6, 0.003); chiado(0.4, 400, 0.7, 0.45, 'lowpass', 0.002, 120); },
  espada() { if (!ctx || !pode('es', 90)) return; chiado(0.16, 1800, 3, 0.2, 'bandpass', 0.01, 5000); tom('triangle', 900, 1400, 0.08, 0.06, 0.002, mestre, 0.06); },
  explosao() { if (!ctx || !pode('ex', 80)) return; tom('sine', 90, 30, 0.55, 0.55, 0.003); chiado(0.6, 900, 0.6, 0.4, 'lowpass', 0.003, 100); },
  acerto() { if (!ctx || !pode('ac', 45)) return; chiado(0.05, 1200, 1.5, 0.12); },
  morte() { if (!ctx || !pode('mo', 60)) return; tom('square', 420, 120, 0.14, 0.06); chiado(0.12, 700, 1, 0.08); },
  moeda() { if (!ctx || !pode('mm', 70)) return; tom('square', 1320, null, 0.05, 0.05); tom('square', 1760, null, 0.1, 0.05, 0.002, mestre, 0.05); },
  construir() { if (!ctx) return; tom('triangle', 300, 600, 0.12, 0.2); tom('triangle', 450, 900, 0.18, 0.2, 0.005, mestre, 0.1); chiado(0.2, 300, 0.7, 0.2, 'lowpass'); },
  melhorar() { if (!ctx) return; [523, 659, 784, 1047].forEach((f, i) => tom('triangle', f, null, 0.22, 0.16, 0.005, mestre, i * 0.07)); },
  vender() { if (!ctx) return; [784, 659, 523].forEach((f, i) => tom('triangle', f, null, 0.15, 0.14, 0.005, mestre, i * 0.06)); },
  clique() { if (!ctx) return; tom('sine', 880, 660, 0.05, 0.12); },
  erro() { if (!ctx) return; tom('square', 200, 150, 0.15, 0.08); },
  vazou() { if (!ctx || !pode('vz', 150)) return; tom('sawtooth', 220, 110, 0.35, 0.2); tom('sine', 110, 55, 0.4, 0.3); },
  trombeta() { if (!ctx) return; [[392, 0], [392, 0.18], [523, 0.36]].forEach(([f, q]) => { tom('sawtooth', f, null, q === 0.36 ? 0.7 : 0.14, 0.12, 0.02, mestre, q); tom('square', f * 2, null, q === 0.36 ? 0.7 : 0.14, 0.03, 0.02, mestre, q); }); },
  chefe() { if (!ctx) return; tom('sawtooth', 70, 50, 1.6, 0.4, 0.1); tom('sawtooth', 73, 52, 1.6, 0.3, 0.1); chiado(1.4, 200, 0.5, 0.3, 'lowpass', 0.2); },
  meteoro() { if (!ctx) return; chiado(0.9, 3000, 0.8, 0.25, 'lowpass', 0.3, 300); },
  vitoria() { if (!ctx) return; [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => { tom('triangle', f, null, 0.3, 0.2, 0.01, mestre, i * 0.13); tom('sine', f / 2, null, 0.3, 0.1, 0.01, mestre, i * 0.13); }); },
  derrota() { if (!ctx) return; [392, 370, 349, 262].forEach((f, i) => tom('sawtooth', f, null, 0.45, 0.12, 0.02, mestre, i * 0.35)); },
};

// Música ambiente: arpejos suaves em escala pentatônica, muda com o bioma
const ESCALAS = {
  floresta: [0, 2, 4, 7, 9], deserto: [0, 1, 4, 5, 7, 8, 10], pantano: [0, 3, 5, 6, 7, 10], neve: [0, 2, 4, 7, 9, 11], vulcao: [0, 1, 3, 5, 7, 8], menu: [0, 2, 4, 7, 9],
};
export function tocarMusica(bioma) {
  pararMusica();
  if (!ctx) return;
  const esc = ESCALAS[bioma] || ESCALAS.menu, base = bioma === 'vulcao' ? 98 : bioma === 'pantano' ? 110 : 130.8;
  let passo = 0, acorde = 0;
  const progr = [0, 5, 3, 4];
  const nota = (g, oit) => base * Math.pow(2, (esc[g % esc.length] + 12 * (oit + Math.floor(g / esc.length))) / 12);
  const tick = () => {
    if (!ctx) return;
    const raiz = progr[acorde % progr.length];
    if (passo % 16 === 0) { // pad
      for (const k of [0, 2, 4]) tom('sine', nota(raiz + k, 0), null, 3.6, 0.05, 0.8, musGain);
      tom('triangle', nota(raiz, -1), null, 3.4, 0.08, 0.3, musGain);
    }
    if (Math.random() < 0.72) { const g = raiz + [0, 2, 4, 5, 7][Math.floor(Math.random() * 5)]; tom('triangle', nota(g, 1), null, 0.5, 0.05, 0.01, musGain); }
    passo++; if (passo % 16 === 0) acorde++;
  };
  musica = setInterval(tick, 240);
}
export function pararMusica() { if (musica) clearInterval(musica); musica = null; }
