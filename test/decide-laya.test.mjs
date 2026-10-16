// Backend Laya (src/decide): a resposta do laya-serve vira o MESMO formato do backend local; nada de chute.
// O servidor aqui é FALSO (fetch injetado), marcado como mock: o teste real roda contra o contêiner na porta 41050.
import test from 'node:test';
import assert from 'node:assert/strict';
import { decidirLaya, respostaDoLaya } from '../src/decide/index.mjs';

const Q = {
  depto: { type: 'choice', instructions: 'Qual departamento?', criteria: { cobranca: 'pagamentos', tecnico: 'erros', outro: 'resto' } },
  urgencia: { type: 'score', instructions: 'Quão urgente?', criteria: ['nada', 'logo', 'travando'] },
  cancela: { type: 'noul', instructions: 'Ameaça cancelar?' },
};
const fakeFetch = (corpo, status = 200) => async (url, init) => { fakeFetch.ultima = { url, init }; return { ok: status < 400, status, json: async () => corpo }; }; // MOCK

test('probabilidades do Laya viram choice/score/noul no formato de sempre (motor marcado)', () => {
  const c = respostaDoLaya(Q.depto, { probabilities: { cobranca: 0.8, tecnico: 0.15, outro: 0.05 } });
  assert.equal(c.choice, 'cobranca'); assert.equal(c.motor, 'laya'); assert.equal(c.confidence, 0.8);
  const s = respostaDoLaya(Q.urgencia, { probabilities: { 0: 0.1, 1: 0.2, 2: 0.7 } });
  assert.equal(s.level, 2); assert.ok(s.score > 0.7);
  assert.equal(respostaDoLaya(Q.cancela, { noul: 0.9 }).noul, 0.9);
  assert.equal(respostaDoLaya(Q.cancela, { probabilities: { yes: 0.3, no: 0.7 } }).noul, 0.3);
});

test('resposta sem probabilidade, ou que não soma 1, é erro (não vira decisão inventada)', () => {
  assert.throws(() => respostaDoLaya(Q.depto, { choice: 'cobranca' }), /sem probabilidades/);
  assert.throws(() => respostaDoLaya(Q.depto, { probabilities: { cobranca: 0.9, tecnico: 0.9, outro: 0.1 } }), /somam/);
});

test('chamada vai para /v1/systemone com o estado e as perguntas; erro HTTP sobe com o motivo', async () => {
  const f = fakeFetch({ answers: { cancela: { noul: 0.2 } } });
  const r = await decidirLaya({ texto: 'oi' }, { cancela: Q.cancela }, { url: 'http://x:41050', buscar: f });
  assert.equal(fakeFetch.ultima.url, 'http://x:41050/v1/systemone');
  assert.deepEqual(JSON.parse(fakeFetch.ultima.init.body).questions, { cancela: Q.cancela });
  assert.equal(r.cancela.noul, 0.2);
  await assert.rejects(decidirLaya('oi', { cancela: Q.cancela }, { url: 'http://x', buscar: fakeFetch({ detail: 'modelo não carregado' }, 503) }), /Laya 503: "modelo não carregado"/);
});
