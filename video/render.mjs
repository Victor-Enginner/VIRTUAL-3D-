// Renderiza o elevador de cada viagem entre andares (descendo/subindo em laço + chegada).
// Saída: ../public/assets/video/elevador-<de>-<para>-<laco|chegada>.mp4  · uso: node render.mjs
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
const VIAGENS = [
  { de: 11, para: 10, sentido: 'descendo', nome: 'Fábrica de Produtos' },
  { de: 10, para: 11, sentido: 'subindo', nome: 'Paraíso Artificial' },
  { de: 11, para: 'DECK', sentido: 'subindo', nome: 'Deck do Etbaal' },
  { de: 'DECK', para: 11, sentido: 'descendo', nome: 'Paraíso Artificial' },
];
const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx';
for (const v of VIAGENS) {
  const base = `../public/assets/video/elevador-${String(v.de).toLowerCase()}-${String(v.para).toLowerCase()}`;
  for (const [comp, fase, sufixo] of [['ElevadorDescendo', 'descendo', 'laco'], ['ElevadorChegada', 'chegada', 'chegada']]) {
    // props por arquivo: no Windows o shell estraga as aspas de JSON passado direto
    fs.mkdirSync('out', { recursive: true });
    fs.writeFileSync('out/props.json', JSON.stringify({ ...v, fase }));
    execFileSync(npx, ['remotion', 'render', 'src/index.jsx', comp, `${base}-${sufixo}.mp4`, '--props=out/props.json', '--codec=h264', '--crf=26', '--log=error'], { stdio: 'inherit', shell: true });
    console.log('ok', `${base}-${sufixo}.mp4`);
  }
}
