// Queda do servidor (14/10/2026): religado sozinho, ele volta como estava; ligado por você, começa em espera.
import test from 'node:test';
import assert from 'node:assert/strict';
import { abrirBanco, salvarFlag } from '../src/db.mjs';
import { criarOrquestrador } from '../src/agentes.mjs';

function comAmbiente(religando, fn) {
  const antes = process.env.RELIGANDO;
  if (religando == null) delete process.env.RELIGANDO; else process.env.RELIGANDO = religando;
  try { return fn(); } finally { if (antes == null) delete process.env.RELIGANDO; else process.env.RELIGANDO = antes; }
}

test('ligado por você: a equipe começa em espera, mesmo que estivesse trabalhando antes', () => {
  const db = abrirBanco(':memory:');
  salvarFlag(db, 'pausado', false);
  assert.equal(comAmbiente(undefined, () => criarOrquestrador(db)).pausado, true);
  assert.equal(comAmbiente('0', () => criarOrquestrador(db)).pausado, true);
});

test('religado depois de uma queda: a equipe que trabalhava continua trabalhando', () => {
  const db = abrirBanco(':memory:');
  salvarFlag(db, 'pausado', false);
  assert.equal(comAmbiente('1', () => criarOrquestrador(db)).pausado, false);
});

test('religado depois de uma queda: a equipe que estava pausada continua pausada', () => {
  const db = abrirBanco(':memory:');
  salvarFlag(db, 'pausado', true);
  assert.equal(comAmbiente('1', () => criarOrquestrador(db)).pausado, true);
});
