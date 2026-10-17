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

test('o briefing de abertura avisa "Equipe em espera — N para aprovar" com o número real de mensagens à espera', () => {
  const db = abrirBanco(':memory:');
  db.prepare("INSERT INTO leads (id, nome, fonte, etapa, telefone, mensagem, criado_em, atualizado_em) VALUES ('M1', 'Negocio 1', 'maps', 'mensagem', '5516999990001', 'oi', 't', 't'), ('M2', 'Negocio 2', 'maps', 'mensagem', '5516999990002', 'oi', 't', 't')").run();
  abrirExpediente(db);
  const e = db.prepare("SELECT msg FROM eventos WHERE agente = 'alva' AND tipo = 'briefing'").get();
  assert.match(e.msg, /^Equipe em espera — 2 para aprovar/);
});
