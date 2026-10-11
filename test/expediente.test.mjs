import { test } from 'node:test';
import assert from 'node:assert/strict';
import { abrirBanco } from '../src/db.mjs';
import { abrirExpediente } from '../src/agentes.mjs';

const briefings = (db) => db.prepare("SELECT COUNT(*) n FROM eventos WHERE agente = 'alva' AND tipo = 'briefing'").get().n;

test('religar o servidor sem mudança não repete o briefing da Alva na Sala', () => {
  const db = abrirBanco(':memory:');
  abrirExpediente(db);
  abrirExpediente(db);
  abrirExpediente(db);
  assert.equal(briefings(db), 1);
});
