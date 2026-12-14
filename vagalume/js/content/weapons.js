// ARMAS — para criar uma arma nova, copie um bloco e ajuste.
//
//  base:   atributos no nível 1 (dmg, cd = recarga em s, count, speed, pierce, dur, area...)
//  levels: o que cada nível novo SOMA (o 1º item é o nível 2). `t` é o texto mostrado.
//  fire(run, w, s): chamada quando a recarga termina. `s` já vem com os bônus do jogador.
//  update(run, w, s, dt): opcional, roda todo quadro.
//  evolve: { needs: passiva, into: arma evoluída } — no nível máximo + a passiva, um Baú de Luz evolui a arma.
//  evolved: true → não aparece no level up (só por evolução).
import { TAU, rand } from '../core/util.js';

export const WEAPONS = {
  faisca: {
    name: 'Faísca', icon: '✦', color: '#ffe27a',
    desc: 'Dispara faíscas que perseguem o inimigo mais próximo.',
    base: { dmg: 12, cd: 0.9, count: 1, speed: 380, pierce: 1, dur: 1.6 },
    levels: [
      { count: 1, t: '+1 faísca' }, { dmg: 4, t: '+4 de dano' }, { cd: -0.15, t: 'Recarga mais rápida' },
      { count: 1, t: '+1 faísca' }, { pierce: 1, t: 'Atravessa +1 inimigo' }, { dmg: 5, t: '+5 de dano' }, { count: 1, t: '+1 faísca' },
    ],
    evolve: { needs: 'furia', into: 'enxame' },
    fire(run, w, s) {
      const targets = run.nearest(run.player.x, run.player.y, s.count, 520);
      for (let i = 0; i < s.count; i++) {
        const tg = targets[i % Math.max(1, targets.length)];
        const a = tg ? Math.atan2(tg.y - run.player.y, tg.x - run.player.x) + rand(-0.15, 0.15) : rand(0, TAU);
        run.addProj({ w, style: 'spark', x: run.player.x, y: run.player.y, vx: Math.cos(a) * s.speed, vy: Math.sin(a) * s.speed,
          r: 5, dmg: s.dmg, pierce: s.pierce, life: s.dur, color: this.color, homing: 3.5, target: tg, light: 50, knock: 40 });
      }
      run.sfx('shoot', w.level);
    },
  },

  enxame: {
    name: 'Enxame Estelar', icon: '✸', color: '#fff3b0', evolved: true,
    desc: 'Evolução da Faísca: um enxame de estrelas que caça tudo na tela.',
    base: { dmg: 18, cd: 0.5, count: 4, speed: 460, pierce: 3, dur: 2.4 },
    levels: [],
    fire(run, w, s) { WEAPONS.faisca.fire.call(this, run, w, s); },
  },

  orbita: {
    name: 'Luzes Orbitais', icon: '◎', color: '#9ef0ff',
    desc: 'Esferas de luz giram ao seu redor e queimam quem encostar.',
    base: { dmg: 12, cd: 3.2, count: 2, spin: 3.0, dur: 2.6, radius: 80, tick: 0.5 },
    levels: [
      { count: 1, t: '+1 esfera' }, { radius: 14, dmg: 3, t: 'Órbita maior, +3 de dano' }, { dur: 0.8, t: 'Duram mais' },
      { count: 1, t: '+1 esfera' }, { spin: 0.8, t: 'Giram mais rápido' }, { dmg: 5, t: '+5 de dano' }, { count: 1, t: '+1 esfera' },
    ],
    evolve: { needs: 'brilho', into: 'constelacao' },
    fire(run, w, s) {
      for (let i = 0; i < s.count; i++) {
        run.addProj({ w, style: 'orb', x: run.player.x, y: run.player.y, r: 9 * s.area, dmg: s.dmg, pierce: Infinity,
          life: Math.min(s.dur, s.cd), color: this.color, tick: s.tick, knock: 90, light: 60,
          orbit: { ang: (i / s.count) * TAU, rad: s.radius * s.area, spd: s.spin } });
      }
      run.sfx('pulse');
    },
  },

  constelacao: {
    name: 'Constelação', icon: '❂', color: '#c7f7ff', evolved: true,
    desc: 'Evolução das Luzes Orbitais: uma constelação que nunca se apaga.',
    base: { dmg: 18, cd: 3, count: 6, spin: 3.6, dur: 3, radius: 100, tick: 0.35 },
    levels: [],
    fire(run, w, s) { WEAPONS.orbita.fire.call(this, run, w, s); },
  },

  pulso: {
    name: 'Pulso de Luz', icon: '◉', color: '#b8ffb0',
    desc: 'Uma onda de luz sai de você e empurra os inimigos.',
    base: { dmg: 20, cd: 2.0, count: 1, radius: 145, knock: 220 },
    levels: [
      { dmg: 5, t: '+5 de dano' }, { radius: 26, t: 'Onda maior' }, { cd: -0.35, t: 'Recarga mais rápida' },
      { knock: 120, dmg: 3, t: 'Empurra mais forte' }, { dmg: 6, t: '+6 de dano' }, { count: 1, t: '+1 onda' }, { radius: 30, t: 'Onda maior' },
    ],
    evolve: { needs: 'coracao', into: 'aurora' },
    fire(run, w, s) {
      for (let i = 0; i < s.count; i++) {
        run.later(i * 0.22, () => {
          run.addProj({ w, style: 'ring', x: run.player.x, y: run.player.y, r: 0, dmg: s.dmg, pierce: Infinity,
            life: 0.45, color: this.color, knock: s.knock, light: 0, heal: s.heal || 0,
            ring: { r1: s.radius * s.area, dur: 0.45 } });
          run.sfx('pulse');
        });
      }
    },
  },

  aurora: {
    name: 'Aurora', icon: '❋', color: '#e0ffd0', evolved: true,
    desc: 'Evolução do Pulso: ondas gigantes que curam você a cada inimigo atingido.',
    base: { dmg: 30, cd: 1.8, count: 1, radius: 230, knock: 380, heal: 0.6 },
    levels: [],
    fire(run, w, s) { WEAPONS.pulso.fire.call(this, run, w, s); },
  },

  raio: {
    name: 'Relâmpago', icon: 'ϟ', color: '#c9b6ff',
    desc: 'Um raio cai num inimigo e salta para os vizinhos.',
    base: { dmg: 18, cd: 1.6, count: 1, chain: 2, range: 340 },
    levels: [
      { chain: 1, t: 'Salta +1 vez' }, { dmg: 6, t: '+6 de dano' }, { count: 1, t: '+1 raio' },
      { chain: 1, t: 'Salta +1 vez' }, { cd: -0.3, t: 'Recarga mais rápida' }, { dmg: 8, t: '+8 de dano' }, { count: 1, t: '+1 raio' },
    ],
    evolve: { needs: 'pressa', into: 'tempestade' },
    fire(run, w, s) {
      for (let i = 0; i < s.count; i++) {
        let cur = run.randomEnemy(run.player.x, run.player.y, s.range);
        if (!cur) return;
        const hit = new Set([cur]);
        const pts = [[cur.x, cur.y - 260], [cur.x, cur.y]];
        run.damage(cur, s.dmg, 0, 0, w);
        for (let c = 0; c < s.chain; c++) {
          const next = run.nearest(cur.x, cur.y, 6, 150 * s.area).find(e => !hit.has(e));
          if (!next) break;
          hit.add(next); pts.push([next.x, next.y]);
          run.damage(next, s.dmg * 0.85, 0, 0, w);
          cur = next;
        }
        run.fx.lightning(pts, this.color);
      }
      run.sfx('zap');
    },
  },

  tempestade: {
    name: 'Tempestade', icon: '☈', color: '#e6dcff', evolved: true,
    desc: 'Evolução do Relâmpago: uma tempestade elétrica sem fim.',
    base: { dmg: 26, cd: 0.9, count: 3, chain: 6, range: 420 },
    levels: [],
    fire(run, w, s) { WEAPONS.raio.fire.call(this, run, w, s); },
  },

  brasas: {
    name: 'Brasas', icon: '♨', color: '#ff9a4a',
    desc: 'Deixa um rastro de brasas que queimam quem pisar.',
    base: { dmg: 8, cd: 0.3, dur: 2.2, size: 24, tick: 0.45 },
    levels: [
      { dmg: 3, t: '+3 de dano' }, { dur: 0.8, t: 'Queimam por mais tempo' }, { size: 5, t: 'Brasas maiores' },
      { dmg: 4, t: '+4 de dano' }, { tick: -0.12, t: 'Queimam mais rápido' }, { size: 6, t: 'Brasas maiores' }, { dmg: 5, t: '+5 de dano' },
    ],
    fire(run, w, s) {
      const p = run.player, d = w.data;
      if (d.lx !== undefined && Math.hypot(p.x - d.lx, p.y - d.ly) < 12) return;
      d.lx = p.x; d.ly = p.y;
      run.addProj({ w, style: 'ember', x: p.x + rand(-4, 4), y: p.y + rand(-4, 4), r: s.size * s.area, dmg: s.dmg,
        pierce: Infinity, life: s.dur, color: this.color, tick: s.tick, zone: true, light: 34 });
    },
  },

  lanca: {
    name: 'Lança de Luz', icon: '➶', color: '#fff7e0',
    desc: 'Um feixe rápido no inimigo mais perto (ou para onde você voa). Atravessa vários.',
    base: { dmg: 26, cd: 1.2, count: 1, speed: 720, pierce: 6, dur: 0.9 },
    levels: [
      { dmg: 8, t: '+8 de dano' }, { count: 1, t: '+1 lança' }, { pierce: 4, t: 'Atravessa +4' },
      { cd: -0.25, t: 'Recarga mais rápida' }, { count: 1, t: '+1 lança' }, { dmg: 12, t: '+12 de dano' }, { count: 1, t: '+1 lança' },
    ],
    fire(run, w, s) {
      const p = run.player, tg = run.nearest(p.x, p.y, 1, 420)[0];
      const base = tg ? Math.atan2(tg.y - p.y, tg.x - p.x) : Math.atan2(p.fy, p.fx);
      for (let i = 0; i < s.count; i++) {
        const a = base + (i - (s.count - 1) / 2) * 0.16;
        run.addProj({ w, style: 'beam', x: p.x, y: p.y, vx: Math.cos(a) * s.speed, vy: Math.sin(a) * s.speed,
          r: 8 * s.area, dmg: s.dmg, pierce: s.pierce, life: s.dur, color: this.color, knock: 60, light: 60 });
      }
      run.sfx('shoot', 6);
    },
  },

  estrela: {
    name: 'Estrela Cadente', icon: '☄', color: '#ffc6f0',
    desc: 'Estrelas caem do céu e explodem perto dos inimigos.',
    base: { dmg: 34, cd: 2.2, count: 1, radius: 62 },
    levels: [
      { count: 1, t: '+1 estrela' }, { dmg: 10, t: '+10 de dano' }, { radius: 14, t: 'Explosão maior' },
      { cd: -0.35, t: 'Recarga mais rápida' }, { count: 1, t: '+1 estrela' }, { dmg: 14, t: '+14 de dano' }, { count: 1, t: '+1 estrela' },
    ],
    fire(run, w, s) {
      for (let i = 0; i < s.count; i++) {
        const tg = run.randomEnemy(run.player.x, run.player.y, 380);
        const x = tg ? tg.x : run.player.x + rand(-200, 200), y = tg ? tg.y : run.player.y + rand(-200, 200);
        const r = s.radius * s.area;
        run.fx.meteor(x, y, r, this.color, 0.55 + i * 0.12);
        run.later(0.55 + i * 0.12, () => {
          run.hitArea(x, y, r, s.dmg, 160, w);
          run.fx.burst(x, y, 22, this.color, 260, 4, 0.6);
          run.fx.ring(x, y, r, this.color);
          run.shake(3);
          run.sfx('boom');
        });
      }
    },
  },
};
