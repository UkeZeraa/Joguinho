// INTERFACE — todas as telas em HTML por cima do canvas.
import { VERSION } from '../config.js';
import { esc, fmtTime } from '../core/util.js';
import { store, exportCode, importCode, defaultSave } from '../core/save.js';
import { CHARACTERS } from '../content/characters.js';
import { MAPS } from '../content/maps.js';
import { META } from '../content/meta.js';
import { WEAPONS } from '../content/weapons.js';
import { PASSIVES } from '../content/passives.js';
import { ENEMIES } from '../content/enemies.js';
import { ACHIEVEMENTS } from '../content/achievements.js';
import { CHANGELOG } from '../content/changelog.js';
import { enemyFrame } from '../game/sprites.js';
import { maxLevel } from '../game/run.js';

export function isUnlocked(id, item, save) {
  const u = item.unlock;
  if (!u) return true;
  if (u.polen) return !!save.bought[id];
  if (u.ach) return !!save.achievements[u.ach];
  return false;
}
const lockText = u => u.polen ? `Custa ${u.polen} 🌼` : u.ach ? `🔒 ${esc(ACHIEVEMENTS[u.ach].desc.split('.')[0])}.` : '🔒';
const fmtN = n => Math.round(n).toLocaleString('pt-BR');

export class UI {
  constructor(app) {
    this.app = app;
    this.root = document.getElementById('ui');
    this.keys = null;
    this.root.addEventListener('click', e => {
      const b = e.target.closest('[data-a]');
      if (!b || b.disabled) return;
      app.audio.unlock();
      app.audio.play('click');
      const fn = this.actions[b.dataset.a];
      if (fn) fn(b.dataset.v);
    });
    const go = v => this[v]();
    this.actions = {
      go,
      char: id => this.maps(id),
      buyChar: id => this.buyChar(id),
      start: v => { const [c, m] = v.split('|'); app.start(c, m); },
      buy: id => this.buy(id),
      refund: () => this.refund(),
      resume: () => app.resume(),
      quit: () => { if (confirm('Desistir desta noite? Você leva o pólen que juntou.')) app.run.finish(false); },
      again: () => app.start(app.run.charId, app.run.mapId),
      menu: () => app.toMenu(),
      reroll: () => { const c = app.run.reroll(); if (c) this.levelUp(app.run, c); },
      pickChoice: i => this.pick(+i),
      chestOk: () => { this.hide(); app.run.resume(); },
      exportSave: () => this.exportSave(),
      importSave: () => this.importSave(),
      resetSave: () => this.resetSave(),
      optBack: () => (app.run && !app.run.over ? this.pause(app.run) : this.menu()),
    };
  }

  show(html, cls = '') {
    this.keys = null;
    this.root.innerHTML = `<div class="screen ${cls}">${html}</div>`;
    this.root.classList.add('on');
    this.root.scrollTop = 0;
  }
  hide() { this.keys = null; this.root.innerHTML = ''; this.root.classList.remove('on'); }
  key(code) { if (this.keys) this.keys(code); }
  get save() { return this.app.save; }

  // ---------- menu principal ----------
  menu() {
    const s = this.save, news = s.seenVersion !== VERSION;
    this.show(`
      <div class="title"><h1>Vagalume</h1><p>noite sem fim</p></div>
      <div class="polen">🌼 ${fmtN(s.polen)} de pólen</div>
      <div class="col">
        <button class="btn big" data-a="go" data-v="chars">▶ Jogar</button>
        <button class="btn" data-a="go" data-v="shop">🌼 Loja de Pólen</button>
        <div class="row">
          <button class="btn" data-a="go" data-v="achievements">🏆 Conquistas</button>
          <button class="btn" data-a="go" data-v="bestiary">📖 Bestiário</button>
        </div>
        <div class="row">
          <button class="btn" data-a="go" data-v="options">⚙ Opções</button>
          <button class="btn ${news ? 'new' : ''}" data-a="go" data-v="news">✨ Novidades</button>
        </div>
      </div>
      <p class="foot">v${VERSION} · ${s.stats.runs} noites jogadas · WASD/setas ou arraste o dedo</p>`, 'menu');
  }

  // ---------- personagens e mapas ----------
  chars() {
    const s = this.save;
    const cards = Object.entries(CHARACTERS).map(([id, c]) => {
      const ok = isUnlocked(id, c, s), w = WEAPONS[c.weapon];
      let foot = '';
      if (!ok && c.unlock.polen) foot = `<button class="btn small" data-a="buyChar" data-v="${id}" ${s.polen < c.unlock.polen ? 'disabled' : ''}>Comprar · ${c.unlock.polen} 🌼</button>`;
      else if (!ok) foot = `<small class="lock">${lockText(c.unlock)}</small>`;
      return `<div class="card ${ok ? '' : 'locked'} ${s.last.char === id ? 'sel' : ''}" ${ok ? `data-a="char" data-v="${id}"` : ''} style="--c:${c.color}">
        <div class="bug" style="--c:${c.color}"></div>
        <b>${esc(c.name)}</b><small>${esc(c.title)}</small>
        <p>${esc(c.desc)}</p><small>Arma: ${w.icon} ${esc(w.name)}</small>${foot}</div>`;
    }).join('');
    this.show(`<h2>Escolha seu vagalume</h2><div class="polen">🌼 ${fmtN(s.polen)}</div><div class="grid">${cards}</div>
      <button class="btn" data-a="menu">← Voltar</button>`);
  }
  buyChar(id) {
    const c = CHARACTERS[id], s = this.save;
    if (s.polen < c.unlock.polen) return;
    s.polen -= c.unlock.polen; s.bought[id] = true; store(s);
    this.app.audio.play('buy');
    this.chars();
  }
  maps(charId) {
    const s = this.save;
    const cards = Object.entries(MAPS).map(([id, m]) => {
      const ok = isUnlocked(id, m, s), best = s.stats.bestTime[id];
      return `<div class="card map ${ok ? '' : 'locked'}" ${ok ? `data-a="start" data-v="${charId}|${id}"` : ''} style="--c:${m.tint};background:linear-gradient(160deg,${m.ground2},${m.dark})">
        <b>${esc(m.name)}</b><p>${esc(m.desc)}</p>
        <small>${ok ? (best ? 'Recorde: ' + fmtTime(best) : 'Ainda não jogado') : lockText(m.unlock)}</small>
        ${m.polenMul > 1 ? `<small>Pólen ×${m.polenMul}</small>` : ''}</div>`;
    }).join('');
    this.show(`<h2>Escolha o lugar</h2><div class="grid">${cards}</div><button class="btn" data-a="go" data-v="chars">← Voltar</button>`);
  }

  // ---------- loja ----------
  shop() {
    const s = this.save;
    const items = META.map(m => {
      const n = s.meta[m.id] || 0, max = n >= m.max, cost = m.cost(n);
      const pips = Array.from({ length: m.max }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('');
      return `<div class="card shop"><div class="ico">${m.icon}</div><b>${esc(m.name)}</b><p>${esc(m.desc)}</p><div class="pips">${pips}</div>
        <button class="btn small" data-a="buy" data-v="${m.id}" ${max || s.polen < cost ? 'disabled' : ''}>${max ? 'Máximo' : cost + ' 🌼'}</button></div>`;
    }).join('');
    this.show(`<h2>Loja de Pólen</h2><div class="polen">🌼 ${fmtN(s.polen)}</div>
      <p class="hint">Melhorias permanentes para todas as partidas.</p><div class="grid small">${items}</div>
      <div class="row"><button class="btn" data-a="menu">← Voltar</button><button class="btn ghost" data-a="refund">↺ Devolver tudo</button></div>`);
  }
  buy(id) {
    const m = META.find(m => m.id === id), s = this.save, n = s.meta[id] || 0;
    if (n >= m.max || s.polen < m.cost(n)) return;
    s.polen -= m.cost(n); s.meta[id] = n + 1; store(s);
    this.app.audio.play('buy');
    this.shop();
  }
  refund() {
    const s = this.save;
    let back = 0;
    for (const m of META) for (let i = 0; i < (s.meta[m.id] || 0); i++) back += m.cost(i);
    if (!back || !confirm(`Devolver todas as melhorias e receber ${back} 🌼 de volta?`)) return;
    s.polen += back; s.meta = {}; store(s);
    this.shop();
  }

  // ---------- conquistas, bestiário, novidades ----------
  achievements() {
    const s = this.save, list = Object.entries(ACHIEVEMENTS);
    const done = list.filter(([id]) => s.achievements[id]).length;
    const rows = list.map(([id, a]) => `<div class="ach ${s.achievements[id] ? 'done' : ''}"><span>${a.icon}</span><div><b>${esc(a.name)}</b><small>${esc(a.desc)}</small></div></div>`).join('');
    const st = s.stats;
    this.show(`<h2>Conquistas ${done}/${list.length}</h2><div class="list">${rows}</div>
      <div class="stats">Noites: ${st.runs} · Amanheceres: ${st.wins} · Sombras derrotadas: ${fmtN(st.kills)} · Chefes: ${st.bossKills}
      · Evoluções: ${st.evolutions} · Maior nível: ${st.bestLevel} · Tempo jogado: ${fmtTime(st.playTime)}</div>
      <button class="btn" data-a="menu">← Voltar</button>`);
  }
  bestiary() {
    const rows = Object.entries(ENEMIES).filter(([, e]) => !e.hidden).map(([id, e]) =>
      `<div class="ach beast"><canvas width="64" height="64" data-e="${id}"></canvas><div><b style="color:${e.color}">${esc(e.name)}${e.boss ? ' · CHEFE' : ''}</b>
       <small>${esc(e.lore || '')}</small><small class="dim">Vida ${e.hp} · Dano ${e.dmg}</small></div></div>`).join('');
    this.show(`<h2>Bestiário</h2><div class="list">${rows}</div><button class="btn" data-a="menu">← Voltar</button>`);
    for (const cv of this.root.querySelectorAll('canvas[data-e]')) {
      const e = ENEMIES[cv.dataset.e], g = cv.getContext('2d'), fr = enemyFrame(e.look, e.r, e.color, 0.2, false, false);
      const k = Math.min(1, 60 / (fr.s * 2));
      g.drawImage(fr.img, 32 - fr.s * k, 32 - fr.s * k, fr.s * 2 * k, fr.s * 2 * k);
    }
  }
  news() {
    this.save.seenVersion = VERSION; store(this.save);
    const html = CHANGELOG.map(c => `<div class="news"><b>v${c.version} — ${esc(c.title)}</b><small>${c.date}</small>
      <ul>${c.items.map(i => `<li>${esc(i)}</li>`).join('')}</ul></div>`).join('');
    this.show(`<h2>Novidades</h2>${html}<button class="btn" data-a="menu">← Voltar</button>`);
  }

  // ---------- opções ----------
  options() {
    const st = this.save.settings;
    this.show(`<h2>Opções</h2>
      <label class="opt">Efeitos <input type="range" min="0" max="1" step="0.05" value="${st.sfx}" data-set="sfx"></label>
      <label class="opt">Música <input type="range" min="0" max="1" step="0.05" value="${st.music}" data-set="music"></label>
      <label class="opt">Tremer a tela <input type="checkbox" ${st.shake ? 'checked' : ''} data-set="shake"></label>
      <label class="opt">Números de dano <input type="checkbox" ${st.dmgNumbers ? 'checked' : ''} data-set="dmgNumbers"></label>
      <label class="opt">Gráficos <select data-set="quality"><option value="alta" ${st.quality === 'alta' ? 'selected' : ''}>Alta</option>
        <option value="baixa" ${st.quality === 'baixa' ? 'selected' : ''}>Leve (celular fraco)</option></select></label>
      <h3>Progresso</h3>
      <p class="hint">Copie o código para continuar em outro aparelho.</p>
      <div class="row"><button class="btn small" data-a="exportSave">Copiar código</button><button class="btn small" data-a="importSave">Colar código</button>
      <button class="btn small ghost" data-a="resetSave">Apagar tudo</button></div>
      <button class="btn" data-a="optBack">← Voltar</button>`);
    for (const el of this.root.querySelectorAll('[data-set]')) {
      el.addEventListener('input', () => {
        const k = el.dataset.set;
        st[k] = el.type === 'checkbox' ? el.checked : el.type === 'range' ? +el.value : el.value;
        this.app.audio.applyVolume();
        this.app.applySettings();
        store(this.save);
      });
    }
  }
  exportSave() {
    const code = exportCode(this.save);
    navigator.clipboard?.writeText(code).then(() => alert('Código copiado!'), () => prompt('Copie o código:', code)) ?? prompt('Copie o código:', code);
  }
  importSave() {
    const code = prompt('Cole o código do seu progresso:');
    if (!code) return;
    try { this.app.save = importCode(code); store(this.app.save); this.app.audio.settings = this.app.save.settings; alert('Progresso carregado!'); this.menu(); }
    catch { alert('Código inválido.'); }
  }
  resetSave() {
    if (!confirm('Apagar TODO o progresso? Isso não tem volta.')) return;
    this.app.save = defaultSave(); this.app.audio.settings = this.app.save.settings; store(this.app.save); this.menu();
  }

  // ---------- durante a partida ----------
  cardFor(run, o, i) {
    const d = o.def;
    let extra = '';
    if (o.kind === 'weapon' && d.evolve) {
      const need = PASSIVES[d.evolve.needs], into = WEAPONS[d.evolve.into];
      extra = `<small class="evo">Evolui com ${need.icon} ${esc(need.name)} → ${into.icon} ${esc(into.name)}</small>`;
    }
    if (o.kind === 'passive') {
      const w = Object.values(WEAPONS).find(w => w.evolve?.needs === o.id);
      if (w) extra = `<small class="evo">Evolui ${w.icon} ${esc(w.name)}</small>`;
    }
    const tag = o.isNew ? '<em>NOVO!</em>' : o.level ? `<em>Nv ${o.level}</em>` : '';
    return `<div class="card choice" data-a="pickChoice" data-v="${i}" style="--c:${d.color || '#c8d6ff'}">
      <div class="ico">${d.icon}</div><b>${esc(d.name)} ${tag}</b><p>${esc(o.text)}</p>${extra}<span class="k">${i + 1}</span></div>`;
  }
  levelUp(run, choices) {
    this.choices = choices;
    this.show(`<h2 class="glow">Nível ${run.level}!</h2><p class="hint">Escolha uma melhoria</p>
      <div class="grid choices">${choices.map((o, i) => this.cardFor(run, o, i)).join('')}</div>
      ${run.rerolls > 0 ? `<button class="btn small" data-a="reroll">🎲 Trocar opções (${run.rerolls})</button>` : ''}`, 'overlay');
    this.keys = code => {
      const n = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3, Numpad1: 0, Numpad2: 1, Numpad3: 2, Numpad4: 3 }[code];
      if (n !== undefined && n < choices.length) this.pick(n);
      if (code === 'KeyR' && run.rerolls > 0) this.actions.reroll();
    };
  }
  pick(i) {
    const run = this.app.run, o = this.choices?.[i];
    if (!run || !o) return;
    this.choices = null;
    this.hide();
    run.choose(o);
  }
  chest(run, res) {
    let body;
    if (res.evolved) {
      const { from, to } = res.evolved;
      body = `<div class="evolve"><span>${from.icon}</span> → <span style="color:${to.color}">${to.icon}</span></div>
        <h3 style="color:${to.color}">${esc(to.name)}</h3><p>${esc(to.desc)}</p>`;
    } else {
      body = `<div class="list">${res.gifts.map(o => `<div class="ach done"><span>${o.def.icon}</span><div><b>${esc(o.def.name)} ${o.isNew ? '<em>NOVO!</em>' : 'Nv ' + o.level}</b><small>${esc(o.text)}</small></div></div>`).join('') || '<p class="hint">Você já tem tudo no máximo!</p>'}</div>`;
    }
    this.show(`<h2 class="glow">${res.evolved ? 'EVOLUÇÃO!' : 'Baú de Luz'}</h2>${body}<div class="polen">+${res.polen} 🌼</div>
      <button class="btn big" data-a="chestOk">Continuar</button>`, 'overlay');
    this.keys = code => { if (code === 'Enter' || code === 'Space') this.actions.chestOk(); };
  }
  buildHtml(run) {
    const ws = run.weapons.map(w => `<div class="ach done"><span>${w.def.icon}</span><div><b>${esc(w.def.name)} · ${w.level >= maxLevel(w.def) ? 'MAX' : 'Nv ' + w.level}</b>
      <small>Dano causado: ${fmtN(run.dmgBy[w.id] || 0)}</small></div></div>`).join('');
    const ps = run.passives.map(p => `<span class="chip">${p.def.icon} ${esc(p.def.name)} ${p.level}</span>`).join('');
    return `<div class="list">${ws}</div><div class="chips">${ps}</div>`;
  }
  pause(run) {
    this.show(`<h2>Pausado</h2><p class="hint">${esc(run.map.name)} · ${fmtTime(run.time)} · Nível ${run.level} · ☠ ${run.kills}</p>
      ${this.buildHtml(run)}
      <div class="col"><button class="btn big" data-a="resume">▶ Continuar</button>
      <div class="row"><button class="btn" data-a="go" data-v="options">⚙ Opções</button><button class="btn ghost" data-a="quit">Desistir</button></div></div>`, 'overlay');
  }
  gameOver(run, { gained }) {
    const achs = run.newAch.map(id => `<div class="ach done"><span>${ACHIEVEMENTS[id].icon}</span><div><b>${esc(ACHIEVEMENTS[id].name)}</b><small>${esc(ACHIEVEMENTS[id].desc)}</small></div></div>`).join('');
    this.show(`<h2 class="${run.won ? 'glow' : 'sad'}">${run.won ? '☀ Amanheceu!' : 'A luz se apagou...'}</h2>
      <p class="hint">${esc(run.char.name)} · ${esc(run.map.name)}</p>
      <div class="stats big">⏱ ${fmtTime(run.time)} &nbsp; ⭐ Nível ${run.level} &nbsp; ☠ ${fmtN(run.kills)}</div>
      <div class="polen">+${fmtN(gained)} 🌼 de pólen</div>
      ${achs ? `<h3>Novas conquistas</h3><div class="list">${achs}</div>` : ''}
      ${this.buildHtml(run)}
      <div class="row"><button class="btn big" data-a="again">↻ Jogar de novo</button><button class="btn" data-a="menu">Menu</button></div>`, 'overlay');
  }
}
