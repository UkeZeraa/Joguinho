'use strict';
// =====================================================================
//  Rouba-Bandeira — motor do jogo
// =====================================================================
const $ = id => document.getElementById(id);
const tela = $('tela'), ctx = tela.getContext('2d');
let W = 0, H = 0, DPR = 1, Z = 1;
const TOQUE = matchMedia('(pointer: coarse)').matches;

const J = {
  estado: 'menu', demo: true, t: 0, dif: DIF.normal, difNome: 'normal',
  unidades: [], torres: [], projeteis: [], parts: [], textos: [], raios: [],
  bandeiras: [], ouro: [150, 150], placar: [0, 0], cmd: [], jogador: null,
  cam: { x: 18, y: 18 }, tremor: 0, construindo: null, rotulos: true, vencedor: -1,
  stats: { abates: 0, mortes: 0, capturas: 0, torres: 0, resgates: 0 },
};
let heroiEscolhido = 'brutao', idSeq = 1;

// ---------------------------------------------------------------------
//  Áudio sintetizado (sem arquivos)
// ---------------------------------------------------------------------
let AC = null, mudo = false; const _ultSom = {};
function audio() { if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { } } if (AC && AC.state === 'suspended') AC.resume(); return AC; }
function som(tipo, x, y) {
  if (mudo || !AC || J.demo) return;
  const agora = AC.currentTime;
  if (_ultSom[tipo] && agora - _ultSom[tipo] < 0.05) return;
  _ultSom[tipo] = agora;
  let vol = 0.22;
  if (x !== undefined) { const d = Math.hypot(x - J.cam.x, y - J.cam.y); if (d > 16) return; vol *= 1 - d / 17; }
  const tom = (f, f2, dur, tipoOsc = 'square', v = vol) => {
    const o = AC.createOscillator(), g = AC.createGain();
    o.type = tipoOsc; o.frequency.setValueAtTime(f, agora); o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), agora + dur);
    g.gain.setValueAtTime(v, agora); g.gain.exponentialRampToValueAtTime(0.001, agora + dur);
    o.connect(g).connect(AC.destination); o.start(agora); o.stop(agora + dur + 0.02);
  };
  const ruido = (dur, v = vol, freq = 1200) => {
    const n = AC.sampleRate * dur, b = AC.createBuffer(1, n, AC.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const s = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain();
    f.type = 'lowpass'; f.frequency.value = freq; s.buffer = b; g.gain.value = v;
    s.connect(f).connect(g).connect(AC.destination); s.start(agora);
  };
  switch (tipo) {
    case 'golpe': ruido(0.08, vol * 0.8, 2500); tom(180, 90, 0.08, 'square', vol * 0.4); break;
    case 'tiro': tom(700, 300, 0.08, 'triangle', vol * 0.5); break;
    case 'boom': ruido(0.45, vol * 1.3, 500); tom(90, 40, 0.4, 'sine', vol); break;
    case 'zap': tom(1400, 200, 0.12, 'sawtooth', vol * 0.3); break;
    case 'gelo': tom(1800, 900, 0.1, 'sine', vol * 0.4); break;
    case 'hab': tom(300, 900, 0.18, 'square', vol * 0.4); break;
    case 'construir': tom(400, 800, 0.1, 'square', vol * 0.4); setTimeout(() => !mudo && tom(600, 1200, 0.1, 'square', vol * 0.3), 90); break;
    case 'pegar': tom(500, 1000, 0.15, 'square', 0.25); break;
    case 'ponto': [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tom(f, f, 0.18, 'square', 0.2), i * 110)); break;
    case 'alarme': [880, 660, 880, 660].forEach((f, i) => setTimeout(() => tom(f, f, 0.12, 'square', 0.16), i * 130)); break;
    case 'morte': tom(400, 60, 0.4, 'sawtooth', 0.2); break;
    case 'erro': tom(160, 120, 0.15, 'square', 0.15); break;
  }
}

// ---------------------------------------------------------------------
//  Rádio e avisos
// ---------------------------------------------------------------------
const radioEl = $('radio');
function radio(time, quem, txt) {
  if (J.demo) return;
  const d = document.createElement('div');
  d.className = 'msg ' + (time === AZUL ? 'azul' : 'caos');
  const b = document.createElement('b'); b.textContent = quem + ':';
  d.append(b, ' ' + txt);
  radioEl.prepend(d);
  while (radioEl.children.length > 5) radioEl.lastChild.remove();
  setTimeout(() => d.classList.add('velha'), 9000);
}
let avisoT = null;
function aviso(txt, cor) {
  if (J.demo) return;
  const a = $('aviso'); a.textContent = txt; a.style.color = cor || '#fff';
  a.classList.remove('mostra'); void a.offsetWidth; a.classList.add('mostra');
  clearTimeout(avisoT); avisoT = setTimeout(() => a.classList.remove('mostra'), 2600);
}

// ---------------------------------------------------------------------
//  Criação de entidades
// ---------------------------------------------------------------------
function criarUnidade(cls, time, ehJogador) {
  const c = CLASSES[cls];
  const u = {
    id: idSeq++, cls, c, time, ehJogador, x: 0, y: 0, vx: 0, vy: 0, hp: c.hp, hpMax: c.hp, r: c.raio,
    vivo: true, respawn: 0, cd: 0, habT: 2, face: 1, walk: 0, flash: 0, lento: 0, marcado: 0, turbo: 0,
    atordoado: 0, investida: 0, invDir: [1, 0], invHit: null, atkAnim: 0, invuln: 0, carregando: null,
    papel: 'defender', alvo: null, desejo: [0, 0], mira: null,
    ia: { tAlvo: 0, tCam: 0, tInt: 0, cam: null, ci: 0, gx: 0, gy: 0, tPresa: 0, px: 0, py: 0, desvio: 0, dAng: 0, bloq: null },
  };
  posicionarNaBase(u);
  J.unidades.push(u);
  return u;
}
function posicionarNaBase(u) {
  const c = M.casas[u.time];
  for (let k = 0; k < 30; k++) {
    const a = Math.random() * Math.PI * 2, r = 1 + Math.random() * 1.6;
    const x = c.x + Math.cos(a) * r, y = c.y + Math.sin(a) * r;
    if (livre(x, y, u.r)) { u.x = x; u.y = y; return; }
  }
  u.x = c.x; u.y = c.y;
}
let torreSeq = 1;
function criarTorre(time, tipo, x, y, opts = {}) {
  const d = TORRES[tipo];
  const t = { id: torreSeq++, ehTorre: true, tipo, time, x, y, hp: d.hp, hpMax: d.hp, cd: 0.5, ang: time === AZUL ? -0.4 : 2.7, recuo: 0, flash: 0, solido: opts.solido !== false, ttl: d.ttl || 0, morta: false, tx: Math.floor(x), ty: Math.floor(y), r: 0.45 };
  if (t.solido) M.torre[idx(t.tx, t.ty)] = t;
  J.torres.push(t);
  return t;
}
function podeConstruir(time, tipo, tx, ty, semOuro) {
  if (!dentro(tx, ty)) return { ok: false, motivo: 'Fora do mapa' };
  const i = idx(tx, ty);
  if (M.tipo[i] === 1 || M.tipo[i] === 2) return { ok: false, motivo: 'Não dá pra construir na água' };
  if (M.obst[i] || M.torre[i]) return { ok: false, motivo: 'Lugar ocupado' };
  const d = tx - ty;
  if ((time === AZUL && d > -2) || (time === CAOS && d < 2)) return { ok: false, motivo: 'Só no seu lado do rio' };
  for (const c of M.casas) if (Math.hypot(tx + 0.5 - c.x, ty + 0.5 - c.y) < 2) return { ok: false, motivo: 'Muito perto da bandeira' };
  if (J.torres.filter(t => t.time === time && t.tipo !== 'mini').length >= MAX_TORRES) return { ok: false, motivo: 'Limite de torres' };
  if (!semOuro && J.ouro[time] < TORRES[tipo].custo) return { ok: false, motivo: 'Ouro insuficiente' };
  for (const u of J.unidades) if (u.vivo && Math.abs(u.x - tx - 0.5) < 0.5 + u.r && Math.abs(u.y - ty - 0.5) < 0.5 + u.r) return { ok: false, motivo: 'Tem alguém em cima' };
  // não pode fechar todos os caminhos
  M.torre[i] = { solido: true, time };
  const [ax, ay] = [Math.floor(M.casas[0].x), Math.floor(M.casas[0].y)], [bx, by] = [Math.floor(M.casas[1].x), Math.floor(M.casas[1].y)];
  const ok = conectado(ax, ay, bx, by);
  M.torre[i] = null;
  if (!ok) return { ok: false, motivo: 'Não pode fechar todos os caminhos' };
  return { ok: true };
}
function construir(time, tipo, tx, ty) {
  const r = podeConstruir(time, tipo, tx, ty);
  if (!r.ok) return false;
  J.ouro[time] -= TORRES[tipo].custo;
  criarTorre(time, tipo, tx + 0.5, ty + 0.5);
  for (let k = 0; k < 10; k++) particula('poeira', tx + 0.5 + (Math.random() - 0.5), ty + 0.5 + (Math.random() - 0.5), 0.1, { cor: '#d8c7a6' });
  som('construir', tx, ty);
  return true;
}

// ---------------------------------------------------------------------
//  Partículas e textos
// ---------------------------------------------------------------------
function particula(tipo, x, y, z, o = {}) {
  if (J.parts.length > 500) return;
  J.parts.push({
    tipo, x, y, z, vx: o.vx ?? (Math.random() - 0.5) * 2, vy: o.vy ?? (Math.random() - 0.5) * 2, vz: o.vz ?? (1 + Math.random() * 2),
    vida: o.vida ?? (0.4 + Math.random() * 0.4), max: 0, cor: o.cor || '#fff', tam: o.tam ?? 1, x2: o.x2, y2: o.y2,
  });
  J.parts[J.parts.length - 1].max = J.parts[J.parts.length - 1].vida;
}
const ONOMA = ['POW!', 'BAM!', 'TUM!', 'CRÁS!', 'PÁ!'];
function texto(x, y, txt, cor, tam = 1) { J.textos.push({ x, y, z: 1.5, txt, cor, tam, vida: 0.9 }); }

// ---------------------------------------------------------------------
//  Combate
// ---------------------------------------------------------------------
function inimigos(time) { return J.unidades.filter(u => u.vivo && u.time !== time); }
function dano(alvo, q, fonte) {
  if (alvo.ehTorre) {
    if (alvo.morta) return;
    alvo.hp -= q; alvo.flash = 0.1;
    if (alvo.hp <= 0) destruirTorre(alvo, fonte);
    return;
  }
  if (!alvo.vivo || alvo.invuln > 0) return;
  if (alvo.marcado > 0) q *= 1.25;
  alvo.hp -= q; alvo.flash = 0.1;
  if (alvo.ehJogador) { J.tremor = Math.max(J.tremor, 0.25); $('dano').classList.remove('pisca'); void $('dano').offsetWidth; $('dano').classList.add('pisca'); }
  if (q >= 24 && Math.random() < 0.6) texto(alvo.x, alvo.y, escolha(ONOMA), '#ffd23f', 1);
  if (alvo.hp <= 0) morrer(alvo, fonte);
}
function morrer(u, fonte) {
  u.vivo = false; u.hp = 0; u.respawn = u.ehJogador ? 5 : 6; u.investida = 0; u.turbo = 0;
  J.ouro[1 - u.time] += 15;
  texto(u.x, u.y, 'KO!', '#ffffff', 1.4);
  for (let k = 0; k < 14; k++) particula('estrela', u.x, u.y, 0.8, { cor: k % 2 ? '#ffd23f' : '#ffffff', vx: (Math.random() - 0.5) * 5, vy: (Math.random() - 0.5) * 5, vz: 2 + Math.random() * 3 });
  for (let k = 0; k < 8; k++) particula('fumaca', u.x, u.y, 0.3, { cor: '#bdb6c9', tam: 1.4 });
  som('morte', u.x, u.y);
  J.cmd[u.time].registrarMorte(u.x, u.y);
  J.cmd[u.time].perdeuCorredor(u);
  if (u.carregando) soltarBandeira(u);
  if (fonte && fonte.ehJogador) J.stats.abates++;
  if (u.ehJogador) { J.stats.mortes++; aviso('Você caiu! Volta em 5 segundos', '#ff8a7a'); }
}
function destruirTorre(t, fonte) {
  t.morta = true; t.hp = 0;
  if (M.torre[idx(t.tx, t.ty)] === t) M.torre[idx(t.tx, t.ty)] = null;
  J.torres = J.torres.filter(o => o !== t);
  if (t.tipo !== 'mini') J.ouro[1 - t.time] += 25;
  explosaoVisual(t.x, t.y, 1.4);
  texto(t.x, t.y, 'CRÁS!', '#ffffff', 1.5);
  if (t.tipo !== 'mini' && t.time === AZUL) radio(AZUL, 'Rádio Trovão', `Perdemos um ${TORRES[t.tipo].nome}!`);
  if (fonte && fonte.time === AZUL && t.tipo !== 'mini') J.stats.torres++;
}
function explosaoVisual(x, y, s) {
  for (let k = 0; k < 10 * s; k++) particula('fogo', x, y, 0.3, { cor: escolha(['#ffd23f', '#ff8c2a', '#ff5a36']), vx: (Math.random() - 0.5) * 4 * s, vy: (Math.random() - 0.5) * 4 * s, vz: 1 + Math.random() * 3, tam: 1.2 * s });
  for (let k = 0; k < 8 * s; k++) particula('fumaca', x + (Math.random() - 0.5) * s, y + (Math.random() - 0.5) * s, 0.4, { cor: '#8d879a', tam: 1.6 * s, vida: 0.8 + Math.random() * 0.5 });
  particula('anel', x, y, 0, { vx: 0, vy: 0, vz: 0, vida: 0.35, tam: s * 1.6, cor: '#fff3c4' });
  som('boom', x, y);
  if (J.jogador && Math.hypot(x - J.jogador.x, y - J.jogador.y) < 6) J.tremor = Math.max(J.tremor, 0.3 * s);
}
function explodir(x, y, raio, q, estrut, time, fonte, soUnidades) {
  explosaoVisual(x, y, raio / 1.3);
  for (const u of J.unidades) if (u.vivo && u.time !== time) { const d = Math.hypot(u.x - x, u.y - y); if (d < raio + u.r) dano(u, q * (1 - 0.5 * d / (raio + u.r)), fonte); }
  if (!soUnidades) for (const t of [...J.torres]) if (t.time !== time && Math.hypot(t.x - x, t.y - y) < raio + 0.4) dano(t, q * estrut, fonte);
}

function atacar(u, ax, ay) {
  if (u.cd > 0 || u.atordoado > 0 || !u.vivo || u.investida > 0) return false;
  const c = u.c;
  u.cd = c.cd; u.atkAnim = 1;
  let dx = ax - u.x, dy = ay - u.y; const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
  virar(u, dx, dy);
  if (c.ataque === 'melee') {
    let acertou = false;
    for (const e of J.unidades) {
      if (!e.vivo || e.time === u.time) continue;
      const ex = e.x - u.x, ey = e.y - u.y, ed = Math.hypot(ex, ey);
      if (ed < c.alcance + e.r && (ex * dx + ey * dy) / (ed || 1) > 0.2) { dano(e, c.dano, u); empurrar(e, ex / (ed || 1) * 0.25, ey / (ed || 1) * 0.25); acertou = true; }
    }
    for (const t of [...J.torres]) {
      if (t.time === u.time) continue;
      const ex = t.x - u.x, ey = t.y - u.y, ed = Math.hypot(ex, ey);
      if (ed < c.alcance + 0.5 && (ex * dx + ey * dy) / (ed || 1) > 0.1) { dano(t, c.dano * c.estrut, u); acertou = true; }
    }
    particula('corte', u.x + dx * 0.7, u.y + dy * 0.7, 0.7, { vx: dx, vy: dy, vz: 0, vida: 0.15, cor: '#ffffff', tam: c.alcance });
    if (acertou) { som('golpe', u.x, u.y); for (let k = 0; k < 4; k++) particula('faisca', u.x + dx, u.y + dy, 0.7, { cor: '#fff7c2', vx: dx * 3 + (Math.random() - .5) * 3, vy: dy * 3 + (Math.random() - .5) * 3 }); }
  } else if (c.ataque === 'bomba') {
    const alc = Math.min(d, c.alcance);
    criarProjetil(u, u.x, u.y, u.x + dx * alc, u.y + dy * alc, { tipo: 'bomba', arco: true, vel: c.projVel, dano: c.dano, splash: c.splash, estrut: c.estrut });
  } else {
    criarProjetil(u, u.x, u.y, ax, ay, { tipo: c.proj, vel: c.projVel, dano: c.dano, alcance: c.alcance + 1, estrut: c.estrut });
    som('tiro', u.x, u.y);
  }
  return true;
}
function virar(u, dx, dy) { const sx = dx - dy; if (Math.abs(sx) > 0.05) u.face = sx > 0 ? 1 : -1; }
function empurrar(u, dx, dy) { mover(u, dx, dy); }

function usarHab(u, ax, ay) {
  if (u.habT > 0 || !u.vivo || u.atordoado > 0) return false;
  const c = u.c;
  let dx = ax - u.x, dy = ay - u.y; const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
  switch (c.hab) {
    case 'investida': u.investida = 0.38; u.invDir = [dx, dy]; u.invHit = new Set(); virar(u, dx, dy); break;
    case 'turbo': u.turbo = 2.6; break;
    case 'tiroCarregado':
      criarProjetil(u, u.x, u.y, ax, ay, { tipo: 'carregado', vel: 22, dano: c.dano * 2.8, alcance: 11, perfura: 4, estrut: c.estrut });
      virar(u, dx, dy); u.atkAnim = 1;
      break;
    case 'torreta': {
      let px = u.x + dx, py = u.y + dy;
      if (!livre(px, py, 0.3)) { px = u.x; py = u.y; }
      const t = criarTorre(u.time, 'mini', px, py, { solido: false });
      t.ttl = TORRES.mini.ttl;
      break;
    }
    case 'bombao': {
      const alc = Math.min(d, 6.5);
      criarProjetil(u, u.x, u.y, u.x + dx * alc, u.y + dy * alc, { tipo: 'bombao', arco: true, vel: 9, dano: 60, splash: 2.1, estrut: 2.2 });
      virar(u, dx, dy); u.atkAnim = 1;
      break;
    }
    case 'curaArea':
      for (const o of J.unidades) if (o.vivo && o.time === u.time && dist(o, u) < 3.8) { o.hp = Math.min(o.hpMax, o.hp + 70); for (let k = 0; k < 4; k++) particula('cura', o.x, o.y, 0.8, { cor: '#4fd16a', vz: 1.5 }); }
      particula('anel', u.x, u.y, 0, { vx: 0, vy: 0, vz: 0, vida: 0.5, tam: 3.8, cor: '#7cff9a' });
      break;
  }
  u.habT = c.habCd;
  som('hab', u.x, u.y);
  return true;
}

function criarProjetil(dono, x, y, ax, ay, o) {
  const dx = ax - x, dy = ay - y, d = Math.hypot(dx, dy) || 1;
  const p = { time: dono.time, dono, x, y, z: 0.7, tipo: o.tipo, dano: o.dano, estrut: o.estrut || 1, splash: o.splash || 0, lento: o.lento || 0, perfura: o.perfura || 0, hit: null, vivo: true, soUnidades: !!o.soUnidades };
  if (o.arco) { Object.assign(p, { arco: true, sx: x, sy: y, tx: ax, ty: ay, dur: Math.max(0.35, d / o.vel), t: 0, alt: 1.2 + d * 0.2 }); }
  else { p.vx = dx / d * o.vel; p.vy = dy / d * o.vel; p.resta = o.alcance || 8; }
  J.projeteis.push(p);
  return p;
}
function atualizarProjeteis(dt) {
  for (const p of J.projeteis) {
    if (!p.vivo) continue;
    if (p.arco) {
      p.t += dt / p.dur;
      const k = Math.min(1, p.t);
      p.x = p.sx + (p.tx - p.sx) * k; p.y = p.sy + (p.ty - p.sy) * k; p.z = 0.5 + 4 * p.alt * k * (1 - k);
      if (p.tipo !== 'bala' && Math.random() < 0.5) particula('fumaca', p.x, p.y, p.z, { cor: '#cfc8d8', tam: 0.6, vida: 0.4, vz: 0.3 });
      if (p.t >= 1) { p.vivo = false; explodir(p.x, p.y, p.splash, p.dano, p.estrut, p.time, p.dono, p.soUnidades); }
      continue;
    }
    const passos = Math.ceil(Math.hypot(p.vx, p.vy) * dt / 0.2);
    for (let s = 0; s < passos && p.vivo; s++) {
      const sx = p.vx * dt / passos, sy = p.vy * dt / passos;
      p.x += sx; p.y += sy; p.resta -= Math.hypot(sx, sy);
      if (p.resta <= 0) { p.vivo = false; break; }
      const tx = Math.floor(p.x), ty = Math.floor(p.y);
      if (!dentro(tx, ty)) { p.vivo = false; break; }
      const ob = M.obst[idx(tx, ty)];
      if (ob) { p.vivo = false; particula('poeira', p.x, p.y, 0.6, { cor: '#d8c7a6' }); break; }
      for (const u of J.unidades) {
        if (!u.vivo || u.time === p.time || (p.hit && p.hit.has(u))) continue;
        if (Math.hypot(u.x - p.x, u.y - p.y) < u.r + 0.2) {
          dano(u, p.dano, p.dono);
          if (p.lento) u.lento = Math.max(u.lento, p.lento);
          impacto(p);
          if (p.perfura > 0) { p.perfura--; (p.hit = p.hit || new Set()).add(u); }
          else { p.vivo = false; break; }
        }
      }
      if (!p.vivo || p.soUnidades) continue;
      for (const t of J.torres) {
        if (t.time === p.time || (p.hit && p.hit.has(t))) continue;
        if (Math.abs(t.x - p.x) < 0.45 && Math.abs(t.y - p.y) < 0.45) {
          dano(t, p.dano * p.estrut, p.dono); impacto(p);
          if (p.perfura > 0) { p.perfura--; (p.hit = p.hit || new Set()).add(t); } else { p.vivo = false; }
          break;
        }
      }
    }
  }
  J.projeteis = J.projeteis.filter(p => p.vivo);
}
function impacto(p) {
  const cor = p.tipo === 'gelo' ? '#bff3ff' : p.tipo === 'seringa' ? '#9cff8a' : '#fff1b8';
  for (let k = 0; k < 4; k++) particula('faisca', p.x, p.y, p.z, { cor });
  if (p.tipo === 'gelo') som('gelo', p.x, p.y);
}

// ---------------------------------------------------------------------
//  Movimento
// ---------------------------------------------------------------------
function mover(u, dx, dy) {
  const nx = u.x + dx; if (livre(nx, u.y, u.r)) u.x = nx;
  const ny = u.y + dy; if (livre(u.x, ny, u.r)) u.y = ny;
}
function velocidade(u) {
  let v = u.c.vel;
  if (u.lento > 0) v *= 0.5;
  if (u.turbo > 0) v *= 1.75;
  if (u.carregando) v *= 0.85;
  return v;
}

// ---------------------------------------------------------------------
//  Bandeiras
// ---------------------------------------------------------------------
function criarBandeiras() {
  J.bandeiras = [0, 1].map(t => ({ time: t, x: M.casas[t].x, y: M.casas[t].y, portador: null, caida: false, tCaida: 0, get emCasa() { return !this.portador && !this.caida; } }));
}
function soltarBandeira(u) {
  const b = u.carregando; u.carregando = null;
  b.portador = null; b.caida = true; b.tCaida = 12;
  const [tx, ty] = tileLivrePerto(u.x, u.y);
  b.x = solidoT(Math.floor(u.x), Math.floor(u.y)) ? tx + 0.5 : u.x; b.y = solidoT(Math.floor(u.x), Math.floor(u.y)) ? ty + 0.5 : u.y;
  J.cmd[0].evento(); J.cmd[1].evento();
  if (b.time === AZUL) aviso('O ladrão caiu! Recupere sua bandeira!', '#8cc0ff');
  else aviso('A bandeira do Caos caiu no chão!', '#ffd23f');
}
function voltarBandeira(b, quem) {
  b.portador = null; b.caida = false; b.x = M.casas[b.time].x; b.y = M.casas[b.time].y;
  if (quem) { J.ouro[b.time] += 10; if (quem.ehJogador) J.stats.resgates++; }
  J.cmd[0].evento(); J.cmd[1].evento();
  if (b.time === AZUL) aviso('Sua bandeira voltou para a base', '#8cc0ff');
  else radio(CAOS, 'Capitão Caos', 'Bandeira de volta em casa. Ninguém mexe nela de novo!');
}
function pegarBandeira(b, u) {
  b.portador = u; b.caida = false; u.carregando = b;
  som('pegar', u.x, u.y);
  J.cmd[0].evento(); J.cmd[1].evento();
  if (b.time === AZUL) { aviso('ROUBARAM SUA BANDEIRA!', '#ff6a5a'); som('alarme'); }
  else {
    if (u.ehJogador) aviso('Você pegou a bandeira! Corre pra base!', '#ffd23f');
    else aviso(`${u.c.nome} pegou a bandeira do Caos!`, '#ffd23f');
    J.cmd[CAOS].falar(escolha(['Pegaram nossa bandeira! TODO MUNDO atrás dele!', 'Ladrão na área! Peguem ele!']), true);
  }
  if (u.time === CAOS) J.cmd[CAOS].falar(`É NOSSA! ${u.c.nome}, corre pra casa! Escolta, cola nele!`, true);
}
function pontuar(time, u) {
  J.placar[time]++;
  J.ouro[time] += 60;
  const b = u.carregando; u.carregando = null;
  b.portador = null; b.caida = false; b.x = M.casas[b.time].x; b.y = M.casas[b.time].y;
  explosaoVisual(u.x, u.y, 1.2);
  for (let k = 0; k < 30; k++) particula('confete', u.x, u.y, 1.5, { cor: escolha(['#ffd23f', TIMES[time].cor, '#ffffff', TIMES[time].claro]), vx: (Math.random() - 0.5) * 6, vy: (Math.random() - 0.5) * 6, vz: 3 + Math.random() * 4, vida: 1.4 });
  for (const c of J.cmd) { c.fase = 'reunir'; c.tFase = 0; c.evento(); }
  som('ponto');
  if (u.ehJogador) J.stats.capturas++;
  if (time === AZUL) { aviso('PONTO DO TROVÃO!', '#8cc0ff'); J.cmd[CAOS].falar(escolha(['NÃÃÃO! Reforcem a defesa, seus inúteis!', 'Isso não vai ficar assim...']), true); }
  else { aviso('O CAOS PONTUOU!', '#ff8a7a'); J.cmd[CAOS].falar('HAHAHA! Mais uma pra coleção!', true); }
  atualizarPlacar();
  if (J.placar[time] >= PONTOS_VITORIA && !J.demo) fimDeJogo(time);
  if (J.demo && J.placar[time] >= PONTOS_VITORIA) J.placar = [0, 0];
}
function atualizarBandeiras(dt) {
  for (const b of J.bandeiras) {
    if (b.portador) {
      const p = b.portador; b.x = p.x; b.y = p.y;
      const minha = J.bandeiras[p.time];
      if (minha.emCasa && Math.hypot(p.x - M.casas[p.time].x, p.y - M.casas[p.time].y) < 1.3) pontuar(p.time, p);
      continue;
    }
    if (b.caida) {
      b.tCaida -= dt;
      if (b.tCaida <= 0) { voltarBandeira(b, null); continue; }
    }
    for (const u of J.unidades) {
      if (!u.vivo || u.atordoado > 0 || Math.hypot(u.x - b.x, u.y - b.y) > 0.85) continue;
      if (u.time === b.time) { if (b.caida) { voltarBandeira(b, u); break; } }
      else if (!u.carregando) { pegarBandeira(b, u); break; }
    }
  }
}

// ---------------------------------------------------------------------
//  Torres
// ---------------------------------------------------------------------
function alvoTorre(t, alcance) {
  let melhor = null, ms = Infinity;
  for (const u of J.unidades) {
    if (!u.vivo || u.time === t.time) continue;
    const d = Math.hypot(u.x - t.x, u.y - t.y);
    if (d > alcance) continue;
    const s = d - (u.carregando ? 4 : 0);
    if (s < ms) { ms = s; melhor = u; }
  }
  return melhor;
}
function atualizarTorres(dt) {
  for (const t of [...J.torres]) {
    t.flash -= dt; t.recuo = Math.max(0, t.recuo - dt * 4);
    if (t.ttl) { t.ttl -= dt; if (t.ttl <= 0) { destruirTorre(t, null); continue; } }
    const d = TORRES[t.tipo];
    t.cd -= dt;
    switch (t.tipo) {
      case 'canhao': case 'gelo': case 'mini': {
        const a = alvoTorre(t, d.alcance);
        if (!a) break;
        const dd = Math.hypot(a.x - t.x, a.y - t.y);
        const vel = t.tipo === 'canhao' ? 9 : t.tipo === 'gelo' ? 13 : 16;
        const lead = dd / vel * 0.8;
        const ax = a.x + a.vx * lead, ay = a.y + a.vy * lead;
        const alvoAng = angTela(ax - t.x, ay - t.y);
        let da = alvoAng - t.ang; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2;
        t.ang += clamp(da, -dt * 6, dt * 6);
        if (t.cd <= 0 && Math.abs(da) < 0.5) {
          t.cd = d.cd; t.recuo = 1;
          if (t.tipo === 'canhao') { criarProjetil(t, t.x, t.y, ax, ay, { tipo: 'bala', arco: true, vel, dano: d.dano, splash: d.splash, soUnidades: true }); som('boom', t.x, t.y); }
          else criarProjetil(t, t.x, t.y, ax, ay, { tipo: t.tipo === 'gelo' ? 'gelo' : 'projetil', vel, dano: d.dano, alcance: d.alcance + 1.5, lento: d.lento || 0, soUnidades: true });
          if (t.tipo === 'mini') som('tiro', t.x, t.y);
        }
        break;
      }
      case 'tesla': {
        if (t.cd > 0) break;
        let a = alvoTorre(t, d.alcance);
        if (!a) break;
        t.cd = d.cd;
        const atingidos = new Set();
        let px = t.x, py = t.y, pz = 1.6;
        for (let k = 0; k < d.cadeia && a; k++) {
          atingidos.add(a);
          J.raios.push({ x1: px, y1: py, z1: pz, x2: a.x, y2: a.y, z2: 0.8, vida: 0.18 });
          dano(a, d.dano, t);
          px = a.x; py = a.y; pz = 0.8;
          let prox = null, md = 2.2;
          for (const u of J.unidades) if (u.vivo && u.time !== t.time && !atingidos.has(u)) { const dd = Math.hypot(u.x - px, u.y - py); if (dd < md) { md = dd; prox = u; } }
          a = prox;
        }
        som('zap', t.x, t.y);
        break;
      }
      case 'radar': {
        t.ang += dt * 2;
        for (const u of J.unidades) if (u.vivo && u.time !== t.time && Math.hypot(u.x - t.x, u.y - t.y) < d.alcance) {
          if (u.marcado <= 0 && t.time === AZUL && (!t.tAviso || J.t - t.tAviso > 8)) {
            t.tAviso = J.t;
            const pista = u.x + u.y < 28 ? 'de cima' : u.x + u.y > 44 ? 'de baixo' : 'do meio';
            radio(AZUL, 'Radar', `${u.c.nome} entrou na área ${pista}!`);
          }
          u.marcado = 0.6;
        }
        break;
      }
      case 'cura': {
        for (const u of J.unidades) if (u.vivo && u.time === t.time && Math.hypot(u.x - t.x, u.y - t.y) < d.alcance && u.hp < u.hpMax) {
          u.hp = Math.min(u.hpMax, u.hp + d.cura * dt);
          if (Math.random() < dt * 3) particula('cura', u.x, u.y, 0.8, { cor: '#4fd16a', vz: 1.2 });
        }
        for (const o of J.torres) if (o !== t && o.time === t.time && Math.hypot(o.x - t.x, o.y - t.y) < d.alcance) o.hp = Math.min(o.hpMax, o.hp + 5 * dt);
        break;
      }
    }
  }
}

// ---------------------------------------------------------------------
//  Unidades
// ---------------------------------------------------------------------
function atualizarUnidade(u, dt) {
  if (!u.vivo) {
    u.respawn -= dt;
    if (u.respawn <= 0) {
      u.vivo = true; u.hp = u.hpMax; u.invuln = 1.5; u.lento = 0; u.atordoado = 0; u.turbo = 0; u.habT = Math.min(u.habT, 2);
      u.ia.cam = null; u.alvo = null;
      posicionarNaBase(u);
      if (u.ehJogador) aviso('De volta à luta!', '#8cc0ff');
      J.cmd[u.time].evento();
    }
    return;
  }
  u.cd -= dt; u.habT -= dt; u.flash -= dt; u.lento -= dt; u.marcado -= dt; u.turbo -= dt; u.atordoado -= dt; u.invuln -= dt;
  u.atkAnim = Math.max(0, u.atkAnim - dt * 5);
  let mx = 0, my = 0;
  if (u.atordoado > 0) { }
  else if (u.investida > 0) {
    u.investida -= dt;
    const [dx, dy] = u.invDir, sp = 11 * dt;
    const ox = u.x, oy = u.y;
    mover(u, dx * sp, dy * sp);
    if (Math.random() < 0.6) particula('poeira', u.x, u.y, 0.1, { cor: '#e8dcc0' });
    for (const e of J.unidades) {
      if (!e.vivo || e.time === u.time || u.invHit.has(e)) continue;
      if (Math.hypot(e.x - u.x, e.y - u.y) < u.r + e.r + 0.35) {
        u.invHit.add(e); dano(e, 30, u); e.atordoado = Math.max(e.atordoado, 1); e.investida = 0;
        for (let k = 0; k < 6; k++) mover(e, dx * 0.22, dy * 0.22);
        texto(e.x, e.y, 'BAM!', '#ffd23f', 1.3); som('golpe', e.x, e.y);
      }
    }
    // bateu em torre ou parede
    if (Math.hypot(u.x - ox, u.y - oy) < sp * 0.3) {
      const t = M.torre[idx(clamp(Math.floor(u.x + dx * 0.8), 0, N - 1), clamp(Math.floor(u.y + dy * 0.8), 0, N - 1))];
      if (t && t.time !== u.time) { dano(t, 45 * u.c.estrut, u); texto(t.x, t.y, 'TUM!', '#ffffff', 1.3); J.tremor = Math.max(J.tremor, u.ehJogador ? 0.25 : 0); }
      u.investida = 0;
    }
    u.vx = dx * 11; u.vy = dy * 11;
  } else if (u.ehJogador) {
    [mx, my] = entradaMovimento();
  } else {
    pensar(u, dt);
    [mx, my] = u.desejo;
  }
  if (u.investida <= 0) {
    const v = u.atordoado > 0 ? 0 : velocidade(u), k = Math.min(1, dt * 14);
    u.vx += (mx * v - u.vx) * k; u.vy += (my * v - u.vy) * k;
    mover(u, u.vx * dt, u.vy * dt);
    if (Math.abs(mx) + Math.abs(my) > 0.1 && u.atkAnim <= 0.3) virar(u, mx, my);
  }
  // empurrão entre inimigos (corpo)
  for (const o of J.unidades) {
    if (o === u || !o.vivo || o.time === u.time) continue;
    const dx = u.x - o.x, dy = u.y - o.y, d = Math.hypot(dx, dy), m = u.r + o.r;
    if (d < m && d > 0.001) mover(u, dx / d * (m - d) * 0.5, dy / d * (m - d) * 0.5);
  }
  const sp = Math.hypot(u.vx, u.vy);
  u.walk += sp * dt * 3.2;
  if (u.turbo > 0 && sp > 1 && Math.random() < 0.5) particula('poeira', u.x, u.y, 0.1, { cor: '#fff1b8', vz: 0.4 });
  // base cura
  const casa = M.casas[u.time];
  if (Math.hypot(u.x - casa.x, u.y - casa.y) < 2.6 && u.hp < u.hpMax) u.hp = Math.min(u.hpMax, u.hp + 22 * dt);
  // aura do médico
  if (u.cls === 'remendo') for (const o of J.unidades) if (o.vivo && o.time === u.time && o !== u && dist(o, u) < 3) o.hp = Math.min(o.hpMax, o.hp + 4 * dt);
}

// ---------------------------------------------------------------------
//  Entrada (teclado, mouse, toque)
// ---------------------------------------------------------------------
const teclas = {};
const mouse = { x: 0, y: 0, wx: 0, wy: 0, apertado: false, dentro: false };
const joy = { ativo: false, id: null, cx: 0, cy: 0, x: 0, y: 0 };
let toqueAtaque = false;

function telaParaMundo(sx, sy) {
  const [cx, cy] = iso(J.cam.x, J.cam.y);
  const px = (sx - W / 2) / Z + cx, py = (sy - H / 2) / Z + cy;
  return [(px / HW + py / HH) / 2, (py / HH - px / HW) / 2];
}
function entradaMovimento() {
  let sx = 0, sy = 0;
  if (teclas.KeyW || teclas.ArrowUp) sy -= 1;
  if (teclas.KeyS || teclas.ArrowDown) sy += 1;
  if (teclas.KeyA || teclas.ArrowLeft) sx -= 1;
  if (teclas.KeyD || teclas.ArrowRight) sx += 1;
  if (joy.ativo) { sx = joy.x; sy = joy.y; }
  if (!sx && !sy) return [0, 0];
  let wx = (sx + sy) * 0.7071, wy = (sy - sx) * 0.7071;
  const m = Math.hypot(wx, wy); const k = joy.ativo ? Math.min(1, m) / m : 1 / m;
  return [wx * k, wy * k];
}
function alvoAutomatico(u, raio) {
  let melhor = null, ms = Infinity;
  for (const e of J.unidades) { if (!e.vivo || e.time === u.time) continue; const d = dist(e, u) - (e.carregando ? 3 : 0); if (d < raio && d < ms) { ms = d; melhor = e; } }
  if (melhor) return melhor;
  for (const t of J.torres) { if (t.time === u.time) continue; const d = dist(t, u); if (d < raio && d < ms) { ms = d; melhor = t; } }
  return melhor;
}
function miraJogador(u) {
  if (TOQUE) {
    const a = alvoAutomatico(u, u.c.alcance + 2.5);
    if (a) return [a.x, a.y];
    const sx = u.face; return [u.x + sx * 0.7 + (u.vx || 0) * 0.3, u.y - sx * 0.7 + (u.vy || 0) * 0.3];
  }
  return [mouse.wx, mouse.wy];
}
function controleJogador() {
  const u = J.jogador;
  if (!u || !u.vivo || J.construindo) return;
  if (mouse.apertado || toqueAtaque) { const [ax, ay] = miraJogador(u); atacar(u, ax, ay); }
}
function habilidadeJogador() {
  const u = J.jogador;
  if (!u || !u.vivo || J.estado !== 'jogo') return;
  const [ax, ay] = miraJogador(u);
  if (!usarHab(u, ax, ay)) som('erro');
}

addEventListener('keydown', e => {
  teclas[e.code] = true;
  if (J.estado === 'jogo') {
    if (e.code.startsWith('Digit')) { const k = +e.code.slice(5) - 1; if (k >= 0 && k < ORDEM_TORRES.length) selecionarTorre(ORDEM_TORRES[k]); }
    if (e.code === 'KeyQ' || e.code === 'KeyE' || e.code === 'Space') { habilidadeJogador(); e.preventDefault(); }
    if (e.code === 'KeyI') { J.rotulos = !J.rotulos; aviso(J.rotulos ? 'Tática inimiga: visível' : 'Tática inimiga: escondida'); }
    if (e.code === 'Escape') { if (J.construindo) selecionarTorre(null); else pausar(true); }
    if (e.code === 'KeyP') pausar(true);
  } else if (J.estado === 'pausa' && (e.code === 'Escape' || e.code === 'KeyP')) pausar(false);
  if (e.code === 'KeyM') alternarSom();
});
addEventListener('keyup', e => { teclas[e.code] = false; });
addEventListener('blur', () => { for (const k in teclas) teclas[k] = false; mouse.apertado = false; });
tela.addEventListener('mousemove', e => { mouse.x = e.clientX; mouse.y = e.clientY; mouse.dentro = true; });
tela.addEventListener('mousedown', e => {
  audio();
  if (J.estado !== 'jogo') return;
  if (e.button === 2) { selecionarTorre(null); return; }
  if (J.construindo) { tentarConstruirEm(mouse.wx, mouse.wy, e.shiftKey); return; }
  mouse.apertado = true;
});
addEventListener('mouseup', () => { mouse.apertado = false; });
tela.addEventListener('contextmenu', e => e.preventDefault());

// toque
const joyEl = $('joy'), joyBola = $('joyBola');
tela.addEventListener('touchstart', e => {
  audio();
  if (J.estado !== 'jogo') return;
  for (const t of e.changedTouches) {
    if (J.construindo && t.clientX > W * 0.35) { const [wx, wy] = telaParaMundo(t.clientX, t.clientY); tentarConstruirEm(wx, wy, false); continue; }
    if (t.clientX < W * 0.5 && !joy.ativo) {
      joy.ativo = true; joy.id = t.identifier; joy.cx = t.clientX; joy.cy = t.clientY; joy.x = 0; joy.y = 0;
      joyEl.style.left = (t.clientX - 60) + 'px'; joyEl.style.top = (t.clientY - 60) + 'px'; joyEl.classList.add('ativo');
    }
  }
  e.preventDefault();
}, { passive: false });
tela.addEventListener('touchmove', e => {
  for (const t of e.changedTouches) if (t.identifier === joy.id) {
    let dx = t.clientX - joy.cx, dy = t.clientY - joy.cy; const d = Math.hypot(dx, dy), m = 50;
    if (d > m) { dx = dx / d * m; dy = dy / d * m; }
    joy.x = dx / m; joy.y = dy / m;
    joyBola.style.transform = `translate(${dx}px, ${dy}px)`;
  }
  e.preventDefault();
}, { passive: false });
const fimToque = e => { for (const t of e.changedTouches) if (t.identifier === joy.id) { joy.ativo = false; joy.id = null; joy.x = joy.y = 0; joyEl.classList.remove('ativo'); joyBola.style.transform = ''; } };
tela.addEventListener('touchend', fimToque); tela.addEventListener('touchcancel', fimToque);
const segurar = (el, on, off) => {
  el.addEventListener('touchstart', e => { audio(); on(); e.preventDefault(); }, { passive: false });
  el.addEventListener('touchend', e => { off && off(); e.preventDefault(); });
  el.addEventListener('mousedown', e => { audio(); on(); });
  el.addEventListener('mouseup', () => off && off());
  el.addEventListener('mouseleave', () => off && off());
};
segurar($('btAtaque'), () => { toqueAtaque = true; }, () => { toqueAtaque = false; });
segurar($('btHab'), () => habilidadeJogador());

// ---------------------------------------------------------------------
//  Construção pelo jogador
// ---------------------------------------------------------------------
function selecionarTorre(tipo) {
  if (J.construindo === tipo) tipo = null;
  J.construindo = tipo;
  document.querySelectorAll('.btTorre').forEach(b => b.classList.toggle('sel', b.dataset.tipo === tipo));
  $('dicaConstruir').classList.toggle('mostra', !!tipo);
  if (tipo) $('dicaConstruir').textContent = TOQUE ? `Toque no seu lado do rio para erguer: ${TORRES[tipo].nome}` : `Clique no seu lado do rio para erguer: ${TORRES[tipo].nome} · Shift mantém · botão direito cancela`;
}
function tentarConstruirEm(wx, wy, manter) {
  const tx = Math.floor(wx), ty = Math.floor(wy), tipo = J.construindo;
  const r = podeConstruir(AZUL, tipo, tx, ty);
  if (!r.ok) { aviso(r.motivo, '#ff8a7a'); som('erro'); return; }
  construir(AZUL, tipo, tx, ty);
  if (!manter) selecionarTorre(null);
}

// ---------------------------------------------------------------------
//  Partida
// ---------------------------------------------------------------------
function novaPartida(heroi, difNome, demo) {
  J.demo = demo; J.difNome = difNome; J.dif = DIF[difNome];
  J.t = 0; J.unidades = []; J.torres = []; J.projeteis = []; J.parts = []; J.textos = []; J.raios = [];
  J.ouro = [150, 150]; J.placar = [0, 0]; J.vencedor = -1; J.construindo = null;
  J.stats = { abates: 0, mortes: 0, capturas: 0, torres: 0, resgates: 0 };
  M.torre.fill(null);
  criarBandeiras();
  J.cmd = [
    new Comandante(AZUL, { construir: demo, nome: 'Rádio Trovão', falante: true }),
    new Comandante(CAOS, { construir: true, nome: 'Capitão Caos', falante: true }),
  ];
  if (demo) { J.jogador = null; HEROIS.forEach(h => criarUnidade(h, AZUL, false)); }
  else {
    J.jogador = criarUnidade(heroi, AZUL, true);
    const outros = HEROIS.filter(h => h !== heroi).sort(() => Math.random() - 0.5).slice(0, difNome === 'facil' ? 3 : 2);
    outros.forEach(h => criarUnidade(h, AZUL, false));
  }
  GANGUE_POR_DIF[demo ? 'normal' : difNome].forEach(c => criarUnidade(c, CAOS, false));
  criarTorre(AZUL, 'canhao', 8.5, 27.5); criarTorre(CAOS, 'canhao', 27.5, 8.5);
  if (difNome === 'dificil' && !demo) criarTorre(CAOS, 'radar', 25.5, 11.5);
  const c = J.jogador || { x: 18, y: 18 };
  J.cam.x = c.x; J.cam.y = c.y;
  radioEl.innerHTML = '';
  atualizarPlacar();
  if (!demo) {
    $('retratoNome').textContent = CLASSES[heroi].nome;
    $('habNome').textContent = CLASSES[heroi].habNome;
    desenharRetrato($('retrato'), heroi, AZUL);
    radio(CAOS, 'Capitão Caos', escolha(['Rapaziada, aquela bandeira azul vai ficar linda na nossa parede!', 'Bando do Caos, em posição! Hoje a bandeira é nossa!']));
    radio(AZUL, 'Rádio Trovão', 'Defenda a base, erga torres e traga a bandeira deles. 3 capturas vencem!');
  }
}
function atualizarPlacar() { $('pA').textContent = J.placar[0]; $('pC').textContent = J.placar[1]; }

// ---------------------------------------------------------------------
//  Laço principal
// ---------------------------------------------------------------------
function atualizar(dt) {
  J.t += dt;
  for (const c of J.cmd) c.atualizar(dt);
  controleJogador();
  for (const u of J.unidades) atualizarUnidade(u, dt);
  atualizarTorres(dt);
  atualizarProjeteis(dt);
  atualizarBandeiras(dt);
  J.ouro[0] += 2.5 * dt; J.ouro[1] += 2.5 * dt;
  for (const p of J.parts) {
    p.vida -= dt;
    p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.tipo === 'fumaca' || p.tipo === 'cura') { p.z += p.vz * dt * 0.6; p.vx *= 0.95; p.vy *= 0.95; }
    else if (p.tipo !== 'anel' && p.tipo !== 'corte') { p.vz -= 12 * dt; p.z += p.vz * dt; if (p.z < 0) { p.z = 0; p.vz *= -0.4; p.vx *= 0.6; p.vy *= 0.6; } }
  }
  J.parts = J.parts.filter(p => p.vida > 0);
  for (const t of J.textos) { t.vida -= dt; t.z += dt * 1.2; }
  J.textos = J.textos.filter(t => t.vida > 0);
  for (const r of J.raios) r.vida -= dt;
  J.raios = J.raios.filter(r => r.vida > 0);
  J.tremor = Math.max(0, J.tremor - dt);
}
function atualizarCamera(dt) {
  let alvo;
  if (J.jogador) alvo = J.jogador;
  else {
    const p = J.unidades.find(u => u.carregando && u.vivo) || J.unidades.find(u => u.papel === 'correr' && u.vivo) || { x: 18, y: 18 };
    alvo = { x: 18 + (p.x - 18) * 0.7, y: 18 + (p.y - 18) * 0.7 };
  }
  const k = Math.min(1, dt * (J.jogador ? 6 : 1.2));
  J.cam.x += (alvo.x - J.cam.x) * k; J.cam.y += (alvo.y - J.cam.y) * k;
}

// ---------------------------------------------------------------------
//  Desenho
// ---------------------------------------------------------------------
function redimensionar() {
  DPR = Math.min(2, devicePixelRatio || 1);
  W = innerWidth; H = innerHeight;
  tela.width = Math.round(W * DPR); tela.height = Math.round(H * DPR);
  tela.style.width = W + 'px'; tela.style.height = H + 'px';
  Z = clamp(Math.min(W / 1150, H / (TOQUE ? 820 : 680)) * 1.05, 0.42, 1.3);
}
addEventListener('resize', redimensionar);

function desenhar() {
  const g = ctx;
  g.setTransform(1, 0, 0, 1, 0, 0);
  const fundo = g.createLinearGradient(0, 0, 0, tela.height);
  fundo.addColorStop(0, '#1f3f5c'); fundo.addColorStop(1, '#122638');
  g.fillStyle = fundo; g.fillRect(0, 0, tela.width, tela.height);
  let [cx, cy] = iso(J.cam.x, J.cam.y);
  if (J.tremor > 0) { cx += (Math.random() - 0.5) * J.tremor * 30; cy += (Math.random() - 0.5) * J.tremor * 30; }
  const ox = W / 2 - cx * Z, oy = H / 2 - cy * Z;
  g.setTransform(DPR * Z, 0, 0, DPR * Z, DPR * ox, DPR * oy);
  const vis = (px, py, m = 120) => { const sx = px * Z + ox, sy = py * Z + oy; return sx > -m * Z && sx < W + m * Z && sy > -m * Z && sy < H + m * 2 * Z; };
  // nuvens no fundo
  g.drawImage(CHAO, -CHAO_OX, -CHAO_OY, CHAO.width / CHAO_PR, CHAO.height / CHAO_PR);
  // brilho na água
  g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 2; g.lineCap = 'round';
  for (let y = 0; y < N; y++) for (let x = Math.max(0, y - 1); x <= Math.min(N - 1, y + 1); x++) {
    if (M.tipo[idx(x, y)] !== 1) continue;
    const [px, py] = iso(x + 0.5, y + 0.5); if (!vis(px, py)) continue;
    const f = (J.t * 0.6 + (x * 0.37 + y * 0.21)) % 1;
    g.globalAlpha = Math.sin(f * Math.PI);
    g.beginPath(); g.moveTo(px - 10 + f * 8, py - 3 + f * 4); g.lineTo(px - 2 + f * 8, py - 3 + f * 4); g.stroke();
  }
  g.globalAlpha = 1;
  // zonas no chão
  const pulso = 0.5 + 0.5 * Math.sin(J.t * 3);
  for (let t = 0; t < 2; t++) {
    const [px, py] = iso(M.casas[t].x, M.casas[t].y);
    g.strokeStyle = t === AZUL ? `rgba(140,192,255,${0.3 + pulso * 0.3})` : `rgba(255,138,122,${0.3 + pulso * 0.3})`; g.lineWidth = 3; g.setLineDash([10, 8]);
    elip(g, px, py, 2.6 * HW * 1.414, 2.6 * HH * 1.414); g.stroke(); g.setLineDash([]);
  }
  // alcance das torres do jogador quando construindo / radar varrendo
  for (const t of J.torres) {
    const [px, py] = iso(t.x, t.y); if (!vis(px, py, 300)) continue;
    if (t.tipo === 'radar') {
      const R = TORRES.radar.alcance;
      g.fillStyle = t.time === AZUL ? 'rgba(140,192,255,0.07)' : 'rgba(255,138,122,0.07)';
      g.beginPath(); g.moveTo(px, py); g.ellipse(px, py, R * HW * 1.414, R * HH * 1.414, 0, t.ang, t.ang + 0.6); g.closePath(); g.fill();
    }
    if (J.construindo && t.time === AZUL && TORRES[t.tipo].alcance) {
      const R = TORRES[t.tipo].alcance;
      g.strokeStyle = 'rgba(255,255,255,0.25)'; g.lineWidth = 2; elip(g, px, py, R * HW * 1.414, R * HH * 1.414); g.stroke();
    }
  }
  // fantasma de construção
  let fantasma = null;
  if (J.construindo && J.jogador) {
    let wx = mouse.wx, wy = mouse.wy;
    if (TOQUE) { const u = J.jogador; wx = u.x + u.face * 1.2; wy = u.y - u.face * 1.2; }
    const tx = Math.floor(wx), ty = Math.floor(wy);
    if (dentro(tx, ty)) {
      const ok = podeConstruir(AZUL, J.construindo, tx, ty).ok;
      fantasma = { tx, ty, ok };
      g.fillStyle = ok ? 'rgba(120,255,140,0.35)' : 'rgba(255,80,80,0.35)';
      losango(g, tx, ty); g.fill();
      const R = TORRES[J.construindo].alcance;
      if (R) { const [px, py] = iso(tx + 0.5, ty + 0.5); g.strokeStyle = ok ? 'rgba(120,255,140,0.7)' : 'rgba(255,80,80,0.6)'; g.lineWidth = 2.5; g.setLineDash([8, 6]); elip(g, px, py, R * HW * 1.414, R * HH * 1.414); g.stroke(); g.setLineDash([]); }
    }
  }
  // lista de objetos ordenada por profundidade
  const objs = [];
  for (const o of M.obstLista) { const [px, py] = iso(o.x, o.y); if (vis(px, py)) objs.push([o.x + o.y, 0, o, px, py]); }
  for (const t of J.torres) { const [px, py] = iso(t.x, t.y); if (vis(px, py)) objs.push([t.x + t.y, 1, t, px, py]); }
  for (const u of J.unidades) { if (!u.vivo) continue; const [px, py] = iso(u.x, u.y); if (vis(px, py)) objs.push([u.x + u.y, 2, u, px, py]); }
  for (const b of J.bandeiras) { if (b.portador) continue; const [px, py] = iso(b.x, b.y); if (vis(px, py, 200)) objs.push([b.x + b.y - 0.05, 3, b, px, py]); }
  for (const p of J.projeteis) { const [px, py] = iso(p.x, p.y); if (vis(px, py)) objs.push([p.x + p.y + 0.3, 4, p, px, py]); }
  if (fantasma) { const [px, py] = iso(fantasma.tx + 0.5, fantasma.ty + 0.5); objs.push([fantasma.tx + fantasma.ty + 1, 5, fantasma, px, py]); }
  objs.sort((a, b) => a[0] - b[0]);
  for (const [, tipo, o, px, py] of objs) {
    if (tipo === 0) desenharObstaculo(g, o, px, py);
    else if (tipo === 1) desenharTorre(g, o, px, py, J.t);
    else if (tipo === 2) desenharUnidade(g, o, px, py, J.t);
    else if (tipo === 3) desenharBandeira(g, o, px, py, J.t);
    else if (tipo === 4) desenharProjetil(g, o, px, py);
    else { g.globalAlpha = 0.6; desenharTorre(g, { tipo: J.construindo, time: AZUL, id: 0, ang: -0.5, flash: 0 }, px, py, J.t, true); g.globalAlpha = 1; }
  }
  // raios tesla
  for (const r of J.raios) {
    const [x1, y1] = iso(r.x1, r.y1), [x2, y2] = iso(r.x2, r.y2);
    const a = y1 - r.z1 * 32, b = y2 - r.z2 * 32;
    for (const [cor, lw] of [['rgba(143,227,255,0.5)', 7], ['#ffffff', 2.5]]) {
      g.strokeStyle = cor; g.lineWidth = lw; g.beginPath(); g.moveTo(x1, a);
      for (let k = 1; k < 6; k++) { const f = k / 6; g.lineTo(x1 + (x2 - x1) * f + (Math.random() - 0.5) * 14, a + (b - a) * f + (Math.random() - 0.5) * 14); }
      g.lineTo(x2, b); g.stroke();
    }
  }
  // partículas
  for (const p of J.parts) desenharParticula(g, p);
  // barras de vida e rótulos
  g.textAlign = 'center';
  for (const u of J.unidades) {
    if (!u.vivo) continue;
    const [px, py] = iso(u.x, u.y); if (!vis(px, py)) continue;
    const topo = py - 66 * u.c.esc - (u.carregando ? 30 : 0);
    if (!u.ehJogador || u.hp < u.hpMax) barra(g, px, topo, 34, u.hp / u.hpMax, u.time === AZUL ? '#5fd35f' : '#ff5a4a');
    if (u.marcado > 0) { g.fillStyle = '#ffd23f'; g.font = `14px ${FONTE}`; g.fillText('◎', px + 24, topo + 5); }
    if (u.lento > 0) { g.fillStyle = 'rgba(160,230,255,0.9)'; g.font = `12px ${FONTE}`; g.fillText('❄', px - 24, topo + 5); }
    if (u.ehJogador) {
      g.fillStyle = '#ffd23f'; g.strokeStyle = CONTORNO; g.lineWidth = 2;
      poly(g, [px - 7, topo - 14, px + 7, topo - 14, px, topo - 6]); g.fill(); g.stroke();
    } else if (J.rotulos && !J.demo || J.demo) {
      const txt = ROTULO[u.papel] || '';
      if (txt && (u.time === CAOS || J.demo || u.papel === 'levar')) {
        g.font = `12px ${FONTE}`;
        const w = g.measureText(txt).width + 10;
        g.fillStyle = u.time === CAOS ? 'rgba(143,31,26,0.9)' : 'rgba(26,76,148,0.9)';
        rr(g, px - w / 2, topo - 20, w, 15, 6); g.fill();
        g.fillStyle = '#ffffff'; g.fillText(txt, px, topo - 8.5);
      }
    }
  }
  for (const t of J.torres) {
    if (t.hp >= t.hpMax && !t.ttl) continue;
    const [px, py] = iso(t.x, t.y); if (!vis(px, py)) continue;
    barra(g, px, py - (t.tipo === 'muralha' ? 62 : 70), 36, t.ttl ? t.ttl / TORRES.mini.ttl : t.hp / t.hpMax, t.ttl ? '#8cc0ff' : t.time === AZUL ? '#5fd35f' : '#ff5a4a');
  }
  // textos de impacto
  for (const t of J.textos) {
    const [px, py] = iso(t.x, t.y), k = 1 - t.vida / 0.9;
    const s = (k < 0.15 ? k / 0.15 * 1.3 : 1.3 - Math.min(0.3, (k - 0.15))) * t.tam;
    g.save(); g.translate(px, py - 50 - t.z * 26); g.scale(s, s); g.rotate(-0.12);
    g.globalAlpha = Math.min(1, t.vida * 3);
    g.font = `22px ${FONTE}`; g.lineWidth = 6; g.strokeStyle = CONTORNO; g.lineJoin = 'round';
    g.strokeText(t.txt, 0, 0); g.fillStyle = t.cor; g.fillText(t.txt, 0, 0);
    g.restore();
  }
  g.globalAlpha = 1;
  // indicadores fora da tela
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (!J.demo) {
    for (const b of J.bandeiras) {
      if (b.time === AZUL && b.emCasa) continue;
      const [px, py] = iso(b.x, b.y); const sx = px * Z + ox, sy = (py - 40) * Z + oy;
      if (sx > 30 && sx < W - 30 && sy > 70 && sy < H - 110) continue;
      seta(g, sx, sy, TIMES[b.time].cor, b.time === AZUL ? 'SUA' : 'ALVO');
    }
  }
  // posição do mouse no mundo
  [mouse.wx, mouse.wy] = telaParaMundo(mouse.x, mouse.y);
}
function barra(g, x, y, w, f, cor) {
  g.fillStyle = CONTORNO; rr(g, x - w / 2 - 2, y - 2, w + 4, 8, 3); g.fill();
  g.fillStyle = '#3b3548'; g.fillRect(x - w / 2, y, w, 4);
  g.fillStyle = cor; g.fillRect(x - w / 2, y, w * clamp(f, 0, 1), 4);
}
function seta(g, sx, sy, cor, txt) {
  const cx = W / 2, cy = H / 2, ang = Math.atan2(sy - cy, sx - cx);
  const mx = W / 2 - 40, my = H / 2 - 90;
  const k = Math.min(Math.abs(mx / Math.cos(ang)), Math.abs(my / Math.sin(ang)));
  const x = cx + Math.cos(ang) * k, y = cy + Math.sin(ang) * k;
  g.save(); g.translate(x, y);
  g.fillStyle = cor; g.strokeStyle = CONTORNO; g.lineWidth = 3;
  g.save(); g.rotate(ang); poly(g, [22, 0, 4, -13, 4, 13]); g.fill(); g.stroke(); g.restore();
  circ(g, 0, 0, 15); g.fill(); g.stroke();
  g.fillStyle = '#fff'; g.font = `10px ${FONTE}`; g.textAlign = 'center'; g.fillText(txt, 0, 4);
  g.restore();
}
function desenharProjetil(g, p, px, py) {
  const y = py - p.z * 32;
  g.strokeStyle = CONTORNO; g.lineWidth = 2;
  g.fillStyle = 'rgba(0,0,0,0.2)'; elip(g, px, py, 5, 2.5); g.fill();
  const ang = p.vx !== undefined ? angTela(p.vx, p.vy) : 0;
  switch (p.tipo) {
    case 'bomba': case 'bombao': {
      const r = p.tipo === 'bombao' ? 9 : 6;
      circ(g, px, y, r); pinta(g, '#2b2e39');
      g.fillStyle = '#fff'; circ(g, px - r * 0.35, y - r * 0.35, r * 0.25); g.fill();
      estrela(g, px + r * 0.6, y - r, 3 + Math.random() * 2, '#ffcf3a');
      break;
    }
    case 'bala': circ(g, px, y, 6); pinta(g, '#2b2e39'); break;
    case 'flecha': case 'carregado': {
      g.save(); g.translate(px, y); g.rotate(ang);
      if (p.tipo === 'carregado') { g.fillStyle = 'rgba(255,230,120,0.5)'; elip(g, -6, 0, 18, 6); g.fill(); }
      g.lineWidth = 3; g.beginPath(); g.moveTo(-12, 0); g.lineTo(8, 0); g.stroke();
      g.strokeStyle = p.tipo === 'carregado' ? '#ffd23f' : '#c98f5a'; g.lineWidth = 1.5; g.stroke();
      g.strokeStyle = CONTORNO; g.lineWidth = 1.5; poly(g, [12, 0, 6, -3.5, 6, 3.5]); pinta(g, '#dfe4ea');
      g.restore();
      break;
    }
    case 'chave': {
      g.save(); g.translate(px, y); g.rotate(J.t * 18);
      rr(g, -2, -8, 4, 16, 1.5); pinta(g, '#a4adbb'); circ(g, 0, -9, 3.5); pinta(g, '#a4adbb');
      g.restore(); break;
    }
    case 'pedra': circ(g, px, y, 4.5); pinta(g, '#9c97a3'); break;
    case 'seringa': { g.save(); g.translate(px, y); g.rotate(ang); rr(g, -7, -2.5, 12, 5, 2); pinta(g, '#9cff8a'); g.lineWidth = 1.2; g.beginPath(); g.moveTo(5, 0); g.lineTo(10, 0); g.stroke(); g.restore(); break; }
    case 'gelo': { g.save(); g.translate(px, y); g.rotate(ang); poly(g, [10, 0, 0, -4, -8, 0, 0, 4]); pinta(g, '#bff3ff'); g.restore(); break; }
    default: circ(g, px, y, 3.5); pinta(g, '#ffd23f');
  }
}
function desenharParticula(g, p) {
  const [px, py] = iso(p.x, p.y), y = py - p.z * 32, k = p.vida / p.max;
  g.globalAlpha = Math.min(1, k * 1.5);
  switch (p.tipo) {
    case 'poeira': case 'fumaca': { g.fillStyle = p.cor; circ(g, px, y, (4 + (1 - k) * 10) * p.tam); g.fill(); break; }
    case 'fogo': { g.fillStyle = p.cor; circ(g, px, y, (3 + k * 8) * p.tam); g.fill(); break; }
    case 'faisca': { g.strokeStyle = p.cor; g.lineWidth = 2.5; g.beginPath(); g.moveTo(px, y); const [qx, qy] = iso(p.x - p.vx * 0.05, p.y - p.vy * 0.05); g.lineTo(qx, qy - p.z * 32); g.stroke(); break; }
    case 'estrela': estrela(g, px, y, 5, p.cor); break;
    case 'confete': { g.fillStyle = p.cor; g.save(); g.translate(px, y); g.rotate(p.vida * 9); g.fillRect(-3, -2, 6, 4); g.restore(); break; }
    case 'cura': { g.fillStyle = p.cor; g.fillRect(px - 1.5, y - 5, 3, 10); g.fillRect(px - 5, y - 1.5, 10, 3); break; }
    case 'anel': { g.strokeStyle = p.cor; g.lineWidth = 4 * k + 1; const r = p.tam * (1 - k * 0.7); elip(g, px, py, r * HW * 1.414, r * HH * 1.414); g.stroke(); break; }
    case 'corte': {
      const a = angTela(p.vx, p.vy);
      g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 4 * k + 1;
      g.beginPath(); g.ellipse(px, y - 10, 26 * p.tam * 0.7, 13 * p.tam * 0.7, 0, a - 1, a + 1); g.stroke();
      break;
    }
  }
  g.globalAlpha = 1;
}

// minimapa
const mini = $('mini'), mg = mini.getContext('2d');
function desenharMini() {
  const w = mini.width, h = mini.height, s = w / (N * TW + 20);
  mg.setTransform(1, 0, 0, 1, 0, 0); mg.clearRect(0, 0, w, h);
  mg.setTransform(s, 0, 0, s, w / 2, 8);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const t = M.tipo[idx(x, y)];
    mg.fillStyle = t === 1 ? '#2f9fd8' : t === 2 ? '#a8713f' : M.obst[idx(x, y)] ? '#2f6b3a' : t === 3 ? '#cdb07a' : (x - y > 0 ? '#88a338' : '#5fae43');
    losango(mg, x, y); mg.fill();
  }
  for (const t of J.torres) { const [px, py] = iso(t.x, t.y); mg.fillStyle = TIMES[t.time].cor; mg.fillRect(px - 26, py - 26, 52, 52); }
  for (const u of J.unidades) {
    if (!u.vivo) continue;
    const [px, py] = iso(u.x, u.y);
    mg.fillStyle = u.ehJogador ? '#ffd23f' : TIMES[u.time].cor; mg.strokeStyle = CONTORNO; mg.lineWidth = 14;
    circ(mg, px, py, u.ehJogador ? 52 : 38); mg.fill(); mg.stroke();
  }
  for (const b of J.bandeiras) { const [px, py] = iso(b.x, b.y); mg.fillStyle = '#fff'; mg.strokeStyle = TIMES[b.time].cor; mg.lineWidth = 22; poly(mg, [px, py - 120, px + 80, py - 90, px, py - 60]); mg.fill(); mg.stroke(); }
  const [cx, cy] = iso(J.cam.x, J.cam.y);
  mg.strokeStyle = 'rgba(255,255,255,0.8)'; mg.lineWidth = 16; mg.strokeRect(cx - W / Z / 2, cy - H / Z / 2, W / Z, H / Z);
}

// ---------------------------------------------------------------------
//  HUD
// ---------------------------------------------------------------------
function montarBarraTorres() {
  const bar = $('barraTorres'); bar.innerHTML = '';
  ORDEM_TORRES.forEach((tipo, i) => {
    const d = TORRES[tipo];
    const b = document.createElement('button');
    b.className = 'btTorre'; b.dataset.tipo = tipo; b.title = d.desc;
    const cv = document.createElement('canvas'); cv.width = 96; cv.height = 96;
    desenharIconeTorre(cv, tipo);
    const nome = document.createElement('span'); nome.className = 'tn'; nome.textContent = d.nome;
    const custo = document.createElement('span'); custo.className = 'tc'; custo.textContent = d.custo;
    const tecla = document.createElement('span'); tecla.className = 'tk'; tecla.textContent = i + 1;
    b.append(cv, nome, custo, tecla);
    b.addEventListener('click', e => { audio(); selecionarTorre(tipo); e.stopPropagation(); });
    b.addEventListener('mouseenter', () => { $('dicaTorre').textContent = `${d.nome}: ${d.desc}`; $('dicaTorre').classList.add('mostra'); });
    b.addEventListener('mouseleave', () => $('dicaTorre').classList.remove('mostra'));
    bar.append(b);
  });
}
let tHud = 0, tMini = 0;
function atualizarHud(dt) {
  tHud -= dt; tMini -= dt;
  if (tMini <= 0) { tMini = 0.2; desenharMini(); }
  if (tHud > 0 || !J.jogador) return;
  tHud = 0.1;
  const u = J.jogador;
  $('hpBar').style.width = (u.hp / u.hpMax * 100) + '%';
  $('hpTxt').textContent = u.vivo ? `${Math.ceil(u.hp)} / ${u.hpMax}` : `volta em ${Math.ceil(u.respawn)}`;
  const hf = u.habT > 0 ? 1 - u.habT / u.c.habCd : 1;
  $('habBar').style.width = (hf * 100) + '%';
  $('habBox').classList.toggle('pronta', u.habT <= 0);
  $('btHab').classList.toggle('pronta', u.habT <= 0);
  const ouro = Math.floor(J.ouro[AZUL]);
  $('ouroV').textContent = ouro;
  document.querySelectorAll('.btTorre').forEach(b => b.classList.toggle('caro', TORRES[b.dataset.tipo].custo > ouro));
  const minha = J.bandeiras[AZUL], deles = J.bandeiras[CAOS];
  $('stA').textContent = minha.emCasa ? 'em casa' : minha.caida ? 'no chão!' : 'ROUBADA!';
  $('stA').className = minha.emCasa ? '' : 'alerta';
  $('stC').textContent = deles.emCasa ? 'em casa' : deles.caida ? 'no chão' : deles.portador && deles.portador.ehJogador ? 'com você!' : 'com o Trovão';
}

// ---------------------------------------------------------------------
//  Telas
// ---------------------------------------------------------------------
function mostrar(id, sim) { $(id).classList.toggle('oculto', !sim); }
function iniciar() {
  audio();
  novaPartida(heroiEscolhido, $('dif').querySelector('.sel').dataset.dif, false);
  J.estado = 'jogo';
  mostrar('menu', false); mostrar('fim', false); mostrar('pausa', false); mostrar('hud', true);
  document.body.classList.toggle('toque', TOQUE);
}
function pausar(sim) {
  if (sim && J.estado !== 'jogo') return;
  J.estado = sim ? 'pausa' : 'jogo';
  mostrar('pausa', sim);
  mouse.apertado = false;
}
function irMenu() {
  mostrar('pausa', false); mostrar('fim', false); mostrar('hud', false); mostrar('menu', true);
  novaPartida('brutao', 'normal', true);
  J.estado = 'menu';
}
function fimDeJogo(time) {
  J.estado = 'fim'; J.vencedor = time;
  const v = time === AZUL;
  $('fimTitulo').textContent = v ? 'VITÓRIA!' : 'DERROTA...';
  $('fimTitulo').className = v ? 'vit' : 'der';
  $('fimSub').textContent = v ? 'O Esquadrão Trovão levou a melhor sobre a Gangue do Caos.' : 'A Gangue do Caos pendurou sua bandeira na parede deles.';
  const s = J.stats;
  $('fimStats').innerHTML = '';
  [['Placar', `${J.placar[0]} x ${J.placar[1]}`], ['Suas capturas', s.capturas], ['Abates', s.abates], ['Quedas', s.mortes], ['Torres derrubadas', s.torres], ['Resgates', s.resgates]].forEach(([k, val]) => {
    const d = document.createElement('div'); const b = document.createElement('b'); b.textContent = val; const sp = document.createElement('span'); sp.textContent = k; d.append(b, sp); $('fimStats').append(d);
  });
  setTimeout(() => mostrar('fim', true), 1200);
}
function alternarSom() { mudo = !mudo; $('btSom').textContent = mudo ? 'Som: desligado' : 'Som: ligado'; }

function montarMenu() {
  const cards = $('herois'); cards.innerHTML = '';
  HEROIS.forEach(h => {
    const c = CLASSES[h];
    const b = document.createElement('button'); b.className = 'card' + (h === heroiEscolhido ? ' sel' : ''); b.dataset.h = h;
    const cv = document.createElement('canvas'); cv.width = 160; cv.height = 160; desenharRetrato(cv, h, AZUL);
    const nome = document.createElement('b'); nome.textContent = c.nome;
    const papel = document.createElement('i'); papel.textContent = c.papel;
    const desc = document.createElement('p'); desc.textContent = c.desc;
    const st = document.createElement('div'); st.className = 'stats';
    [['Vida', c.hp / 300], ['Velocidade', c.vel / 4.4], ['Alcance', c.alcance / 7], ['Dano', (c.dano / c.cd) / 50]].forEach(([k, f]) => {
      const l = document.createElement('div'); const sp = document.createElement('span'); sp.textContent = k; const br = document.createElement('em'); const fi = document.createElement('i'); fi.style.width = clamp(f * 100, 8, 100) + '%'; br.append(fi); l.append(sp, br); st.append(l);
    });
    const hab = document.createElement('small'); hab.textContent = 'Habilidade: ' + c.habNome;
    b.append(cv, nome, papel, desc, st, hab);
    b.addEventListener('click', () => { heroiEscolhido = h; cards.querySelectorAll('.card').forEach(x => x.classList.toggle('sel', x === b)); });
    cards.append(b);
  });
  $('dif').querySelectorAll('button').forEach(b => b.addEventListener('click', () => { $('dif').querySelectorAll('button').forEach(x => x.classList.toggle('sel', x === b)); }));
  const gang = $('gangue'); gang.innerHTML = '';
  ['ratao', 'marreta', 'estilingue', 'pavio', 'remendo'].forEach(k => {
    const c = CLASSES[k];
    const d = document.createElement('div'); d.className = 'vilao';
    const cv = document.createElement('canvas'); cv.width = 96; cv.height = 96; desenharRetrato(cv, k, CAOS);
    const b = document.createElement('b'); b.textContent = c.nome; const i = document.createElement('i'); i.textContent = c.papel;
    d.append(cv, b, i); gang.append(d);
  });
}
$('btJogar').addEventListener('click', iniciar);
$('btContinuar').addEventListener('click', () => pausar(false));
$('btMenu').addEventListener('click', irMenu);
$('btDeNovo').addEventListener('click', iniciar);
$('btTrocar').addEventListener('click', irMenu);
$('btPausa').addEventListener('click', () => pausar(true));
$('btSom').addEventListener('click', alternarSom);

// ---------------------------------------------------------------------
let ultimo = performance.now();
function quadro(agora) {
  let dt = Math.min(0.05, (agora - ultimo) / 1000); ultimo = agora;
  if (J.estado === 'jogo' || J.estado === 'menu' || J.estado === 'fim') atualizar(dt);
  atualizarCamera(dt);
  desenhar();
  if (J.estado === 'jogo') atualizarHud(dt);
  requestAnimationFrame(quadro);
}
// simulação acelerada (teste): window.__sim(segundos)
window.__sim = s => { for (let i = 0; i < s * 30; i++) atualizar(1 / 30); return { placar: [...J.placar], torres: J.torres.map(t => t.time + ':' + t.tipo), t: J.t }; };

redimensionar();
gerarMapa(20261214);
prerenderChao();
montarMenu();
montarBarraTorres();
novaPartida('brutao', 'normal', true);
(document.fonts ? document.fonts.ready : Promise.resolve()).then(() => { montarMenu(); montarBarraTorres(); });
requestAnimationFrame(quadro);
