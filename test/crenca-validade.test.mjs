// Roadmap A2 e A3 (arXiv 2610.01415): crença com fatos versionados e prazo de validade por tipo de fato.
import test from 'node:test';
import assert from 'node:assert/strict';
import { abrirBanco } from '../src/db.mjs';
import { lerCrenca, registrarFatos, VALIDADE_DIAS } from '../src/tocomas/crenca.mjs';

const T0 = Date.parse('2026-10-02T12:00:00.000Z');
const dia = (d) => new Date(T0 + d * 86_400_000).toISOString();
const fato = (chave, valor, fonte = 'maps') => ({ chave, valor, fonte });

test('A3: cada fato vence no prazo do seu tipo (telefone 180, site 30, avaliação 14 dias)', () => {
  assert.deepEqual([VALIDADE_DIAS.telefone, VALIDADE_DIAS.site, VALIDADE_DIAS.rating], [180, 30, 14]);
  const db = abrirBanco(':memory:');
  registrarFatos(db, 'L', [fato('telefone', '5516999990000'), fato('situacao_site', 'sem_site', 'auditoria'), fato('rating', 4.8)], dia(0));
  const c = lerCrenca(db, 'L', null, dia(0));
  const ate = Object.fromEntries(c.fatos.map((f) => [f.chave, f.valido_ate]));
  assert.equal(ate.telefone, dia(180));
  assert.equal(ate.rating, dia(14));
  assert.equal(ate.situacao_site, dia(30));
});

test('A3: fato vencido vira pendência falta_dado; o que ainda vale não', () => {
  const db = abrirBanco(':memory:');
  registrarFatos(db, 'L', [fato('telefone', '5516999990000'), fato('rating', 4.8)], dia(0));
  const faltas = (d) => lerCrenca(db, 'L', null, dia(d)).pendencias.filter((p) => p.tipo === 'falta_dado').map((p) => p.chave);
  assert.ok(!faltas(13).includes('rating'));
  assert.ok(faltas(15).includes('rating'), 'avaliação de 15 dias atrás já não vale');
  assert.ok(!faltas(15).includes('telefone'), 'telefone vale 180 dias');
  assert.ok(faltas(181).includes('telefone'));
});

test('A2: a versão só sobe com novidade; repetir o mesmo fato não conta, reconfirmar fato vencido conta', () => {
  const db = abrirBanco(':memory:');
  assert.equal(registrarFatos(db, 'L', [fato('rating', 4.8)], dia(0)).versao, 1);
  assert.equal(registrarFatos(db, 'L', [fato('rating', 4.8)], dia(1)).versao, 1, 'mesmo valor dentro do prazo: sem novidade');
  assert.equal(registrarFatos(db, 'L', [fato('rating', 4.9)], dia(2)).versao, 2, 'valor novo: nova versão');
  assert.equal(registrarFatos(db, 'L', [fato('rating', 4.9)], dia(30)).versao, 3, 'reconfirmar fato vencido é progresso');
});
