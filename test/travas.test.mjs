// Passos 6 e 4 da auditoria (docs/ARQUITETURA-AGENTES.md): pilha de travas com ordem provada e aprovação amarrada por hash.
import test from 'node:test';
import assert from 'node:assert/strict';
import { abrirBanco, lerAjustes, salvarAjustes } from '../src/db.mjs';
import { aprovarEnvio, despachar } from '../src/agentes.mjs';
import { conferirAprovacao, hashDaAprovacao } from '../src/envio/aprovacao.mjs';
import { ORDEM_DAS_TRAVAS, primeiraTrava } from '../src/envio/travas.mjs';
import { registrarConexao } from '../src/conversa.mjs';

const TEL = '5516999990001';
function banco() {
  const db = abrirBanco(':memory:');
  db.prepare("INSERT INTO leads (id, nome, fonte, etapa, telefone, telefone_tipo, mensagem, criado_em, atualizado_em) VALUES ('L1', 'Barbearia Teste', 'maps', 'mensagem', ?, 'celular', 'Oi, Barbearia Teste! Aqui é o Victor.', 't', 't')").run(TEL);
  const a = lerAjustes(db);
  salvarAjustes(db, { ...a, envio: { ...a.envio, so_escuta: false, janela_inicio_h: 0, janela_fim_h: 24, dias_semana: [0, 1, 2, 3, 4, 5, 6], intervalo_min_s: 1, intervalo_max_s: 1 } });
  return db;
}
const ctx = { tarefa() {}, usar() {} };
const dep = (extra = {}) => { const d = { chamadas: 0, configurado: () => true, saude: async () => ({ ok: true }), enviar: async () => { d.chamadas++; return { messageId: 'W' }; }, ...extra }; return d; };
const envio = (db) => db.prepare('SELECT * FROM envios WHERE lead_id = ?').get('L1');

test('a ordem da pilha é a que protege pessoas primeiro: opt-out > aprovação > só escuta > conexão > sessão > ritmo', () => {
  assert.deepEqual(ORDEM_DAS_TRAVAS, ['opt_out', 'aprovacao', 'so_escuta', 'conexao', 'sessao', 'ritmo']);
});

test('com todas as travas segurando, vence a primeira; tirando uma a uma, vence a seguinte', async () => {
  const todas = Object.fromEntries(ORDEM_DAS_TRAVAS.map((t) => [t, () => `segura ${t}`]));
  for (const t of ORDEM_DAS_TRAVAS) {
    assert.equal((await primeiraTrava(todas)).trava, t);
    delete todas[t];
  }
  assert.equal(await primeiraTrava(todas), null);
});

test('trava de baixo nem é consultada quando uma de cima segura (a sessão do WhatsApp não é chamada em modo só escuta)', async () => {
  let consultou = false;
  const r = await primeiraTrava({ so_escuta: () => 'modo só escuta', sessao: () => { consultou = true; return false; } });
  assert.equal(r.trava, 'so_escuta');
  assert.equal(consultou, false);
});

test('opt-out vence tudo e tira o envio da fila, mesmo com a escuta desligada', async () => {
  const db = banco();
  aprovarEnvio(db, 'L1', null);
  db.prepare("UPDATE leads SET etapa = 'nao_contatar' WHERE id = 'L1'").run();
  const d = dep();
  assert.equal(await despachar(db, ctx, d), false);
  assert.equal(d.chamadas, 0);
  assert.equal(envio(db).status, 'cancelado');
  assert.ok(db.prepare("SELECT 1 FROM eventos WHERE tipo = 'opt_out'").get());
});

test('só escuta segura antes da conexão: nada é enviado e o envio continua na fila', async () => {
  const db = banco();
  const a = lerAjustes(db);
  salvarAjustes(db, { ...a, envio: { ...a.envio, so_escuta: true } });
  aprovarEnvio(db, 'L1', null);
  registrarConexao(db, { restricao: 'spam' });
  const d = dep();
  assert.equal(await despachar(db, ctx, d), false);
  assert.equal(d.chamadas, 0);
  assert.equal(envio(db).status, 'aprovado');
});

test('aprovação amarrada por hash: texto mudado depois de aprovar → o envio é recusado e cancelado', async () => {
  const db = banco();
  aprovarEnvio(db, 'L1', null);
  assert.equal(conferirAprovacao(envio(db), { telefone: TEL }), null);
  db.prepare("UPDATE envios SET texto = 'Compre agora, promoção!' WHERE lead_id = 'L1'").run();
  const d = dep();
  assert.equal(await despachar(db, ctx, d), false);
  assert.equal(d.chamadas, 0);
  assert.equal(envio(db).status, 'cancelado');
  assert.match(envio(db).resposta, /aprovacao/);
  assert.ok(db.prepare("SELECT 1 FROM eventos WHERE tipo = 'aprovacao_alterada'").get());
});

test('telefone do lead trocado depois de aprovar também recusa (uma nova varredura pode mudar o número)', async () => {
  const db = banco();
  aprovarEnvio(db, 'L1', null);
  db.prepare("UPDATE leads SET telefone = '5516988880000' WHERE id = 'L1'").run();
  const d = dep();
  assert.equal(await despachar(db, ctx, d), false);
  assert.equal(d.chamadas, 0);
  assert.equal(envio(db).status, 'cancelado');
});

test('aprovação intacta envia normalmente; aprovação sem hash é recusada por segurança', async () => {
  const db = banco();
  aprovarEnvio(db, 'L1', null);
  const d = dep();
  assert.equal(await despachar(db, ctx, d), true);
  assert.equal(d.chamadas, 1);
  assert.equal(envio(db).status, 'enviado');
  assert.match(conferirAprovacao({ lead_id: 'L1', texto: 'x', hash_aprovado: null }, { telefone: TEL }), /sem hash/);
  assert.notEqual(hashDaAprovacao({ leadId: 'L1', telefone: TEL, texto: 'a' }), hashDaAprovacao({ leadId: 'L1', telefone: TEL, texto: 'b' }));
});

test('depois de cancelada por alteração, dá para reaprovar (o texto novo vira a nova aprovação)', async () => {
  const db = banco();
  aprovarEnvio(db, 'L1', null);
  db.prepare("UPDATE envios SET texto = 'outro' WHERE lead_id = 'L1'").run();
  await despachar(db, ctx, dep());
  aprovarEnvio(db, 'L1', 'Oi, Barbearia Teste! Aqui é o Victor, de novo.');
  const d = dep();
  assert.equal(await despachar(db, ctx, d), true);
  assert.equal(d.chamadas, 1);
});
