// A Alva avisa pela caixa quando o laço de um andar com equipe ativa some por mais de 30 min (src/aviso-laco.mjs).
// Tudo em pastas temporárias e com relógio injetado: nenhum teste toca o runtime de verdade (o laço do andar 9 real roda enquanto os testes rodam).
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { LIMITE_TEXTO, lerCaixa, registrarResposta, validarPergunta } from '../src/caixa.mjs';
import { definirEquipe, lerEquipe } from '../src/equipe-andar.mjs';
import { carregarAndares } from '../src/torre.mjs';
import { ACOES, LIMITE_SEM_BATIMENTO_MS, OPCOES_DO_AVISO, avisarLacosParados, criarVigiaDeLacos, idadeDoBatimento, textoDoAviso, vigiado } from '../src/aviso-laco.mjs';
import { criarDirDaCaixa, registrarRotasCaixa } from '../src/rotas-caixa.mjs';

const MIN = 60_000;
const bases = [];
const tmp = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'aviso-laco-')); bases.push(d); return d; };
after(() => { for (const d of bases) fs.rmSync(d, { recursive: true, force: true }); });

const ANDARES = [
  { id: 'paraiso', nome: 'Paraíso Artificial', numero: 11, rotulo: 'Cobertura' },
  { id: 'canais', nome: 'Fábrica de Canais Dark', numero: 9, rotulo: 'Andar 9', runtime: { estado: 'x', comandos: true, equipe_controle: true } },
  { id: 'fabrica', nome: 'Fábrica de Produtos', numero: 10, rotulo: 'Andar 10', runtime: { estado: 'y', laco: 'z' } }, // não lê pedidos nem tem botão de equipe
  { id: 'automacao', nome: 'Automação', numero: 7, rotulo: 'Andar 7', runtime: { estado: 'w', comandos: true } }, // lê pedidos, mas sem botão de equipe não há "pôr em espera"
];
// dias no fuso da máquina (é assim que a Alva conta o "dia"): construtor local, nunca ISO com Z
const HOJE = new Date(2026, 9, 18, 12, 0, 0), HOJE_TARDE = new Date(2026, 9, 18, 18, 0, 0), AMANHA = new Date(2026, 9, 19, 12, 0, 0), DEPOIS = new Date(2026, 9, 20, 12, 0, 0);
const depoisDe = (d, ms) => new Date(+d + ms);

// um prédio de mentira: uma pasta por andar, o batimento e a equipe que o teste quiser
function cenario() {
  const base = tmp();
  const dirDaCaixa = criarDirDaCaixa({ dataDir: base, dirDoAndar: () => null, base });
  const dir = Object.fromEntries(ANDARES.map((a) => [a.id, dirDaCaixa(a)]));
  for (const d of Object.values(dir)) fs.mkdirSync(d, { recursive: true });
  return {
    dirDaCaixa, dir,
    bater: (id, quando) => fs.writeFileSync(path.join(dir[id], 'laco.json'), JSON.stringify({ em: new Date(quando).toISOString(), equipe: 'ativa', pid: 1, fazendo: null })), // mesmo formato do laço do andar 9
    conferir: (agora, andares = ANDARES) => avisarLacosParados({ andares, dirDaCaixa, agora }),
    caixa: () => lerCaixa(dir.paraiso, { limite: 500 }),
  };
}
// andar 9 com equipe ativa e o último batimento há `idade` ms (null = laço nunca bateu)
function andar9Parado(idade, agora = HOJE) {
  const c = cenario();
  definirEquipe(c.dir.canais, true);
  if (idade !== null) c.bater('canais', +agora - idade);
  return c;
}

// ------------------------------------------------------------------------------------------------ o batimento
test('batimento: lê o "em" do laco.json; sem arquivo, JSON quebrado ou data inválida = sem batimento (igual ao lacoVivo)', () => {
  const c = cenario(), agora = Date.parse('2026-10-18T15:00:00Z');
  assert.equal(idadeDoBatimento(c.dir.canais, agora), null, 'sem arquivo');
  c.bater('canais', agora - 7 * MIN);
  assert.equal(idadeDoBatimento(c.dir.canais, agora), 7 * MIN);
  c.bater('canais', agora + 5 * MIN);
  assert.equal(idadeDoBatimento(c.dir.canais, agora), 0, 'relógio adiantado não vira idade negativa');
  const arq = path.join(c.dir.canais, 'laco.json');
  for (const ruim of ['{quebrado', JSON.stringify({ em: 'ontem' }), JSON.stringify({ pid: 1 })]) { fs.writeFileSync(arq, ruim); assert.equal(idadeDoBatimento(c.dir.canais, agora), null, ruim); }
});

test('batimento fresco: o laço está vivo e a Alva não pergunta nada', () => {
  const c = andar9Parado(2 * MIN);
  assert.deepEqual(c.conferir(HOJE), { perguntadas: [], encerradas: [], erros: [] });
  assert.deepEqual(c.caixa(), []);
});

test('batimento velho com a equipe ativa: UMA pergunta da Alva com 3 caixinhas, na caixa do Paraíso (a pasta do andar fica intocada)', () => {
  // o limite é de 30 min: até 30 min cravados ainda é "vivo"
  for (const idade of [29 * MIN, LIMITE_SEM_BATIMENTO_MS]) assert.equal(andar9Parado(idade).conferir(HOJE).perguntadas.length, 0, `${idade / MIN} min`);
  const c = andar9Parado(31 * MIN);
  const feito = c.conferir(HOJE);
  assert.equal(feito.perguntadas.length, 1);
  const [p] = c.caixa();
  assert.equal(p.agente, 'alva');
  assert.equal(p.origem, 'laco');
  assert.equal(p.estado, 'aberta');
  assert.deepEqual(validarPergunta(p), [], 'a caixa aceita: texto curto e exatamente 3 opções');
  assert.equal(p.opcoes.length, 3);
  assert.deepEqual(p.opcoes.map((o) => o.rotulo), ['Entendi, religo eu', 'Pôr a equipe desse andar em espera', 'Ignorar por hoje']);
  assert.deepEqual(p.opcoes.map((o) => o.valor), Object.values(ACOES));
  assert.ok(p.opcoes.every((o) => o.efeito.length > 10), 'cada caixinha diz o que vai acontecer');
  assert.match(p.texto, /^O laço do andar 9 \(Fábrica de Canais Dark\) não dá sinal há 31 min e a equipe está ativa\. O que faço\?$/);
  assert.equal(p.contexto.andar, 'canais');
  assert.equal(p.contexto.tipo, 'laco');
  assert.equal(fs.existsSync(path.join(c.dir.canais, 'perguntas.jsonl')), false, 'o andar é dono do próprio perguntas.jsonl: a Alva não escreve lá');
  assert.equal(lerEquipe(c.dir.canais).ativa, true, 'perguntar não muda a equipe de ninguém');
});

test('batimento ausente (laço nunca bateu, arquivo apagado ou quebrado) com a equipe ativa também avisa', () => {
  const sem = andar9Parado(null);
  assert.equal(sem.conferir(HOJE).perguntadas.length, 1);
  assert.match(sem.caixa()[0].texto, /^O laço do andar 9 \(Fábrica de Canais Dark\) está sem sinal e a equipe está ativa\./);
  const quebrado = andar9Parado(null);
  fs.writeFileSync(path.join(quebrado.dir.canais, 'laco.json'), '{quebrado');
  assert.equal(quebrado.conferir(HOJE).perguntadas.length, 1, 'arquivo quebrado não conta como vivo');
});

test('equipe em espera não alarma: é o padrão ao subir, e laço parado ali não é defeito', () => {
  for (const idade of [3 * 60 * MIN, null]) {
    const c = cenario(); // sem equipe.json = nunca foi ativada = em espera
    if (idade !== null) c.bater('canais', +HOJE - idade);
    assert.equal(c.conferir(HOJE).perguntadas.length, 0, `sem equipe.json, batimento ${idade === null ? 'ausente' : 'velho'}`);
    definirEquipe(c.dir.canais, false);
    assert.equal(c.conferir(HOJE).perguntadas.length, 0, 'equipe pausada de propósito');
    assert.deepEqual(c.caixa(), []);
    definirEquipe(c.dir.canais, true);
    assert.equal(c.conferir(HOJE).perguntadas.length, 1, 'ativada: agora o silêncio do laço importa');
  }
});

test('só entra na vigia andar que lê pedidos E tem botão de equipe; o Paraíso nunca (o supervisor dele é o religar.mjs)', () => {
  assert.deepEqual(ANDARES.map(vigiado), [false, true, false, false]);
  const c = cenario();
  for (const id of ['fabrica', 'automacao']) definirEquipe(c.dir[id], true); // mesmo com equipe.json "ativa" e sem batimento algum
  assert.equal(c.conferir(HOJE).perguntadas.length, 0);
  assert.deepEqual(c.caixa(), []);
});

test('o andar 9 de verdade está na vigia; o Paraíso e o que não declara os dois contratos, não', () => {
  const reais = carregarAndares();
  const vigiados = reais.filter(vigiado).map((a) => a.id);
  assert.ok(vigiados.includes('canais'), 'andares/canais/andar.json perdeu runtime.comandos ou runtime.equipe_controle: a Alva deixaria de avisar');
  assert.ok(!vigiados.includes('paraiso'));
  for (const a of reais.filter(vigiado)) assert.ok(a.runtime.estado, `${a.id}: sem runtime.estado não há onde ler o batimento`);
});

// ------------------------------------------------------------------------------------------------ não repetir
test('deduplicação: não repete enquanto aberta; respondida hoje vale o dia todo; amanhã pergunta de novo; aberta de ontem não ganha irmã', () => {
  const c = andar9Parado(40 * MIN); // o laço morreu às 11h20 e nunca mais bateu
  assert.equal(c.conferir(HOJE).perguntadas.length, 1);
  assert.equal(c.conferir(depoisDe(HOJE, 5 * MIN)).perguntadas.length, 0, 'aberta: não repete');
  const [p] = c.caixa();
  registrarResposta(c.dir.paraiso, { id: p.id, opcao: 'ignorar-por-hoje' });
  assert.equal(c.conferir(HOJE_TARDE).perguntadas.length, 0, 'respondida hoje: o dia todo em paz');
  assert.equal(c.caixa().length, 1);
  assert.equal(c.conferir(AMANHA).perguntadas.length, 1, 'amanhã, se continuar parado e ativo, a Alva volta');
  assert.equal(c.caixa().length, 2);
  assert.equal(c.conferir(DEPOIS).perguntadas.length, 0, 'a de ontem ainda está aberta: não empilha pergunta repetida na caixa');
  assert.equal(c.caixa().filter((x) => x.estado === 'aberta').length, 1);
});

test('resposta digitada também vale o dia (o Victor respondeu, só não usou uma caixinha)', () => {
  const c = andar9Parado(40 * MIN);
  c.conferir(HOJE);
  registrarResposta(c.dir.paraiso, { id: c.caixa()[0].id, texto: 'já religuei' });
  assert.equal(c.conferir(HOJE_TARDE).perguntadas.length, 0);
});

// ------------------------------------------------------------------------------------------------ encerrar
test('encerra sozinha quando o batimento volta; se morrer de novo no mesmo dia, avisa de novo; respondida nunca é "encerrada" por ela', () => {
  const c = andar9Parado(40 * MIN);
  c.conferir(HOJE);
  const [a] = c.caixa();
  c.bater('canais', +HOJE + 10 * MIN); // o Victor religou e o laço bateu
  const volta = c.conferir(depoisDe(HOJE, 12 * MIN));
  assert.deepEqual(volta.encerradas.map((e) => [e.id, e.motivo]), [[a.id, 'o laço voltou a bater']]);
  const depois = c.caixa()[0];
  assert.equal(depois.estado, 'encerrada');
  assert.equal(depois.resposta.encerrada_por, 'alva');
  assert.equal(depois.resposta.motivo, 'o laço voltou a bater');
  assert.equal(c.conferir(depoisDe(HOJE, 15 * MIN)).encerradas.length, 0, 'só encerra uma vez');
  assert.throws(() => registrarResposta(c.dir.paraiso, { id: a.id, opcao: 'ignorar-por-hoje' }), (e) => e.status === 409 && /encerrada/.test(e.message), 'o Victor chegou tarde: a caixa explica');
  // morreu outra vez (50 min sem batimento): a anterior foi encerrada, não respondida, então a Alva avisa de novo
  assert.equal(c.conferir(depoisDe(HOJE, 60 * MIN)).perguntadas.length, 1);
  const [b] = c.caixa();
  registrarResposta(c.dir.paraiso, { id: b.id, opcao: 'entendi-religo-eu' });
  c.bater('canais', +HOJE + 100 * MIN);
  c.conferir(depoisDe(HOJE, 101 * MIN));
  assert.equal(c.caixa()[0].estado, 'respondida', 'o que o Victor respondeu fica como ele respondeu');
});

test('encerra quando a pergunta perdeu o sentido: equipe posta em espera, ou o andar saiu da vigia', () => {
  const c = andar9Parado(40 * MIN);
  c.conferir(HOJE);
  definirEquipe(c.dir.canais, false); // ele pausou por outro caminho (botão do andar, comando)
  const r = c.conferir(depoisDe(HOJE, 5 * MIN));
  assert.deepEqual(r.encerradas.map((e) => e.motivo), ['a equipe do andar está em espera']);
  assert.equal(r.perguntadas.length, 0);
  definirEquipe(c.dir.canais, true);
  c.conferir(depoisDe(HOJE, 10 * MIN)); // ativou de novo e o laço continua mudo: pergunta nova
  assert.equal(c.caixa().filter((x) => x.estado === 'aberta').length, 1);
  const semBotao = ANDARES.map((a) => (a.id === 'canais' ? { ...a, runtime: { ...a.runtime, equipe_controle: false } } : a));
  assert.deepEqual(c.conferir(depoisDe(HOJE, 15 * MIN), semBotao).encerradas.map((e) => e.motivo), ['o andar deixou de ser vigiado']);
  assert.deepEqual(c.conferir(depoisDe(HOJE, 20 * MIN), ANDARES.filter((a) => a.id !== 'canais')).encerradas, [], 'já estava encerrada');
});

// ------------------------------------------------------------------------------------------------ robustez
test('o texto cabe no limite da caixa mesmo com nome de andar enorme (senão o registro falharia calado e ninguém seria avisado)', () => {
  const longo = { id: 'x', numero: 7, nome: 'N'.repeat(300), runtime: { comandos: true, equipe_controle: true } };
  for (const idade of [null, 31 * MIN, 5 * 60 * MIN, 400 * 24 * 60 * MIN]) assert.ok(textoDoAviso(longo, idade).length <= LIMITE_TEXTO, `idade ${idade}`);
  assert.match(textoDoAviso(longo, 5 * 60 * MIN), /há 5 h/);
  assert.match(textoDoAviso(longo, 100 * MIN), /há 100 min/);
  assert.match(textoDoAviso(longo, 3 * 24 * 60 * MIN), /há 3 dias/);
  assert.equal(OPCOES_DO_AVISO.length, 3);
  const c = cenario(), grande = ANDARES.map((a) => (a.id === 'canais' ? { ...a, nome: 'N'.repeat(300) } : a));
  definirEquipe(c.dir.canais, true);
  assert.equal(c.conferir(HOJE, grande).perguntadas.length, 1);
});

test('um andar com pasta ruim não cala o aviso dos outros', () => {
  const base = tmp();
  const bom = criarDirDaCaixa({ dataDir: base, dirDoAndar: () => null, base });
  const dirDaCaixa = (a) => { if (a.id === 'quebrado') throw new Error('pasta ruim'); return bom(a); };
  const andares = [ANDARES[0], { id: 'quebrado', nome: 'Quebrado', numero: 8, runtime: { estado: 'q', comandos: true, equipe_controle: true } }, ANDARES[1]];
  definirEquipe(bom(ANDARES[1]), true);
  const feito = avisarLacosParados({ andares, dirDaCaixa, agora: HOJE });
  assert.equal(feito.perguntadas.length, 1);
  assert.equal(feito.perguntadas[0].contexto.andar, 'canais');
  assert.deepEqual(feito.erros, ['quebrado: pasta ruim']);
  assert.deepEqual(avisarLacosParados({ andares: ANDARES.filter((a) => a.id !== 'paraiso'), dirDaCaixa: bom, agora: HOJE }).perguntadas, [], 'sem Paraíso a Alva não tem onde perguntar');
});

// ------------------------------------------------------------------------------------------------ a vigia do servidor
test('vigia: computador que dormiu não gera alarme falso; passada a carência, laço realmente parado é avisado', () => {
  const c = andar9Parado(null);
  let agora = HOJE;
  const vigia = criarVigiaDeLacos({ carregarAndares: () => ANDARES, dirDaCaixa: c.dirDaCaixa, relogio: () => agora });
  c.bater('canais', +agora - MIN);
  assert.equal(vigia.conferir().perguntadas.length, 0, 'laço batendo');
  agora = depoisDe(agora, 5 * MIN); c.bater('canais', +agora - MIN);
  assert.equal(vigia.conferir().perguntadas.length, 0, 'tique normal, 5 min depois');
  agora = depoisDe(agora, 3 * 60 * MIN); // a máquina dormiu 3 h: o batimento é velho, mas o laço dormiu junto
  assert.equal(vigia.conferir(), null, 'o 1º tique depois do sono não acusa ninguém');
  agora = depoisDe(agora, 5 * MIN);
  assert.equal(vigia.conferir(), null, 'ainda na carência (o laço volta em até 5 min)');
  agora = depoisDe(agora, 6 * MIN);
  c.bater('canais', +agora - 2 * MIN); // o laço acordou e bateu
  assert.equal(vigia.conferir().perguntadas.length, 0, 'passada a carência: laço vivo, nada a avisar');
  assert.deepEqual(c.caixa(), []);
  // agora de verdade: o laço nunca mais bateu. A vigia confere a cada 5 min e a pergunta sai quando o silêncio passa de 30 min
  let quando = null;
  for (let tique = 1; tique <= 8 && !quando; tique++) { agora = depoisDe(agora, 5 * MIN); if (vigia.conferir().perguntadas.length) quando = tique; }
  assert.equal(quando, 6, 'o último batimento foi há 2 min: no 6º tique (30 min depois) já são 32 min de silêncio');
  assert.equal(c.caixa().length, 1);
});

test('vigia: erro de leitura não derruba o servidor; o timer não segura o processo vivo e a vigia não confere ao subir', () => {
  const erros = [];
  const quebrada = criarVigiaDeLacos({ carregarAndares: () => { throw new Error('andares.json ilegível'); }, dirDaCaixa: () => '', erro: (...a) => erros.push(a.join(' ')) });
  assert.equal(quebrada.conferir(), null);
  assert.match(erros[0], /andares\.json ilegível/);
  let chamadas = 0;
  const vigia = criarVigiaDeLacos({ carregarAndares: () => { chamadas++; return []; }, dirDaCaixa: () => '', intervaloMs: 1e9 });
  const timer = vigia.iniciar();
  try { assert.equal(timer.hasRef(), false, 'unref: o servidor fecha normalmente'); assert.equal(chamadas, 0, 'a 1ª conferência é depois de um intervalo: o batimento de antes do reinício ainda é velho'); } finally { clearInterval(timer); }
});

test('o servidor liga a vigia fora da demonstração, e o aviso nunca sobe processo nem mexe no Windows', () => {
  const ler = (rel) => fs.readFileSync(fileURLToPath(new URL(rel, import.meta.url)), 'utf8');
  assert.match(ler('../src/server.mjs'), /if \(!CONFIG\.demo\) criarVigiaDeLacos\(\{[^}]*\}\)\.iniciar\(\)/);
  assert.doesNotMatch(ler('../src/aviso-laco.mjs'), /child_process|\bspawn\b|\bexec(File|Sync)?\(|process\.kill|schtasks|startup/i, 'religar é com o Victor');
});

// ------------------------------------------------------------------------------------------------ a resposta do Victor (rota da caixa)
class HttpError extends Error { constructor(status, message) { super(message); this.status = status; } }
const rotas = {}, eventos = [], comandosDoPredio = [];
const chamar = (metodo, caminho, { params = {}, body = {} } = {}) => rotas[`${metodo} ${caminho}`]({ params, body });
const TORRE = () => ({
  gerente_empresa: { id: 'alva', nome: 'Alva', cargo: 'Gerente da empresa', cor: '#d9468f' },
  andares: [
    { id: 'paraiso', nome: 'Paraíso Artificial', numero: 11, rotulo: 'Cobertura', gerente: null, agentes: [] },
    { id: 'canais', nome: 'Fábrica de Canais Dark', numero: 9, rotulo: 'Andar 9', runtime: ANDARES[1].runtime, gerente: { id: 'nabu', nome: 'Nabu', papel: 'Gerente de produção', status: 'ocioso' }, agentes: [] },
  ],
});
function montarRotas() {
  const raiz = tmp(), antes = process.env.CAIXA_DIR;
  process.env.CAIXA_DIR = path.join(raiz, 'caixa'); // o teste nunca mexe na equipe do andar 9 de verdade
  try {
    return registrarRotasCaixa({
      rota: (metodo, caminho, fn) => { rotas[`${metodo} ${caminho}`] = fn; }, HttpError, db: { prepare: () => ({ get: () => null }) }, dataDir: raiz,
      carregarAndares: () => ANDARES, dirDoAndar: (a) => path.join(raiz, 'runtime', a.id), andaresDir: fileURLToPath(new URL('../andares', import.meta.url)), torre: TORRE, decidir: null,
      registrar: (_db, agente, tipo, msg) => eventos.push({ agente, tipo, msg }), pausarParaiso: () => {},
      comandoDoPredio: async (fala) => { comandosDoPredio.push(fala); return { resposta: `feito: ${fala}`, comando: { intencao: 'varrer' } }; },
    });
  } finally { if (antes === undefined) delete process.env.CAIXA_DIR; else process.env.CAIXA_DIR = antes; }
}

test('responder o aviso: "pôr em espera" mexe SÓ na equipe desse andar; "entendi" e "ignorar" não mexem em nada; digitar interpreta como comando', async () => {
  const { dirDaCaixa } = montarRotas();
  const canais = dirDaCaixa(ANDARES[1]), paraiso = dirDaCaixa(ANDARES[0]);
  definirEquipe(canais, true);
  fs.writeFileSync(path.join(canais, 'laco.json'), JSON.stringify({ em: new Date(+HOJE - 45 * MIN).toISOString() })); // nunca mais bateu
  const vigia = (agora) => avisarLacosParados({ andares: ANDARES, dirDaCaixa, agora });
  const abrir = async (agora) => { assert.equal(vigia(agora).perguntadas.length, 1); const j = await chamar('GET', '/api/caixa'); return j.abertas.find((p) => p.origem === 'laco'); };

  // dia 1: ela aparece na caixa do prédio como pergunta da Alva (andar 11) e a 2ª caixinha põe a equipe do andar 9 em espera
  const a = await abrir(HOJE);
  assert.equal(a.agente.nome, 'Alva');
  assert.equal(a.andar.id, 'paraiso');
  assert.equal(a.opcoes.length, 3);
  const espera = (await chamar('POST', '/api/caixa/responder', { body: { andar: 'paraiso', id: a.id, opcao: a.opcoes.find((o) => o.valor === ACOES.espera).id } })).card;
  assert.equal(espera.tipo, 'registrado');
  assert.match(espera.titulo, /Fábrica de Canais Dark · em espera/);
  assert.equal(lerEquipe(canais).ativa, false);
  assert.equal(lerEquipe(paraiso).ativa, false, 'a pasta da Alva nem ganhou equipe.json: nada do Paraíso foi pausado');
  assert.ok(eventos.some((e) => e.tipo === 'pausa' && /Canais Dark: equipe em espera/.test(e.msg)));
  assert.equal(vigia(HOJE_TARDE).perguntadas.length, 0, 'equipe em espera: a Alva para de cobrar');

  // dia 2: "Entendi, religo eu" — nada muda, e o card é honesto: o servidor não religa nada
  definirEquipe(canais, true);
  const b = await abrir(AMANHA);
  const entendi = (await chamar('POST', '/api/caixa/responder', { body: { andar: 'paraiso', id: b.id, opcao: b.opcoes.find((o) => o.valor === ACOES.entendi).id } })).card;
  assert.equal(entendi.tipo, 'resposta');
  assert.match(entendi.linhas.join(' '), /não religa nada sozinho/);
  assert.equal(lerEquipe(canais).ativa, true);
  assert.equal(vigia(depoisDe(AMANHA, 5 * MIN)).perguntadas.length, 0);

  // dia 3: "Ignorar por hoje"
  const c = await abrir(DEPOIS);
  const ignorar = (await chamar('POST', '/api/caixa/responder', { body: { andar: 'paraiso', id: c.id, opcao: c.opcoes.find((o) => o.valor === ACOES.ignorar).id } })).card;
  assert.equal(ignorar.tipo, 'resposta');
  assert.match(ignorar.linhas.join(' '), /não pergunto desse andar de novo hoje/);
  assert.equal(lerEquipe(canais).ativa, true);

  // dia 4: nenhuma caixinha serviu, ele digita: vira comando para a Alva (interpretador do prédio), como as outras perguntas dela
  const d = await abrir(new Date(2026, 9, 21, 12, 0, 0));
  const dig = (await chamar('POST', '/api/caixa/responder', { body: { andar: 'paraiso', id: d.id, texto: 'varre pizzaria em Franca SP' } })).card;
  assert.equal(dig.tipo, 'resposta');
  assert.equal(comandosDoPredio.at(-1), 'varre pizzaria em Franca SP');
  await assert.rejects(() => chamar('POST', '/api/caixa/responder', { body: { andar: 'paraiso', id: d.id, opcao: d.opcoes[0].id } }), (e) => e.status === 409, 'uma resposta só');
});
