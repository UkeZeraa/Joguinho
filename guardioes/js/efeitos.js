// Sistema de partículas (fogo, faíscas, gelo, fumaça, poeira, neve...) e efeitos prontos.
import * as THREE from 'three';

export class Particulas {
  constructor(cena, max = 3000, aditivo = true) {
    this.max = max; this.n = 0;
    this.pos = new Float32Array(max * 3); this.cor = new Float32Array(max * 3);
    this.tam = new Float32Array(max); this.alfa = new Float32Array(max);
    this.vel = new Float32Array(max * 3); this.vida = new Float32Array(max); this.vidaMax = new Float32Array(max);
    this.t0 = new Float32Array(max); this.t1 = new Float32Array(max);
    this.grav = new Float32Array(max); this.arr = new Float32Array(max);
    this.c0 = new Float32Array(max * 3); this.c1 = new Float32Array(max * 3); this.a0 = new Float32Array(max);
    const g = new THREE.BufferGeometry();
    this.aPos = new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage);
    this.aCor = new THREE.BufferAttribute(this.cor, 3).setUsage(THREE.DynamicDrawUsage);
    this.aTam = new THREE.BufferAttribute(this.tam, 1).setUsage(THREE.DynamicDrawUsage);
    this.aAlfa = new THREE.BufferAttribute(this.alfa, 1).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this.aPos); g.setAttribute('aCor', this.aCor); g.setAttribute('aTam', this.aTam); g.setAttribute('aAlfa', this.aAlfa);
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4);
    this.uEscala = { value: 600 };
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, toneMapped: false,
      blending: aditivo ? THREE.AdditiveBlending : THREE.NormalBlending,
      uniforms: { uEscala: this.uEscala },
      vertexShader: `attribute vec3 aCor; attribute float aTam, aAlfa; varying vec3 vC; varying float vA; uniform float uEscala;
        void main(){ vC = aCor; vA = aAlfa; vec4 mv = modelViewMatrix * vec4(position,1.0); gl_PointSize = aTam * uEscala / -mv.z; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying vec3 vC; varying float vA;
        void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float a = smoothstep(1.0, 0.0, d); a *= a; if (vA * a < 0.003) discard;
          gl_FragColor = vec4(vC ${aditivo ? '* a * vA, 1.0' : ', a * vA'}); }`,
    });
    this.pontos = new THREE.Points(g, mat);
    this.pontos.frustumCulled = false;
    this.pontos.renderOrder = aditivo ? 5 : 4;
    cena.add(this.pontos);
  }
  emitir(o) {
    if (this.n >= this.max) return;
    const i = this.n++;
    this.pos.set([o.x, o.y, o.z], i * 3);
    this.vel.set([o.vx || 0, o.vy || 0, o.vz || 0], i * 3);
    this.vida[i] = this.vidaMax[i] = o.vida || 1;
    this.t0[i] = o.tam ?? 0.5; this.t1[i] = o.tamFim ?? this.t0[i];
    const c = o.cor || [1, 1, 1], c1 = o.corFim || c;
    this.c0.set(c, i * 3); this.c1.set(c1, i * 3);
    this.a0[i] = o.alfa ?? 1; this.grav[i] = o.grav || 0; this.arr[i] = o.arrasto || 0;
  }
  atualizar(dt) {
    let i = 0;
    while (i < this.n) {
      this.vida[i] -= dt;
      if (this.vida[i] <= 0) { this.trocar(i, --this.n); continue; }
      const k = 1 - this.vida[i] / this.vidaMax[i];
      const a = 1 - this.arr[i] * dt;
      this.vel[i * 3] *= a; this.vel[i * 3 + 1] = this.vel[i * 3 + 1] * a - this.grav[i] * dt; this.vel[i * 3 + 2] *= a;
      this.pos[i * 3] += this.vel[i * 3] * dt; this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt; this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
      this.tam[i] = this.t0[i] + (this.t1[i] - this.t0[i]) * k;
      for (let j = 0; j < 3; j++) this.cor[i * 3 + j] = this.c0[i * 3 + j] + (this.c1[i * 3 + j] - this.c0[i * 3 + j]) * k;
      this.alfa[i] = this.a0[i] * Math.min(1, (1 - k) * 2.5) * Math.min(1, k * 12 + 0.2);
      i++;
    }
    this.aPos.needsUpdate = this.aCor.needsUpdate = this.aTam.needsUpdate = this.aAlfa.needsUpdate = true;
    this.pontos.geometry.setDrawRange(0, this.n);
  }
  trocar(a, b) {
    if (a === b) return;
    for (const arr of [this.pos, this.vel, this.c0, this.c1, this.cor]) for (let j = 0; j < 3; j++) arr[a * 3 + j] = arr[b * 3 + j];
    for (const arr of [this.vida, this.vidaMax, this.t0, this.t1, this.tam, this.alfa, this.a0, this.grav, this.arr]) arr[a] = arr[b];
  }
  limpar() { this.n = 0; }
}

const R = (a, b) => a + Math.random() * (b - a);
const esfera = (v) => { const u = Math.random() * 2 - 1, t = Math.random() * 6.283, s = Math.sqrt(1 - u * u); return [Math.cos(t) * s * v, u * v, Math.sin(t) * s * v]; };

export class Efeitos {
  constructor(cena) {
    this.luz = new Particulas(cena, 4000, true);
    this.fumaca = new Particulas(cena, 1500, false);
  }
  atualizar(dt) { this.luz.atualizar(dt); this.fumaca.atualizar(dt); }
  limpar() { this.luz.limpar(); this.fumaca.limpar(); }

  explosao(p, raio = 2, forte = 1) {
    for (let i = 0; i < 40 * forte; i++) {
      const [vx, vy, vz] = esfera(R(2, 7) * raio * 0.5);
      this.luz.emitir({ x: p.x, y: p.y + 0.3, z: p.z, vx, vy: Math.abs(vy) + 1, vz, vida: R(0.3, 0.7), tam: R(0.5, 1.1) * raio * 0.6, tamFim: 0.1, cor: [3, 1.6, 0.4], corFim: [1.2, 0.2, 0.02], arrasto: 3, grav: 2 });
    }
    for (let i = 0; i < 18 * forte; i++) {
      const [vx, vy, vz] = esfera(R(1, 3));
      this.fumaca.emitir({ x: p.x, y: p.y + 0.4, z: p.z, vx, vy: Math.abs(vy) + 0.8, vz, vida: R(0.9, 1.6), tam: R(0.8, 1.3) * raio * 0.6, tamFim: raio * 1.1, cor: [0.25, 0.22, 0.2], corFim: [0.5, 0.48, 0.46], alfa: 0.55, arrasto: 2.5 });
    }
    this.luz.emitir({ x: p.x, y: p.y + 0.6, z: p.z, vida: 0.25, tam: raio * 3.2, tamFim: raio * 4, cor: [4, 2.4, 1] });
  }
  fogo(p, n = 2) {
    for (let i = 0; i < n; i++) this.luz.emitir({ x: p.x + R(-0.1, 0.1), y: p.y + R(-0.1, 0.1), z: p.z + R(-0.1, 0.1), vx: R(-0.3, 0.3), vy: R(0.4, 1.2), vz: R(-0.3, 0.3), vida: R(0.25, 0.5), tam: R(0.35, 0.6), tamFim: 0.05, cor: [3, 1.5, 0.35], corFim: [1.4, 0.15, 0.02] });
  }
  gelo(p, n = 2, raio = 0.1) {
    for (let i = 0; i < n; i++) this.luz.emitir({ x: p.x + R(-raio, raio), y: p.y + R(-raio, raio), z: p.z + R(-raio, raio), vx: R(-0.4, 0.4), vy: R(-0.2, 0.6), vz: R(-0.4, 0.4), vida: R(0.3, 0.7), tam: R(0.15, 0.35), tamFim: 0.02, cor: [1.4, 2.6, 3.2], corFim: [0.4, 0.9, 1.6] });
  }
  explosaoGelo(p, raio) {
    for (let i = 0; i < 30; i++) { const [vx, vy, vz] = esfera(R(1, 4) * Math.max(0.6, raio * 0.6)); this.luz.emitir({ x: p.x, y: p.y + 0.5, z: p.z, vx, vy: Math.abs(vy), vz, vida: R(0.4, 0.8), tam: R(0.2, 0.45), tamFim: 0.02, cor: [1.6, 2.8, 3.4], corFim: [0.3, 0.8, 1.6], arrasto: 3, grav: 3 }); }
    this.luz.emitir({ x: p.x, y: p.y + 0.5, z: p.z, vida: 0.3, tam: Math.max(1.5, raio * 2.6), tamFim: Math.max(2, raio * 3), cor: [1, 2.2, 3] });
  }
  faiscas(p, cor = [3, 2.6, 1.2], n = 10, v = 3) {
    for (let i = 0; i < n; i++) { const [vx, vy, vz] = esfera(R(1, v)); this.luz.emitir({ x: p.x, y: p.y, z: p.z, vx, vy: Math.abs(vy) + 0.5, vz, vida: R(0.2, 0.45), tam: R(0.12, 0.25), tamFim: 0.02, cor, arrasto: 2, grav: 6 }); }
  }
  golpe(p, cor = [3, 2.5, 1]) {
    for (let i = 0; i < 14; i++) { const a = -1.2 + i * 0.17; this.luz.emitir({ x: p.x + Math.cos(a) * 0.9, y: p.y + 0.9 + Math.sin(a) * 0.9, z: p.z + 0.2, vx: -Math.sin(a) * 2, vy: Math.cos(a) * 2, vz: 0, vida: 0.25, tam: 0.45, tamFim: 0.1, cor, arrasto: 6 }); }
    this.faiscas(p.clone().setY(p.y + 0.8), cor, 8, 2.5);
  }
  poeira(p, n = 6, cor = [0.6, 0.55, 0.45]) {
    for (let i = 0; i < n; i++) this.fumaca.emitir({ x: p.x + R(-0.3, 0.3), y: p.y + 0.15, z: p.z + R(-0.3, 0.3), vx: R(-0.8, 0.8), vy: R(0.2, 0.8), vz: R(-0.8, 0.8), vida: R(0.5, 0.9), tam: R(0.3, 0.6), tamFim: R(0.9, 1.4), cor, alfa: 0.45, arrasto: 3 });
  }
  morte(p, cor = [0.6, 0.5, 0.75], grande = false) {
    const n = grande ? 50 : 16;
    for (let i = 0; i < n; i++) { const [vx, vy, vz] = esfera(R(0.5, grande ? 4 : 2)); this.fumaca.emitir({ x: p.x, y: p.y + R(0.3, grande ? 2.5 : 1), z: p.z, vx, vy: Math.abs(vy) * 0.6 + 0.3, vz, vida: R(0.5, 1.1), tam: R(0.4, grande ? 1.6 : 0.7), tamFim: grande ? 2.4 : 1.2, cor, alfa: 0.6, arrasto: 2.5 }); }
    for (let i = 0; i < (grande ? 30 : 8); i++) { const [vx, vy, vz] = esfera(R(1, 3)); this.luz.emitir({ x: p.x, y: p.y + 0.8, z: p.z, vx, vy: Math.abs(vy) + 1, vz, vida: R(0.4, 0.8), tam: 0.18, tamFim: 0.02, cor: [3, 2.4, 0.6], grav: 5 }); }
  }
  cura(p) { for (let i = 0; i < 20; i++) this.luz.emitir({ x: p.x + R(-0.8, 0.8), y: p.y + R(0, 0.4), z: p.z + R(-0.8, 0.8), vy: R(1, 2.5), vida: R(0.6, 1.1), tam: R(0.2, 0.4), tamFim: 0.03, cor: [3, 2.6, 1.2] }); }
  ambiente(tipo, cam, area) {
    const x = R(-area.x - 4, area.x + 4), z = R(-area.z - 4, area.z + 4);
    switch (tipo) {
      case 'polen': this.luz.emitir({ x, y: R(0.5, 4), z, vx: R(0.1, 0.4), vy: R(-0.05, 0.15), vz: R(-0.2, 0.2), vida: R(4, 7), tam: R(0.06, 0.12), cor: [1.4, 1.4, 0.9], alfa: 0.8 }); break;
      case 'vagalume': this.luz.emitir({ x, y: R(0.4, 2.5), z, vx: R(-0.3, 0.3), vy: R(-0.1, 0.2), vz: R(-0.3, 0.3), vida: R(3, 6), tam: R(0.12, 0.22), cor: [1.6, 3, 0.8] }); break;
      case 'neve': this.luz.emitir({ x: x - 4, y: R(10, 14), z, vx: R(0.4, 1.0), vy: R(-1.6, -1.0), vz: R(-0.2, 0.2), vida: 10, tam: R(0.1, 0.2), cor: [0.9, 0.95, 1.0], alfa: 0.9 }); break;
      case 'brasa': this.luz.emitir({ x, y: R(0, 1), z, vx: R(-0.3, 0.3), vy: R(0.6, 1.6), vz: R(-0.3, 0.3), vida: R(2.5, 4.5), tam: R(0.08, 0.16), cor: [3, 1.2, 0.2], corFim: [1, 0.1, 0] }); break;
      case 'poeira': this.fumaca.emitir({ x, y: R(0.2, 1.5), z, vx: R(0.8, 1.8), vy: R(-0.05, 0.1), vz: R(-0.2, 0.2), vida: R(3, 5), tam: R(0.6, 1.4), tamFim: 2, cor: [0.85, 0.72, 0.5], alfa: 0.12 }); break;
    }
  }
}
