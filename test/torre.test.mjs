// A Torre: registro de andares + resumo vivo (docs/estudos/22-torre-de-agentes.md)
import test from 'node:test';
import assert from 'node:assert/strict';
import { carregarAndares, montarTorre } from '../src/torre.mjs';

test('os andares registrados carregam de cima para baixo: cobertura = Paraíso, andar 2 = Fábrica', () => {
  const a = carregarAndares();
  assert.deepEqual(a.map((x) => x.id), ['paraiso', 'fabrica']);
  assert.equal(a[0].rotulo, 'Cobertura');
  assert.equal(a[0].mezanino.nome, 'Deck do Etbaal', 'o Etbaal é mezanino da cobertura, não um andar');
});

test('cada andar tem 1 gerente + 4 agentes (decisão de 12/10)', () => {
  for (const a of carregarAndares()) {
    assert.ok(a.gerente, `${a.id} sem gerente`);
    assert.equal(a.agentes.length, 4, `${a.id} deveria ter 4 agentes`);
  }
});

test('a torre tem 11 andares (medidos no modelo); os sem registro aparecem como livres', () => {
  const t = montarTorre(carregarAndares());
  assert.equal(t.length, 11);
  assert.equal(t[0].id, 'paraiso');
  assert.equal(t.find((x) => x.numero === 2).id, 'fabrica');
  assert.equal(t.filter((x) => x.status === 'livre').length, 9);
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

test('agentes planejados da Fábrica aparecem como "a definir", sem nome inventado', () => {
  const f = montarTorre(carregarAndares()).find((x) => x.id === 'fabrica');
  assert.ok(f.agentes.every((g) => g.nome === null && g.status === 'a definir'));
  assert.deepEqual(f.agentes.map((g) => g.papel), ['Caçador de oportunidades', 'Analista de viabilidade', 'Construtor', 'QA / Vendas']);
});
