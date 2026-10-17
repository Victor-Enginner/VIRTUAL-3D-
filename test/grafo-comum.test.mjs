// Passo 7 da auditoria: um contrato só para o grafo do Paraíso (T1..T8) e para os andares com runtime.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { GrafoInvalido, exigirAresta, grafoDeAndar, podePassar, validarGrafo } from '../src/tocomas/grafo-comum.mjs';
import { ARESTAS, GRAFO, NOS, exigirHandoff, podeHandoff } from '../src/tocomas/grafo.mjs';
import { criarRegistroAndar } from '../src/runtime-andar.mjs';
import { validar } from '../src/tocomas/contratos.mjs';

const pasta = () => fs.mkdtempSync(path.join(os.tmpdir(), 'grafo-comum-'));

test('o Paraíso e um andar com runtime passam pelo MESMO contrato "grafo" do contratos.schema.json', () => {
  assert.equal(validar('grafo', GRAFO).ok, true);
  assert.equal(GRAFO.nos.length, Object.keys(NOS).length);
  const andar = grafoDeAndar('fabrica', ['hefesto', 'iris', 'tales'], [['hefesto', 'iris'], ['iris', 'tales']]);
  assert.equal(validar('grafo', andar).ok, true);
  assert.deepEqual(andar.nos[0], { id: 'hefesto', dono: 'hefesto', ferramentas: [] });
});

test('toda aresta e todo dono do Paraíso vêm do grafo comum (nada fica só em código solto)', () => {
  assert.equal(GRAFO.arestas.length, ARESTAS.length);
  for (const n of GRAFO.nos) assert.ok(n.dono && n.dominio, `${n.id} sem dono ou domínio`);
});

test('aresta fora do grafo é recusada nos DOIS mundos, pela mesma regra', () => {
  assert.equal(podeHandoff('T2_auditar', 'T4_redigir'), false);
  assert.throws(() => exigirHandoff('auditar', 'redigir'), /handoff fora do grafo/);
  assert.equal(podePassar(GRAFO, 'T2_auditar', 'T4_redigir'), false);
  const r = criarRegistroAndar(pasta(), { andar: 'x', agentes: ['a', 'b', 'c'], arestas: [['a', 'b'], ['b', 'c']] });
  r.passar('a', 'b', 'ok');
  assert.throws(() => r.passar('a', 'c', 'pulou'), /sem aresta a → c/);
  assert.throws(() => exigirAresta(GRAFO, 'T1_varrer', 'T4_redigir'), GrafoInvalido);
});

test('o Controle pode reabrir qualquer nó do Paraíso, mas não passa por nó que não existe', () => {
  assert.deepEqual(exigirAresta(GRAFO, 'controle', 'T3_qualificar', { controle: true }), { de: 'controle', para: 'T3_qualificar' });
  assert.throws(() => exigirAresta(GRAFO, 'controle', 'T9_inventado', { controle: true }), /nó desconhecido/);
  assert.throws(() => exigirAresta(GRAFO, 'controle', 'T3_qualificar'), /sem aresta/); // sem a permissão explícita, nem o controle
});

test('grafo mal formado é erro de projeto: nó duplicado, sem dono, aresta para fora, auto-aresta, aresta de 3 pontas', () => {
  const base = { id: 'g', nos: [{ id: 'a', dono: 'a', ferramentas: [] }, { id: 'b', dono: 'b', ferramentas: [] }], arestas: [['a', 'b']] };
  assert.doesNotThrow(() => validarGrafo(base));
  assert.throws(() => validarGrafo({ ...base, nos: [...base.nos, { id: 'a', dono: 'x', ferramentas: [] }] }), /duplicado/);
  assert.throws(() => validarGrafo({ ...base, nos: [{ id: 'a', dono: '  ', ferramentas: [] }, base.nos[1]] }), /sem dono/);
  assert.throws(() => validarGrafo({ ...base, arestas: [['a', 'z']] }), /fora do grafo/);
  assert.throws(() => validarGrafo({ ...base, arestas: [['a', 'a']] }), /ele mesmo/);
  assert.throws(() => validarGrafo({ ...base, arestas: [['a', 'b', 'a']] }), /mais de duas pontas/);
  assert.throws(() => validarGrafo({ id: 'g', nos: [], arestas: [] }), /contrato grafo quebrado/);
  assert.throws(() => validarGrafo({ ...base, nos: [{ id: 'a', ferramentas: [] }, base.nos[1]] }), /obrigatório/);
});
