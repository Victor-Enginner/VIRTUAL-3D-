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
