// Mini-site de demonstração (item 101): opcional, desligado por padrão, e NUNCA atrapalha a mensagem da Maia.
// Usa o redigir de verdade com o Repass trocado por um servidor MCP falso: não depende do Python nem do Repass.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { abrirBanco, lerAjustes, salvarAjustes } from '../src/db.mjs';
import { redigir } from '../src/agentes.mjs';
import { CONFIG } from '../src/config.mjs';
import { gerarDemonstracao, lerDemonstracao } from '../src/demonstracao.mjs';
import { NOS } from '../src/tocomas/grafo.mjs';
import { abrirPlano } from '../src/tocomas/fidelidade.mjs';
import { MIGRACOES, VERSAO_ATUAL } from '../src/migracoes.mjs';

const DECISAO = JSON.stringify({ answers: { abordagem: { choice: 'independencia' } } });

// servidor MCP falso: anota cada chamada num arquivo e devolve o que o teste pedir
function repassFalso(dir, resposta) {
  const registro = join(dir, 'chamadas.log');
  const script = join(dir, 'falso.mjs');
  writeFileSync(script, `
    import readline from 'node:readline'; import { appendFileSync } from 'node:fs';
    const rl = readline.createInterface({ input: process.stdin });
    const out = (id, result) => console.log(JSON.stringify({ jsonrpc: '2.0', id, result }));
    rl.on('line', (l) => { const m = JSON.parse(l);
      if (m.method === 'initialize') return out(m.id, {});
      appendFileSync(${JSON.stringify(registro)}, JSON.stringify(m.params.arguments) + '\\n');
      ${resposta} });
  `);
  return { comando: JSON.stringify([process.execPath, script]), chamadas: () => (existsSync(registro) ? readFileSync(registro, 'utf8').trim().split('\n').filter(Boolean).map((x) => JSON.parse(x)) : []) };
}

function preparar(t, { ativa = true, resposta, pais = 'BR', cidade = 'Franca' } = {}) {
  const antes = { modelo: CONFIG.modelos.escrita.modelo, env: process.env.REPASS_MCP_COMANDO };
  CONFIG.modelos.escrita.modelo = null; // texto fixo da Maia: não depende do Ollama
  const dir = mkdtempSync(join(tmpdir(), 'demo-'));
  const falso = repassFalso(dir, resposta ?? `out(m.id, { content: [{ type: 'text', text: JSON.stringify({ status: 'success', template: 'aura-x', pack: 'victor', capa_em_video: false, output_html_file: 'O:/data/repass-sites/x.html' }) }] });`);
  process.env.REPASS_MCP_COMANDO = falso.comando;
  t.after(() => { CONFIG.modelos.escrita.modelo = antes.modelo; if (antes.env === undefined) delete process.env.REPASS_MCP_COMANDO; else process.env.REPASS_MCP_COMANDO = antes.env; });
  const db = abrirBanco(':memory:');
  if (ativa) salvarAjustes(db, { ...lerAjustes(db), demonstracao: { ativa: true, pack: 'victor' } });
  db.prepare("INSERT INTO leads (id, nome, categoria, nicho, cidade, uf, pais, telefone, telefone_tipo, rating, avaliacoes, situacao_site, etapa, decisao, fonte, criado_em, atualizado_em) VALUES ('L1','Padaria Doce Manhã','Padaria','padaria',?,'SP',?,'5516997001122','celular',4.7,312,'sem_site','qualificado',?,'teste','2026-10-17','2026-10-17')")
    .run(cidade, pais, DECISAO);
  return { db, falso };
}

const ctxComFidelidade = () => { const plano = abrirPlano('redigir', 'L1'); return { plano, tarefa() {}, usar: plano.usar }; };

test('desligado por padrão: a Maia escreve e o Repass nem é chamado', async (t) => {
  const { db, falso } = preparar(t, { ativa: false });
  assert.equal(lerAjustes(db).demonstracao.ativa, false);
  await redigir(db, { ref: 'L1' }, { tarefa() {}, usar() {} });
  assert.equal(falso.chamadas().length, 0);
  assert.equal(lerDemonstracao(db, 'L1'), null);
  assert.equal(db.prepare("SELECT etapa FROM leads WHERE id='L1'").get().etapa, 'mensagem');
});

test('ligado: depois da mensagem sai o mini-site, só com fatos do lead e sem inventar nada', async (t) => {
  const { db, falso } = preparar(t);
  await redigir(db, { ref: 'L1' }, { tarefa() {}, usar() {} });
  const c = falso.chamadas();
  assert.equal(c.length, 1);
  assert.deepEqual(c[0].lead, { nome: 'Padaria Doce Manhã', categoria: 'Padaria', cidade: 'Franca', estado: 'SP', telefone: '16997001122', avaliacao: 4.7, reviewsCount: 312 });
  assert.equal(c[0].pack, 'victor');
  assert.equal(c[0].motion, undefined, 'demonstração sem animação (conforto sensorial)');
  assert.equal(c[0].hero_video, undefined);
  const d = lerDemonstracao(db, 'L1');
  assert.equal(d.status, 'pronta');
  assert.equal(d.arquivo, 'O:/data/repass-sites/x.html');
  assert.ok(db.prepare("SELECT 1 FROM eventos WHERE tipo = 'demonstracao' AND lead_id = 'L1'").get());
  assert.equal(db.prepare("SELECT etapa FROM leads WHERE id='L1'").get().etapa, 'mensagem', 'a etapa do lead não muda');
});

test('gera uma vez só: rodar a Maia de novo não refaz o site', async (t) => {
  const { db, falso } = preparar(t);
  await gerarDemonstracao(db, 'L1', {});
  await gerarDemonstracao(db, 'L1', {});
  assert.equal(falso.chamadas().length, 1);
});

test('se o Repass falha, a mensagem sai igual e fica um aviso (nunca uma exceção)', async (t) => {
  const { db } = preparar(t, { resposta: `out(m.id, { isError: true, content: [{ type: 'text', text: 'CompilacaoError: sem template' }] });` });
  await assert.doesNotReject(redigir(db, { ref: 'L1' }, { tarefa() {}, usar() {} }));
  const l = db.prepare("SELECT etapa, mensagem FROM leads WHERE id='L1'").get();
  assert.equal(l.etapa, 'mensagem');
  assert.ok(l.mensagem.length > 20);
  const d = lerDemonstracao(db, 'L1');
  assert.equal(d.status, 'falhou');
  assert.match(d.motivo, /sem template/);
  assert.ok(db.prepare("SELECT 1 FROM eventos WHERE tipo = 'aviso' AND agente = 'maia' AND msg LIKE '%mini-site%'").get());
});

test('só leads do Brasil: Portugal e Paraguai ficam "não se aplica" e o Repass não é chamado', async (t) => {
  const { db, falso } = preparar(t, { pais: 'PT', cidade: 'Lisboa' });
  await gerarDemonstracao(db, 'L1', {});
  assert.equal(falso.chamadas().length, 0);
  assert.equal(lerDemonstracao(db, 'L1').status, 'nao_se_aplica');
});

test('lead sem cidade não chama o Repass (nada de dado inventado)', async (t) => {
  const { db, falso } = preparar(t, { cidade: '' });
  await gerarDemonstracao(db, 'L1', {});
  assert.equal(falso.chamadas().length, 0);
  const d = lerDemonstracao(db, 'L1');
  assert.equal(d.status, 'falhou');
  assert.match(d.motivo, /lead sem cidade/);
});

test('a ferramenta repass é declarada no nó da Maia: usá-la não é desvio do plano', async (t) => {
  assert.ok(NOS.T4_redigir.ferramentas.includes('repass'));
  const { db } = preparar(t);
  const ctx = ctxComFidelidade();
  await redigir(db, { ref: 'L1' }, ctx);
  const rel = ctx.plano.fechar();
  assert.ok(rel.usadas.includes('repass'));
  assert.equal(rel.preservou, true);
  assert.deepEqual(rel.desvios, []);
});

test('migração 13 existe e a tabela é criada em banco novo', () => {
  assert.equal(MIGRACOES.at(-1).v, VERSAO_ATUAL);
  assert.ok(MIGRACOES.some((m) => m.v === 13 && /demonstracoes/.test(m.nome)));
  const db = abrirBanco(':memory:');
  assert.ok(db.prepare("SELECT name FROM sqlite_master WHERE name = 'demonstracoes'").get());
});
