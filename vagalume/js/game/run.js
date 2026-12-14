// PARTIDA — uma noite inteira: jogador, inimigos, armas, coleta, level up e desenho.
import { BASE_STATS, RUN_DURATION, MAX_ENEMIES, MAX_WEAPONS, MAX_PASSIVES, MAX_GEMS, xpNeed } from '../config.js';
import { TAU, rand, clamp, weighted, shuffle, fmtTime, dist2 } from '../core/util.js';
import { Grid } from '../core/spatial.js';
import { store } from '../core/save.js';
import { WEAPONS } from '../content/weapons.js';
import { PASSIVES } from '../content/passives.js';
import { ENEMIES, AI } from '../content/enemies.js';
import { CHARACTERS } from '../content/characters.js';
import { MAPS } from '../content/maps.js';
import { META } from '../content/meta.js';
import { ACHIEVEMENTS } from '../content/achievements.js';
import { FX } from './fx.js';
import { World } from './world.js';
import { enemyFrame, EYES, LIGHT, glow, drawFirefly } from './sprites.js';

// cor da gota de luz conforme o valor
const gemColor = v => (v < 2 ? '#ffe27a' : v < 6 ? '#8dff8a' : v < 21 ? '#7fe3ff' : v < 81 ? '#e08bff' : '#ff7a9c');
let nextId = 1;

export const maxLevel = def => def.levels.length + 1;

export class Run {
  constructor(app, charId, mapId) {
    this.app = app; this.save = app.save; this.audio = app.audio;
    this.charId = charId; this.mapId = mapId;
    this.char = CHARACTERS[charId]; this.map = MAPS[mapId];
    this.world = new World(this.map);
    this.fx = new FX(); this.fx.setQuality(this.save.settings.quality);
    this.grid = new Grid(80);

    this.time = 0; this.kills = 0; this.polen = 0;
    this.level = 1; this.xp = 0; this.xpNext = xpNeed(1);
    this.enemies = []; this.projs = []; this.shots = []; this.pickups = []; this.timers = [];
    this.weapons = []; this.passives = []; this.dmgBy = {}; this.evolvedFrom = new Set();
    this.player = { x: 0, y: 0, fx: 1, fy: 0, r: 10, hp: 1, iframes: 0, hurtT: 0, face: 1 };
    this.cam = { x: 0, y: 0 }; this.shakeAmt = 0;
    this.waveIdx = 0; this.spawnAcc = 0; this.eventIdx = 0; this.bossIdx = 0; this.nextElite = 80;
    this.bossKilled = {}; this.evolutions = 0; this.noHit = 0; this.bestNoHit = 0;
    this.queue = []; this.state = 'play'; this.over = false; this.won = false; this.dawn = false;
    this.newAch = []; this.banner = null; this.activeBoss = null; this.achTimer = 1; this.gemCombo = 0; this.gemComboT = 0;

    this.recalc();
    this.player.hp = this.stats.maxHp;
    this.rerolls = this.stats.reroll;
    this.revives = this.stats.revive;
    this.addWeapon(this.char.weapon);

    this.lightCv = document.createElement('canvas');
    this.lightG = this.lightCv.getContext('2d');
    this.say(this.map.name, 'Sobreviva até o amanhecer');
  }

  // ---------- atributos ----------
  recalc() {
    const s = { ...BASE_STATS };
    for (const k in this.char.mods) s[k] += this.char.mods[k];
    for (const m of META) s[m.stat] += m.per * (this.save.meta[m.id] || 0);
    for (const p of this.passives) s[p.def.stat] += p.def.per * p.level;
    s.cd = Math.max(0.35, s.cd);
    s.maxHp = Math.max(10, Math.round(s.maxHp));
    const old = this.stats?.maxHp;
    this.stats = s;
    if (old && s.maxHp > old) this.player.hp += s.maxHp - old;
    this.player.hp = Math.min(this.player.hp, s.maxHp);
    for (const w of this.weapons) w.s = null;
  }

  weaponStats(w) {
    if (w.s) return w.s;
    const st = this.stats, s = { ...w.def.base };
    for (let i = 0; i < w.level - 1; i++) {
      const l = w.def.levels[i];
      for (const k in l) if (k !== 't') s[k] = (s[k] || 0) + l[k];
    }
    s.dmg *= st.might;
    s.cd = Math.max(0.08, s.cd * st.cd);
    if (s.count !== undefined) s.count += st.amount;
    s.area = (s.area || 1) * st.area;
    if (s.dur) s.dur *= st.duration;
    if (s.speed) s.speed *= st.projSpeed;
    return (w.s = s);
  }

  addWeapon(id) {
    const w = { id, def: WEAPONS[id], level: 1, cd: 0.4, data: {}, s: null };
    this.weapons.push(w);
    return w;
  }
  addPassive(id) { this.passives.push({ id, def: PASSIVES[id], level: 1 }); this.recalc(); }

  // ---------- ajudantes usados pelas armas e inimigos ----------
  sfx(name, p) { this.audio.play(name, p); }
  shake(v) { if (this.save.settings.shake) this.shakeAmt = Math.max(this.shakeAmt, v); }
  later(t, fn) { this.timers.push({ t, fn }); }
  say(text, sub = '', color = '#ffe27a') { this.banner = { text, sub, color, life: 3 }; }

  nearest(x, y, n, maxR) {
    const out = [], r2 = maxR * maxR;
    for (const e of this.enemies) {
      if (e.dead) continue;
      const d = dist2(x, y, e.x, e.y);
      if (d < r2) out.push([d, e]);
    }
    out.sort((a, b) => a[0] - b[0]);
    return out.slice(0, n).map(o => o[1]);
  }
  randomEnemy(x, y, r) {
    const list = [];
    this.grid.each(x, y, r, e => { if (!e.dead && dist2(x, y, e.x, e.y) < r * r) list.push(e); });
    return list.length ? list[Math.floor(Math.random() * list.length)] : null;
  }
  addProj(o) {
    o.hits = new Map(); o.age = 0; o.vx = o.vx || 0; o.vy = o.vy || 0; o.healed = 0;
    this.projs.push(o);
    return o;
  }
  enemyShot(x, y, a, speed, dmg, color) {
    this.shots.push({ x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, r: 7, dmg, color, life: 5 });
  }
  hitArea(x, y, r, dmg, knock, w) {
    this.grid.each(x, y, r + 60, e => {
      if (e.dead) return;
      const dx = e.x - x, dy = e.y - y, d = Math.hypot(dx, dy) || 1;
      if (d < r + e.r) this.damage(e, dmg, dx / d * knock, dy / d * knock, w);
    });
  }

  // ---------- inimigos ----------
  spawnEnemy(id, x, y, opts = {}) {
    const def = ENEMIES[id];
    if (!def || (!def.boss && this.enemies.length >= MAX_ENEMIES * 1.25)) return null;
    const elite = !!opts.elite, k = 1 + this.time / 60 * 0.09;
    let hp = def.hp * this.map.hpMul * (def.boss ? 1 + this.level * 0.03 : k) * (elite ? 12 : 1);
    const e = {
      id: nextId++, key: id, def, x, y, vx: 0, vy: 0, kx: 0, ky: 0, hp, maxHp: hp,
      r: def.r * (elite ? 1.5 : 1), speed: def.speed * this.map.speedMul * (elite ? 1.1 : rand(0.9, 1.1)),
      dmg: def.dmg * (1 + this.time / RUN_DURATION * 0.6) * (elite ? 1.5 : 1), xp: def.xp * (1 + this.time / 360) * (elite ? 12 : 1),
      elite, boss: !!def.boss, seed: Math.random(), state: 'walk', timer: rand(1, 3), t2: 5, flash: 0,
      anim: Math.random(), hop: 0, dirX: 0, dirY: 0, dead: false, shiver: 0,
    };
    if (def.ai === 'swarm') {
      const dx = this.player.x - x, dy = this.player.y - y, d = Math.hypot(dx, dy) || 1;
      e.dirX = opts.dirX ?? dx / d; e.dirY = opts.dirY ?? dy / d;
    }
    this.enemies.push(e);
    return e;
  }

  viewRadius() { return Math.hypot(this.app.w, this.app.h) / 2 / this.app.zoom; }
  offscreen(ahead = false) {
    const p = this.player;
    let a = rand(0, TAU);
    if (ahead && (p.fx || p.fy)) a = Math.atan2(p.fy, p.fx) + rand(-0.9, 0.9);
    const r = this.viewRadius() + rand(40, 120);
    return [p.x + Math.cos(a) * r, p.y + Math.sin(a) * r];
  }

  spawner(dt) {
    if (this.dawn) return;
    const m = this.map, t = this.time;
    while (this.waveIdx + 1 < m.waves.length && m.waves[this.waveIdx + 1].t <= t) this.waveIdx++;
    const wave = m.waves[this.waveIdx];
    this.spawnAcc += wave.rate * dt;
    while (this.spawnAcc >= 1) {
      this.spawnAcc--;
      if (this.enemies.length < MAX_ENEMIES) this.spawnEnemy(weighted(wave.pool), ...this.offscreen());
    }
    while (this.eventIdx < m.events.length && m.events[this.eventIdx].t <= t) this.event(m.events[this.eventIdx++]);
    while (this.bossIdx < m.bosses.length && m.bosses[this.bossIdx].t <= t) {
      const b = m.bosses[this.bossIdx++];
      const e = this.spawnEnemy(b.id, ...this.offscreen());
      this.activeBoss = e;
      this.say(e.def.name, 'apareceu!', e.def.color);
      this.sfx('boss'); this.shake(8);
    }
    if (t >= this.nextElite) {
      this.nextElite += 70;
      this.spawnEnemy(weighted(wave.pool), ...this.offscreen(), { elite: true });
    }
  }

  event(ev) {
    const p = this.player, R = this.viewRadius();
    if (ev.type === 'revoada') {
      const a = rand(0, TAU), dx = Math.cos(a), dy = Math.sin(a);
      for (let i = 0; i < ev.count; i++) {
        const off = (i - ev.count / 2) * 26 + rand(-8, 8), back = R + 80 + rand(0, 120);
        this.spawnEnemy(ev.enemy, p.x - dx * back - dy * off, p.y - dy * back + dx * off, { dirX: dx, dirY: dy });
      }
      this.say('Revoada!', 'saia da frente', '#ff6b8a');
    } else if (ev.type === 'cerco') {
      const r = Math.min(R, 420);
      for (let i = 0; i < ev.count; i++) {
        const a = (i / ev.count) * TAU;
        this.spawnEnemy(ev.enemy, p.x + Math.cos(a) * r, p.y + Math.sin(a) * r);
      }
      this.say('Cercado!', 'abra caminho', '#ff9bd2');
    }
  }

  damage(e, dmg, kx, ky, w) {
    if (e.dead) return;
    e.hp -= dmg; e.flash = 0.08;
    const kr = 1 - (e.def.knockRes || 0);
    e.kx += kx * kr; e.ky += ky * kr;
    if (w) this.dmgBy[w.id] = (this.dmgBy[w.id] || 0) + dmg;
    if (this.save.settings.dmgNumbers && this.fx.texts.length < 60) this.fx.text(e.x, e.y - e.r, Math.round(dmg), '#fff');
    this.sfx('hit', 0, 0.05);
    if (e.hp <= 0) this.kill(e);
  }

  kill(e) {
    e.dead = true;
    this.kills++;
    const def = e.def;
    this.fx.burst(e.x, e.y, e.boss ? 60 : e.elite ? 24 : 7, def.color, e.boss ? 300 : 130, e.boss ? 5 : 3, 0.6);
    this.sfx('kill', Math.random() * 4, 0.05);
    this.dropGem(e.x, e.y, e.xp * this.map.xpMul);
    const luck = this.stats.luck;
    if (Math.random() < 0.012 * luck) this.pickups.push({ type: 'polen', x: e.x + 8, y: e.y, value: 1 });
    if (Math.random() < 0.004 * luck) this.pickups.push({ type: 'heal', x: e.x - 8, y: e.y, value: 30 });
    if (Math.random() < 0.0012 * luck) this.pickups.push({ type: 'magnet', x: e.x, y: e.y + 8 });
    if (def.splitInto) for (let i = 0; i < 2; i++) this.spawnEnemy(def.splitInto, e.x + rand(-10, 10), e.y + rand(-10, 10));
    if (e.elite || e.boss) this.pickups.push({ type: 'chest', x: e.x, y: e.y });
    if (e.boss) {
      this.bossKilled[e.key] = true;
      this.save.stats.bossKills++;
      for (let i = 0; i < 12; i++) this.pickups.push({ type: 'polen', x: e.x + rand(-40, 40), y: e.y + rand(-40, 40), value: 2 });
      this.shake(12); this.sfx('boom');
      this.say(def.name, 'derrotada!', '#b8ffb0');
      if (this.activeBoss === e) this.activeBoss = this.enemies.find(o => o.boss && !o.dead) || null;
    }
  }

  dropGem(x, y, v) {
    let gems = 0;
    for (const p of this.pickups) if (p.type === 'xp') gems++;
    if (gems > MAX_GEMS) {
      // funde com uma gota distante para não pesar
      const far = this.pickups.find(p => p.type === 'xp' && !p.mag && dist2(p.x, p.y, this.player.x, this.player.y) > 250000);
      if (far) { far.value += v; return; }
    }
    this.pickups.push({ type: 'xp', x, y, value: v });
  }

  // ---------- jogador ----------
  hurt(dmg) {
    const p = this.player;
    if (p.iframes > 0 || this.over || this.dawn) return;
    dmg = Math.max(1, dmg - this.stats.armor);
    p.hp -= dmg; p.iframes = 0.45; p.hurtT = 0.25; this.noHit = 0;
    this.shake(5); this.sfx('hurt', 0, 0.15);
    this.fx.text(p.x, p.y - 18, '-' + Math.round(dmg), '#ff6b6b');
    if (p.hp <= 0) {
      if (this.revives > 0) {
        this.revives--;
        p.hp = this.stats.maxHp * 0.6; p.iframes = 2.5;
        this.hitArea(p.x, p.y, 320, 500, 500, null);
        this.fx.burst(p.x, p.y, 80, this.char.color, 400, 5, 1);
        this.say('Renasceu!', 'a luz não se apaga', this.char.color);
        this.sfx('evolve');
      } else this.finish(false);
    }
  }

  gainXp(v) {
    this.xp += v * this.stats.xpMul;
    while (this.xp >= this.xpNext) {
      this.xp -= this.xpNext; this.level++; this.xpNext = xpNeed(this.level);
      this.queue.push('level');
    }
    this.openNext();
  }

  collect(pk) {
    const p = this.player;
    switch (pk.type) {
      case 'xp':
        this.gainXp(pk.value);
        this.gemCombo = this.gemComboT > 0 ? this.gemCombo + 1 : 0; this.gemComboT = 0.4;
        this.sfx('gem', this.gemCombo, 0.03); break;
      case 'heal': p.hp = Math.min(this.stats.maxHp, p.hp + pk.value); this.fx.text(p.x, p.y - 20, '+' + pk.value, '#8dff8a'); this.sfx('heal'); break;
      case 'polen': this.polen += pk.value; this.fx.text(p.x, p.y - 20, '+' + pk.value + ' 🌼', '#ffe27a'); this.sfx('buy', 0, 0.08); break;
      case 'magnet': for (const o of this.pickups) if (o.type === 'xp') o.mag = true; this.sfx('levelup'); break;
      case 'chest': this.queue.push('chest'); this.sfx('chest'); this.openNext(); break;
    }
  }

  // ---------- level up e baús ----------
  openNext() {
    if (this.state !== 'play' || this.over || !this.queue.length) return;
    const kind = this.queue.shift();
    this.state = 'menu';
    if (kind === 'level') { this.sfx('levelup'); this.app.ui.levelUp(this, this.makeChoices()); }
    else this.app.ui.chest(this, this.openChest());
  }
  resume() { this.state = 'play'; this.openNext(); }

  hasOwnedLine(id) { return this.weapons.some(w => w.id === id) || this.evolvedFrom.has(id); }

  options() {
    const out = [];
    for (const w of this.weapons) if (w.level < maxLevel(w.def))
      out.push({ kind: 'weapon', id: w.id, def: w.def, level: w.level + 1, text: w.def.levels[w.level - 1].t, weight: 1.3 });
    if (this.weapons.length < MAX_WEAPONS)
      for (const id in WEAPONS) if (!WEAPONS[id].evolved && !this.hasOwnedLine(id))
        out.push({ kind: 'weapon', id, def: WEAPONS[id], level: 1, text: WEAPONS[id].desc, isNew: true, weight: 1 });
    for (const p of this.passives) if (p.level < p.def.max)
      out.push({ kind: 'passive', id: p.id, def: p.def, level: p.level + 1, text: p.def.desc, weight: 1.1 });
    if (this.passives.length < MAX_PASSIVES)
      for (const id in PASSIVES) if (!this.passives.some(p => p.id === id))
        out.push({ kind: 'passive', id, def: PASSIVES[id], level: 1, text: PASSIVES[id].desc, isNew: true, weight: 0.9 });
    return out;
  }

  makeChoices() {
    const n = 3 + (Math.random() < this.stats.luck - 1 ? 1 : 0);
    const pool = this.options(), picked = [];
    while (picked.length < n && pool.length) {
      const total = pool.reduce((a, o) => a + o.weight, 0);
      let r = Math.random() * total, i = 0;
      for (; i < pool.length - 1; i++) { r -= pool[i].weight; if (r <= 0) break; }
      picked.push(pool.splice(i, 1)[0]);
    }
    if (!picked.length) {
      picked.push({ kind: 'heal', def: { name: 'Néctar', icon: '🍯' }, text: 'Recupera 40% da vida' });
      picked.push({ kind: 'polen', def: { name: 'Punhado de Pólen', icon: '🌼' }, text: '+20 de pólen' });
    }
    return picked;
  }

  apply(o) {
    if (o.kind === 'weapon') {
      const w = this.weapons.find(w => w.id === o.id);
      if (w) { w.level++; w.s = null; } else this.addWeapon(o.id);
    } else if (o.kind === 'passive') {
      const p = this.passives.find(p => p.id === o.id);
      if (p) { p.level++; this.recalc(); } else this.addPassive(o.id);
    } else if (o.kind === 'heal') this.player.hp = Math.min(this.stats.maxHp, this.player.hp + this.stats.maxHp * 0.4);
    else if (o.kind === 'polen') this.polen += 20;
  }

  choose(o) { this.apply(o); this.resume(); }

  reroll() {
    if (this.rerolls <= 0) return null;
    this.rerolls--;
    return this.makeChoices();
  }

  canEvolve(w) {
    const ev = w.def.evolve;
    return ev && w.level >= maxLevel(w.def) && this.passives.some(p => p.id === ev.needs);
  }

  openChest() {
    const w = this.weapons.find(w => this.canEvolve(w));
    const bonus = Math.round(rand(8, 20) * this.stats.greed);
    this.polen += bonus;
    if (w) {
      const into = w.def.evolve.into, i = this.weapons.indexOf(w);
      this.evolvedFrom.add(w.id);
      this.weapons[i] = { id: into, def: WEAPONS[into], level: 1, cd: 0.2, data: {}, s: null };
      this.evolutions++; this.save.stats.evolutions++;
      this.sfx('evolve'); this.shake(6);
      this.fx.burst(this.player.x, this.player.y, 60, WEAPONS[into].color, 300, 4, 1);
      return { evolved: { from: w.def, to: WEAPONS[into] }, gifts: [], polen: bonus };
    }
    const r = Math.random(), L = this.stats.luck;
    const n = r < 0.06 * L ? 5 : r < 0.3 * L ? 3 : 1;
    const gifts = [];
    for (let i = 0; i < n; i++) {
      const pool = this.options();
      if (!pool.length) break;
      const o = pool[Math.floor(Math.random() * pool.length)];
      this.apply(o); gifts.push(o);
    }
    return { gifts, polen: bonus };
  }

  // ---------- fim ----------
  checkAchievements() {
    for (const id in ACHIEVEMENTS) {
      if (this.save.achievements[id]) continue;
      if (ACHIEVEMENTS[id].check(this, this.save)) {
        this.save.achievements[id] = Date.now();
        this.newAch.push(id);
        if (!this.over) this.say('Conquista: ' + ACHIEVEMENTS[id].name, ACHIEVEMENTS[id].desc, '#9ef0ff');
      }
    }
  }

  finish(won) {
    if (this.over) return;
    this.over = true; this.won = won; this.state = 'over';
    const bonus = Math.floor(this.time / 20) + Math.floor(this.kills / 40) + (won ? 150 : 0);
    const gained = Math.round((this.polen + bonus) * this.stats.greed * this.map.polenMul);
    const s = this.save, st = s.stats;
    s.polen += gained; s.polenTotal += gained;
    st.runs++; st.kills += this.kills; st.playTime += this.time;
    if (won) st.wins++;
    st.bestTime[this.mapId] = Math.max(st.bestTime[this.mapId] || 0, Math.floor(this.time));
    st.bestLevel = Math.max(st.bestLevel, this.level);
    this.checkAchievements();
    store(s);
    this.audio.stopMusic();
    this.sfx(won ? 'win' : 'lose');
    this.app.ui.gameOver(this, { gained, bonus });
  }

  // ---------- atualização ----------
  update(dt) {
    if (this.state !== 'play') return;
    this.time += dt;
    const p = this.player, st = this.stats;

    for (let i = this.timers.length - 1; i >= 0; i--) {
      const t = this.timers[i]; t.t -= dt;
      if (t.t <= 0) { this.timers.splice(i, 1); t.fn(); if (this.state !== 'play') return; }
    }

    // movimento
    const m = this.app.input.move(), len = Math.hypot(m.x, m.y);
    p.x += m.x * st.speed * dt; p.y += m.y * st.speed * dt;
    if (len > 0.1) { p.fx = m.x / len; p.fy = m.y / len; if (Math.abs(m.x) > 0.1) p.face = Math.sign(m.x); }
    p.hp = Math.min(st.maxHp, p.hp + st.regen * dt);
    p.iframes -= dt; p.hurtT -= dt;
    this.noHit += dt; this.bestNoHit = Math.max(this.bestNoHit, this.noHit);
    this.gemComboT -= dt;
    const k = 1 - Math.exp(-dt * 10);
    this.cam.x += (p.x - this.cam.x) * k; this.cam.y += (p.y - this.cam.y) * k;
    this.shakeAmt *= Math.pow(0.002, dt);

    this.spawner(dt);
    this.updateEnemies(dt);
    if (this.state !== 'play') return;

    for (const w of this.weapons) {
      const s = this.weaponStats(w);
      w.def.update?.(this, w, s, dt);
      w.cd -= dt;
      if (w.cd <= 0 && !this.dawn) { w.cd = s.cd; w.def.fire(this, w, s); }
    }
    this.updateProjs(dt);
    this.updateShots(dt);
    this.updatePickups(dt);
    this.fx.update(dt);
    if (this.banner && (this.banner.life -= dt) <= 0) this.banner = null;

    this.achTimer -= dt;
    if (this.achTimer <= 0) { this.achTimer = 1; this.checkAchievements(); }
    this.audio.setIntensity(clamp(this.enemies.length / 250 + (this.activeBoss ? 0.5 : 0), 0, 1));

    if (!this.dawn && this.time >= RUN_DURATION) {
      this.dawn = true;
      this.say('Amanheceu!', 'a noite acabou', '#ffe9a8');
      for (const e of this.enemies) { e.dead = true; this.fx.burst(e.x, e.y, 4, e.def.color, 80, 3, 0.8); }
      this.enemies.length = 0; this.shots.length = 0;
      this.later(3, () => this.finish(true));
    }
  }

  updateEnemies(dt) {
    const p = this.player, grid = this.grid, far = this.viewRadius() + 450;
    grid.clear();
    for (const e of this.enemies) grid.insert(e);
    const kd = Math.pow(0.0003, dt);
    for (const e of this.enemies) {
      if (e.dead) continue;
      (AI[e.def.ai] || AI.chase)(this, e, dt);
      // empurra vizinhos para não se empilharem
      let sx = 0, sy = 0, n = 0;
      grid.each(e.x, e.y, e.r * 2, o => {
        if (o === e || o.dead) return;
        const dx = e.x - o.x, dy = e.y - o.y, d2 = dx * dx + dy * dy, min = (e.r + o.r) * 0.85;
        if (d2 < min * min && d2 > 0.01) {
          const d = Math.sqrt(d2), f = (min - d) / min;
          const w = e.boss ? 0.1 : o.boss ? 3 : 1;
          sx += dx / d * f * w; sy += dy / d * f * w;
        }
        if (++n > 8) return false;
      });
      e.x += (e.vx + e.kx + sx * 90) * dt;
      e.y += (e.vy + e.ky + sy * 90) * dt;
      e.kx *= kd; e.ky *= kd;
      e.flash -= dt;
      e.anim += dt * (e.def.look === 'moth' || e.def.look === 'bat' ? 3.2 : 1.4);
      const dx = p.x - e.x, dy = p.y - e.y, d2 = dx * dx + dy * dy, rr = e.r * 0.8 + p.r;
      if (d2 < rr * rr && e.hop < 0.5) this.hurt(e.dmg);
      if (this.state !== 'play') return;
      if (!e.boss && e.def.ai !== 'swarm' && d2 > far * far) {
        const [x, y] = this.offscreen(true); e.x = x; e.y = y;
      }
    }
    let j = 0;
    for (const e of this.enemies) if (!e.dead) this.enemies[j++] = e;
    this.enemies.length = j;
  }

  updateProjs(dt) {
    const pl = this.player;
    for (const p of this.projs) {
      p.life -= dt; p.age += dt;
      if (p.life <= 0) continue;
      if (p.orbit) {
        const a = p.orbit.ang + this.time * p.orbit.spd;
        p.x = pl.x + Math.cos(a) * p.orbit.rad; p.y = pl.y + Math.sin(a) * p.orbit.rad;
      } else if (p.ring) {
        p.r = p.ring.r1 * Math.min(1, p.age / p.ring.dur);
      } else if (!p.zone) {
        if (p.homing) {
          if (!p.target || p.target.dead) p.target = this.nearest(p.x, p.y, 1, 260)[0];
          if (p.target) {
            const want = Math.atan2(p.target.y - p.y, p.target.x - p.x), cur = Math.atan2(p.vy, p.vx);
            let d = want - cur; d = Math.atan2(Math.sin(d), Math.cos(d));
            const turn = clamp(d, -p.homing * dt, p.homing * dt), sp = Math.hypot(p.vx, p.vy);
            p.vx = Math.cos(cur + turn) * sp; p.vy = Math.sin(cur + turn) * sp;
          }
        }
        p.x += p.vx * dt; p.y += p.vy * dt;
      }
      const reach = p.r + 60;
      this.grid.each(p.x, p.y, reach, e => {
        if (e.dead || p.life <= 0) return;
        const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy);
        if (d > p.r + e.r) return;
        const last = p.hits.get(e.id);
        if (last !== undefined && (!p.tick || this.time < last)) return;
        p.hits.set(e.id, this.time + (p.tick || 0));
        let kx = 0, ky = 0;
        if (p.knock) {
          let ox = p.x - p.vx, oy = p.y - p.vy;               // de onde veio o golpe
          if (p.orbit) { ox = pl.x; oy = pl.y; } else if (p.ring || p.zone) { ox = p.x; oy = p.y; }
          const ddx = e.x - ox, ddy = e.y - oy, dd = Math.hypot(ddx, ddy) || 1;
          kx = ddx / dd * p.knock; ky = ddy / dd * p.knock;
        }
        this.damage(e, p.dmg, kx, ky, p.w);
        if (p.heal && p.healed < 10) { p.healed++; pl.hp = Math.min(this.stats.maxHp, pl.hp + p.heal); }
        if (p.pierce !== Infinity && --p.pierce < 0) { p.life = 0; return false; }
      });
    }
    let j = 0;
    for (const p of this.projs) if (p.life > 0) this.projs[j++] = p;
    this.projs.length = j;
  }

  updateShots(dt) {
    const p = this.player;
    for (const s of this.shots) {
      s.life -= dt; s.x += s.vx * dt; s.y += s.vy * dt;
      const rr = s.r + p.r * 0.8;
      if (dist2(s.x, s.y, p.x, p.y) < rr * rr) { s.life = 0; this.hurt(s.dmg); if (this.state !== 'play') return; }
    }
    this.shots = this.shots.filter(s => s.life > 0);
  }

  updatePickups(dt) {
    const p = this.player, R = this.stats.pickup;
    for (const pk of this.pickups) {
      const dx = p.x - pk.x, dy = p.y - pk.y, d = Math.hypot(dx, dy) || 1;
      if (!pk.mag && d < (pk.type === 'chest' ? 40 : R)) pk.mag = true;
      if (pk.mag) {
        pk.v = Math.min((pk.v || -120) + 1400 * dt, 1100);
        const step = Math.min(d, pk.v * dt);
        pk.x += dx / d * step; pk.y += dy / d * step;
      }
      if (d < p.r + 10) { pk.done = true; this.collect(pk); if (this.state !== 'play' && this.over) return; }
    }
    this.pickups = this.pickups.filter(pk => !pk.done);
  }

  // ---------- desenho ----------
  draw(g, dt) {
    const app = this.app, W = app.w, H = app.h, Z = app.zoom, p = this.player, t = this.time;
    const sh = this.shakeAmt;
    const cx = this.cam.x + (sh ? rand(-sh, sh) : 0), cy = this.cam.y + (sh ? rand(-sh, sh) : 0);
    const view = { x0: cx - W / 2 / Z, x1: cx + W / 2 / Z, y0: cy - H / 2 / Z, y1: cy + H / 2 / Z };
    const inView = (x, y, m = 60) => x > view.x0 - m && x < view.x1 + m && y > view.y0 - m && y < view.y1 + m;
    const toWorld = c => { c.translate(W / 2, H / 2); c.scale(Z, Z); c.translate(-cx, -cy); };

    g.setTransform(app.dpr, 0, 0, app.dpr, 0, 0);
    g.fillStyle = this.map.ground; g.fillRect(0, 0, W, H);
    g.save(); toWorld(g);
    this.world.drawGround(g, view);

    // brasas no chão
    for (const pr of this.projs) if (pr.zone) {
      g.globalAlpha = 0.35 * Math.min(1, pr.life); g.fillStyle = '#5a1a08';
      g.beginPath(); g.arc(pr.x, pr.y, pr.r, 0, TAU); g.fill();
    }
    g.globalAlpha = 1;

    // coletáveis
    for (const pk of this.pickups) {
      if (!inView(pk.x, pk.y)) continue;
      if (pk.type === 'xp') {
        const s = 3 + Math.min(5, Math.log2(1 + pk.value));
        g.fillStyle = gemColor(pk.value);
        g.beginPath(); g.moveTo(pk.x, pk.y - s * 1.4); g.lineTo(pk.x + s, pk.y); g.lineTo(pk.x, pk.y + s * 1.4); g.lineTo(pk.x - s, pk.y); g.fill();
      } else {
        const bob = Math.sin(t * 4 + pk.x) * 3;
        g.font = pk.type === 'chest' ? '26px system-ui' : '18px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText({ heal: '🍯', polen: '🌼', magnet: '🧲', chest: '🎁' }[pk.type], pk.x, pk.y + bob);
      }
    }

    // inimigos
    for (const e of this.enemies) {
      if (!inView(e.x, e.y, e.r * 2)) continue;
      const fr = enemyFrame(e.def.look, e.def.r * (e.elite ? 1.5 : 1), e.def.color, e.anim, e.flash > 0, e.elite);
      const jx = e.shiver ? rand(-2, 2) : 0, hy = e.hop * (e.boss ? 40 : 18);
      if (e.hop) { g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(e.x, e.y + e.r * 0.8, e.r * 0.8, e.r * 0.3, 0, 0, TAU); g.fill(); }
      g.drawImage(fr.img, e.x - fr.s + jx, e.y - fr.s - hy);
      if (e.state === 'wind' && e.boss) {
        g.strokeStyle = 'rgba(255,80,80,.5)'; g.lineWidth = e.r; g.lineCap = 'round';
        g.beginPath(); g.moveTo(e.x, e.y); g.lineTo(e.x + e.aimX * 600, e.y + e.aimY * 600); g.stroke();
      }
    }

    // jogador
    if (!(p.iframes > 0 && p.hurtT < 0 && Math.floor(t * 20) % 2)) drawFirefly(g, p.x, p.y, t, this.char.color, p.face, p.hurtT > 0);
    g.restore();

    // ---- escuridão com furos de luz ----
    const q = this.save.settings.quality === 'baixa' ? 0.25 : 0.5;
    const lw = Math.ceil(W * q), lh = Math.ceil(H * q);
    if (this.lightCv.width !== lw || this.lightCv.height !== lh) { this.lightCv.width = lw; this.lightCv.height = lh; }
    const L = this.lightG;
    L.setTransform(1, 0, 0, 1, 0, 0);
    L.globalCompositeOperation = 'source-over'; L.globalAlpha = 1;
    L.fillStyle = this.map.dark; L.fillRect(0, 0, lw, lh);
    L.globalCompositeOperation = 'destination-out';
    L.scale(q, q); toWorld(L);
    const light = (x, y, r, a = 1) => { if (!inView(x, y, r)) return; L.globalAlpha = a; L.drawImage(LIGHT, x - r, y - r, r * 2, r * 2); };
    const pr = 230 * this.stats.light * (1 + Math.sin(t * 3) * 0.03);
    light(p.x, p.y, pr, 1); light(p.x, p.y, pr * 0.6, 1);
    this.world.lights(view, light);
    for (const pj of this.projs) {
      if (pj.light) light(pj.x, pj.y, pj.light + pj.r * 2, 0.8);
      else if (pj.ring) light(pj.x, pj.y, pj.r + 40, 0.5);
    }
    for (const pk of this.pickups) light(pk.x, pk.y, pk.type === 'xp' ? 22 : 50, 0.6);
    for (const m of this.fx.meteors) light(m.x, m.y, m.r * 1.6, 0.6);
    let dark = this.map.darkness;
    if (t < 60) dark *= 0.6 + 0.4 * (t / 60);
    if (t > RUN_DURATION - 60) dark *= Math.max(0.15, (RUN_DURATION - t) / 60);
    if (this.dawn) dark = 0.1;
    g.globalAlpha = dark; g.drawImage(this.lightCv, 0, 0, W, H); g.globalAlpha = 1;
    if (this.map.fog) {
      g.globalAlpha = 0.06 + Math.sin(t * 0.3) * 0.02; g.fillStyle = this.map.fog; g.fillRect(0, 0, W, H); g.globalAlpha = 1;
    }
    if (this.dawn || t > RUN_DURATION - 60) {
      const a = this.dawn ? 0.25 : (t - (RUN_DURATION - 60)) / 60 * 0.18;
      g.globalAlpha = a; g.fillStyle = '#ffb27a'; g.fillRect(0, 0, W, H); g.globalAlpha = 1;
    }

    // ---- brilhos (somam luz) ----
    g.save(); toWorld(g);
    g.globalCompositeOperation = 'lighter';
    this.world.drawGlow(g, view, t);
    for (const e of this.enemies) {
      if (!inView(e.x, e.y, e.r * 2)) continue;
      const eyes = EYES[e.def.look] || EYES.slime, R = e.def.r * (e.elite ? 1.5 : 1), hy = e.hop * (e.boss ? 40 : 18);
      const s = Math.max(3, R * 0.22), img = glow(e.elite ? '#ffd84d' : e.def.color);
      g.globalAlpha = 0.95;
      for (const [ex, ey] of eyes) g.drawImage(img, e.x + ex * R - s, e.y + ey * R - s - hy, s * 2, s * 2);
    }
    g.globalAlpha = 1;
    for (const pk of this.pickups) {
      if (pk.type !== 'xp' || !inView(pk.x, pk.y)) continue;
      const s = 9 + Math.min(10, pk.value);
      g.globalAlpha = 0.7; g.drawImage(glow(gemColor(pk.value)), pk.x - s, pk.y - s, s * 2, s * 2);
    }
    g.globalAlpha = 1;
    for (const pj of this.projs) this.drawProj(g, pj);
    for (const s of this.shots) {
      if (!inView(s.x, s.y)) continue;
      g.drawImage(glow(s.color), s.x - 14, s.y - 14, 28, 28);
    }
    const pulse = 26 + Math.sin(t * 6) * 4;
    g.drawImage(glow(this.char.color), p.x - 7 * p.face - pulse, p.y + 1 - pulse, pulse * 2, pulse * 2);
    this.fx.drawGlow(g);
    g.globalCompositeOperation = 'source-over';
    // balas de sombra: núcleo escuro
    g.fillStyle = '#12051a';
    for (const s of this.shots) { if (inView(s.x, s.y)) { g.beginPath(); g.arc(s.x, s.y, 4.5, 0, TAU); g.fill(); } }
    this.fx.drawTexts(g);
    // vida do jogador
    const bw = 34, k = clamp(p.hp / this.stats.maxHp, 0, 1);
    g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(p.x - bw / 2 - 1, p.y + 16, bw + 2, 5);
    g.fillStyle = k > 0.3 ? '#8dff8a' : '#ff6b6b'; g.fillRect(p.x - bw / 2, p.y + 17, bw * k, 3);
    g.restore();

    this.drawHud(g, W, H);
  }

  drawProj(g, p) {
    switch (p.style) {
      case 'spark': {
        g.drawImage(glow(p.color), p.x - 14, p.y - 14, 28, 28);
        g.strokeStyle = p.color; g.globalAlpha = 0.5; g.lineWidth = 3;
        g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * 0.04, p.y - p.vy * 0.04); g.stroke(); g.globalAlpha = 1;
        break;
      }
      case 'orb': { const s = p.r * 2.6; g.globalAlpha = Math.min(1, p.life * 3); g.drawImage(glow(p.color), p.x - s, p.y - s, s * 2, s * 2); g.globalAlpha = 1; break; }
      case 'ring': {
        const k = 1 - p.age / p.ring.dur;
        g.globalAlpha = Math.max(0, k); g.strokeStyle = p.color; g.lineWidth = 10 * k + 2;
        g.beginPath(); g.arc(p.x, p.y, p.r, 0, TAU); g.stroke(); g.globalAlpha = 1; break;
      }
      case 'ember': {
        const s = p.r * 1.3 * (0.9 + Math.sin(this.time * 12 + p.x) * 0.1);
        g.globalAlpha = Math.min(1, p.life * 1.5) * 0.7; g.drawImage(glow(p.color), p.x - s, p.y - s, s * 2, s * 2); g.globalAlpha = 1; break;
      }
      case 'beam': {
        const sp = Math.hypot(p.vx, p.vy) || 1, ux = p.vx / sp, uy = p.vy / sp;
        g.strokeStyle = p.color; g.lineCap = 'round';
        for (const [w, a] of [[p.r * 1.8, 0.35], [p.r * 0.7, 1]]) {
          g.globalAlpha = a; g.lineWidth = w; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - ux * 60, p.y - uy * 60); g.stroke();
        }
        g.globalAlpha = 1; break;
      }
    }
  }

  drawHud(g, W, H) {
    const st = this.stats, pad = 10;
    // barra de experiência
    g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(0, 0, W, 10);
    const grd = g.createLinearGradient(0, 0, W, 0); grd.addColorStop(0, '#ffe27a'); grd.addColorStop(1, '#8dff8a');
    g.fillStyle = grd; g.fillRect(0, 0, W * clamp(this.xp / this.xpNext, 0, 1), 10);
    g.textBaseline = 'top'; g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,.7)';
    const txt = (s, x, y, font, color, align = 'left') => { g.font = font; g.textAlign = align; g.strokeText(s, x, y); g.fillStyle = color; g.fillText(s, x, y); };
    txt('Nv ' + this.level, pad, 16, 'bold 16px system-ui,sans-serif', '#ffe27a');
    const left = Math.max(0, RUN_DURATION - this.time);
    txt(fmtTime(this.time), W / 2, 16, 'bold 24px system-ui,sans-serif', '#fff', 'center');
    txt(this.dawn ? '☀ amanheceu' : '🌙 ' + fmtTime(left) + ' até o amanhecer', W / 2, 44, '12px system-ui,sans-serif', '#c8d6ff', 'center');
    txt('☠ ' + this.kills, W - 64, 16, 'bold 15px system-ui,sans-serif', '#ffb0b0', 'right');
    txt('🌼 ' + this.polen, W - 64, 36, 'bold 15px system-ui,sans-serif', '#ffe27a', 'right');

    // armas e passivas
    let x = pad, y = 40;
    const slot = (icon, lvl, max, color, evo) => {
      g.fillStyle = 'rgba(10,14,24,.7)'; g.fillRect(x, y, 26, 26);
      g.strokeStyle = evo ? '#ffd84d' : color; g.lineWidth = 1.5; g.strokeRect(x + 0.5, y + 0.5, 25, 25);
      g.font = '15px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = color; g.fillText(icon, x + 13, y + 13);
      g.font = 'bold 9px system-ui'; g.textAlign = 'right'; g.textBaseline = 'bottom'; g.fillStyle = '#fff';
      g.fillText(lvl >= max ? 'MAX' : lvl, x + 25, y + 26);
      x += 29;
    };
    for (const w of this.weapons) slot(w.def.icon, w.level, maxLevel(w.def), w.def.color, w.def.evolved || this.canEvolve(w));
    x = pad; y = 70;
    for (const p of this.passives) slot(p.def.icon, p.level, p.def.max, '#c8d6ff');

    // chefe
    const b = this.activeBoss;
    if (b && !b.dead) {
      const bw = Math.min(420, W - 40), bx = (W - bw) / 2, by = H - 46;
      txt(b.def.name, W / 2, by - 18, 'bold 14px system-ui,sans-serif', b.def.color, 'center');
      g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(bx - 2, by - 2, bw + 4, 14);
      g.fillStyle = b.def.color; g.fillRect(bx, by, bw * clamp(b.hp / b.maxHp, 0, 1), 10);
    }

    // aviso no centro
    if (this.banner) {
      const bn = this.banner, a = Math.min(1, bn.life * 2, (3 - bn.life) * 4);
      g.globalAlpha = a;
      txt(bn.text, W / 2, H * 0.22, 'bold 28px system-ui,sans-serif', bn.color, 'center');
      if (bn.sub) txt(bn.sub, W / 2, H * 0.22 + 34, '15px system-ui,sans-serif', '#dfe6ff', 'center');
      g.globalAlpha = 1;
    }

    // dano / vida baixa
    const p = this.player, low = p.hp / st.maxHp < 0.3;
    if (p.hurtT > 0 || low) {
      const a = p.hurtT > 0 ? p.hurtT * 1.6 : 0.18 + Math.sin(this.time * 6) * 0.08;
      const v = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.7);
      v.addColorStop(0, 'rgba(255,0,40,0)'); v.addColorStop(1, `rgba(255,0,40,${clamp(a, 0, 0.6)})`);
      g.fillStyle = v; g.fillRect(0, 0, W, H);
    }

    // joystick
    const j = this.app.input.joy;
    if (j.active) {
      g.globalAlpha = 0.25; g.strokeStyle = '#fff'; g.lineWidth = 2;
      g.beginPath(); g.arc(j.ox, j.oy, 50, 0, TAU); g.stroke();
      g.globalAlpha = 0.4; g.fillStyle = '#fff';
      const dx = j.x - j.ox, dy = j.y - j.oy, d = Math.hypot(dx, dy), m = Math.min(d, 50) / (d || 1);
      g.beginPath(); g.arc(j.ox + dx * m, j.oy + dy * m, 20, 0, TAU); g.fill();
      g.globalAlpha = 1;
    }
  }
}
