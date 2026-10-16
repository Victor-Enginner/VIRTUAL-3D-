// Backend da Torre: o runtime de andar é o mesmo para todo andar (nasceu no Hefesto, andar 10).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { criarRegistroAndar } from '../src/runtime-andar.mjs';
import { carregarAndares, estadosVivos } from '../src/torre.mjs';

const relogio = () => new Date('2026-10-16T12:00:00Z');
const pasta = () => fs.mkdtempSync(path.join(os.tmpdir(), 'runtime-andar-'));
const andar9 = (dir) => criarRegistroAndar(dir, { andar: 'canais', agentes: ['gerente', 'roteiro', 'edicao'], arestas: [['gerente', 'roteiro'], ['roteiro', 'edicao'], ['edicao', 'gerente']], relogio });

test('qualquer andar: estado por agente persiste entre processos e o log guarda cada passo', () => {
  const dir = pasta();
  const r = andar9(dir);
  r.marcar('roteiro', 'trabalhando', { tarefa: 'roteiro do piloto' });
  r.passar('roteiro', 'edicao', 'roteiro pronto');
  r.marcar('roteiro', 'ocioso', { resultado: { cenas: 6 } });
  const outra = andar9(dir); // outro processo lendo o mesmo andar
  assert.equal(outra.estado.agentes.roteiro.status, 'ocioso');
  assert.deepEqual(outra.estado.agentes.roteiro.ultimo.resultado, { cenas: 6 });
  assert.equal(fs.readFileSync(path.join(dir, 'eventos.jsonl'), 'utf8').trim().split('\n').length, 3);
});

test('estrutura vale para todo andar: aresta fora do grafo, agente estranho e aresta com agente de fora são erro', () => {
  const r = andar9(pasta());
  assert.throws(() => r.passar('edicao', 'roteiro', 'x'), /sem aresta edicao → roteiro/);
  assert.throws(() => r.marcar('hefesto', 'ocioso'), /agente desconhecido/);
  assert.throws(() => criarRegistroAndar(pasta(), { andar: 'x', agentes: ['a'], arestas: [['a', 'b']] }), /fora do andar/);
});

test('a Torre lê o estado de todo andar que declara runtime.estado no andar.json (sem caminho fixo no código)', () => {
  const dir = pasta();
  andar9(dir).marcar('gerente', 'bloqueado', { tarefa: 'esperando o roteiro' });
  const andares = [{ id: 'canais', numero: 9, runtime: { estado: dir } }, { id: 'sem_runtime', numero: 8 }];
  const vivo = estadosVivos(andares, '/');
  assert.deepEqual(Object.keys(vivo), ['canais']);
  assert.equal(vivo.canais.agentes.gerente.status, 'bloqueado');
  assert.ok(carregarAndares().find((a) => a.id === 'fabrica').runtime.estado, 'o andar 10 declara onde grava');
});
