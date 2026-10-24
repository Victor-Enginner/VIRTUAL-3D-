// Sessão nova começa limpa de verdade: os agentes não trabalham leads da sessão antiga, o estoque dela não segura
// a Maia e a busca não fica travada por lead aberto lá. Reativar a sessão antiga traz tudo de volta.
import test from 'node:test';
import assert from 'node:assert/strict';
import { abrirBanco, enfileirar, pegarJob } from '../src/db.mjs';
import { ativarSessao, novaSessaoDeRastreio } from '../src/sessoes.mjs';
import { orcamento } from '../src/tocomas/controlador.mjs';
import { abrirLote, concluirLote, cobertura, podeAbrirLote } from '../src/lotes.mjs';

function montar() {
  const db = abrirBanco(':memory:');
  const s1 = novaSessaoDeRastreio(db, 'antiga');
  db.prepare("INSERT INTO varreduras (cidade, uf, nicho, fonte, limite, criado_em, pais) VALUES ('Franca','SP','acai_lanches','maps',10,'2026-10-01','BR')").run();
  const lote = abrirLote(db, 1, 10);
  concluirLote(db, lote.id, { coletados: 1, novos: 1, repetidos: 0, fim: false });
  db.prepare("INSERT INTO leads (id, nome, cidade, uf, etapa, fonte, criado_em, atualizado_em, varredura_id, lote_id) VALUES ('L1','Açaí Velho','Franca','SP','mensagem','maps','2026-10-01','2026-10-01',1,?)").run(lote.id);
  db.prepare("INSERT INTO leads (id, nome, cidade, uf, etapa, fonte, criado_em, atualizado_em, varredura_id, lote_id) VALUES ('L2','Açaí Novo Velho','Franca','SP','auditado','maps','2026-10-01','2026-10-01',1,?)").run(lote.id);
  enfileirar(db, 'qualificar', 'L2');
  return { db, s1 };
}

test('na sessão antiga tudo funciona como antes', () => {
  const { db } = montar();
  assert.equal(orcamento(db).aguardando_aprovacao, 1);
  assert.equal(podeAbrirLote(db, 1).ok, false);
  assert.equal(cobertura(db).length, 1);
  assert.ok(pegarJob(db, 'qualificar'));
});

test('sessão nova: agentes não pegam lead antigo, estoque zera, busca destrava e some da lista', () => {
  const { db, s1 } = montar();
  novaSessaoDeRastreio(db, 'nova');
  assert.equal(pegarJob(db, 'qualificar'), null, 'job do lead da sessão antiga fica parado');
  assert.equal(orcamento(db).aguardando_aprovacao, 0);
  assert.equal(orcamento(db).prontos_para_escrever, 0);
  assert.equal(podeAbrirLote(db, 1).ok, true, 'lead aberto da sessão antiga não trava a busca');
  assert.equal(cobertura(db).length, 0, 'busca da sessão antiga não aparece na nova');

  ativarSessao(db, s1.id);
  assert.ok(pegarJob(db, 'qualificar'), 'reativar a antiga devolve o trabalho');
  assert.equal(cobertura(db).length, 1);
});
