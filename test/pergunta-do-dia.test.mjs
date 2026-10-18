// A Alva pergunta "O que vamos prospectar hoje?" com 3 caixinhas feitas só com dado do banco; só com a equipe em espera; uma vez por dia.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { abrirBanco } from '../src/db.mjs';
import { diaLocal, opcoesDoDia, perguntarDoDia } from '../src/pergunta-do-dia.mjs';
import { lerCaixa, registrarResposta, validarPergunta } from '../src/caixa.mjs';
import { ROTULO_INTENCAO, alternativasDe, interpretar } from '../src/comando.mjs';

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'pdd-'));
const T = new Date('2026-10-18T12:00:00Z');
const NICHOS = { odontologia: { rotulo: 'Odontologia & Implantes', maps: 'dentista' }, estetica: { rotulo: 'Estética avançada', maps: 'clínica de estética' }, barbearia: { rotulo: 'Barbearia', maps: 'barbearia' } };
function banco(varreduras = []) {
  const db = abrirBanco(tmp());
  for (const v of varreduras) db.prepare('INSERT INTO varreduras (cidade, uf, nicho, fonte, limite, ativa, ultima_execucao, criado_em, pais) VALUES (?, ?, ?, ?, 50, 1, ?, ?, ?)').run(v.cidade, v.uf, v.nicho, 'maps', v.ultima ?? null, v.criado ?? '2026-10-01T00:00:00Z', v.pais ?? 'BR');
  return db;
}

test('as 3 caixinhas do dia: continuar de onde parou, o estado inteiro (BR) e um ramo que nunca foi varrido, com a frase exata do Painel', () => {
  const db = banco([{ cidade: 'Franca', uf: 'SP', nicho: 'odontologia', ultima: '2026-10-17T10:00:00Z' }, { cidade: 'Sales', uf: 'SP', nicho: 'estetica', ultima: '2026-10-10T10:00:00Z' }]);
  const o = opcoesDoDia(db, { nichos: NICHOS });
  assert.deepEqual(o.map((x) => x.valor), ['cmd:busca mais empresas', 'cmd:varre dentista em SP inteiro', 'cmd:varre barbearia em Franca SP']);
  assert.match(o[0].rotulo, /Mais um lote: Odontologia & Implantes em Franca/);
  assert.match(o[2].rotulo, /Ramo novo: Barbearia/);
  assert.ok(o.every((x) => x.efeito.length > 10), 'cada caixinha diz o que vai acontecer');
});

test('fora do Brasil não há "estado inteiro"; o país vai por extenso na frase; sem busca nenhuma não há o que perguntar', () => {
  const db = banco([{ cidade: 'Asunción', uf: 'ASU', nicho: 'odontologia', ultima: '2026-10-14T00:00:00Z', pais: 'PY' }]);
  const o = opcoesDoDia(db, { nichos: NICHOS });
  assert.deepEqual(o.map((x) => x.valor), ['cmd:busca mais empresas', 'cmd:varre clínica de estética em Asunción Paraguai']);
  assert.deepEqual(opcoesDoDia(banco(), { nichos: NICHOS }), []);
  assert.equal(perguntarDoDia({ db: banco(), dir: tmp(), agora: T, nichos: NICHOS }), null);
});

test('pergunta do dia: 3 opções válidas (completa com "hoje não varrer"), uma vez por dia, só com a equipe em espera', () => {
  const db = banco([{ cidade: 'Asunción', uf: 'ASU', nicho: 'odontologia', ultima: '2026-10-14T00:00:00Z', pais: 'PY' }]);
  const dir = tmp();
  assert.equal(perguntarDoDia({ db, dir, agora: T, equipeEmEspera: false, nichos: NICHOS }), null, 'equipe já trabalhando: ele já começou o dia');
  const p = perguntarDoDia({ db, dir, agora: T, nichos: NICHOS });
  assert.equal(p.agente, 'alva');
  assert.equal(p.texto, 'O que vamos prospectar hoje?');
  assert.deepEqual(validarPergunta(p), []);
  assert.equal(p.opcoes.length, 3);
  assert.equal(p.opcoes[2].valor, 'cmd:nada', 'só 2 caminhos de verdade: a 3ª caixinha é a saída "hoje não"');
  assert.equal(perguntarDoDia({ db, dir, agora: T, nichos: NICHOS }), null, 'uma vez por dia');
  assert.equal(perguntarDoDia({ db, dir, agora: new Date('2026-10-18T22:00:00Z'), nichos: NICHOS }), null, 'mesmo dia');
  const amanha = perguntarDoDia({ db, dir, agora: new Date('2026-10-19T12:00:00Z'), nichos: NICHOS });
  assert.ok(amanha, 'no dia seguinte pergunta de novo');
  assert.equal(lerCaixa(dir).length, 2);
  assert.equal(diaLocal(T).length, 10);
  // sem resposta nada acontece: continua aberta (a equipe só trabalha com comando dele)
  assert.equal(lerCaixa(dir).filter((x) => x.estado === 'aberta').length, 2);
  registrarResposta(dir, { id: p.id, opcao: p.opcoes[0].id });
});

test('as frases das caixinhas são entendidas pelo interpretador do prédio SEM modelo (regra e literais): quem escolhe executa o que digitaria', async () => {
  for (const [frase, intencao, esperado] of [
    ['busca mais empresas', 'mais_leads', {}],
    ['varre dentista em SP inteiro', 'campanha', { uf: 'SP' }],
    ['varre barbearia em Franca SP', 'varrer', { cidade: 'Franca', uf: 'SP', nicho: 'barbearia' }],
    ['varre clínica de estética em Asunción Paraguai', 'varrer', { pais: 'PY', nicho: 'estetica' }],
  ]) {
    const c = await interpretar(frase);
    assert.equal(c.origem, 'regra', frase);
    assert.equal(c.intencao, intencao, frase);
    for (const [k, v] of Object.entries(esperado)) assert.equal(c[k], v, `${frase}: ${k}`);
  }
});

test('pouca certeza: as 3 intenções mais prováveis viram caixinhas; sem probabilidade usa as 3 mais comuns do dia a dia', () => {
  const alt = alternativasDe({ probabilidades: { varrer: 0.31, retomar: 0.2, resumo: 0.1, quentes: 0.05, outro: 0.34 } });
  assert.deepEqual(alt.map((a) => a.intencao), ['varrer', 'retomar', 'resumo'], '"outro" nunca vira caixinha');
  assert.ok(alt.every((a) => a.rotulo === ROTULO_INTENCAO[a.intencao]));
  assert.deepEqual(alternativasDe(null).map((a) => a.intencao), ['varrer', 'resumo', 'mais_leads']);
  assert.equal(alternativasDe({ probabilidades: { varrer: 0.4 } }).length, 3, 'completa até 3 com as mais comuns, sem repetir');
  assert.equal(new Set(alternativasDe({ probabilidades: { varrer: 0.4 } }).map((a) => a.intencao)).size, 3);
});
