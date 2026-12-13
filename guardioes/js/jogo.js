// Guardiões do Reino — Tower Defense 2.5D (personagens 2D pintados num mundo 3D).
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { folha, retrato } from './arte.js';
import { HEROIS, ORDEM_HEROIS, INIMIGOS, FASES, gerarOndas, carregar, salvar } from './dados.js';
import { criarMundo, AREA, BIOMAS } from './mundo.js';
import { Efeitos } from './efeitos.js';
import * as audio from './audio.js';

const $ = s => document.querySelector(s);
const save = carregar();
const mobile = matchMedia('(pointer: coarse)').matches || /Android|iPhone|iPad/i.test(navigator.userAgent);
const qual = save.qualidade || (mobile ? 'medio' : 'alto');
audio.setLigado(save.som !== false);

// ------------------------------------------------------------------ renderização
const canvas = $('#cena');
const R = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
R.outputColorSpace = THREE.SRGBColorSpace;
R.toneMapping = THREE.NoToneMapping;
R.shadowMap.enabled = qual !== 'baixo';
R.shadowMap.type = THREE.PCFSoftShadowMap;
const camera = new THREE.PerspectiveCamera(36, 1, 0.5, 700);
const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: qual === 'baixo' ? 0 : 4 });
const composer = new EffectComposer(R, rt);
const renderPass = new RenderPass(new THREE.Scene(), camera);
const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.6, 0.5, 1.0);
bloom.enabled = qual !== 'baixo';
composer.addPass(renderPass); composer.addPass(bloom); composer.addPass(new OutputPass());
const pixelRatio = Math.min(devicePixelRatio || 1, qual === 'alto' ? 2 : qual === 'medio' ? 1.5 : 1);

function redimensionar() {
  const w = innerWidth, h = innerHeight;
  R.setPixelRatio(pixelRatio); R.setSize(w, h, false);
  composer.setPixelRatio(pixelRatio); composer.setSize(w, h);
  bloom.resolution.set(w * pixelRatio * 0.5, h * pixelRatio * 0.5);
  camera.aspect = w / h; camera.updateProjectionMatrix();
  if (efeitos) for (const p of [efeitos.luz, efeitos.fumaca]) p.uEscala.value = h * pixelRatio / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
  ajustarZoomBase();
}
addEventListener('resize', redimensionar);

// ------------------------------------------------------------------ sprites 2D
const texCache = new Map(), texturasFixas = new Set();
function quadros(tipo, nv) {
  const k = tipo + nv;
  if (texCache.has(k)) return texCache.get(k);
  const base = new THREE.CanvasTexture(folha(tipo, nv));
  base.colorSpace = THREE.SRGBColorSpace; base.anisotropy = 4;
  const fr = [];
  for (let i = 0; i < 8; i++) { const t = base.clone(); t.repeat.set(0.25, 0.5); t.offset.set((i % 4) * 0.25, i < 4 ? 0.5 : 0); t.needsUpdate = true; fr.push(t); texturasFixas.add(t); }
  texCache.set(k, fr);
  return fr;
}
const geoSprite = new THREE.PlaneGeometry(1, 1); geoSprite.translate(0, 0.5, 0);
const texSombra = (() => {
  const cv = document.createElement('canvas'); cv.width = cv.height = 64; const c = cv.getContext('2d');
  const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(0,0,0,0.75)'); g.addColorStop(0.6, 'rgba(0,0,0,0.35)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = g; c.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(cv); texturasFixas.add(t); return t;
})();
const geoSombra = new THREE.PlaneGeometry(1, 1); geoSombra.rotateX(-Math.PI / 2);
const matSombra = new THREE.MeshBasicMaterial({ map: texSombra, transparent: true, depthWrite: false, opacity: 0.55 });
let tint = new THREE.Color(1, 1, 1);

function criarSprite(tipo, nv, tam) {
  const fr = quadros(tipo, nv);
  const mat = new THREE.MeshBasicMaterial({ map: fr[0], alphaTest: 0.5, side: THREE.DoubleSide, alphaToCoverage: qual !== 'baixo' });
  mat.color.copy(tint);
  const m = new THREE.Mesh(geoSprite, mat);
  m.scale.set(tam, tam, 1); m.renderOrder = 1;
  m.userData = { fr, tam, dir: 1 };
  return m;
}
function criarSombra(tam) { const s = new THREE.Mesh(geoSombra, matSombra); s.scale.set(tam, 1, tam * 0.55); s.renderOrder = 0; return s; }
const geoBarra = new THREE.PlaneGeometry(1, 1); geoBarra.translate(0.5, 0, 0);
function criarBarra(larg) {
  const g = new THREE.Group();
  const fundo = new THREE.Mesh(geoBarra, new THREE.MeshBasicMaterial({ color: 0x1a1020, depthTest: false, transparent: true, opacity: 0.85 }));
  fundo.scale.set(larg + 0.08, 0.2, 1); fundo.position.x = -(larg + 0.08) / 2;
  const cheio = new THREE.Mesh(geoBarra, new THREE.MeshBasicMaterial({ color: 0x6be05a, depthTest: false }));
  cheio.scale.set(larg, 0.12, 1); cheio.position.set(-larg / 2, 0, 0.01);
  fundo.renderOrder = 20; cheio.renderOrder = 21;
  g.add(fundo, cheio); g.userData = { cheio, larg }; g.visible = false;
  return g;
}

// retratos para a interface
const cacheRetrato = new Map();
function urlRetrato(tipo, nv = 0, tam = 128, modo = 'idle') {
  const k = tipo + nv + tam + modo;
  if (!cacheRetrato.has(k)) cacheRetrato.set(k, retrato(tipo, nv, tam, modo).toDataURL());
  return cacheRetrato.get(k);
}

// ------------------------------------------------------------------ estado
let mundo = null, efeitos = null;
const J = {
  fase: 0, ouro: 0, vidas: 20, onda: 0, ondas: [], fila: [], tOnda: 0, inimigos: [], herois: [], proj: [], meteoros: [],
  vel: 1, pausado: false, ativo: false, demo: false, fim: false, tempo: 0, meteoroCd: 0, mirando: false, tremor: 0,
};
const VIDAS = 20, METEORO_CD = 40;
const cam = { x: 0, z: 1, zoom: 1, base: 30, PITCH: 0.86 };

function ajustarZoomBase() {
  const vf = THREE.MathUtils.degToRad(camera.fov), hf = 2 * Math.atan(Math.tan(vf / 2) * camera.aspect);
  const dW = (AREA.x + 1.5) / Math.tan(hf / 2), dH = (AREA.z + 2.5) / Math.tan(vf / 2) * 0.82;
  cam.base = Math.min(46, Math.max(18, Math.max(dW * 0.95, dH)));
}
function atualizarCamera(dt) {
  const d = cam.base * cam.zoom;
  const vf = THREE.MathUtils.degToRad(camera.fov);
  const meiaH = d * Math.tan(vf / 2) / Math.sin(cam.PITCH) * 0.9, meiaW = d * Math.tan(vf / 2) * camera.aspect;
  const lx = Math.max(0, AREA.x + 3 - meiaW), lz = Math.max(0, AREA.z + 2 - meiaH);
  cam.x = Math.max(-lx, Math.min(lx, cam.x)); cam.z = Math.max(-lz + 1, Math.min(lz + 1, cam.z));
  J.tremor = Math.max(0, J.tremor - dt * 2.5);
  const tx = (Math.random() - 0.5) * J.tremor * 0.6, tz = (Math.random() - 0.5) * J.tremor * 0.6;
  camera.position.set(cam.x + tx, d * Math.sin(cam.PITCH), cam.z + d * Math.cos(cam.PITCH) + tz);
  camera.lookAt(cam.x + tx, 0, cam.z + tz);
}

// ------------------------------------------------------------------ mundo
function descartarMundo() {
  if (!mundo) return;
  mundo.cena.traverse(o => {
    if (o.geometry && o.geometry !== geoSprite && o.geometry !== geoSombra && o.geometry !== geoBarra) o.geometry.dispose();
    const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
    for (const m of ms) {
      if (m === matSombra) continue;
      for (const k of ['map', 'emissiveMap', 'normalMap']) if (m[k] && !texturasFixas.has(m[k])) m[k].dispose();
      m.dispose();
    }
  });
  if (mundo.cena.environment) mundo.cena.environment.dispose();
  mundo = null;
}
function carregarMundo(fi) {
  descartarMundo();
  const F = FASES[fi];
  mundo = criarMundo(R, F, fi, qual);
  tint = new THREE.Color(BIOMAS[F.bioma].tint);
  efeitos = new Efeitos(mundo.cena);
  renderPass.scene = mundo.cena;
  J.inimigos = []; J.herois = []; J.proj = []; J.meteoros = []; J.fila = [];
  redimensionar();
  // pré-aquece as texturas dos personagens
  for (const t of ORDEM_HEROIS) quadros(t, 0);
  for (const t of F.inimigos.concat(F.chefe)) quadros(t, 0);
}

// ------------------------------------------------------------------ inimigos
const _p = new THREE.Vector3(), _t = new THREE.Vector3(), _v = new THREE.Vector3();
function criarInimigo(tipo, ci, hpMult) {
  const E = INIMIGOS[tipo], curva = mundo.curvas[ci % mundo.curvas.length];
  const mesh = criarSprite(tipo, 0, E.tam), sombra = criarSombra(E.tam * (E.voa ? 0.45 : 0.6)), barra = criarBarra(E.chefe ? 2.6 : Math.max(0.9, E.tam * 0.5));
  mundo.cena.add(mesh, sombra, barra);
  const e = {
    tipo, E, hp: E.hp * hpMult, hpMax: E.hp * hpMult, curva, s: 0, lat: (Math.random() - 0.5) * (E.chefe ? 0.3 : 1.1),
    mesh, sombra, barra, quadro: Math.random() * 8, flash: 0, lento: 0, lentoT: 0, queimaDps: 0, queimaT: 0,
    pos: new THREE.Vector3(), vivo: true, morrendo: 0, semente: Math.random() * 10,
  };
  J.inimigos.push(e);
  if (E.chefe && !J.demo) { banner(`⚠ ${E.nome} chegou!`, 'chefe'); audio.sfx.chefe(); J.tremor = 1.2; }
  posicionarInimigo(e, 0);
  return e;
}
function posicionarInimigo(e, dt) {
  const u = Math.min(1, e.s / e.curva.comp);
  e.curva.cv.getPointAt(u, _p); e.curva.cv.getTangentAt(u, _t);
  const x = _p.x - _t.z * e.lat, z = _p.z + _t.x * e.lat;
  const ch = mundo.alturaEm(x, z);
  const voo = e.E.voa ? 2.1 + Math.sin(J.tempo * 3 + e.semente) * 0.25 : 0;
  e.pos.set(x, ch + voo, z);
  e.mesh.position.set(x, ch + voo - e.E.tam * (e.E.voa ? 0.42 : 0.04), z);
  e.sombra.position.set(x, ch + 0.03, z);
  if (_t.x < -0.15) e.mesh.userData.dir = -1; else if (_t.x > 0.15) e.mesh.userData.dir = 1;
  e.barra.position.set(x, ch + voo + e.E.tam * (e.E.voa ? 0.45 : 0.9), z);
}
function atualizarInimigos(dt) {
  for (let i = J.inimigos.length - 1; i >= 0; i--) {
    const e = J.inimigos[i];
    if (!e.vivo) {
      e.morrendo += dt;
      const k = e.morrendo / 0.35;
      e.mesh.scale.y = e.mesh.userData.tam * Math.max(0.01, 1 - k);
      e.mesh.material.color.setScalar(1 + k * 3);
      if (k >= 1) { removerInimigo(e); J.inimigos.splice(i, 1); }
      continue;
    }
    if (e.lentoT > 0) e.lentoT -= dt;
    const mult = e.lentoT > 0 ? 1 - e.lento : 1;
    e.s += e.E.vel * mult * dt;
    if (e.queimaT > 0) { e.queimaT -= dt; ferir(e, e.queimaDps * dt, 'magico', true); if (Math.random() < 0.5) efeitos.fogo(_v.copy(e.pos).setY(e.pos.y + e.E.tam * 0.4), 1); if (!e.vivo) continue; }
    if (e.s >= e.curva.comp) { escapou(e); J.inimigos.splice(i, 1); continue; }
    posicionarInimigo(e, dt);
    e.quadro += dt * (e.E.voa ? 9 : 4 + e.E.vel * 1.6) * (0.4 + mult * 0.6);
    e.mesh.material.map = e.mesh.userData.fr[Math.floor(e.quadro) % 8];
    // cor: dano (branco), lento (azul)
    e.flash = Math.max(0, e.flash - dt * 6);
    const c = e.mesh.material.color.copy(tint);
    if (e.lentoT > 0) c.multiply(_cLento);
    if (e.queimaT > 0) c.multiply(_cQueima);
    if (e.flash > 0) c.lerp(_cFlash, e.flash);
    if (e.lentoT > 0 && Math.random() < 0.15) efeitos.gelo(_v.copy(e.pos).setY(e.pos.y + e.E.tam * 0.5), 1, 0.4);
    const bh = e.barra.userData;
    e.barra.visible = e.hp < e.hpMax || e.E.chefe;
    bh.cheio.scale.x = Math.max(0.001, bh.larg * e.hp / e.hpMax);
    bh.cheio.material.color.setHSL(0.33 * e.hp / e.hpMax, 0.75, 0.5);
    if (e.E.chefe && !e.E.voa && Math.random() < dt * 4) efeitos.poeira(e.pos, 2);
  }
}
const _cLento = new THREE.Color(0.55, 0.8, 1.5), _cQueima = new THREE.Color(1.4, 0.8, 0.6), _cFlash = new THREE.Color(2.5, 2.5, 2.5);
function removerInimigo(e) { mundo.cena.remove(e.mesh, e.sombra, e.barra); e.mesh.material.dispose(); e.barra.children.forEach(c => c.material.dispose()); }
function escapou(e) {
  removerInimigo(e);
  if (J.demo) return;
  J.vidas = Math.max(0, J.vidas - e.E.dano);
  audio.sfx.vazou(); J.tremor = Math.min(1.5, J.tremor + 0.5);
  $('#hud').classList.remove('dano'); void $('#hud').offsetWidth; $('#hud').classList.add('dano');
  hud();
  if (J.vidas <= 0) fimDeJogo(false);
}
function ferir(e, dano, tipo, silencioso) {
  if (!e.vivo) return;
  const arm = e.E.armadura || 0;
  const mult = tipo === 'fisico' ? 1 - arm : tipo === 'sagrado' ? 1 - arm * 0.5 : 1;
  e.hp -= dano * mult;
  if (!silencioso) e.flash = 1;
  if (e.hp <= 0) matar(e);
}
function matar(e) {
  e.vivo = false; e.morrendo = 0;
  e.barra.visible = false;
  efeitos.morte(e.pos, e.tipo === 'esqueleto' ? [0.8, 0.78, 0.7] : e.tipo === 'golem' ? [0.55, 0.52, 0.5] : [0.45, 0.35, 0.55], e.E.chefe);
  audio.sfx.morte();
  if (J.demo) return;
  J.ouro += e.E.ouro;
  textoFlutuante(e.pos, `+${e.E.ouro}`, 'ouro');
  audio.sfx.moeda();
  if (e.E.chefe) { J.tremor = 2; efeitos.explosao(e.pos, 3, 2); }
  hud();
}

// ------------------------------------------------------------------ heróis
function construir(vaga, tipo) {
  const H = HEROIS[tipo];
  if (J.ouro < H.custo[0]) { audio.sfx.erro(); return; }
  J.ouro -= H.custo[0];
  const h = { tipo, H, nv: 0, vaga, cd: 0.4, anim: 'idle', animT: Math.random(), atkDur: 0.5, disparou: true, alvo: null, investido: H.custo[0], mesh: null, sombra: null };
  montarHeroiVisual(h);
  vaga.heroi = h; J.herois.push(h);
  efeitos.faiscas(_v.set(vaga.x, vaga.y + 1, vaga.z), [3, 2.6, 1.2], 30, 4);
  efeitos.poeira(_v.set(vaga.x, vaga.y + 0.3, vaga.z), 12);
  audio.sfx.construir();
  hud();
}
function montarHeroiVisual(h) {
  if (h.mesh) { mundo.cena.remove(h.mesh); h.mesh.material.dispose(); }
  if (!h.sombra) { h.sombra = criarSombra(1.6); mundo.cena.add(h.sombra); }
  h.mesh = criarSprite(h.tipo, h.nv, 3.2 + h.nv * 0.15);
  const v = h.vaga;
  h.mesh.position.set(v.x, v.y + 0.3, v.z);
  h.sombra.position.set(v.x, v.y + 0.36, v.z);
  mundo.cena.add(h.mesh);
  // gemas no pedestal conforme o nível
  if (h.gemas) { v.grupo.remove(h.gemas); h.gemas.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); }
  const cor = { arqueira: '#5aff9a', mago: '#ff8a2a', gelo: '#7fe6ff', anao: '#ffd257', paladino: '#fff2a0' }[h.tipo];
  const g = new THREE.Group();
  const n = 2 + h.nv * 2;
  for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2 + 0.4;
    const gm = new THREE.Mesh(new THREE.OctahedronGeometry(0.11 + h.nv * 0.02), new THREE.MeshStandardMaterial({ color: cor, emissive: cor, emissiveIntensity: 1.5 + h.nv, roughness: 0.2 }));
    gm.position.set(Math.cos(a) * 1.22, 0.3, Math.sin(a) * 1.22); g.add(gm);
  }
  h.gemas = g; v.grupo.add(g);
}
function melhorar(h) {
  if (h.nv >= 2) return;
  const c = h.H.custo[h.nv + 1];
  if (J.ouro < c) { audio.sfx.erro(); return; }
  J.ouro -= c; h.investido += c; h.nv++;
  montarHeroiVisual(h);
  for (let i = 0; i < 40; i++) efeitos.luz.emitir({ x: h.vaga.x + (Math.random() - 0.5) * 1.6, y: h.vaga.y + Math.random() * 0.5, z: h.vaga.z + (Math.random() - 0.5) * 1.6, vy: 2 + Math.random() * 3, vida: 0.6 + Math.random() * 0.6, tam: 0.35, tamFim: 0.05, cor: [3, 2.6, 1.1] });
  audio.sfx.melhorar();
  hud();
}
function vender(h) {
  const v = h.vaga, valor = Math.floor(h.investido * 0.6);
  J.ouro += valor;
  mundo.cena.remove(h.mesh, h.sombra); h.mesh.material.dispose();
  if (h.gemas) v.grupo.remove(h.gemas);
  v.heroi = null; J.herois.splice(J.herois.indexOf(h), 1);
  efeitos.poeira(_v.set(v.x, v.y + 0.4, v.z), 14);
  textoFlutuante(_v.set(v.x, v.y + 1, v.z), `+${valor}`, 'ouro');
  audio.sfx.vender();
  hud();
}
function buscarAlvo(h, excluir) {
  const alc = h.H.alcance[h.nv], v = h.vaga;
  let melhor = null, mr = 1e9;
  for (const e of J.inimigos) {
    if (!e.vivo || (e.E.voa && !h.H.ar) || e === excluir) continue;
    const d = Math.hypot(e.pos.x - v.x, e.pos.z - v.z);
    if (d > alc) continue;
    const resta = e.curva.comp - e.s;
    if (resta < mr) { mr = resta; melhor = e; }
  }
  return melhor;
}
const MOMENTO = { arqueira: 0.62, mago: 0.5, gelo: 0.45, anao: 0.06, paladino: 0.42 };
function atualizarHerois(dt) {
  for (const h of J.herois) {
    h.cd -= dt;
    const fr = h.mesh.userData.fr;
    if (h.anim === 'atk') {
      h.animT += dt / h.atkDur;
      h.mesh.material.map = fr[4 + Math.min(3, Math.floor(h.animT * 4))];
      if (!h.disparou && h.animT >= MOMENTO[h.tipo]) { h.disparou = true; disparar(h); }
      if (h.animT >= 1) { h.anim = 'idle'; h.animT = 0; }
    } else {
      h.animT += dt * 1.1;
      h.mesh.material.map = fr[Math.floor(h.animT * 4) % 4];
      if (h.cd <= 0) {
        const alvo = buscarAlvo(h);
        if (alvo) {
          h.alvo = alvo; h.anim = 'atk'; h.animT = 0; h.disparou = false;
          h.cd = h.H.cd[h.nv]; h.atkDur = Math.min(0.55, h.H.cd[h.nv] * 0.85);
          h.mesh.userData.dir = alvo.pos.x < h.vaga.x - 0.2 ? -1 : 1;
        }
      }
    }
  }
}

// ------------------------------------------------------------------ projéteis
const geoFlecha = (() => {
  const g = new THREE.CylinderGeometry(0.025, 0.025, 0.8, 5); g.rotateZ(Math.PI / 2);
  const p = new THREE.ConeGeometry(0.06, 0.18, 6); p.rotateZ(-Math.PI / 2); p.translate(0.48, 0, 0);
  return [g, p];
})();
const matMadeira = new THREE.MeshStandardMaterial({ color: '#8a5a32', roughness: 0.8 }), matPonta = new THREE.MeshStandardMaterial({ color: '#dfe5ee', metalness: 0.8, roughness: 0.3 });
const geoBola = new THREE.SphereGeometry(1, 16, 12), geoCristal = new THREE.OctahedronGeometry(1);
const matFogo = new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 1.8, 0.5), toneMapped: false });
const matGelo = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 3.2, 4), toneMapped: false });
const matBala = new THREE.MeshStandardMaterial({ color: '#2a2a30', metalness: 0.7, roughness: 0.35 });
const matMeteoro = new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 2, 0.6), toneMapped: false });

function disparar(h) {
  let alvo = h.alvo;
  if (!alvo || !alvo.vivo || Math.hypot(alvo.pos.x - h.vaga.x, alvo.pos.z - h.vaga.z) > h.H.alcance[h.nv] + 0.5) alvo = buscarAlvo(h);
  if (!alvo) return;
  const v = h.vaga, dir = h.mesh.userData.dir;
  const de = new THREE.Vector3(v.x + dir * 0.6, v.y + h.H.altura * 0.72, v.z + 0.1);
  const tipo = h.H.proj, nv = h.nv;
  if (tipo === 'golpe') {
    const alvos = J.inimigos.filter(e => e.vivo && !e.E.voa && Math.hypot(e.pos.x - v.x, e.pos.z - v.z) <= h.H.alcance[nv])
      .sort((a, b) => (a.curva.comp - a.s) - (b.curva.comp - b.s)).slice(0, h.H.alvos[nv]);
    for (const e of alvos) { efeitos.golpe(e.pos, nv >= 2 ? [3.4, 2.8, 1.2] : [2.6, 2.6, 2.2]); ferir(e, h.H.dano[nv], 'sagrado'); }
    efeitos.faiscas(_v.set(v.x + dir * 0.9, v.y + 1.6, v.z), [3, 2.8, 1.6], 10, 2.5);
    audio.sfx.espada();
    return;
  }
  const dist = de.distanceTo(alvo.pos);
  const p = { tipo, de, alvo, ultimo: alvo.pos.clone(), t: 0, h, nv, dano: h.H.dano[nv] };
  let mesh;
  if (tipo === 'flecha') { mesh = new THREE.Group(); mesh.add(new THREE.Mesh(geoFlecha[0], matMadeira), new THREE.Mesh(geoFlecha[1], matPonta)); p.dur = dist / 24; p.arco = dist * 0.07; audio.sfx.flecha(); }
  else if (tipo === 'fogo') { mesh = new THREE.Mesh(geoBola, matFogo); mesh.scale.setScalar(0.28 + nv * 0.05); p.dur = dist / 13; p.arco = 0.6 + dist * 0.05; audio.sfx.fogo(); }
  else if (tipo === 'gelo') { mesh = new THREE.Mesh(geoCristal, matGelo); mesh.scale.set(0.14, 0.32, 0.14); p.dur = dist / 15; p.arco = 0.3; audio.sfx.gelo(); }
  else if (tipo === 'bala') { mesh = new THREE.Mesh(geoBola, matBala); mesh.scale.setScalar(0.22 + nv * 0.03); mesh.castShadow = true; p.dur = 0.35 + dist / 11; p.arco = 2 + dist * 0.18; p.ultimo.copy(prever(alvo, p.dur)); audio.sfx.canhao(); efeitos.explosao(_v.copy(de).add(new THREE.Vector3(dir * 0.6, 0, 0)), 0.4, 0.3); J.tremor = Math.max(J.tremor, 0.25); }
  p.mesh = mesh; mesh.position.copy(de); mundo.cena.add(mesh);
  J.proj.push(p);
}
function prever(e, t) {
  const s = Math.min(e.curva.comp, e.s + e.E.vel * (e.lentoT > 0 ? 1 - e.lento : 1) * t);
  const u = s / e.curva.comp; e.curva.cv.getPointAt(u, _p); e.curva.cv.getTangentAt(u, _t);
  const x = _p.x - _t.z * e.lat, z = _p.z + _t.x * e.lat;
  return new THREE.Vector3(x, mundo.alturaEm(x, z) + (e.E.voa ? 2.1 : 0), z);
}
const _ant = new THREE.Vector3();
function atualizarProjeteis(dt) {
  for (let i = J.proj.length - 1; i >= 0; i--) {
    const p = J.proj[i];
    p.t += dt;
    const k = Math.min(1, p.t / p.dur);
    if (p.tipo !== 'bala' && p.alvo.vivo) p.ultimo.copy(p.alvo.pos).setY(p.alvo.pos.y + p.alvo.E.tam * (p.alvo.E.voa ? 0.05 : 0.45));
    _ant.copy(p.mesh.position);
    p.mesh.position.lerpVectors(p.de, p.ultimo, k);
    p.mesh.position.y += p.arco * 4 * k * (1 - k);
    if (p.tipo === 'flecha') { _v.subVectors(p.mesh.position, _ant); if (_v.lengthSq() > 1e-6) { p.mesh.quaternion.setFromUnitVectors(_x1, _v.normalize()); } }
    else if (p.tipo === 'fogo') efeitos.fogo(p.mesh.position, 3);
    else if (p.tipo === 'gelo') { p.mesh.rotation.y += dt * 12; efeitos.gelo(p.mesh.position, 2); }
    else if (p.tipo === 'bala' && Math.random() < 0.6) efeitos.fumaca.emitir({ x: p.mesh.position.x, y: p.mesh.position.y, z: p.mesh.position.z, vida: 0.5, tam: 0.25, tamFim: 0.6, cor: [0.5, 0.5, 0.5], alfa: 0.35 });
    if (k >= 1) { impacto(p); mundo.cena.remove(p.mesh); J.proj.splice(i, 1); }
  }
}
const _x1 = new THREE.Vector3(1, 0, 0);
function emArea(c, raio, voadores = true) { return J.inimigos.filter(e => e.vivo && (voadores || !e.E.voa) && Math.hypot(e.pos.x - c.x, e.pos.z - c.z) <= raio); }
function impacto(p) {
  const H = p.h.H, nv = p.nv, c = p.ultimo;
  switch (p.tipo) {
    case 'flecha':
      if (p.alvo.vivo) { ferir(p.alvo, p.dano, 'fisico'); efeitos.faiscas(c, [2.5, 2.2, 1.6], 5, 2); audio.sfx.acerto(); }
      break;
    case 'fogo': {
      const raio = H.area[nv];
      for (const e of emArea(c, raio)) { ferir(e, p.dano * (e === p.alvo ? 1 : 0.7), 'magico'); if (H.queima[nv]) { e.queimaT = 2.5; e.queimaDps = H.queima[nv]; } }
      efeitos.explosao(c, raio * 0.7, 0.6); audio.sfx.explosao();
      break;
    }
    case 'gelo': {
      const raio = H.area[nv];
      const alvos = raio ? emArea(c, raio) : (p.alvo.vivo ? [p.alvo] : []);
      for (const e of alvos) { ferir(e, p.dano, 'magico'); const res = e.E.chefe ? 0.5 : 1; e.lento = H.lento[nv] * res; e.lentoT = 2.2; }
      efeitos.explosaoGelo(c, raio || 0.6);
      break;
    }
    case 'bala': {
      const raio = H.area[nv], chao = _v.set(c.x, mundo.alturaEm(c.x, c.z), c.z).clone();
      for (const e of emArea(chao, raio, false)) { const d = Math.hypot(e.pos.x - c.x, e.pos.z - c.z); ferir(e, p.dano * (1 - 0.4 * d / raio), 'fisico'); }
      efeitos.explosao(chao, raio * 0.85, 1); efeitos.poeira(chao, 10, [0.45, 0.4, 0.33]);
      audio.sfx.explosao(); J.tremor = Math.max(J.tremor, 0.45);
      break;
    }
  }
}

// ------------------------------------------------------------------ poder: chuva de meteoros
function lancarMeteoro(ponto) {
  J.mirando = false; $('#btnMeteoro').classList.remove('mirando'); document.body.classList.remove('mirando');
  J.meteoroCd = METEORO_CD;
  audio.sfx.meteoro();
  for (let i = 0; i < 4; i++) {
    const alvo = new THREE.Vector3(ponto.x + (Math.random() - 0.5) * 2.4, 0, ponto.z + (Math.random() - 0.5) * 2.4);
    alvo.y = mundo.alturaEm(alvo.x, alvo.z);
    const de = alvo.clone().add(new THREE.Vector3(-9 + Math.random() * 2, 22, -6));
    const mesh = new THREE.Mesh(geoBola, matMeteoro); mesh.scale.setScalar(0.55);
    mesh.position.copy(de); mundo.cena.add(mesh);
    J.meteoros.push({ de, alvo, mesh, t: -i * 0.22, dur: 0.85 });
  }
}
function atualizarMeteoros(dt) {
  J.meteoroCd = Math.max(0, J.meteoroCd - dt);
  for (let i = J.meteoros.length - 1; i >= 0; i--) {
    const m = J.meteoros[i];
    m.t += dt;
    if (m.t < 0) continue;
    const k = Math.min(1, m.t / m.dur);
    m.mesh.position.lerpVectors(m.de, m.alvo, k * k);
    efeitos.fogo(m.mesh.position, 6);
    efeitos.fumaca.emitir({ x: m.mesh.position.x, y: m.mesh.position.y, z: m.mesh.position.z, vida: 0.8, tam: 0.7, tamFim: 1.6, cor: [0.3, 0.25, 0.22], alfa: 0.4 });
    if (k >= 1) {
      mundo.cena.remove(m.mesh); J.meteoros.splice(i, 1);
      for (const e of emArea(m.alvo, 2.4)) ferir(e, 95 * (1 + J.fase * 0.4), 'magico');
      efeitos.explosao(m.alvo, 2.2, 1.6); efeitos.poeira(m.alvo, 14, [0.35, 0.3, 0.28]);
      audio.sfx.explosao(); J.tremor = Math.max(J.tremor, 1);
    }
  }
}

// ------------------------------------------------------------------ ondas
function chamarOnda() {
  if (!J.ativo || J.onda >= J.ondas.length) return;
  const restoFila = J.fila.length;
  if (restoFila) return;
  if (J.onda > 0 && J.inimigos.some(e => e.vivo)) { const bonus = 10 + J.onda * 2; J.ouro += bonus; textoTela(`Chamada antecipada +${bonus} 🪙`); }
  const O = J.ondas[J.onda];
  for (const g of O.grupos) for (let i = 0; i < g.qtd; i++) J.fila.push({ t: J.tOnda + g.atraso + i * g.intervalo, tipo: g.tipo, caminho: g.caminho, hp: g.hpChefe || O.hpMult });
  J.fila.sort((a, b) => a.t - b.t);
  J.onda++;
  banner(`Onda ${J.onda} / ${J.ondas.length}`);
  audio.sfx.trombeta();
  hud();
}
function atualizarOndas(dt) {
  J.tOnda += dt;
  while (J.fila.length && J.fila[0].t <= J.tOnda) { const f = J.fila.shift(); criarInimigo(f.tipo, f.caminho, f.hp); }
  if (!J.demo && !J.fim && J.onda >= J.ondas.length && !J.fila.length && !J.inimigos.length) fimDeJogo(true);
  // fim de onda: bônus
  if (!J.demo && J.ondaAtiva && !J.fila.length && !J.inimigos.length) { J.ondaAtiva = false; if (J.onda < J.ondas.length) { const b = 15 + J.onda * 3; J.ouro += b; textoTela(`Onda vencida! +${b} 🪙`); hud(); } }
  if (J.fila.length) J.ondaAtiva = true;
}

// ------------------------------------------------------------------ modo demonstração (fundo do menu)
let demoT = 0;
function iniciarDemo() {
  carregarMundo(0);
  J.demo = true; J.ativo = true; J.fim = false; J.tempo = 0; J.vel = 1;
  const v = mundo.vagas;
  const escolha = [[2, 'arqueira'], [4, 'mago'], [6, 'paladino'], [8, 'gelo'], [10, 'anao'], [12, 'arqueira']];
  for (const [i, t] of escolha) if (v[i]) { J.ouro = 999; construir(v[i], t); if (Math.random() < 0.5) melhorar(v[i].heroi); }
  cam.zoom = 0.75; cam.x = -4; cam.z = 0;
}
function atualizarDemo(dt) {
  demoT -= dt;
  if (demoT <= 0) { demoT = 1.1 + Math.random() * 1.4; const tipos = ['goblin', 'goblin', 'lobo', 'orc', 'esqueleto', 'morcego']; criarInimigo(tipos[Math.floor(Math.random() * tipos.length)], 0, 1.2); }
  cam.x = Math.sin(J.tempo * 0.05) * 8; cam.z = Math.sin(J.tempo * 0.07) * 3;
}

// ------------------------------------------------------------------ fase
function iniciarFase(fi) {
  mostrarCarregando(true);
  setTimeout(() => {
    J.demo = false; J.fase = fi;
    carregarMundo(fi);
    const F = FASES[fi];
    Object.assign(J, { ouro: F.ouro, vidas: VIDAS, onda: 0, ondas: gerarOndas(fi), fila: [], tOnda: 0, vel: 1, pausado: false, ativo: true, fim: false, tempo: 0, meteoroCd: 8, mirando: false, ondaAtiva: false });
    cam.zoom = 1; cam.x = 0; cam.z = 1;
    fecharMenu();
    mostrarTela(null);
    document.body.classList.add('jogando');
    $('#btnVel').textContent = '1×';
    $('#nomeFase').textContent = F.nome;
    hud();
    mostrarCarregando(false);
    banner(F.nome, 'titulo', F.sub);
    audio.tocarMusica(F.bioma);
  }, 30);
}
function fimDeJogo(venceu) {
  if (J.fim) return;
  J.fim = true; J.ativo = venceu; // na vitória o mundo continua animando
  fecharMenu();
  const fi = J.fase;
  setTimeout(() => {
    J.ativo = false;
    document.body.classList.remove('jogando');
    const est = venceu ? (J.vidas >= 18 ? 3 : J.vidas >= 10 ? 2 : 1) : 0;
    if (venceu) {
      save.estrelas[fi] = Math.max(save.estrelas[fi] || 0, est);
      save.liberada = Math.max(save.liberada, Math.min(FASES.length - 1, fi + 1));
      if (fi === FASES.length - 1) save.zerou = true;
      salvar(save);
      audio.sfx.vitoria();
    } else audio.sfx.derrota();
    $('#fimTitulo').textContent = venceu ? (fi === FASES.length - 1 ? 'O Reino está salvo!' : 'Vitória!') : 'O castelo caiu...';
    $('#fimTexto').textContent = venceu ? `${FASES[fi].nome} foi protegida com ${J.vidas} de ${VIDAS} vidas.` : `Os inimigos venceram na onda ${J.onda} de ${J.ondas.length}. Tente outros heróis!`;
    $('#fimEstrelas').innerHTML = [0, 1, 2].map(i => `<span class="${i < est ? 'on' : ''}">★</span>`).join('');
    const prox = $('#btnProxima');
    prox.style.display = venceu && fi < FASES.length - 1 ? '' : 'none';
    $('#telaFim').classList.toggle('derrota', !venceu);
    mostrarTela('#telaFim');
  }, venceu ? 1400 : 600);
}

// ------------------------------------------------------------------ interface
function hud() {
  $('#vidas').textContent = J.vidas;
  $('#ouro').textContent = J.ouro;
  $('#onda').textContent = `${J.onda}/${J.ondas.length}`;
  const bo = $('#btnOnda');
  const podeChamar = J.ativo && !J.fim && J.onda < J.ondas.length && !J.fila.length;
  bo.disabled = !podeChamar;
  bo.classList.toggle('pulsa', podeChamar && !J.inimigos.some(e => e.vivo));
  $('#ondaTxt').textContent = J.onda === 0 ? 'Começar!' : J.onda >= J.ondas.length ? 'Batalha final' : `Onda ${J.onda + 1}`;
  // prévia da próxima onda
  const pv = $('#previa'); pv.innerHTML = '';
  const O = J.ondas[J.onda];
  if (O && podeChamar) {
    const cont = {};
    for (const g of O.grupos) cont[g.tipo] = (cont[g.tipo] || 0) + g.qtd;
    for (const [t, q] of Object.entries(cont)) { const d = document.createElement('div'); d.className = 'pv' + (INIMIGOS[t].chefe ? ' chefe' : ''); d.innerHTML = `<img src="${urlRetrato(t, 0, 96)}"><b>${q}</b>`; d.title = INIMIGOS[t].nome; pv.appendChild(d); }
  }
  if (menuAberto) desenharMenu();
}
function atualizarHudContinuo() {
  const m = $('#btnMeteoro'), cd = J.meteoroCd;
  m.style.setProperty('--cd', (cd / METEORO_CD * 100).toFixed(1) + '%');
  m.classList.toggle('pronto', cd <= 0);
  $('#meteoroCd').textContent = cd > 0 ? Math.ceil(cd) : '';
}
const telas = ['#telaInicio', '#telaMapa', '#telaFim', '#telaPausa', '#telaAjuda'];
function mostrarTela(sel) { for (const t of telas) $(t).classList.toggle('ativa', t === sel); }
function mostrarCarregando(v) { $('#carregando').classList.toggle('ativa', v); }
let bannerTimer = null;
function banner(txt, tipo = '', sub = '') {
  const b = $('#banner');
  b.className = ''; void b.offsetWidth;
  b.innerHTML = `<div>${txt}</div>${sub ? `<small>${sub}</small>` : ''}`;
  b.className = 'mostra ' + tipo;
  clearTimeout(bannerTimer); bannerTimer = setTimeout(() => b.className = '', 2600);
}
function textoTela(txt) {
  const d = document.createElement('div'); d.className = 'aviso'; d.textContent = txt;
  $('#avisos').appendChild(d); setTimeout(() => d.remove(), 2200);
}
const _proj = new THREE.Vector3();
function telaDe(p) { _proj.copy(p).project(camera); return { x: (_proj.x * 0.5 + 0.5) * innerWidth, y: (-_proj.y * 0.5 + 0.5) * innerHeight, atras: _proj.z > 1 }; }
function textoFlutuante(p, txt, cls) {
  const s = telaDe(_v.copy(p).setY(p.y + 1.2));
  const d = document.createElement('div'); d.className = 'flut ' + cls; d.textContent = txt;
  d.style.left = s.x + 'px'; d.style.top = s.y + 'px';
  $('#flutuantes').appendChild(d); setTimeout(() => d.remove(), 1000);
}

// ---- menu radial das vagas
let menuAberto = null, selecao = null;
const anelAlcance = new THREE.Mesh(new THREE.RingGeometry(0.97, 1, 96), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.5, 1.2), transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false }));
const discoAlcance = new THREE.Mesh(new THREE.CircleGeometry(1, 96), new THREE.MeshBasicMaterial({ color: '#fff3c0', transparent: true, opacity: 0.12, depthWrite: false }));
anelAlcance.rotation.x = discoAlcance.rotation.x = -Math.PI / 2;
anelAlcance.renderOrder = discoAlcance.renderOrder = 2;
function mostrarAlcance(vaga, r) {
  for (const m of [anelAlcance, discoAlcance]) { if (m.parent !== mundo.cena) mundo.cena.add(m); m.visible = r > 0; m.position.set(vaga.x, vaga.y + 0.45, vaga.z); m.scale.set(r, r, r); }
}
function abrirMenu(vaga) {
  menuAberto = vaga; selecao = null;
  audio.sfx.clique();
  desenharMenu();
  $('#radial').classList.add('aberto');
}
function fecharMenu() {
  menuAberto = null; selecao = null;
  $('#radial').classList.remove('aberto');
  $('#radial').innerHTML = '';
  $('#info').classList.remove('aberto');
  anelAlcance.visible = discoAlcance.visible = false;
}
function desenharMenu() {
  if (!menuAberto) return;
  const v = menuAberto, R0 = $('#radial');
  R0.innerHTML = '';
  const info = $('#info');
  const botao = (ang, html, cls, acao) => {
    const b = document.createElement('button');
    b.className = 'rb ' + cls; b.innerHTML = html;
    const raio = innerWidth < 520 ? 64 : 76;
    b.style.transform = `translate(${Math.cos(ang) * raio}px, ${Math.sin(ang) * raio}px)`;
    b.addEventListener('pointerdown', ev => ev.stopPropagation());
    b.addEventListener('click', ev => { ev.stopPropagation(); acao(); });
    R0.appendChild(b);
  };
  if (!v.heroi) {
    ORDEM_HEROIS.forEach((t, i) => {
      const H = HEROIS[t], custo = H.custo[0], sel = selecao === t;
      const ang = -Math.PI / 2 + (i - 2) * 0.9 + (i >= 0 ? 0 : 0);
      botao(-Math.PI / 2 + (i / ORDEM_HEROIS.length) * Math.PI * 2, `<img src="${urlRetrato(t, 0, 128)}"><span class="preco">${sel ? '✔' : custo}</span>`,
        `heroi ${J.ouro < custo ? 'caro' : ''} ${sel ? 'sel' : ''}`,
        () => {
          if (selecao === t) { if (J.ouro >= custo) { construir(v, t); fecharMenu(); } else { audio.sfx.erro(); textoTela('Ouro insuficiente'); } return; }
          selecao = t; audio.sfx.clique(); desenharMenu();
        });
      void ang;
    });
    if (selecao) {
      const H = HEROIS[selecao];
      mostrarAlcance(v, H.alcance[0]);
      info.innerHTML = fichaHeroi(selecao, 0) + `<p class="dica">Toque de novo para contratar</p>`;
      info.classList.add('aberto');
    } else { info.classList.remove('aberto'); mostrarAlcance(v, 0); }
  } else {
    const h = v.heroi, H = h.H, max = h.nv >= 2;
    const custo = max ? 0 : H.custo[h.nv + 1];
    botao(-Math.PI / 2, max ? '<span class="ic">★</span><span class="preco">MÁX</span>' : `<span class="ic">⬆</span><span class="preco">${selecao === 'up' ? '✔' : custo}</span>`,
      `acao up ${!max && J.ouro < custo ? 'caro' : ''} ${max ? 'max' : ''} ${selecao === 'up' ? 'sel' : ''}`,
      () => {
        if (max) return;
        if (selecao === 'up') { if (J.ouro >= custo) { melhorar(h); selecao = null; desenharMenu(); } else { audio.sfx.erro(); textoTela('Ouro insuficiente'); } return; }
        selecao = 'up'; audio.sfx.clique(); desenharMenu();
      });
    const valor = Math.floor(h.investido * 0.6);
    botao(Math.PI / 2, `<span class="ic">💰</span><span class="preco">${selecao === 'venda' ? '✔' : valor}</span>`, `acao venda ${selecao === 'venda' ? 'sel' : ''}`, () => {
      if (selecao === 'venda') { vender(h); fecharMenu(); return; }
      selecao = 'venda'; audio.sfx.clique(); desenharMenu();
    });
    const nvMostra = selecao === 'up' && !max ? h.nv + 1 : h.nv;
    mostrarAlcance(v, H.alcance[nvMostra]);
    info.innerHTML = fichaHeroi(h.tipo, h.nv, selecao === 'up' && !max ? h.nv + 1 : null) + (selecao === 'venda' ? `<p class="dica">Toque de novo para dispensar (+${valor})</p>` : selecao === 'up' ? `<p class="dica">Toque de novo para treinar</p>` : '');
    info.classList.add('aberto');
  }
  posicionarMenu();
}
function fichaHeroi(t, nv, prox) {
  const H = HEROIS[t];
  const st = (k, f = x => x) => { const a = H[k]?.[nv]; if (a === undefined || a === 0) return ''; const b = prox !== null && prox !== undefined ? H[k][prox] : null; return `${f(a)}${b !== null && b !== a ? ` <em>→ ${f(b)}</em>` : ''}`; };
  const linhas = [
    ['Dano', st('dano')], ['Ataques/s', st('cd', x => (1 / x).toFixed(1))], ['Alcance', st('alcance')],
    ['Área', st('area')], ['Lentidão', st('lento', x => Math.round(x * 100) + '%')], ['Queima', st('queima', x => x + '/s')], ['Alvos', st('alvos')],
  ].filter(l => l[1]);
  return `<div class="ficha"><img src="${urlRetrato(t, prox ?? nv, 160)}"><div><h3>${H.nome}</h3><div class="estrelasNv">${'★'.repeat((prox ?? nv) + 1)}<span>${'★'.repeat(2 - (prox ?? nv))}</span></div><p>${H.desc}${H.ar ? '' : ' <b>Não acerta voadores.</b>'}</p>
    <table>${linhas.map(l => `<tr><td>${l[0]}</td><td>${l[1]}</td></tr>`).join('')}</table></div></div>`;
}
function posicionarMenu() {
  if (!menuAberto) return;
  const v = menuAberto;
  const s = telaDe(_v.set(v.x, v.y + 0.8, v.z));
  const R0 = $('#radial');
  R0.style.left = s.x + 'px'; R0.style.top = s.y + 'px';
  const info = $('#info');
  if (info.classList.contains('aberto')) {
    const w = info.offsetWidth, h = info.offsetHeight;
    let x = s.x + 120, y = s.y - h / 2;
    if (x + w > innerWidth - 8) x = s.x - 120 - w;
    if (x < 8) { x = Math.max(8, Math.min(innerWidth - w - 8, s.x - w / 2)); y = s.y + 110; if (y + h > innerHeight - 8) y = s.y - 110 - h; }
    info.style.left = x + 'px'; info.style.top = Math.max(60, Math.min(innerHeight - h - 8, y)) + 'px';
  }
}

// ---- entrada (toque / mouse)
const ponteiros = new Map();
let pinca = null, arrastou = false;
canvas.addEventListener('pointerdown', e => {
  audio.iniciar();
  canvas.setPointerCapture(e.pointerId);
  ponteiros.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t0: performance.now() });
  if (ponteiros.size === 1) arrastou = false;
  if (ponteiros.size === 2) { const [a, b] = [...ponteiros.values()]; pinca = { d: Math.hypot(a.x - b.x, a.y - b.y), zoom: cam.zoom }; arrastou = true; }
});
canvas.addEventListener('pointermove', e => {
  const p = ponteiros.get(e.pointerId); if (!p) return;
  const dx = e.clientX - p.x, dy = e.clientY - p.y;
  p.x = e.clientX; p.y = e.clientY;
  if (ponteiros.size === 2 && pinca) {
    const [a, b] = [...ponteiros.values()];
    cam.zoom = Math.max(0.5, Math.min(1.25, pinca.zoom * pinca.d / Math.max(20, Math.hypot(a.x - b.x, a.y - b.y))));
    return;
  }
  if (Math.hypot(e.clientX - p.x0, e.clientY - p.y0) > 9) arrastou = true;
  if (arrastou && !J.demo) {
    const d = cam.base * cam.zoom, wpp = 2 * d * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / innerHeight;
    cam.x -= dx * wpp; cam.z -= dy * wpp / Math.sin(cam.PITCH);
  }
});
const soltar = e => {
  const p = ponteiros.get(e.pointerId);
  ponteiros.delete(e.pointerId);
  if (ponteiros.size < 2) pinca = null;
  if (p && !arrastou && ponteiros.size === 0 && e.type === 'pointerup') tocar(e.clientX, e.clientY);
};
canvas.addEventListener('pointerup', soltar);
canvas.addEventListener('pointercancel', soltar);
canvas.addEventListener('wheel', e => { e.preventDefault(); cam.zoom = Math.max(0.5, Math.min(1.25, cam.zoom * (1 + e.deltaY * 0.0012))); }, { passive: false });

const ray = new THREE.Raycaster(), plano = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.1);
function chaoEm(x, y) {
  ray.setFromCamera(new THREE.Vector2(x / innerWidth * 2 - 1, -(y / innerHeight) * 2 + 1), camera);
  const p = new THREE.Vector3();
  return ray.ray.intersectPlane(plano, p) ? p : null;
}
function tocar(x, y) {
  if (!J.ativo || J.demo || J.fim) return;
  if (J.mirando) { const p = chaoEm(x, y); if (p) lancarMeteoro(p); return; }
  let melhor = null, md = 1e9;
  for (const v of mundo.vagas) {
    const c = telaDe(_v.set(v.x, v.y + 0.3, v.z)), b = telaDe(_v.set(v.x + 1.3, v.y + 0.3, v.z));
    const raio = Math.max(26, Math.abs(b.x - c.x));
    const corpo = telaDe(_v.set(v.x, v.y + 1.6, v.z));
    const d = Math.min(Math.hypot(x - c.x, (y - c.y) * 1.6), v.heroi ? Math.hypot(x - corpo.x, (y - corpo.y) * 0.7) : 1e9);
    if (d < raio && d < md) { md = d; melhor = v; }
  }
  if (melhor) { if (menuAberto === melhor && !selecao) fecharMenu(); else abrirMenu(melhor); }
  else fecharMenu();
}

// ---- botões
function ligar(sel, f) { $(sel).addEventListener('click', e => { audio.iniciar(); f(e); }); }
ligar('#btnOnda', () => { fecharMenu(); chamarOnda(); });
ligar('#btnVel', () => { J.vel = J.vel >= 3 ? 1 : J.vel + 1; $('#btnVel').textContent = J.vel + '×'; audio.sfx.clique(); });
ligar('#btnPausa', () => { if (!J.ativo || J.fim) return; J.pausado = true; fecharMenu(); mostrarTela('#telaPausa'); });
ligar('#btnContinuar', () => { J.pausado = false; mostrarTela(null); });
ligar('#btnReiniciar', () => iniciarFase(J.fase));
ligar('#btnSairMapa', () => { J.ativo = false; document.body.classList.remove('jogando'); abrirMapa(); });
ligar('#btnMeteoro', () => {
  if (!J.ativo || J.fim || J.meteoroCd > 0) { audio.sfx.erro(); return; }
  J.mirando = !J.mirando; fecharMenu();
  $('#btnMeteoro').classList.toggle('mirando', J.mirando); document.body.classList.toggle('mirando', J.mirando);
  if (J.mirando) textoTela('Toque no caminho para lançar os meteoros');
});
ligar('#btnSom', () => { save.som = !save.som; salvar(save); audio.setLigado(save.som); atualizarBotaoSom(); });
function atualizarBotaoSom() { for (const b of document.querySelectorAll('.btnSom')) b.textContent = save.som ? '🔊' : '🔇'; }
ligar('#btnSomMenu', () => { save.som = !save.som; salvar(save); audio.setLigado(save.som); atualizarBotaoSom(); });
ligar('#btnJogar', () => { abrirMapa(); });
ligar('#btnAjuda', () => mostrarTela('#telaAjuda'));
ligar('#btnFecharAjuda', () => mostrarTela(J.demo ? '#telaInicio' : '#telaMapa'));
ligar('#btnVoltarInicio', () => mostrarTela('#telaInicio'));
ligar('#btnProxima', () => iniciarFase(Math.min(FASES.length - 1, J.fase + 1)));
ligar('#btnRepetir', () => iniciarFase(J.fase));
ligar('#btnMapa', () => abrirMapa());
ligar('#btnQualidade', () => {
  const ordem = ['alto', 'medio', 'baixo'], atual = qual;
  save.qualidade = ordem[(ordem.indexOf(atual) + 1) % 3]; salvar(save);
  location.reload();
});
$('#btnQualidade').textContent = 'Gráficos: ' + { alto: 'Alto', medio: 'Médio', baixo: 'Leve' }[qual];
addEventListener('keydown', e => {
  if (e.key === ' ' && J.ativo && !J.demo) { e.preventDefault(); chamarOnda(); }
  if ((e.key === 'p' || e.key === 'Escape') && J.ativo && !J.demo && !J.fim) { J.pausado = !J.pausado; mostrarTela(J.pausado ? '#telaPausa' : null); }
});

// ---- mapa do reino
function abrirMapa() {
  if (!J.demo) { iniciarDemo(); }
  document.body.classList.remove('jogando');
  mostrarTela('#telaMapa');
  desenharMapa();
  audio.tocarMusica('menu');
}
const POS_FASE = [[14, 72], [32, 42], [51, 70], [69, 34], [86, 62]];
function desenharMapa() {
  const cv = $('#mapaCanvas'), box = cv.parentElement.getBoundingClientRect();
  const W = cv.width = Math.round(box.width * Math.min(2, devicePixelRatio)), H = cv.height = Math.round(box.height * Math.min(2, devicePixelRatio));
  const c = cv.getContext('2d');
  const g = c.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, Math.max(W, H) * 0.7);
  g.addColorStop(0, '#f4e6c2'); g.addColorStop(0.7, '#e3c995'); g.addColorStop(1, '#a8834e');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  let s = 7; const rr = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 1400; i++) { c.fillStyle = `rgba(110,70,30,${rr() * 0.06})`; c.beginPath(); c.arc(rr() * W, rr() * H, 1 + rr() * 6, 0, 7); c.fill(); }
  const px = p => [p[0] / 100 * W, p[1] / 100 * H], u = Math.min(W, H) / 100;
  // mar à esquerda e rios
  c.fillStyle = 'rgba(70,140,170,0.35)'; c.beginPath(); c.moveTo(0, 0); c.lineTo(W * 0.06, 0); c.bezierCurveTo(W * 0.02, H * 0.3, W * 0.08, H * 0.6, W * 0.03, H); c.lineTo(0, H); c.fill();
  // regiões
  const regiao = (p, cor, f) => { const [x, y] = px(p); const gg = c.createRadialGradient(x, y, 0, x, y, u * 22); gg.addColorStop(0, cor); gg.addColorStop(1, cor.replace(/[\d.]+\)$/, '0)')); c.fillStyle = gg; c.beginPath(); c.arc(x, y, u * 22, 0, 7); c.fill(); f(x, y); };
  const arvore = (x, y, k = 1) => { c.fillStyle = '#4a7a30'; c.strokeStyle = '#2d3a1c'; c.lineWidth = 1.2 * k; c.beginPath(); c.arc(x, y, 3.2 * u * 0.4 * k, 0, 7); c.fill(); c.stroke(); c.fillStyle = '#5a3a20'; c.fillRect(x - 0.4 * u * 0.4, y + 1.2 * u * 0.4 * k, 0.8 * u * 0.4, 2 * u * 0.4); };
  const monte = (x, y, k, cor, topo) => { c.fillStyle = cor; c.strokeStyle = '#3a2a1a'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x - 5 * k, y); c.lineTo(x, y - 7 * k); c.lineTo(x + 5 * k, y); c.closePath(); c.fill(); c.stroke(); if (topo) { c.fillStyle = topo; c.beginPath(); c.moveTo(x - 1.8 * k, y - 4.5 * k); c.lineTo(x, y - 7 * k); c.lineTo(x + 1.8 * k, y - 4.5 * k); c.closePath(); c.fill(); } };
  regiao(POS_FASE[0], 'rgba(90,150,60,0.5)', (x, y) => { for (let i = 0; i < 26; i++) arvore(x + (rr() - 0.5) * u * 34, y + (rr() - 0.5) * u * 26, 1.3); });
  regiao(POS_FASE[1], 'rgba(230,190,110,0.55)', (x, y) => { c.strokeStyle = 'rgba(150,100,40,0.6)'; c.lineWidth = 2; for (let i = 0; i < 12; i++) { const a = x + (rr() - 0.5) * u * 34, b = y + (rr() - 0.5) * u * 24; c.beginPath(); c.arc(a, b, u * 2.4, Math.PI * 1.1, Math.PI * 1.9); c.stroke(); } });
  regiao(POS_FASE[2], 'rgba(70,95,60,0.55)', (x, y) => { for (let i = 0; i < 9; i++) { c.fillStyle = 'rgba(60,90,70,0.6)'; c.beginPath(); c.ellipse(x + (rr() - 0.5) * u * 30, y + (rr() - 0.5) * u * 22, u * 3, u * 1.3, 0, 0, 7); c.fill(); } });
  regiao(POS_FASE[3], 'rgba(210,225,240,0.7)', (x, y) => { for (let i = 0; i < 10; i++) monte(x + (rr() - 0.5) * u * 34, y + (rr() - 0.5) * u * 22, u * 0.9, '#8a96a8', '#ffffff'); });
  regiao(POS_FASE[4], 'rgba(120,50,40,0.55)', (x, y) => { monte(x + u * 6, y - u * 6, u * 1.9, '#4a3430', '#ff5a1a'); for (let i = 0; i < 5; i++) monte(x + (rr() - 0.5) * u * 30, y + (rr() - 0.5) * u * 18, u * 0.8, '#5a4440', null); });
  // trilha pontilhada
  c.setLineDash([u * 1.4, u * 1.2]); c.lineWidth = u * 0.7; c.strokeStyle = '#7a4a22'; c.lineCap = 'round';
  c.beginPath(); POS_FASE.forEach((p, i) => { const [x, y] = px(p); if (!i) c.moveTo(x, y); else { const [x0, y0] = px(POS_FASE[i - 1]); c.quadraticCurveTo((x0 + x) / 2, (y0 + y) / 2 + (i % 2 ? -u * 10 : u * 10), x, y); } }); c.stroke();
  c.setLineDash([]);
  // rosa dos ventos
  const [rx, ry] = [W - u * 9, H - u * 10];
  c.fillStyle = '#7a4a22'; for (let i = 0; i < 4; i++) { c.save(); c.translate(rx, ry); c.rotate(i * Math.PI / 2); c.beginPath(); c.moveTo(0, -u * 6); c.lineTo(u * 1.2, 0); c.lineTo(-u * 1.2, 0); c.fill(); c.restore(); }
  c.font = `bold ${u * 2.2}px Cinzel, serif`; c.textAlign = 'center'; c.fillText('N', rx, ry - u * 6.8);
  // borda
  c.strokeStyle = 'rgba(90,55,25,0.8)'; c.lineWidth = u * 0.8; c.strokeRect(u * 1.5, u * 1.5, W - u * 3, H - u * 3);
  c.lineWidth = u * 0.25; c.strokeRect(u * 2.6, u * 2.6, W - u * 5.2, H - u * 5.2);
  // nós das fases
  const nos = $('#nosFase'); nos.innerHTML = '';
  FASES.forEach((F, i) => {
    const b = document.createElement('button');
    const livre = i <= save.liberada, est = save.estrelas[i] || 0;
    b.className = 'no ' + (livre ? '' : 'trancado') + (i === save.liberada && !est ? ' atual' : '');
    b.style.left = POS_FASE[i][0] + '%'; b.style.top = POS_FASE[i][1] + '%';
    b.innerHTML = `<span class="escudo">${livre ? i + 1 : '🔒'}</span><span class="nomeNo">${F.nome}</span><span class="est">${[0, 1, 2].map(k => `<i class="${k < est ? 'on' : ''}">★</i>`).join('')}</span>`;
    b.addEventListener('click', () => { audio.iniciar(); if (!livre) { audio.sfx.erro(); return; } audio.sfx.clique(); iniciarFase(i); });
    nos.appendChild(b);
  });
  const total = save.estrelas.reduce((a, b) => a + (b || 0), 0);
  $('#totalEstrelas').textContent = `★ ${total} / ${FASES.length * 3}`;
}
addEventListener('resize', () => { if ($('#telaMapa').classList.contains('ativa')) desenharMapa(); });

// ------------------------------------------------------------------ laço principal
const _q = new THREE.Quaternion();
let ultimo = performance.now(), ambAcc = 0;
function passo(dt) {
  J.tempo += dt;
  mundo.atualizar(dt, J.tempo);
  if (J.demo) atualizarDemo(dt);
  atualizarOndas(dt);
  atualizarInimigos(dt);
  atualizarHerois(dt);
  atualizarProjeteis(dt);
  atualizarMeteoros(dt);
  efeitos.atualizar(dt);
  ambAcc += dt * (mundo.B.particula === 'neve' ? 40 : mundo.B.particula === 'poeira' ? 6 : 14);
  while (ambAcc > 1) { ambAcc--; efeitos.ambiente(mundo.B.particula, camera, AREA); }
}
function quadro(agora) {
  requestAnimationFrame(quadro);
  const dt = Math.min(0.05, (agora - ultimo) / 1000); ultimo = agora;
  if (!mundo) return;
  if (J.ativo && !J.pausado) for (let i = 0; i < J.vel; i++) passo(dt);
  else { mundo.atualizar(dt * 0.3, J.tempo += dt * 0.3); efeitos.atualizar(0); }
  atualizarCamera(dt);
  // sprites encaram a câmera
  _q.copy(camera.quaternion);
  for (const e of J.inimigos) { e.mesh.quaternion.copy(_q); e.mesh.scale.x = e.mesh.userData.tam * e.mesh.userData.dir; e.barra.quaternion.copy(_q); }
  for (const h of J.herois) { h.mesh.quaternion.copy(_q); h.mesh.scale.x = h.mesh.userData.tam * h.mesh.userData.dir; }
  if (!J.demo && J.ativo) { atualizarHudContinuo(); posicionarMenu(); if ((agora | 0) % 6 === 0) hudLeve(); }
  composer.render();
}
function hudLeve() {
  const bo = $('#btnOnda'), podeChamar = J.ativo && !J.fim && J.onda < J.ondas.length && !J.fila.length;
  if (bo.disabled === podeChamar) hud();
  $('#ouro').textContent = J.ouro;
}

// ------------------------------------------------------------------ início
function iniciar() {
  atualizarBotaoSom();
  // retratos da tela inicial
  const fila = $('#heroisInicio');
  ORDEM_HEROIS.forEach((t, i) => { const im = document.createElement('img'); im.src = urlRetrato(t, i % 3 === 2 ? 2 : i % 2, 256, 'atk'); im.style.animationDelay = i * 0.15 + 's'; fila.appendChild(im); });
  iniciarDemo();
  redimensionar();
  mostrarTela('#telaInicio');
  mostrarCarregando(false);
  requestAnimationFrame(quadro);
  window.__jogo = { J, cam, iniciarFase, chamarOnda, construir, melhorar, passo, mundo: () => mundo, tela: (x, y, z) => telaDe(new THREE.Vector3(x, y, z)) };
}
iniciar();
