// Medição espacial da Sala (passo 9 da auditoria; ideia de "medições espaciais" do 3DCodeVerse, só o princípio, sem importar nada):
// lê o tamanho REAL dos GLB (acessores POSITION min/max, sem three nem navegador), aplica a mesma normalização de
// public/sala/modelos.js (MEDIDAS) e a posição de cada `porModelo(...)` de public/sala/cena.js, e confere por código:
//   · todo móvel de chão cabe dentro da sala;  · dois móveis de chão não se sobrepõem.
// Cobre só os modelos GLB do Victor (public/assets/modelos). Os móveis do kit Kenney (por(...)) e a pose sentada (altura do assento) não entram:
// precisam de three ou de navegador (itens 132 e parte do 131 do ROADMAP seguem abertos).
// Uso: node scripts/medicao-sala.mjs   (imprime a tabela e as sobreposições)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SALA = path.join(RAIZ, 'public', 'sala');
const MODELOS = path.join(RAIZ, 'public', 'assets', 'modelos');

// ---- GLB: caixa delimitadora em metros-do-arquivo, com as transformações dos nós
function lerGlb(arq) {
  const b = fs.readFileSync(arq);
  if (b.readUInt32LE(0) !== 0x46546c67) throw new Error(`${arq}: não é GLB`);
  const n = b.readUInt32LE(12);
  return JSON.parse(b.subarray(20, 20 + n).toString('utf8'));
}
const mul = (a, b) => { const r = new Array(16).fill(0); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) r[j * 4 + i] += a[k * 4 + i] * b[j * 4 + k]; return r; };
function matrizDoNo(n) {
  if (n.matrix) return n.matrix;
  const [x, y, z, w] = n.rotation || [0, 0, 0, 1], [sx, sy, sz] = n.scale || [1, 1, 1], [tx, ty, tz] = n.translation || [0, 0, 0];
  return [(1 - 2 * (y * y + z * z)) * sx, 2 * (x * y + z * w) * sx, 2 * (x * z - y * w) * sx, 0,
    2 * (x * y - z * w) * sy, (1 - 2 * (x * x + z * z)) * sy, 2 * (y * z + x * w) * sy, 0,
    2 * (x * z + y * w) * sz, 2 * (y * z - x * w) * sz, (1 - 2 * (x * x + y * y)) * sz, 0, tx, ty, tz, 1];
}
export function caixaDoGlb(arq) {
  const g = lerGlb(arq);
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  const visita = (i, pai) => {
    const no = g.nodes[i], m = mul(pai, matrizDoNo(no));
    if (no.mesh != null) {
      for (const p of g.meshes[no.mesh].primitives) {
        const a = g.accessors[p.attributes.POSITION];
        if (!a?.min || !a?.max) continue;
        for (let c = 0; c < 8; c++) {
          const v = [c & 1 ? a.max[0] : a.min[0], c & 2 ? a.max[1] : a.min[1], c & 4 ? a.max[2] : a.min[2]];
          for (let e = 0; e < 3; e++) { const r = m[e] * v[0] + m[4 + e] * v[1] + m[8 + e] * v[2] + m[12 + e]; min[e] = Math.min(min[e], r); max[e] = Math.max(max[e], r); }
        }
      }
    }
    for (const f of no.children || []) visita(f, m);
  };
  const I = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  for (const i of g.scenes[g.scene ?? 0].nodes) visita(i, I);
  if (!Number.isFinite(min[0])) throw new Error(`${arq}: sem geometria medível`);
  return { min, max };
}

// ---- MEDIDAS e posições, lidas do código-fonte da Sala (a verdade é o que a cena roda)
const bloco = (fonte, ini, fim) => { const i = fonte.indexOf(ini); const j = fonte.indexOf(fim, i); if (i < 0 || j < 0) throw new Error(`não achei ${ini}`); return fonte.slice(i, j); };
export function lerMedidas() {
  const f = fs.readFileSync(path.join(SALA, 'modelos.js'), 'utf8');
  const lit = bloco(f, 'export const MEDIDAS = ', '\n};').replace('export const MEDIDAS = ', '') + '\n}';
  return new Function('Math', `return (${lit});`)(Math);
}
export function lerColocacoes() {
  const f = fs.readFileSync(path.join(SALA, 'cena.js'), 'utf8');
  const k = (n) => Number(f.match(new RegExp(`\\b${n} = ([0-9.]+)`))[1]); // "const LARGURA = 26, PROFUNDIDADE = 18, …"
  const LARGURA = k('LARGURA'), PROFUNDIDADE = k('PROFUNDIDADE');
  const ctx = { X0: -LARGURA / 2, X1: LARGURA / 2, Z0: -PROFUNDIDADE / 2, Z1: PROFUNDIDADE / 2, PI: Math.PI };
  const avalia = (e) => new Function(...Object.keys(ctx), 'Math', `return (${e});`)(...Object.values(ctx), Math);
  const saida = [];
  // só chamadas no nível da função da cena (2 espaços); as de dentro de posto() (4 espaços) são peças da mesa, em grupo próprio
  for (const l of f.split('\n')) {
    const m = l.match(/^ {2}porModelo\('([^']+)',\s*([^,]+?),\s*([^,]+?)(?:,\s*([^,{]+?))?(?:,\s*(\{.*\}))?\);/);
    if (!m) continue;
    const opts = m[5] || '';
    saida.push({ slug: m[1], x: avalia(m[2]), z: avalia(m[3]), rot: m[4] ? avalia(m[4]) : 0,
      obstaculo: !/obstaculo:\s*false/.test(opts), noChao: !/\by:\s*[\d.]/.test(opts), linha: l.trim().slice(0, 90) });
  }
  return { sala: { x0: ctx.X0, x1: ctx.X1, z0: ctx.Z0, z1: ctx.Z1 }, itens: saida };
}

// pegada (largura × profundidade, em metros) já normalizada como em normalizar(): giro, escala por eixo, centrada
export function pegada(slug, medidas, dir = MODELOS) {
  const c = caixaDoGlb(path.join(dir, `${slug}.glb`));
  let [sx, sy, sz] = [0, 1, 2].map((e) => c.max[e] - c.min[e]);
  const med = medidas[slug];
  if (med?.deitar) [sy, sz] = [sz, sy];
  if (med?.giro && Math.abs(Math.sin(med.giro)) > 0.7) [sx, sz] = [sz, sx]; // giro de ~90°: troca largura e profundidade
  if (med) {
    const atual = med.eixo === 'maior' ? Math.max(sx, sy, sz) : { x: sx, y: sy, z: sz }[med.eixo];
    const f = med.m / atual;
    sx *= f; sy *= f; sz *= f;
  }
  return { largura: sx, altura: sy, profundidade: sz };
}

// retângulo (centro x,z; largura, profundidade) girado por `rot` em Y → caixa alinhada aos eixos
export function caixaNoMundo(p, { x, z, rot }) {
  const c = Math.abs(Math.cos(rot)), s = Math.abs(Math.sin(rot));
  const w = p.largura * c + p.profundidade * s, d = p.largura * s + p.profundidade * c;
  return { x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2 };
}
export const area = (a, b) => Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) * Math.max(0, Math.min(a.z1, b.z1) - Math.max(a.z0, b.z0));

export function medirSala() {
  const medidas = lerMedidas();
  const { sala, itens } = lerColocacoes();
  const medidos = itens.filter((i) => fs.existsSync(path.join(MODELOS, `${i.slug}.glb`))).map((i) => {
    const p = pegada(i.slug, medidas);
    return { ...i, ...p, caixa: caixaNoMundo(p, i) };
  });
  const fora = medidos.filter((i) => i.noChao && (i.caixa.x0 < sala.x0 || i.caixa.x1 > sala.x1 || i.caixa.z0 < sala.z0 || i.caixa.z1 > sala.z1));
  const sobrepostos = [];
  const chao = medidos.filter((i) => i.noChao && i.obstaculo);
  for (let a = 0; a < chao.length; a++) for (let b = a + 1; b < chao.length; b++) {
    const ar = area(chao[a].caixa, chao[b].caixa);
    if (ar > 0.02) sobrepostos.push({ a: chao[a].slug, b: chao[b].slug, area_m2: +ar.toFixed(3) });
  }
  return { sala, medidos, fora, sobrepostos };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const r = medirSala();
  for (const i of r.medidos) console.log(`${i.slug.padEnd(20)} ${i.largura.toFixed(2)} × ${i.profundidade.toFixed(2)} × ${i.altura.toFixed(2)} m em (${i.x.toFixed(1)}, ${i.z.toFixed(1)})${i.obstaculo ? '' : '  [sem obstáculo]'}`);
  console.log(`fora da sala: ${r.fora.map((i) => i.slug).join(', ') || 'nenhum'}`);
  console.log(`sobreposições: ${r.sobrepostos.map((s) => `${s.a}×${s.b} (${s.area_m2} m²)`).join('; ') || 'nenhuma'}`);
}
