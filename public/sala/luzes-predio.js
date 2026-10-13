// Luzes da maquete (a Torre): cada andar ativo acende por dentro, janela por janela, como um prédio real à noite.
// O modelo já traz 175 janelas como instâncias de um mesmo vidro (16 por andar, 11 andares) e 3 luminárias de teto
// por andar (também instâncias). Aqui cada instância ganha sua luz própria pelo instanceColor:
//  - andar ativo: luz de escritório quente-neutra (3500–4200 K), intensidade variando por sala, algumas persianas
//    meio fechadas e poucas salas apagadas — nunca um bloco uniforme;
//  - em construção: poucas janelas com luz fria de obra (6500 K) e fraca;
//  - livre: apagado.
// Tudo fixo, sem piscar (conforto sensorial, docs/ACESSIBILIDADE.md). Variação determinística: a mesma janela tem
// sempre a mesma luz entre recargas.
import * as THREE from 'three';

const QUENTE = [new THREE.Color('#ffd9a8'), new THREE.Color('#ffe7c4'), new THREE.Color('#fff1dc')]; // ~3500, 4000, 4500 K
const OBRA = new THREE.Color('#dce8ff');
const PRETO = new THREE.Color(0, 0, 0);
const LUMINARIA = new THREE.Color('#fff4e0');

// hash determinístico 0..1 a partir de dois inteiros (andar, janela)
function hash(a, b) { let h = (a * 374761393 + b * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967295; }

// Cada instância (janela ou luminária) ganha um atributo próprio `luzJanela` (cor da luz, 0 = apagada) que vira
// EMISSÃO no shader. Não usa o instanceColor do Three: nesse modelo (EXT_mesh_gpu_instancing) ele não chega ao
// shader de forma confiável (testado em 13/10/2026). A cor base do vidro escuro e o reflexo ficam iguais.
function comoEmissao(material, forca, altura = new THREE.Vector2(0, 1)) {
  if (material.userData.luzInstancia) return material;
  const m = material.clone();
  m.userData.luzInstancia = true;
  m.onBeforeCompile = (s) => {
    s.uniforms.uForcaLuz = { value: forca };
    s.uniforms.uAltura = { value: altura }; // y mín/máx da peça (antes da matriz da instância)
    s.vertexShader = s.vertexShader
      .replace('void main() {', 'attribute vec3 luzJanela;\nuniform vec2 uAltura;\nvarying vec3 vLuzJanela;\nvarying float vAlturaNaJanela;\nvoid main() {\n  vLuzJanela = luzJanela;\n  vAlturaNaJanela = clamp((position.y - uAltura.x) / max(uAltura.y - uAltura.x, 1e-5), 0.0, 1.0);');
    // perfil de uma sala vista de fora à noite: forro claro (luminárias), meio da janela, piso escuro e mais âmbar
    s.fragmentShader = s.fragmentShader
      .replace('void main() {', 'uniform float uForcaLuz;\nvarying vec3 vLuzJanela;\nvarying float vAlturaNaJanela;\nvoid main() {')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  float h = vAlturaNaJanela;
  float perfil = mix(0.38, 1.0, smoothstep(0.05, 0.8, h)) * (1.0 - 0.25 * smoothstep(0.92, 1.0, h));
  vec3 tom = mix(vec3(1.0, 0.82, 0.62), vec3(1.0), smoothstep(0.2, 0.9, h));
  totalEmissiveRadiance += vLuzJanela * tom * perfil * uForcaLuz;`);
  };
  m.customProgramCacheKey = () => `luz-janela-${forca}`;
  return m;
}
// um valor de luz por instância, guardado na geometria (que é só desta peça)
function atributoLuz(mesh) {
  if (!mesh.geometry.attributes.luzJanela) mesh.geometry.setAttribute('luzJanela', new THREE.InstancedBufferAttribute(new Float32Array(mesh.count * 3), 3));
  return mesh.geometry.attributes.luzJanela;
}

// Andares contados de baixo para cima pela altura das instâncias (1 = primeiro andar acima do térreo).
function andaresPorAltura(mesh) {
  const m = new THREE.Matrix4(), v = new THREE.Vector3(), ys = [];
  for (let i = 0; i < mesh.count; i++) { mesh.getMatrixAt(i, m); v.setFromMatrixPosition(m); ys.push(v.y); }
  const niveis = [...new Set(ys.map((y) => y.toFixed(4)))].map(Number).sort((a, b) => a - b);
  return ys.map((y) => niveis.indexOf(Number(y.toFixed(4))) + 1);
}

let pecas = null;
function preparar(maquete) {
  if (pecas) return pecas;
  const janelas = [], luminarias = [];
  maquete.traverse((o) => {
    if (!o.isInstancedMesh) return;
    if (/^Window10/.test(o.name)) janelas.push(o);
    else if (/^Light[234]/.test(o.name)) luminarias.push(o);
  });
  if (!janelas.length) return null;
  for (const o of janelas) {
    o.geometry.computeBoundingBox();
    const b = o.geometry.boundingBox;
    o.material = comoEmissao(o.material, 1.05, new THREE.Vector2(b.min.y, b.max.y));
    o.userData.andar = andaresPorAltura(o);
  }
  for (const o of luminarias) { o.material = comoEmissao(o.material, 1.4); o.material.emissive?.setRGB(0, 0, 0); o.userData.andar = andaresPorAltura(o); }
  pecas = { janelas, luminarias, total: Math.max(...janelas[0].userData.andar) };
  return pecas;
}

// status: { [numero do andar]: 'ativo' | 'em_construcao' | 'livre' }
export function iluminarMaquete(maquete, status) {
  const p = preparar(maquete);
  if (!p) return null;
  const cor = new THREE.Color();
  for (const o of p.janelas) {
    const luz = atributoLuz(o);
    o.userData.andar.forEach((andar, i) => {
      const s = status[andar], r = hash(andar, i), r2 = hash(i, andar * 7 + 3);
      if (s === 'ativo') {
        if (r < 0.07) cor.copy(PRETO); // sala vazia
        else {
          const intensidade = r < 0.2 ? 0.28 : 0.65 + r2 * 0.35; // ~13% com persiana meio fechada
          cor.copy(QUENTE[Math.floor(r2 * QUENTE.length)]).multiplyScalar(intensidade);
        }
      } else if (s === 'em_construcao') {
        cor.copy(r < 0.3 ? OBRA : PRETO).multiplyScalar(0.3 + r2 * 0.15);
      } else cor.copy(PRETO);
      luz.setXYZ(i, cor.r, cor.g, cor.b);
    });
    luz.needsUpdate = true;
  }
  // luminárias de teto: acesas só em andar ativo (quem olha de fora vê a fileira de luz no forro)
  for (const o of p.luminarias) {
    const luz = atributoLuz(o);
    o.userData.andar.forEach((andar, i) => { cor.copy(status[andar] === 'ativo' ? LUMINARIA : PRETO); luz.setXYZ(i, cor.r, cor.g, cor.b); });
    luz.needsUpdate = true;
  }
  return { andares: p.total };
}

export function andaresDaMaquete(maquete) { return preparar(maquete)?.total ?? null; }

// Altura (no espaço da maquete) do centro de cada andar, medida das janelas reais: [andar 1, ..., andar N].
// O HUD usa para acender a faixa exatamente no andar escolhido.
export function niveisDosAndares(maquete) {
  const p = preparar(maquete); if (!p) return null;
  const o = p.janelas[0], m = new THREE.Matrix4(), v = new THREE.Vector3();
  maquete.updateMatrixWorld(true);
  const porAndar = new Map();
  for (let i = 0; i < o.count; i++) {
    o.getMatrixAt(i, m); v.setFromMatrixPosition(m.premultiply(o.matrixWorld)); maquete.worldToLocal(v);
    porAndar.set(o.userData.andar[i], v.y);
  }
  return [...porAndar.entries()].sort((a, b) => a[0] - b[0]).map(([, y]) => y);
}
