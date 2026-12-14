// Ponto de entrada: liga canvas, entrada, som, interface e o laço do jogo.
import { clamp, rand, TAU } from './core/util.js';
import { load, store } from './core/save.js';
import { Input } from './core/input.js';
import { Audio } from './core/audio.js';
import { UI } from './ui/ui.js';
import { Run } from './game/run.js';
import { MAPS } from './content/maps.js';
import { glow } from './game/sprites.js';

const canvas = document.getElementById('tela');
const ctx = canvas.getContext('2d');
const pauseBtn = document.getElementById('btn-pausa');

const app = {
  save: load(), canvas, ctx, w: 0, h: 0, dpr: 1, zoom: 1, run: null,
  start(charId, mapId) {
    this.save.last = { char: charId, map: mapId }; store(this.save);
    this.audio.unlock();
    this.run = new Run(this, charId, mapId);
    this.ui.hide();
    pauseBtn.classList.remove('hidden');
    const m = MAPS[mapId].music;
    this.audio.startMusic(m.mood, m.root);
  },
  pause() {
    const r = this.run;
    if (!r || r.state !== 'play') return;
    r.state = 'paused';
    this.ui.pause(r);
  },
  resume() {
    const r = this.run;
    if (!r || r.state !== 'paused') return;
    this.ui.hide();
    r.state = 'play';
    r.openNext();
  },
  toMenu() {
    this.run = null;
    this.audio.stopMusic();
    pauseBtn.classList.add('hidden');
    this.ui.menu();
  },
  applySettings() { resize(); this.run?.fx.setQuality(this.save.settings.quality); },
};
app.input = new Input(canvas);
app.audio = new Audio(app.save.settings);
app.ui = new UI(app);
window.vagalume = app; // para testes e para curiosos no console

function resize() {
  app.dpr = Math.min(window.devicePixelRatio || 1, app.save.settings.quality === 'baixa' ? 1 : 2);
  app.w = innerWidth; app.h = innerHeight;
  canvas.width = Math.round(app.w * app.dpr); canvas.height = Math.round(app.h * app.dpr);
  canvas.style.width = app.w + 'px'; canvas.style.height = app.h + 'px';
  // mesma área de visão em qualquer tela: celular vê o mesmo que o PC
  app.zoom = clamp(Math.hypot(app.w, app.h) / 1400, 0.6, 1.25);
}
addEventListener('resize', resize);
resize();

app.input.onKey = code => {
  app.audio.unlock();
  const r = app.run;
  if (code === 'Escape' || code === 'KeyP') {
    if (r && r.state === 'play') return app.pause();
    if (r && r.state === 'paused') return app.resume();
  }
  if (code === 'KeyM') { const s = app.save.settings; s.sfx = s.sfx > 0 ? 0 : 0.7; s.music = s.music > 0 ? 0 : 0.45; app.audio.applyVolume(); store(app.save); }
  app.ui.key(code);
};
pauseBtn.addEventListener('click', () => app.pause());
document.addEventListener('visibilitychange', () => { if (document.hidden) app.pause(); });
addEventListener('pointerdown', () => app.audio.unlock(), { once: true });

// Fundo do menu: vagalumes passeando no escuro
const flies = Array.from({ length: 40 }, () => ({ x: Math.random(), y: Math.random(), s: rand(0, 10), c: ['#ffe27a', '#d7ff7a', '#9ef0ff'][Math.floor(rand(0, 3))] }));
function menuBg(t) {
  const g = ctx, W = app.w, H = app.h;
  g.setTransform(app.dpr, 0, 0, app.dpr, 0, 0);
  const grd = g.createLinearGradient(0, 0, 0, H);
  grd.addColorStop(0, '#050a14'); grd.addColorStop(1, '#0f1f17');
  g.fillStyle = grd; g.fillRect(0, 0, W, H);
  g.fillStyle = '#e9f0ff'; g.globalAlpha = 0.9;
  g.beginPath(); g.arc(W * 0.8, H * 0.18, 34, 0, TAU); g.fill();
  g.fillStyle = '#050a14'; g.beginPath(); g.arc(W * 0.8 + 14, H * 0.18 - 8, 30, 0, TAU); g.fill();
  g.globalCompositeOperation = 'lighter';
  for (const f of flies) {
    const x = (f.x * W + Math.sin(t * 0.3 + f.s) * 60), y = (f.y * H + Math.cos(t * 0.23 + f.s * 2) * 40);
    const a = Math.max(0, Math.sin(t * 1.3 + f.s * 3)), s = 10 + a * 6;
    g.globalAlpha = a; g.drawImage(glow(f.c), x - s, y - s, s * 2, s * 2);
  }
  g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
  g.fillStyle = '#04080a';
  for (let i = 0; i < W; i += 6) { const h = 30 + Math.sin(i * 0.05) * 10 + Math.sin(i * 0.013) * 25; g.fillRect(i, H - h, 6, h); }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  try {
    if (app.run) { app.run.update(dt); app.run.draw(ctx, dt); }
    else menuBg(now / 1000);
  } catch (err) {
    console.error(err);
  }
  requestAnimationFrame(frame);
}
app.ui.menu();
requestAnimationFrame(frame);

if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
