// INIMIGOS — criaturas da sombra.
//  hp, speed, dmg (dano por toque), r (tamanho), xp (valor da gota de luz)
//  ai: nome do comportamento em AI (abaixo) · look: desenho em game/sprites.js
//  color: cor do contorno e dos olhos que brilham no escuro
import { rand, TAU } from '../core/util.js';

export const ENEMIES = {
  mariposa:  { name: 'Mariposa Sombria', hp: 8,   speed: 72,  dmg: 6,  r: 11, xp: 1, ai: 'flutter', look: 'moth',     color: '#c58cff',
               lore: 'Atraída pela sua luz. Sozinha é fraca; em bando, cobre o céu.' },
  morcego:   { name: 'Morcego',          hp: 6,   speed: 165, dmg: 5,  r: 9,  xp: 1, ai: 'swarm',   look: 'bat',      color: '#ff6b8a',
               lore: 'Passa em revoada numa linha reta. Saia da frente!' },
  aranha:    { name: 'Aranha Tecelã',    hp: 18,  speed: 70,  dmg: 8,  r: 12, xp: 2, ai: 'dash',    look: 'spider',   color: '#ff5050',
               lore: 'Treme antes de dar o bote. Desvie para o lado quando ela parar.' },
  sapo:      { name: 'Sapo do Breu',     hp: 26,  speed: 230, dmg: 9,  r: 13, xp: 2, ai: 'hop',     look: 'frog',     color: '#7dff7a',
               lore: 'Pula em você de longe. Entre um pulo e outro, fica parado.' },
  besouro:   { name: 'Besouro Couraça',  hp: 34,  speed: 48,  dmg: 10, r: 14, xp: 3, ai: 'chase',   look: 'beetle',   color: '#5fd4ff', knockRes: 0.6,
               lore: 'Lento e duro. Quase não é empurrado.' },
  espectro:  { name: 'Fogo-Fátuo',       hp: 18,  speed: 62,  dmg: 6,  r: 12, xp: 3, ai: 'ranged',  look: 'wisp',     color: '#9dffef',
               lore: 'Fica longe e atira bolas de sombra.' },
  gosma:     { name: 'Gosma de Breu',    hp: 42,  speed: 55,  dmg: 10, r: 16, xp: 4, ai: 'chase',   look: 'slime',    color: '#ffb84d', splitInto: 'gosminha',
               lore: 'Ao morrer se divide em duas gosminhas.' },
  gosminha:  { name: 'Gosminha',         hp: 12,  speed: 78,  dmg: 6,  r: 9,  xp: 1, ai: 'chase',   look: 'slime',    color: '#ffb84d', hidden: true },
  cogumelo:  { name: 'Cogumelo Podre',   hp: 70,  speed: 26,  dmg: 13, r: 16, xp: 5, ai: 'chase',   look: 'mushroom', color: '#ff7ad9', knockRes: 0.8,
               lore: 'Quase não anda, mas aparece em círculos para te prender.' },
  // ---- chefes ----
  coruja:    { name: 'Coruja Ancestral', hp: 1400, speed: 82, dmg: 18, r: 40, xp: 80, ai: 'owl',    look: 'owl',      color: '#ffd84d', boss: true, knockRes: 0.95,
               lore: 'Guardiã da meia-noite. Mira, investe e chama mariposas.' },
  sombra:    { name: 'A Grande Sombra',  hp: 5200, speed: 58, dmg: 25, r: 56, xp: 150, ai: 'shadow', look: 'shadow',   color: '#ff3b5c', boss: true, knockRes: 1,
               lore: 'O coração da noite. Atira anéis de sombra e fica furiosa ferida.' },
  sapoRei:   { name: 'Sapo-Rei do Lodo', hp: 3200, speed: 330, dmg: 22, r: 44, xp: 110, ai: 'frogKing', look: 'frog',    color: '#b4ff4d', boss: true, knockRes: 1,
               lore: 'Rei do pântano. Cada pulo levanta uma onda de lodo.' },
};

const toPlayer = (run, e) => {
  const dx = run.player.x - e.x, dy = run.player.y - e.y, d = Math.hypot(dx, dy) || 1;
  return [dx / d, dy / d, d];
};

// COMPORTAMENTOS — cada um define a velocidade desejada (e.vx, e.vy) do inimigo.
export const AI = {
  chase(run, e) { const [x, y] = toPlayer(run, e); e.vx = x * e.speed; e.vy = y * e.speed; },

  flutter(run, e) {
    const [x, y] = toPlayer(run, e), w = Math.sin(run.time * 4 + e.seed * 10) * 0.7;
    e.vx = (x - y * w) * e.speed; e.vy = (y + x * w) * e.speed;
  },

  swarm(run, e) {
    e.vx = e.dirX * e.speed; e.vy = e.dirY * e.speed;
    if (Math.hypot(run.player.x - e.x, run.player.y - e.y) > 1500) { e.dead = true; e.silent = true; }
  },

  dash(run, e, dt) {
    e.timer -= dt;
    if (e.state === 'dash') { if (e.timer <= 0) { e.state = 'walk'; e.timer = rand(2, 3.5); } return; }
    if (e.state === 'wind') {
      e.vx = 0; e.vy = 0; e.shiver = 1;
      if (e.timer <= 0) { const [x, y] = toPlayer(run, e); e.state = 'dash'; e.timer = 0.45; e.vx = x * e.speed * 4; e.vy = y * e.speed * 4; e.shiver = 0; }
      return;
    }
    AI.chase(run, e);
    if (e.timer <= 0 && toPlayer(run, e)[2] < 320) { e.state = 'wind'; e.timer = 0.45; }
  },

  hop(run, e, dt) {
    e.timer -= dt;
    if (e.state === 'jump') {
      e.hop = Math.sin((1 - e.timer / 0.5) * Math.PI);
      if (e.timer <= 0) { e.state = 'walk'; e.timer = rand(0.5, 0.9); e.hop = 0; }
      return;
    }
    e.vx = 0; e.vy = 0;
    if (e.timer <= 0) {
      const [x, y] = toPlayer(run, e);
      e.state = 'jump'; e.timer = 0.5; e.vx = x * e.speed; e.vy = y * e.speed;
    }
  },

  ranged(run, e, dt) {
    const [x, y, d] = toPlayer(run, e);
    const k = d > 260 ? 1 : d < 170 ? -1 : 0;
    const side = Math.sin(e.seed * 7) > 0 ? 1 : -1;
    e.vx = (x * k - y * side * 0.5) * e.speed; e.vy = (y * k + x * side * 0.5) * e.speed;
    e.timer -= dt;
    if (e.timer <= 0 && d < 420) { e.timer = rand(2.2, 3.2); run.enemyShot(e.x, e.y, Math.atan2(y, x), 170, e.dmg + 2, e.def.color); }
  },

  owl(run, e, dt) {
    e.timer -= dt; e.t2 -= dt;
    if (e.state === 'dash') { if (e.timer <= 0) { e.state = 'walk'; e.timer = 3.2; } }
    else if (e.state === 'wind') {
      e.vx *= 0.9; e.vy *= 0.9;
      if (e.timer <= 0) { e.state = 'dash'; e.timer = 0.75; e.vx = e.aimX * e.speed * 4.2; e.vy = e.aimY * e.speed * 4.2; run.sfx('boss'); }
    } else {
      AI.chase(run, e);
      if (e.timer <= 0) { const [x, y] = toPlayer(run, e); e.state = 'wind'; e.timer = 0.8; e.aimX = x; e.aimY = y; }
    }
    if (e.t2 <= 0) {
      e.t2 = 8;
      for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; run.spawnEnemy('mariposa', e.x + Math.cos(a) * 70, e.y + Math.sin(a) * 70); }
    }
  },

  shadow(run, e, dt) {
    AI.chase(run, e);
    const rage = e.hp < e.maxHp * 0.5;
    if (rage) { e.vx *= 1.35; e.vy *= 1.35; }
    e.timer -= dt; e.t2 -= dt;
    if (e.timer <= 0) {
      e.timer = rage ? 2.3 : 3.8;
      e.spin = (e.spin || 0) + 0.2;
      const n = rage ? 20 : 14;
      for (let i = 0; i < n; i++) run.enemyShot(e.x, e.y, e.spin + (i / n) * TAU, 150, 14, e.def.color);
      run.sfx('boom');
    }
    if (e.t2 <= 0) {
      e.t2 = 9;
      for (let i = 0; i < 4; i++) run.spawnEnemy(i % 2 ? 'espectro' : 'gosma', e.x + rand(-90, 90), e.y + rand(-90, 90));
    }
  },

  frogKing(run, e, dt) {
    e.timer -= dt;
    if (e.state === 'jump') {
      e.hop = Math.sin((1 - e.timer / 0.7) * Math.PI);
      if (e.timer <= 0) {
        e.state = 'walk'; e.timer = 1.1; e.hop = 0; e.vx = 0; e.vy = 0;
        for (let i = 0; i < 12; i++) run.enemyShot(e.x, e.y, (i / 12) * TAU, 140, 12, e.def.color);
        run.shake(6); run.sfx('boom');
        if (Math.random() < 0.4) for (let i = 0; i < 3; i++) run.spawnEnemy('sapo', e.x + rand(-80, 80), e.y + rand(-80, 80));
      }
      return;
    }
    e.vx = 0; e.vy = 0;
    if (e.timer <= 0) { const [x, y] = toPlayer(run, e); e.state = 'jump'; e.timer = 0.7; e.vx = x * e.speed; e.vy = y * e.speed; }
  },
};
