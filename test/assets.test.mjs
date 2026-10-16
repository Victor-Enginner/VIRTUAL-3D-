// Banco de assets reais (src/assets.mjs): os agentes de vídeo escolhem por busca no catálogo medido, não inventam material.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buscar, etiquetas, tipoDe } from '../src/assets.mjs';

const cat = { itens: [
  { caminho: 'box/Romântica/Piano - Version D.mp3', colecao: 'Romântica', tipo: 'audio', duracao_s: 62, etiquetas: etiquetas('Romântica/Piano - Version D.mp3') },
  { caminho: 'box/Funk/Funk - 30 sec.mp3', colecao: 'Funk', tipo: 'audio', duracao_s: 30, etiquetas: etiquetas('Funk/Funk - 30 sec.mp3') },
  { caminho: 'box/BACKGROUNDS ANIMADOS/bg13.mp4', colecao: 'BACKGROUNDS ANIMADOS', tipo: 'video', duracao_s: 10, etiquetas: etiquetas('BACKGROUNDS ANIMADOS/bg13.mp4') },
] };

test('etiquetas vêm do caminho, sem acento e sem número solto', () => {
  assert.deepEqual(etiquetas('Romântica/Piano - Version D.mp3'), ['romantica', 'piano', 'version']);
  assert.equal(tipoDe('x/Ghost 1.obj'), 'modelo3d');
  assert.equal(tipoDe('x/fonte.OTF'), 'fonte');
});

test('busca por tipo, coleção, palavra e duração; palavra que não bate nada devolve vazio (não inventa)', () => {
  assert.deepEqual(buscar(cat, { tipo: 'audio', palavras: ['piano'] }).map((a) => a.colecao), ['Romântica']);
  assert.deepEqual(buscar(cat, { tipo: 'audio', duracaoMax: 45 }).map((a) => a.colecao), ['Funk']);
  assert.equal(buscar(cat, { tipo: 'video', colecao: 'BACKGROUNDS ANIMADOS' }).length, 1);
  assert.deepEqual(buscar(cat, { palavras: ['violino'] }), []);
});
