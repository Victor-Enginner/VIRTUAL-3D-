// A Torre: registro de andares + resumo vivo (docs/estudos/22-torre-de-agentes.md)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { carregarAndares, lerEstadoAndar, montarTorre, resumoDoAndar } from '../src/torre.mjs';

test('os andares registrados carregam de cima para baixo: cobertura = Paraíso, 10 = Fábrica, 9/8/7/6 = nichos do Victor', () => {
  const a = carregarAndares();
  assert.deepEqual(a.map((x) => x.id), ['paraiso', 'fabrica', 'canais', 'comercio', 'automacao', 'freelance']);
  assert.equal(a[0].rotulo, 'Cobertura');
  assert.equal(a[0].mezanino.nome, 'Deck do Etbaal', 'o Etbaal é mezanino da cobertura, não um andar');
});

// 12/10: 1 gerente + 4 agentes. 17/10 (Victor): sem limite — cada andar tem quantos agentes a função pedir.
test('cada andar tem 1 gerente e pelo menos 1 agente, sem limite de agentes (decisão de 17/10)', () => {
  for (const a of carregarAndares()) {
    assert.ok(a.gerente, `${a.id} sem gerente`);
    assert.ok(a.agentes.length >= 1, `${a.id} sem agentes`);
    assert.equal(new Set(a.agentes.map((g) => g.id ?? g)).size, a.agentes.length, `${a.id} com agente repetido`);
  }
});

test('a torre tem 11 andares (medidos no modelo); os sem registro aparecem como livres', () => {
  const t = montarTorre(carregarAndares());
  assert.equal(t.length, 11);
  assert.equal(t[0].id, 'paraiso');
  assert.equal(t.find((x) => x.numero === 10).id, 'fabrica');
  assert.equal(t.filter((x) => x.status === 'livre').length, 5);
});

test('o Paraíso mostra o estado vivo de cada agente; pausado vale para todos', () => {
  const vivo = { paraiso: { pausado: false, agentes: { atlas: { nome: 'Atlas', status: 'trabalhando', tarefas: ['auditando X'], fila: 3 } } } };
  const atlas = montarTorre(carregarAndares(), vivo)[0].agentes.find((g) => g.id === 'atlas');
  assert.equal(atlas.status, 'trabalhando');
  assert.equal(atlas.tarefa, 'auditando X');
  assert.equal(atlas.fila, 3);
  const pausada = montarTorre(carregarAndares(), { paraiso: { ...vivo.paraiso, pausado: true } })[0];
  assert.ok(pausada.agentes.every((g) => g.status === 'pausado'));
});

test('agentes da Fábrica têm os nomes escolhidos pelo Victor e aparecem "em construção", não trabalhando', () => {
  const f = montarTorre(carregarAndares()).find((x) => x.id === 'fabrica');
  assert.deepEqual(f.agentes.map((g) => g.nome), ['Íris', 'Tales', 'Dédalo', 'Têmis']);
  assert.ok(f.agentes.every((g) => g.status === 'em construção'));
  assert.deepEqual(f.agentes.map((g) => g.papel), ['Caçador de oportunidades', 'Analista de viabilidade', 'Construtor', 'QA / Vendas']);
});

// Andar 10 com runtime próprio (andar-fabrica: Hefesto grava data/estado.json): a Torre mostra o estado REAL.
test('Fábrica com ciclo rodado: cada agente e o gerente mostram o status do estado.json, não "em construção"', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'torre-fabrica-'));
  const agora = Date.parse('2026-10-16T12:00:00Z');
  const ag = (status, desde = '2026-10-16T11:59:00Z') => ({ status, tarefa: status === 'trabalhando' ? 'pontuando 18 fichas' : null, desde, ultimo: null });
  fs.writeFileSync(path.join(dir, 'estado.json'), JSON.stringify({
    atualizado_em: '2026-10-16T11:59:00Z',
    agentes: { hefesto: ag('ocioso'), iris: ag('ocioso'), tales: ag('trabalhando'), dedalo: ag('falhou'), temis: ag('trabalhando', '2026-10-16T11:00:00Z') },
    ciclos: [{ id: '2026-10-16T11:58:00Z', ok: true, resumo: { fichas: 18, construir: 11 } }],
  }));
  const vivo = lerEstadoAndar(dir, agora);
  assert.equal(vivo.agentes.temis.status, 'sem_sinal', '"trabalhando" há 1 h: o processo morreu, não está trabalhando');
  assert.equal(vivo.resumo.fichas, 18);
  const f = montarTorre(carregarAndares(), { fabrica: vivo }).find((x) => x.id === 'fabrica');
  const st = Object.fromEntries(f.agentes.map((g) => [g.id, g.status]));
  assert.deepEqual(st, { iris: 'ocioso', tales: 'trabalhando', dedalo: 'falhou', temis: 'sem_sinal' });
  assert.equal(f.agentes.find((g) => g.id === 'tales').tarefa, 'pontuando 18 fichas');
  assert.equal(f.gerente.status, 'ocioso');
  assert.equal(f.resumo.construir, 11);
});

test('Fábrica sem estado.json: lerEstadoAndar devolve null e os agentes seguem "em construção"', () => {
  assert.equal(lerEstadoAndar(fs.mkdtempSync(path.join(os.tmpdir(), 'torre-vazia-'))), null);
});

test('Alva resume o andar 10 só com o que o ciclo mediu; sem ciclo ou com falha, diz isso', () => {
  assert.equal(resumoDoAndar('Fábrica', null), 'Fábrica: nenhum ciclo rodado ainda.');
  assert.equal(resumoDoAndar('Fábrica', { resumo: { ok: false, erro: 'íris: no such table' } }), 'Fábrica: o último ciclo falhou (íris: no such table).');
  const r = resumoDoAndar('Fábrica', { resumo: { ok: true, fichas: 18, construir: 11, produtos: { pronto_para_victor: 4 }, parados: [{}, {}] } });
  assert.equal(r, 'Fábrica: 18 fichas, 11 para construir, 4 pronto(s) para você aprovar, 2 parado(s) com motivo.');
});
