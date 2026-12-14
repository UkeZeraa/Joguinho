'use strict';
// =====================================================================
//  IA estratégica
//  - Cada time tem um Comandante que só sabe o que o time enxerga
//    (visão das unidades, radar e torres; quem carrega bandeira aparece).
//  - Mapa de ameaça: torres + inimigos vistos + lugares onde o time morreu.
//  - Planos: escolhe a pista mais segura, manda isca por outra, reúne o
//    grupo antes de atacar, sabota a torre que atrapalha, caça o ladrão
//    calculando o ponto de interceptação e acampa a base dele.
//  - Aprende: pista onde perdeu o ladrão fica mais cara; constrói torres
//    onde você mais passa.
// =====================================================================
const DIF = {
  facil: { visao: 0.9, plano: 4.0, erro: 1.1, lead: 0.3, construir: 13, reacao: 0.7, espera: 9 },
  normal: { visao: 0.45, plano: 2.5, erro: 0.5, lead: 0.8, construir: 8, reacao: 0.32, espera: 7 },
  dificil: { visao: 0.22, plano: 1.5, erro: 0.18, lead: 1.0, construir: 5, reacao: 0.14, espera: 5 },
};
const ROTULO = { correr: 'ROUBAR', levar: 'FUGINDO!', escoltar: 'ESCOLTA', distrair: 'ISCA', sabotar: 'SABOTAR', defender: 'DEFESA', cacar: 'CAÇAR', recuar: 'RECUAR', retomar: 'RESGATE' };
const COMBATE = { escoltar: 1, distrair: 1, defender: 1, cacar: 1, sabotar: 1 };

class Comandante {
  constructor(time, opts) {
    this.time = time; this.auto = opts.construir; this.nome = opts.nome; this.falante = opts.falante;
    this.conhecido = new Map();
    this.ameaca = new Float32Array(N * N);
    this.mortes = new Float32Array(N * N);
    this.trafego = new Float32Array(N * N);
    this.tV = 0; this.tA = 0; this.tP = 0.3; this.tC = 4; this.tFala = 0;
    this.fase = 'reunir'; this.tFase = 0;
    this.pista = 1; this.pistaIsca = 0; this.falhas = [0, 0, 0];
    this.alvoSab = null; this.postos = []; this.ultimoPlano = '';
  }
  get casa() { return M.casas[this.time]; }
  get casaInim() { return M.casas[1 - this.time]; }
  bots() { return J.unidades.filter(u => u.time === this.time && !u.ehJogador); }

  falar(txt, forca) {
    if (!this.falante) return;
    if (!forca && this.tFala > 0) return;
    this.tFala = 3;
    radio(this.time, this.nome, txt);
  }
  evento() { this.tP = Math.min(this.tP, 0.15); }

  atualizar(dt) {
    const D = J.dif;
    this.tFala -= dt; this.tFase += dt;
    if ((this.tV -= dt) <= 0) { this.tV = D.visao; this.atualizarVisao(); }
    if ((this.tA -= dt) <= 0) { this.tA = 1; this.atualizarAmeaca(); }
    if ((this.tP -= dt) <= 0) { this.tP = D.plano; this.replanejar(); }
    this.atualizarFase();
    if (this.auto && (this.tC -= dt) <= 0) { this.tC = D.construir * (0.8 + Math.random() * 0.4); this.construirIA(); }
  }

  // ---------------- percepção ----------------
  atualizarVisao() {
    const T = this.time;
    const meus = J.unidades.filter(u => u.time === T && u.vivo);
    const torres = J.torres.filter(t => t.time === T);
    for (const e of J.unidades) {
      if (e.time === T) continue;
      if (!e.vivo) { this.conhecido.delete(e); continue; }
      let ve = !!e.carregando;
      for (let i = 0; !ve && i < meus.length; i++) if ((meus[i].x - e.x) ** 2 + (meus[i].y - e.y) ** 2 < VISAO * VISAO) ve = true;
      for (let i = 0; !ve && i < torres.length; i++) {
        const tr = torres[i], r = tr.tipo === 'radar' ? TORRES.radar.alcance : (TORRES[tr.tipo].alcance || 2) + 1.5;
        if ((tr.x - e.x) ** 2 + (tr.y - e.y) ** 2 < r * r) ve = true;
      }
      if (ve) {
        this.conhecido.set(e, { x: e.x, y: e.y, vx: e.vx, vy: e.vy, t: J.t });
        if (ladoDe(e.x, e.y) === T) { const i = idx(clamp(Math.floor(e.x), 0, N - 1), clamp(Math.floor(e.y), 0, N - 1)); this.trafego[i] += 1; }
      }
    }
    for (const [e, k] of this.conhecido) if (J.t - k.t > 6) this.conhecido.delete(e);
  }
  visivel(e) { const k = this.conhecido.get(e); return k && J.t - k.t < 0.8 ? k : null; }

  atualizarAmeaca() {
    const A = this.ameaca; A.fill(0);
    const marca = (x, y, R, w) => {
      const x0 = Math.max(0, Math.floor(x - R)), x1 = Math.min(N - 1, Math.floor(x + R)), y0 = Math.max(0, Math.floor(y - R)), y1 = Math.min(N - 1, Math.floor(y + R));
      for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
        const d = Math.hypot(tx + 0.5 - x, ty + 0.5 - y); if (d < R) A[idx(tx, ty)] += w * (1 - 0.5 * d / R);
      }
    };
    for (const t of J.torres) if (t.time !== this.time) { const d = TORRES[t.tipo]; if (d.ameaca) marca(t.x, t.y, (d.alcance || 1) + 0.7, d.ameaca); }
    for (const [e, k] of this.conhecido) if (J.t - k.t < 4) marca(k.x, k.y, 3.2, e.c.ataque === 'melee' ? 2.5 : 3.5);
    for (let i = 0; i < N * N; i++) { this.mortes[i] *= 0.975; this.trafego[i] *= 0.996; A[i] += this.mortes[i]; }
  }
  registrarMorte(x, y) {
    for (let ty = Math.floor(y - 2); ty <= y + 2; ty++) for (let tx = Math.floor(x - 2); tx <= x + 2; tx++)
      if (dentro(tx, ty)) { const d = Math.hypot(tx + 0.5 - x, ty + 0.5 - y); if (d < 2.5) this.mortes[idx(tx, ty)] += 3 * (1 - d / 2.5); }
  }
  custo(u, peso) {
    const A = this.ameaca, T = u.time;
    return i => {
      if (M.tipo[i] === 1 || M.obst[i]) return Infinity;
      const t = M.torre[i];
      if (t && t.solido) return t.time === T ? Infinity : (t.tipo === 'muralha' ? 8 : 14);
      return A[i] * peso;
    };
  }
  rota(a, b, peso) {
    const [sx, sy] = tileLivrePerto(a.x, a.y), [gx, gy] = tileLivrePerto(b.x, b.y);
    return aEstrela(sx, sy, gx, gy, this.custo({ time: this.time }, peso));
  }

  // ---------------- decisões ----------------
  pontoReuniao(k = this.pista) {
    const c = centroPonte(k), s = this.time === AZUL ? 1 : -1;
    return { x: clamp(c.x - 3 * s, 1, N - 1), y: clamp(c.y + 3 * s, 1, N - 1) };
  }
  escolherPistas() {
    const flag = J.bandeiras[1 - this.time];
    const custos = [0, 1, 2].map(k => {
      const c = centroPonte(k);
      const a = this.rota(this.casa, c, 1.6), b = this.rota(c, flag, 1.6);
      return (a ? a.g : 999) + (b ? b.g : 999) + this.falhas[k] * 7 + Math.random() * 3;
    });
    const ordem = [0, 1, 2].sort((a, b) => custos[a] - custos[b]);
    const antiga = this.pista;
    this.pista = ordem[0];
    this.pistaIsca = ordem[2] === 1 || Math.random() < 0.5 ? ordem[2] : ordem[1];
    return antiga !== this.pista;
  }
  escolherSabotagem() {
    const c = centroPonte(this.pista);
    const r = this.rota(c, J.bandeiras[1 - this.time], 0);
    if (!r) return null;
    let melhor = null, ms = 0;
    for (const t of J.torres) {
      if (t.time === this.time || t.tipo === 'mini') continue;
      const def = TORRES[t.tipo];
      let perto = Infinity;
      for (const [x, y] of r.pts) perto = Math.min(perto, Math.hypot(x + 0.5 - t.x, y + 0.5 - t.y));
      const raio = (def.alcance || 1.5) + 1;
      if (perto > raio) continue;
      const s = (def.ameaca || 2) + (t.tipo === 'cura' ? 4 : 0) + (t.tipo === 'radar' ? 3 : 0) + (1 - t.hp / t.hpMax) * 3;
      if (s > ms) { ms = s; melhor = t; }
    }
    return melhor;
  }

  replanejar() {
    const T = this.time, O = 1 - T;
    const minha = J.bandeiras[T], deles = J.bandeiras[O];
    const vivos = this.bots().filter(u => u.vivo);
    const livres = [];
    for (const u of vivos) {
      if (u.carregando) { u.papel = 'levar'; continue; }
      if (u.papel === 'recuar' && u.hp < u.hpMax * 0.8) continue;
      if (u.hp < u.hpMax * 0.33 && !(u.papel === 'cacar' && minha.portador && dist(u, minha.portador) < 4)) { u.papel = 'recuar'; continue; }
      livres.push(u);
    }
    const ameacaBase = [...this.conhecido].filter(([e, k]) => J.t - k.t < 3 && Math.hypot(k.x - this.casa.x, k.y - this.casa.y) < 10).length;
    const ladrao = minha.portador;
    const meuPortador = deles.portador && deles.portador.time === T ? deles.portador : null;
    const dif = J.placar[T] - J.placar[O];

    const slots = [];
    if (minha.caida) slots.push('retomar');
    if (ladrao) slots.push('cacar', 'cacar');
    if (ameacaBase && !ladrao) slots.push('defender');
    if (meuPortador) slots.push('escoltar');
    if (!deles.portador) slots.push('correr');
    let nDef = 1 + (ameacaBase >= 2 ? 1 : 0) + (dif > 0 ? 1 : 0) - (dif <= -2 && !ameacaBase ? 1 : 0);
    if (ameacaBase && !ladrao) nDef--;
    for (let i = 0; i < nDef; i++) slots.push('defender');
    if (!meuPortador) slots.push('escoltar');
    this.alvoSab = this.escolherSabotagem();
    if (this.alvoSab) slots.push('sabotar');
    slots.push('distrair');
    while (slots.length < livres.length) slots.push(slots.length % 2 ? 'escoltar' : 'distrair');

    const antes = new Map(livres.map(u => [u, u.papel]));
    for (const papel of slots) {
      if (!livres.length) break;
      let melhor = -1, ms = -Infinity;
      livres.forEach((u, i) => {
        const pi = PAPEIS.indexOf(papel);
        let s = (pi >= 0 ? AFINIDADE[u.cls][pi] : 0.5) * 2 + (u.papel === papel ? 0.35 : 0);
        if (papel === 'defender' || papel === 'retomar') s -= Math.hypot(u.x - this.casa.x, u.y - this.casa.y) / 25;
        if (papel === 'retomar') s -= Math.hypot(u.x - minha.x, u.y - minha.y) / 6;
        if (papel === 'cacar' && ladrao) s -= dist(u, ladrao) / 18;
        if (papel === 'correr') s -= Math.hypot(u.x - deles.x, u.y - deles.y) / 45;
        if (s > ms) { ms = s; melhor = i; }
      });
      livres[melhor].papel = papel;
      livres.splice(melhor, 1);
    }

    // pistas: só replaneja a rota com o grupo ainda em casa
    if (this.fase === 'reunir' || !vivos.some(u => u.papel === 'correr')) {
      const mudou = this.escolherPistas();
      const corredor = vivos.find(u => u.papel === 'correr'), isca = vivos.find(u => u.papel === 'distrair');
      const plano = `${this.pista}-${this.pistaIsca}-${corredor && corredor.id}`;
      if (corredor && plano !== this.ultimoPlano && (mudou || !this.ultimoPlano)) {
        this.ultimoPlano = plano;
        if (T === CAOS) this.falar(`${corredor.c.nome}, entra pela pista ${PISTAS[this.pista]}!` + (isca ? ` ${isca.c.nome}, faz barulho na pista ${PISTAS[this.pistaIsca]}!` : ''));
        else this.falar(`${corredor.c.nome} vai pela pista ${PISTAS[this.pista]} buscar a bandeira.`);
      }
    }
    // falas de eventos de papel
    const cacadores = vivos.filter(u => u.papel === 'cacar');
    if (ladrao && cacadores.length && !this._falouCaca) {
      this._falouCaca = true;
      if (T === CAOS) this.falar(cacadores.length > 1 ? `Roubaram a bandeira! ${cacadores[0].c.nome} corta pela frente, ${cacadores[1].c.nome} espera na base deles!` : `Roubaram a bandeira! ${cacadores[0].c.nome}, CAÇA esse ladrão!`, true);
      else this.falar(`Estou indo atrás de quem pegou a bandeira!`, true);
    }
    if (!ladrao) this._falouCaca = false;
    for (const u of vivos) if (u.papel === 'sabotar' && antes.get(u) !== 'sabotar' && this.alvoSab && T === CAOS)
      this.falar(`${u.c.nome}, derruba aquele ${TORRES[this.alvoSab.tipo].nome} da pista ${PISTAS[this.pista]}!`);

    // postos de defesa: viram para a pista com mais movimento inimigo
    const peso = [0, 0, 0];
    for (let k = 0; k < 3; k++) {
      const c = centroPonte(k);
      for (const [e, kk] of this.conhecido) if (J.t - kk.t < 8) peso[k] += 1 / (1 + Math.hypot(kk.x - c.x, kk.y - c.y));
      peso[k] += this.trafegoPerto(c, 6) * 0.02;
    }
    const ord = [0, 1, 2].sort((a, b) => peso[b] - peso[a]);
    this.postos = ord.map(k => {
      const c = centroPonte(k), dx = c.x - this.casa.x, dy = c.y - this.casa.y, d = Math.hypot(dx, dy);
      return { x: this.casa.x + dx / d * 2.6, y: this.casa.y + dy / d * 2.6 };
    });
  }
  trafegoPerto(c, R) {
    let s = 0;
    for (let ty = Math.max(0, Math.floor(c.y - R)); ty < Math.min(N, c.y + R); ty++) for (let tx = Math.max(0, Math.floor(c.x - R)); tx < Math.min(N, c.x + R); tx++) s += this.trafego[idx(tx, ty)];
    return s;
  }

  atualizarFase() {
    const grupo = this.bots().filter(u => u.vivo && (u.papel === 'correr' || u.papel === 'escoltar'));
    const corredor = grupo.find(u => u.papel === 'correr');
    if (this.fase === 'reunir') {
      const p = this.pontoReuniao();
      const prontos = grupo.length > 0 && grupo.every(u => Math.hypot(u.x - p.x, u.y - p.y) < 3.2);
      if ((corredor && prontos) || (corredor && this.tFase > J.dif.espera)) {
        this.fase = 'avancar'; this.tFase = 0;
        if (this.time === CAOS) this.falar(escolha(['AGORA! Vai, vai, vai!', 'Bando, AVANÇAR!', 'Hora do show, rapaziada!', 'Todo mundo junto, AGORA!']), true);
      }
    } else if (!corredor && !this.bots().some(u => u.carregando)) {
      this.fase = 'reunir'; this.tFase = 0;
    }
  }
  perdeuCorredor(u) {
    if (u.papel !== 'correr' && u.papel !== 'levar') return;
    this.falhas[this.pista] += 1;
    for (let k = 0; k < 3; k++) this.falhas[k] *= 0.8;
    this.fase = 'reunir'; this.tFase = 0;
    if (this.time === CAOS) this.falar(escolha([`Derrubaram o ${u.c.nome}! A pista ${PISTAS[this.pista]} tá pesada, vamos mudar.`, `Perdemos o ${u.c.nome}... nova rota, rapaziada!`]), true);
    this.evento();
  }

  // ---------------- construção (só a gangue) ----------------
  construirIA() {
    const T = this.time, ouro = J.ouro[T];
    const minhas = J.torres.filter(t => t.time === T && t.tipo !== 'mini');
    if (minhas.length >= MAX_TORRES - 2) return;
    const n = tipo => minhas.filter(t => t.tipo === tipo).length;
    let tipo;
    if (n('radar') === 0) tipo = 'radar';
    else if (n('canhao') < 2) tipo = 'canhao';
    else if (n('cura') === 0 && minhas.length >= 3) tipo = 'cura';
    else if (n('tesla') < 2) tipo = 'tesla';
    else tipo = escolha(['canhao', 'gelo', 'tesla', 'muralha', 'gelo']);
    if (ouro < TORRES[tipo].custo) return;
    const casa = this.casa;
    let melhor = null, ms = -Infinity;
    for (let ty = 0; ty < N; ty++) for (let tx = 0; tx < N; tx++) {
      const dC = Math.hypot(tx + 0.5 - casa.x, ty + 0.5 - casa.y);
      if (dC < 2.5 || dC > 12) continue;
      if (!podeConstruir(T, tipo, tx, ty, true).ok) continue;
      let s = Math.random() * 0.6;
      const R = tipo === 'radar' ? 7 : (TORRES[tipo].alcance || 2.5);
      s += this.trafegoPerto({ x: tx + 0.5, y: ty + 0.5 }, R) * 0.15;
      if (tipo === 'cura') s += 6 - Math.abs(dC - 3);
      else if (tipo === 'radar') s += 4 - Math.abs(dC - 8) * 0.5;
      else if (tipo === 'muralha') s += (M.tipo[idx(tx, ty)] === 3 ? 3 : 0) - Math.abs(dC - 6) * 0.4;
      else s += 3 - Math.abs(dC - 5) * 0.5;
      for (const o of minhas) if (o.tipo === tipo && Math.hypot(o.x - tx - 0.5, o.y - ty - 0.5) < 4) s -= 3;
      if (s > ms) { ms = s; melhor = [tx, ty]; }
    }
    if (!melhor) return;
    if (construir(T, tipo, melhor[0], melhor[1])) {
      const lugar = melhor[0] + melhor[1] < 28 ? 'pista de cima' : melhor[0] + melhor[1] > 44 ? 'pista de baixo' : 'nossa base';
      if (T === CAOS && Math.random() < 0.45) this.falar(escolha([`Ergam um ${TORRES[tipo].nome.toUpperCase()} perto da ${lugar}!`, `Eles vivem passando pela ${lugar}... ${TORRES[tipo].nome} lá!`, `Mais um ${TORRES[tipo].nome} na defesa. Quero ver passar agora!`]));
    }
  }
}

// =====================================================================
//  Comportamento de cada unidade controlada pela IA
// =====================================================================
function navegar(u, gx, gy, peso, cmd) {
  const ia = u.ia;
  if (!ia.cam || ia.tCam <= 0 || Math.hypot(gx - ia.gx, gy - ia.gy) > 1.2) {
    ia.tCam = 0.55 + Math.random() * 0.4; ia.gx = gx; ia.gy = gy; ia.ci = 0;
    if (Math.hypot(gx - u.x, gy - u.y) < 5 && linhaLivre(u.x, u.y, gx, gy, u.r * 0.9)) ia.cam = [{ x: gx, y: gy }];
    else {
      const [sx, sy] = [clamp(Math.floor(u.x), 0, N - 1), clamp(Math.floor(u.y), 0, N - 1)];
      const [tx, ty] = tileLivrePerto(gx, gy);
      const r = aEstrela(sx, sy, tx, ty, cmd.custo(u, peso));
      if (!r) ia.cam = [{ x: gx, y: gy }];
      else {
        const pts = r.pts.map(([x, y]) => ({ x: x + 0.5, y: y + 0.5, i: idx(x, y) }));
        if (pts.length && !solidoT(Math.floor(gx), Math.floor(gy))) pts[pts.length - 1] = { x: gx, y: gy, i: pts[pts.length - 1].i };
        // suavização: pula pontos com linha livre
        const out = []; let cx = u.x, cy = u.y, k = 0;
        while (k < pts.length) {
          let j = Math.min(pts.length - 1, k + 6);
          while (j > k && !linhaLivre(cx, cy, pts[j].x, pts[j].y, u.r * 0.9)) j--;
          out.push(pts[j]); cx = pts[j].x; cy = pts[j].y; k = j + 1;
        }
        ia.cam = out.length ? out : [{ x: gx, y: gy }];
      }
    }
  }
  let wp = ia.cam[ia.ci];
  while (wp && ia.ci < ia.cam.length - 1 && Math.hypot(wp.x - u.x, wp.y - u.y) < 0.4) wp = ia.cam[++ia.ci];
  if (!wp) return [0, 0];
  // muralha inimiga no caminho?
  if (wp.i !== undefined) { const t = M.torre[wp.i]; if (t && t.solido && t.time !== u.time && Math.hypot(t.x - u.x, t.y - u.y) < 2.2) ia.bloq = t; }
  const dx = wp.x - u.x, dy = wp.y - u.y, d = Math.hypot(dx, dy);
  if (d < 0.2) return [0, 0];
  return [dx / d, dy / d];
}

function vivoAlvo(a) { return a && (a.ehTorre ? !a.morta : a.vivo); }

function escolherAlvo(u, cmd) {
  const raio = { correr: 2.4, levar: 2, escoltar: 6.5, distrair: 7.5, sabotar: 3, defender: 9, cacar: 9, recuar: 2.5, retomar: 2.5 }[u.papel] || 5;
  const casa = cmd.casa;
  let melhor = null, ms = Infinity;
  for (const [e, k] of cmd.conhecido) {
    if (!e.vivo || J.t - k.t > 0.8) continue;
    const d = Math.hypot(e.x - u.x, e.y - u.y);
    const ladrao = e.carregando && e.carregando.time === u.time;
    if (d > (ladrao ? 12 : raio)) continue;
    if (u.papel === 'defender' && !ladrao && Math.hypot(e.x - casa.x, e.y - casa.y) > 12) continue;
    const s = d + (e.hp / e.hpMax) * 2 - (ladrao ? 9 : 0) - (u.alvo === e ? 1 : 0);
    if (s < ms) { ms = s; melhor = e; }
  }
  if (melhor) return melhor;
  if (u.papel === 'sabotar' && vivoAlvo(cmd.alvoSab)) return cmd.alvoSab;
  if (u.papel === 'distrair' || u.papel === 'sabotar' || u.papel === 'escoltar') {
    const lim = u.papel === 'escoltar' ? 3.5 : 6.5;
    let mt = null, md = lim;
    for (const t of J.torres) {
      if (t.time === u.time) continue;
      let d = Math.hypot(t.x - u.x, t.y - u.y);
      if (t.tipo === 'muralha' && u.c.estrut < 2) d += 2;
      if (d < md) { md = d; mt = t; }
    }
    return mt;
  }
  return null;
}

function mirarIA(u, a) {
  if (a.ehTorre || u.c.ataque === 'melee') return { x: a.x, y: a.y };
  const sp = u.c.projVel || 12, d = Math.hypot(a.x - u.x, a.y - u.y), tt = d / sp * J.dif.lead;
  const e = u.time === AZUL ? 0.35 : J.dif.erro;
  return { x: a.x + a.vx * tt + (Math.random() - 0.5) * e, y: a.y + a.vy * tt + (Math.random() - 0.5) * e };
}

function interceptar(u, ladrao, casaDele) {
  const [sx, sy] = tileLivrePerto(ladrao.x, ladrao.y), [gx, gy] = tileLivrePerto(casaDele.x, casaDele.y);
  const r = aEstrela(sx, sy, gx, gy, custoSolido);
  if (!r) return { x: ladrao.x, y: ladrao.y };
  const va = ladrao.c.vel * 0.85, vu = u.c.vel;
  let acc = 0, px = ladrao.x, py = ladrao.y;
  for (const [tx, ty] of r.pts) {
    const wx = tx + 0.5, wy = ty + 0.5;
    acc += Math.hypot(wx - px, wy - py); px = wx; py = wy;
    if (Math.hypot(wx - u.x, wy - u.y) * 1.2 / vu <= acc / va) return { x: wx, y: wy };
  }
  return { x: casaDele.x, y: casaDele.y };
}

function objetivo(u, cmd) {
  const T = u.time, O = 1 - T, minha = J.bandeiras[T], deles = J.bandeiras[O];
  const ia = u.ia;
  switch (u.papel) {
    case 'levar': return { x: cmd.casa.x, y: cmd.casa.y, peso: 2.2 };
    case 'retomar': return { x: minha.x, y: minha.y, peso: 0.4 };
    case 'recuar': {
      const med = J.unidades.find(m => m.time === T && m.vivo && m.cls === 'remendo' && m !== u && dist(m, u) < 10);
      const cura = J.torres.find(t => t.time === T && t.tipo === 'cura' && dist(t, u) < 9);
      const alvo = med || cura || cmd.casa;
      return { x: alvo.x, y: alvo.y + (alvo === cmd.casa ? 0 : 0.8), peso: 2.5 };
    }
    case 'correr': {
      if (cmd.fase === 'reunir') { const p = cmd.pontoReuniao(); return { x: p.x, y: p.y, peso: 1.2 }; }
      if (aquemDaPonte(u, cmd.pista)) { const c = centroPonte(cmd.pista); return { x: c.x, y: c.y, peso: 1.8 }; }
      return { x: deles.x, y: deles.y, peso: 1.8 };
    }
    case 'escoltar': {
      const prot = (deles.portador && deles.portador.time === T) ? deles.portador : cmd.bots().find(b => b.vivo && b.papel === 'correr');
      if (!prot) return objetivoDistrair(u, cmd);
      const ang = (u.id % 3 - 1) * 0.9;
      const hx = prot.vx || 0.001, hy = prot.vy || 0.001, hd = Math.hypot(hx, hy) || 1;
      const ca = Math.cos(ang), sa = Math.sin(ang);
      return { x: prot.x + (hx * ca - hy * sa) / hd * 1.6, y: prot.y + (hx * sa + hy * ca) / hd * 1.6, peso: 0.6 };
    }
    case 'distrair': return objetivoDistrair(u, cmd);
    case 'sabotar': {
      const t = vivoAlvo(cmd.alvoSab) ? cmd.alvoSab : null;
      if (!t) return objetivoDistrair(u, cmd);
      const d = Math.hypot(t.x - u.x, t.y - u.y), want = u.c.ataque === 'melee' ? 0.9 : u.c.alcance * 0.8;
      if (d < want) return null;
      if (aquemDaPonte(u, cmd.pista)) { const c = centroPonte(cmd.pista); return { x: c.x, y: c.y, peso: 1.2 }; }
      return { x: t.x, y: t.y, peso: 1.0 };
    }
    case 'defender': {
      const meusDef = cmd.bots().filter(b => b.vivo && b.papel === 'defender');
      const k = Math.max(0, meusDef.indexOf(u));
      const p = cmd.postos[k % (cmd.postos.length || 1)] || cmd.casa;
      return { x: p.x + Math.sin(J.t * 0.7 + u.id) * 0.8, y: p.y + Math.cos(J.t * 0.6 + u.id) * 0.8, peso: 0.2 };
    }
    case 'cacar': {
      const ladrao = minha.portador;
      if (!ladrao) return { x: minha.x, y: minha.y, peso: 0.3 };
      const cac = cmd.bots().filter(b => b.vivo && b.papel === 'cacar');
      const k = cac.indexOf(u);
      const casaDele = M.casas[ladrao.time];
      if (k === 1 && dist(u, ladrao) > 5) return { x: casaDele.x + (ladrao.x - casaDele.x) * 0.15, y: casaDele.y + (ladrao.y - casaDele.y) * 0.15, peso: 0.4 };
      if (dist(u, ladrao) < 4.5) return { x: ladrao.x, y: ladrao.y, peso: 0.1 };
      if (ia.tInt <= 0 || !ia.inter) { ia.tInt = 0.5; ia.inter = interceptar(u, ladrao, casaDele); }
      return { x: ia.inter.x, y: ia.inter.y, peso: 0.3 };
    }
  }
  return { x: cmd.casa.x, y: cmd.casa.y, peso: 0.5 };
}
// ainda no próprio lado e longe da ponte escolhida? (a ponte em si já conta como travessia)
function aquemDaPonte(u, k) { const c = centroPonte(k); return ladoDe(u.x, u.y) === u.time && Math.hypot(u.x - c.x, u.y - c.y) > 1.3; }
function objetivoDistrair(u, cmd) {
  const O = 1 - u.time;
  if (aquemDaPonte(u, cmd.pistaIsca)) { const c = centroPonte(cmd.pistaIsca); return { x: c.x, y: c.y, peso: 0.4 }; }
  const casa = M.casas[O], d = Math.hypot(u.x - casa.x, u.y - casa.y);
  if (d < 6) return null;
  return { x: casa.x, y: casa.y, peso: 0.3 };
}

function pensar(u, dt) {
  const cmd = J.cmd[u.time], ia = u.ia;
  ia.tAlvo -= dt; ia.tCam -= dt; ia.tInt -= dt;
  if (u.carregando) u.papel = 'levar';
  else if (u.papel === 'levar') u.papel = 'escoltar';
  if (u.papel === 'recuar' && u.hp > u.hpMax * 0.85) { u.papel = 'escoltar'; cmd.evento(); }

  if (ia.tAlvo <= 0 || !vivoAlvo(u.alvo)) { ia.tAlvo = J.dif.reacao * (0.6 + Math.random() * 0.8); u.alvo = escolherAlvo(u, cmd); }
  if (!vivoAlvo(u.alvo)) u.alvo = null;
  if (ia.bloq && (!vivoAlvo(ia.bloq) || dist(ia.bloq, u) > 2.5)) ia.bloq = null;
  if (ia.bloq && (!u.alvo || u.alvo.ehTorre)) u.alvo = ia.bloq;

  const a = u.alvo;
  let mv = [0, 0];
  const lutar = a && (COMBATE[u.papel] || (a === ia.bloq) || (u.papel === 'correr' && dist(a, u) < 1.6));
  if (lutar) {
    const d = dist(u, a), c = u.c, alc = c.alcance + (a.ehTorre ? 0.5 : a.r);
    if (c.ataque === 'melee' || a.ehTorre && a.tipo === 'muralha') mv = d > alc * 0.8 ? navegar(u, a.x, a.y, 0.15, cmd) : [0, 0];
    else if (d > alc * 0.9) mv = navegar(u, a.x, a.y, 0.3, cmd);
    else if (d < alc * 0.45 && !a.ehTorre) { mv = [(u.x - a.x) / d, (u.y - a.y) / d]; }
    else { const s = (u.id % 2 ? 1 : -1) * (Math.sin(J.t * 0.8 + u.id) > 0 ? 1 : -1); mv = [-(a.y - u.y) / d * 0.5 * s, (a.x - u.x) / d * 0.5 * s]; }
  } else {
    const g = objetivo(u, cmd);
    if (g) mv = navegar(u, g.x, g.y, g.peso, cmd);
  }
  // ataca enquanto anda
  if (a) {
    const d = dist(u, a), alc = u.c.alcance + (a.ehTorre ? 0.5 : a.r);
    if (d < alc) { const m = mirarIA(u, a); atacar(u, m.x, m.y); }
  }
  usarHabIA(u, a, cmd);
  // separação dos aliados
  let sx = 0, sy = 0;
  for (const o of J.unidades) {
    if (o === u || !o.vivo || o.time !== u.time) continue;
    const dx = u.x - o.x, dy = u.y - o.y, d2 = dx * dx + dy * dy;
    if (d2 < 0.8 && d2 > 0.0001) { const d = Math.sqrt(d2); sx += dx / d * (0.9 - d); sy += dy / d * (0.9 - d); }
  }
  mv[0] += sx * 1.2; mv[1] += sy * 1.2;
  // destravar
  ia.tPresa += dt;
  if (ia.tPresa > 1.1) {
    const querMover = Math.hypot(mv[0], mv[1]) > 0.3;
    if (querMover && Math.hypot(u.x - ia.px, u.y - ia.py) < 0.25) { ia.cam = null; ia.desvio = 0.5; ia.dAng = Math.random() < 0.5 ? 1.4 : -1.4; }
    ia.px = u.x; ia.py = u.y; ia.tPresa = 0;
  }
  if (ia.desvio > 0) {
    ia.desvio -= dt; const c = Math.cos(ia.dAng), s = Math.sin(ia.dAng);
    mv = [mv[0] * c - mv[1] * s, mv[0] * s + mv[1] * c];
  }
  const m = Math.hypot(mv[0], mv[1]);
  u.desejo = m > 1 ? [mv[0] / m, mv[1] / m] : mv;
  if (a && lutar) u.mira = { x: a.x, y: a.y };
}

function usarHabIA(u, a, cmd) {
  if (u.habT > 0) return;
  const d = a ? dist(u, a) : 99, O = 1 - u.time;
  let perto = 0;
  for (const [e, k] of cmd.conhecido) if (e.vivo && J.t - k.t < 0.8 && Math.hypot(e.x - u.x, e.y - u.y) < 4.5) perto++;
  switch (u.c.hab) {
    case 'investida':
      if (a && !a.ehTorre && d > 1.6 && d < 4.5) usarHab(u, a.x, a.y);
      else if (a && a.ehTorre && d < 3) usarHab(u, a.x, a.y);
      break;
    case 'turbo':
      if ((u.papel === 'levar' && perto) || (u.papel === 'correr' && ladoDe(u.x, u.y) === O && perto) || (u.papel === 'cacar' && a && a.carregando && d > 2.5))
        usarHab(u, u.x + u.vx, u.y + u.vy);
      break;
    case 'tiroCarregado':
      if (a && d < u.c.alcance * 1.3 && (!a.ehTorre || Math.random() < 0.3)) { const m = mirarIA(u, a); usarHab(u, m.x, m.y); }
      break;
    case 'torreta':
      if (a && d < 5.5) usarHab(u, a.x, a.y);
      break;
    case 'bombao': {
      if (!a || d > 6.5) break;
      let grupo = 0;
      for (const o of J.unidades) if (o.vivo && o.time === O && dist(o, a) < 2) grupo++;
      if (a.ehTorre || grupo >= 2) usarHab(u, a.x, a.y);
      break;
    }
    case 'curaArea': {
      let feridos = 0;
      for (const o of J.unidades) if (o.vivo && o.time === u.time && dist(o, u) < 3.8 && o.hp < o.hpMax * 0.55) feridos++;
      if (feridos >= 1) usarHab(u, u.x, u.y);
      break;
    }
  }
}
