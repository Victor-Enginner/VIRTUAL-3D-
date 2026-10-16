// npm run catalogar-assets — varre O:\data\assets (ASSETS_DIR muda), mede vídeo/áudio com ffprobe e grava
// <ASSETS_DIR>/catalogo.json. Origem e licença de cada coleção ficam registradas: material pago do Victor é para
// produção própria; conferir os termos do pack antes de revender o arquivo em si.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { ASSETS_DIR, etiquetas, tipoDe } from '../src/assets.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FFPROBE = path.join(process.env.FFMPEG_DIR || path.join(RAIZ, 'video', 'node_modules', '@remotion', 'compositor-win32-x64-msvc'), 'ffprobe.exe');
const ORIGENS = { 'box-do-editor': { origem: 'Box do Editor (pack pago, boxdoeditor.greenn.club)', licenca: 'uso em produção própria do Victor; conferir termos antes de revender o arquivo' } };

function medir(f) {
  try {
    const j = JSON.parse(execFileSync(FFPROBE, ['-v', 'error', '-print_format', 'json', '-show_format', '-show_streams', f], { encoding: 'utf8' }));
    const v = j.streams.find((s) => s.codec_type === 'video'), a = j.streams.find((s) => s.codec_type === 'audio');
    return { duracao_s: j.format?.duration ? +Number(j.format.duration).toFixed(2) : null, largura: v?.width ?? null, altura: v?.height ?? null, tem_audio: Boolean(a) };
  } catch { return { duracao_s: null, erro_medida: true }; }
}

const itens = [];
for (const pack of fs.readdirSync(ASSETS_DIR, { withFileTypes: true }).filter((d) => d.isDirectory())) {
  const base = path.join(ASSETS_DIR, pack.name);
  for (const rel of fs.readdirSync(base, { recursive: true })) {
    const f = path.join(base, rel);
    if (!fs.statSync(f).isFile()) continue;
    const tipo = tipoDe(f);
    if (tipo === 'outro') continue;
    const caminho = path.join(pack.name, rel).split(path.sep).join('/');
    itens.push({ id: crypto.createHash('sha1').update(caminho).digest('hex').slice(0, 12), caminho, pack: pack.name, colecao: rel.split(path.sep)[0],
      tipo, bytes: fs.statSync(f).size, etiquetas: etiquetas(rel), ...(ORIGENS[pack.name] || { origem: pack.name, licenca: 'desconhecida: conferir' }),
      ...(tipo === 'video' || tipo === 'audio' ? medir(f) : {}) });
  }
}
const cat = { gerado_em: new Date().toISOString(), raiz: ASSETS_DIR, total: itens.length, itens };
fs.writeFileSync(path.join(ASSETS_DIR, 'catalogo.json'), JSON.stringify(cat, null, 1));
const por = {}; for (const i of itens) por[`${i.colecao} · ${i.tipo}`] = (por[`${i.colecao} · ${i.tipo}`] || 0) + 1;
console.log(`${itens.length} assets catalogados → ${path.join(ASSETS_DIR, 'catalogo.json')}`);
for (const [k, n] of Object.entries(por).sort()) console.log(`  ${String(n).padStart(4)}  ${k}`);
console.log(`sem medida: ${itens.filter((i) => i.erro_medida).length}`);
