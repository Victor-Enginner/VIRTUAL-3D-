// Banco de assets REAIS do Victor (Box do Editor e o que mais entrar em O:\data\assets), para os agentes de vídeo
// (andar 9: Enki; andar 10: Dédalo) montarem com material de verdade, nunca "videozinho de IA". O catálogo é gerado por
// scripts/catalogar-assets.mjs com medidas do ffprobe; aqui só há leitura e busca, sem rede.
import fs from 'node:fs';
import path from 'node:path';

export const ASSETS_DIR = process.env.ASSETS_DIR || 'O:\\data\\assets';
export const TIPOS = {
  video: ['.mp4', '.mov', '.webm', '.mkv'], audio: ['.mp3', '.wav', '.ogg', '.m4a', '.aac'], fonte: ['.ttf', '.otf'],
  imagem: ['.png', '.jpg', '.jpeg', '.webp'], modelo3d: ['.obj', '.glb', '.gltf', '.fbx'], material3d: ['.mtl'], doc: ['.pdf', '.txt'],
};
export const tipoDe = (arquivo) => Object.entries(TIPOS).find(([, exts]) => exts.includes(path.extname(arquivo).toLowerCase()))?.[0] || 'outro';

// palavras do caminho viram etiquetas ("Romântica/Piano - Version D.mp3" → romantica, piano, version)
export function etiquetas(rel) {
  return [...new Set(rel.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\.[a-z0-9]+$/, '')
    .split(/[^a-z0-9]+/).filter((w) => w.length > 2 && !/^\d+$/.test(w) && !['ver', 'sec', 'the', 'and'].includes(w)))];
}

export function lerCatalogo(dir = ASSETS_DIR) {
  try { return JSON.parse(fs.readFileSync(path.join(dir, 'catalogo.json'), 'utf8')); } catch { return { gerado_em: null, itens: [] }; }
}

// busca por tipo, coleção e palavras; com duração mínima/máxima para vídeo e áudio. Ordem: mais palavras batendo primeiro.
export function buscar(catalogo, { tipo = null, colecao = null, palavras = [], duracaoMin = null, duracaoMax = null, limite = 20 } = {}) {
  const ps = palavras.flatMap((p) => etiquetas(p));
  return catalogo.itens
    .filter((a) => (!tipo || a.tipo === tipo) && (!colecao || a.colecao === colecao))
    .filter((a) => (duracaoMin == null || (a.duracao_s ?? 0) >= duracaoMin) && (duracaoMax == null || (a.duracao_s ?? Infinity) <= duracaoMax))
    .map((a) => ({ a, pontos: ps.filter((p) => a.etiquetas.includes(p)).length }))
    .filter((x) => !ps.length || x.pontos > 0)
    .sort((x, y) => y.pontos - x.pontos || x.a.caminho.localeCompare(y.a.caminho))
    .slice(0, limite).map((x) => x.a);
}

// Cor dominante e brilho de um quadro (pixels RGB): regra pura, sem modelo. Pixel apagado (pouca saturação ou muito
// escuro) não vota na cor, senão todo fundo escuro viraria "preto". Usado para a Inanna casar fundo × clima da cena.
export const CORES = [['vermelho', 0, 15], ['laranja', 15, 45], ['amarelo', 45, 70], ['verde', 70, 165], ['ciano', 165, 200], ['azul', 200, 255], ['roxo', 255, 290], ['rosa', 290, 345], ['vermelho', 345, 360]];
export function corDosPixels(rgb) {
  const votos = {}; let luz = 0, n = 0;
  for (let i = 0; i + 2 < rgb.length; i += 3) {
    const r = rgb[i] / 255, g = rgb[i + 1] / 255, b = rgb[i + 2] / 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
    luz += l; n++;
    const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
    if (s < 0.25 || max < 0.15) continue;
    let h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h = (h * 60 + 360) % 360;
    const cor = CORES.find(([, de, ate]) => h >= de && h < ate)[0];
    votos[cor] = (votos[cor] || 0) + d; // pixel mais saturado pesa mais
  }
  const total = Object.values(votos).reduce((x, y) => x + y, 0);
  const [cor, peso] = Object.entries(votos).sort((x, y) => y[1] - x[1])[0] || ['neutro', 0];
  const media = n ? luz / n : 0;
  return { cor: total && peso / total >= 0.35 ? cor : (total ? 'misto' : 'neutro'), brilho: media < 0.2 ? 'escuro' : media > 0.55 ? 'claro' : 'medio', cores: Object.fromEntries(Object.entries(votos).map(([k, v]) => [k, +(v / (total || 1)).toFixed(2)])) };
}
