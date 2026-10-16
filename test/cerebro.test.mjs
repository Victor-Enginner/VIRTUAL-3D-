// Cérebro do agente: só mostra o que aconteceu de verdade. Sem evento, nada pulsa (pedido do Victor, 16/10/2026).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { abrirBanco } from '../src/db.mjs';
import { registrar } from '../src/eventos.mjs';
import { eventosDoParaiso, eventosDoRuntime, montarCerebro } from '../src/cerebro.mjs';

const AGORA = Date.parse('2026-10-16T12:00:00Z');
const ev = (min, tipo, extra = {}) => ({ ts: new Date(AGORA - min * 60_000).toISOString(), tipo, msg: tipo, mundo: null, sinapse: null, ...extra });

test('agente sem evento: cérebro quieto (vivo=false, zero pulsos); habilidade do contrato aparece só como capacidade', () => {
  const c = montarCerebro({ id: 'shamash', eventos: [], habilidades: [{ id: 'checar_fato', descricao: 'confere fonte e data' }], agora: AGORA });
  assert.equal(c.vivo, false);
  assert.equal(c.pulsos.length, 0);
  assert.deepEqual(c.nos.map((n) => n.tipo).sort(), ['capacidade', 'nucleo']);
  assert.equal(c.nos.find((n) => n.tipo === 'capacidade').peso, 0, 'declaração não é evidência');
});

test('só evento dentro da janela "agora" vira pulso; o resto é memória (peso), não animação', () => {
  const c = montarCerebro({ id: 'atlas', eventos: [ev(300, 'varredura'), ev(120, 'varredura'), ev(3, 'auditoria')], agora: AGORA });
  assert.equal(c.vivo, true);
  assert.deepEqual(c.pulsos.map((p) => p.no), ['acao:auditoria']);
  assert.equal(c.nos.find((n) => n.id === 'acao:varredura').peso, 2);
  assert.ok(c.arestas.some((a) => a.de === 'agente:atlas' && a.para === 'acao:auditoria'));
});

test('sinapse com outro agente só existe por causa registrada no banco (causa_id), não por dedução', () => {
  const db = abrirBanco(':memory:');
  db.prepare("INSERT INTO leads (id, nome, fonte, etapa, criado_em, atualizado_em) VALUES ('L1', 'Barbearia X', 'maps', 'novo', 't', 't')").run();
  const causa = registrar(db, 'atlas', 'auditoria', 'auditou', { lead_id: 'L1' });
  registrar(db, 'nova', 'decisao', 'decidiu', { lead_id: 'L1', causa: causa.id });
  registrar(db, 'nova', 'aviso', 'sem causa', { causa: null });
  const eventos = eventosDoParaiso(db, 'nova', '2000-01-01');
  assert.equal(eventos.length, 2);
  const c = montarCerebro({ id: 'nova', eventos });
  assert.ok(c.nos.some((n) => n.id === 'agente:atlas' && n.tipo === 'sinapse'));
  assert.ok(c.arestas.some((a) => a.de === 'agente:atlas' && a.para === 'acao:decisao'));
  assert.ok(c.nos.some((n) => n.id === 'lead:L1' && n.rotulo === 'Barbearia X'));
});

test('andar com runtime: passa_para vira sinapse de saída, produto vira ficha no mundo, outros agentes não entram', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cerebro-'));
  const linhas = [
    { em: '2026-10-16T11:58:00Z', agente: 'temis', status: 'trabalhando', tarefa: 'conferindo X' },
    { em: '2026-10-16T11:59:00Z', agente: 'temis', passa_para: 'hefesto', o: 'X aprovado' },
    { em: '2026-10-16T11:59:30Z', agente: 'hefesto', produto: 'faxina-franca', status: 'pronto_para_victor' },
  ];
  fs.writeFileSync(path.join(dir, 'eventos.jsonl'), linhas.map((l) => JSON.stringify(l)).join('\n') + '\nlixo\n');
  const temis = eventosDoRuntime(dir, 'temis', '2000-01-01');
  assert.deepEqual(temis.map((e) => e.tipo), ['trabalhando', 'passou_trabalho']);
  const c = montarCerebro({ id: 'temis', eventos: temis, agora: AGORA });
  assert.ok(c.arestas.some((a) => a.de === 'acao:passou_trabalho' && a.para === 'agente:hefesto'));
  const h = eventosDoRuntime(dir, 'hefesto', '2000-01-01');
  assert.deepEqual(h[0].mundo, { id: 'ficha:faxina-franca', rotulo: 'faxina-franca' });
  assert.deepEqual(eventosDoRuntime(path.join(dir, 'nao-existe'), 'temis', '2000-01-01'), []);
});

test('conforto: o cérebro na tela respeita o modo calmo e não tem animação em laço (só pulso por evento real)', () => {
  const f = fs.readFileSync(path.resolve(import.meta.dirname, '..', 'public', 'ui', 'cerebro.js'), 'utf8');
  assert.match(f, /movimentoReduzido\(\)/, 'no modo calmo o neurônio só acende, parado');
  assert.doesNotMatch(f, /infinite|setInterval\(\s*animar/, 'nada de laço de animação');
  assert.match(f, /if \(atual\.pulsosVivos\.length\) requestAnimationFrame\(animar\)/, 'a animação para quando o pulso termina');
});
