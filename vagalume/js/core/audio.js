// Sons e música 100% sintetizados (Web Audio) — nenhum arquivo para baixar.
// Para criar um som novo, adicione uma função em SOUNDS.
const SOUNDS = {
  shoot(a, t, p) { a.tone('triangle', 900 + p * 200, 1400, t, 0.06, 0.05); },
  hit(a, t) { a.noise(t, 0.05, 0.08, 2400); },
  kill(a, t, p) { a.tone('sine', 520 + p * 40, 260, t, 0.09, 0.07); },
  gem(a, t, p) { a.tone('sine', 880 * Math.pow(1.059, p % 14), 0, t, 0.07, 0.06); },
  hurt(a, t) { a.tone('sawtooth', 220, 90, t, 0.18, 0.12); a.noise(t, 0.12, 0.08, 900); },
  levelup(a, t) { [523, 659, 784, 1047].forEach((f, i) => a.tone('triangle', f, 0, t + i * 0.07, 0.18, 0.11)); },
  chest(a, t) { [392, 523, 659, 784, 1047, 1319].forEach((f, i) => a.tone('sine', f, 0, t + i * 0.06, 0.3, 0.1)); },
  evolve(a, t) { [262, 392, 523, 784, 1047, 1568].forEach((f, i) => a.tone('square', f, 0, t + i * 0.08, 0.35, 0.05)); },
  boom(a, t) { a.noise(t, 0.35, 0.16, 500); a.tone('sine', 120, 40, t, 0.3, 0.14); },
  zap(a, t) { a.noise(t, 0.08, 0.07, 5000); a.tone('square', 1600, 300, t, 0.08, 0.03); },
  pulse(a, t) { a.tone('sine', 300, 600, t, 0.25, 0.08); },
  heal(a, t) { a.tone('sine', 660, 990, t, 0.2, 0.08); },
  boss(a, t) { a.tone('sawtooth', 70, 55, t, 1.4, 0.16); a.tone('sawtooth', 104, 82, t, 1.4, 0.1); },
  click(a, t) { a.tone('triangle', 700, 0, t, 0.04, 0.06); },
  buy(a, t) { a.tone('triangle', 660, 0, t, 0.08, 0.08); a.tone('triangle', 990, 0, t + 0.07, 0.12, 0.08); },
  win(a, t) { [523, 659, 784, 659, 784, 1047].forEach((f, i) => a.tone('triangle', f, 0, t + i * 0.14, 0.3, 0.12)); },
  lose(a, t) { [392, 330, 262, 196].forEach((f, i) => a.tone('triangle', f, 0, t + i * 0.2, 0.35, 0.12)); },
};

// Escalas da música (pentatônica menor); cada mapa escolhe uma
const SCALES = { calma: [0, 3, 5, 7, 10], misterio: [0, 2, 3, 7, 8], tensa: [0, 1, 5, 6, 10] };

export class Audio {
  constructor(settings) {
    this.settings = settings;
    this.ctx = null;
    this.last = {};
    this.music = null;
  }
  // O navegador só libera o som depois de um toque/tecla
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain(); this.master.connect(this.ctx.destination);
    this.sfxBus = this.ctx.createGain(); this.sfxBus.connect(this.master);
    this.musicBus = this.ctx.createGain(); this.musicBus.connect(this.master);
    const len = this.ctx.sampleRate;
    this.noiseBuf = this.ctx.createBuffer(1, len, len);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.applyVolume();
  }
  applyVolume() {
    if (!this.ctx) return;
    this.sfxBus.gain.value = this.settings.sfx;
    this.musicBus.gain.value = this.settings.music * 0.5;
  }
  tone(type, f0, f1, t, dur, vol, bus = this.sfxBus) {
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t);
    if (f1) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(bus); o.start(t); o.stop(t + dur + 0.05);
  }
  noise(t, dur, vol, freq) {
    const s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    s.buffer = this.noiseBuf; f.type = 'lowpass'; f.frequency.value = freq;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.sfxBus); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
  }
  // gap: intervalo mínimo entre repetições do mesmo som (evita barulheira com 300 inimigos)
  play(name, p = 0, gap = 0.04) {
    if (!this.ctx || this.settings.sfx <= 0 || !SOUNDS[name]) return;
    const t = this.ctx.currentTime;
    if (this.last[name] && t - this.last[name] < gap) return;
    this.last[name] = t;
    SOUNDS[name](this, t + 0.005, p);
  }

  // Música ambiente gerada na hora: acordes longos + notas soltas
  startMusic(mood = 'calma', root = 220) {
    if (!this.ctx) return;
    this.stopMusic();
    const scale = SCALES[mood] || SCALES.calma;
    const m = { step: 0, timer: null, intensity: 0 };
    const freq = deg => root * Math.pow(2, (scale[((deg % 5) + 5) % 5] + 12 * Math.floor(deg / 5)) / 12);
    const tick = () => {
      if (!this.ctx) return;
      const t = this.ctx.currentTime + 0.05;
      if (m.step % 16 === 0) {
        const base = [0, -2, 1, -1][(m.step / 16) % 4];
        [base - 5, base, base + 2].forEach(d => this.tone('sine', freq(d) / 2, 0, t, 4.2, 0.05, this.musicBus));
      }
      if (Math.random() < 0.35 + m.intensity * 0.4) {
        const d = Math.floor(Math.random() * 8);
        this.tone('triangle', freq(d), 0, t, 0.9, 0.035 + m.intensity * 0.02, this.musicBus);
      }
      if (m.intensity > 0.5 && m.step % 2 === 0) this.tone('sine', freq(-5) / 2, 0, t, 0.15, 0.06, this.musicBus);
      m.step++;
    };
    m.timer = setInterval(tick, 260);
    this.music = m;
  }
  setIntensity(v) { if (this.music) this.music.intensity = v; }
  stopMusic() { if (this.music) clearInterval(this.music.timer); this.music = null; }
}
