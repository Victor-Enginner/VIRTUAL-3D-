// Caixa do prédio: pergunta do agente = 3 opções + digitar; comando do Victor = opção fechada (nunca resposta de chatbot); rotas.
// Nada aqui toca o runtime de verdade: as rotas usam CAIXA_DIR numa pasta temporária (a equipe do andar 9 real nunca é pausada por teste).
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { LIMITE_DIGITADO, LIMITE_ROTULO, LIMITE_TEXTO, N_OPCOES, comandosPendentes, lerCaixa, lerComandos, marcarComando, registrarComando, registrarPergunta, registrarResposta, respostaDe, validarPergunta } from '../src/caixa.mjs';
import { COMANDOS_UNIVERSAIS, interpretarComando, opcoesDoAgente, ranquearPorPalavras, tresOpcoes, vencedorClaro } from '../src/comando-agente.mjs';
import { BATIMENTO_MAX_MS, criarDirDaCaixa, lacoVivo, registrarRotasCaixa } from '../src/rotas-caixa.mjs';
import { definirEquipe, lerEquipe } from '../src/equipe-andar.mjs';

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'caixa-'));
const ANDARES = fileURLToPath(new URL('../andares', import.meta.url));
const tres = (extra = {}) => ({ agente: 'nabu', texto: 'Qual tema eu faço hoje?', opcoes: [{ rotulo: 'Vinland' }, { rotulo: 'Livro dos Mortos' }, { rotulo: 'Edda' }], ...extra });

// ------------------------------------------------------------------------------------------------ pergunta
test('pergunta: exatamente 3 opções, texto curto, rótulos curtos e sem id repetido', () => {
  assert.equal(N_OPCOES, 3);
  assert.deepEqual(validarPergunta(tres()), []);
  assert.match(validarPergunta(tres({ opcoes: [{ rotulo: 'a' }, { rotulo: 'b' }] })).join(' '), /exatamente 3/);
  assert.match(validarPergunta(tres({ opcoes: ['a', 'b', 'c', 'd'].map((rotulo) => ({ rotulo })) })).join(' '), /exatamente 3/);
  assert.match(validarPergunta(tres({ opcoes: undefined })).join(' '), /nenhuma/);
  assert.match(validarPergunta(tres({ texto: 'x'.repeat(LIMITE_TEXTO + 1) })).join(' '), /pergunta curta, não parágrafo/);
  assert.match(validarPergunta(tres({ texto: '  ' })).join(' '), /sem texto/);
  assert.match(validarPergunta(tres({ agente: '' })).join(' '), /agente que pergunta/);
  assert.match(validarPergunta(tres({ opcoes: [{ rotulo: '' }, { rotulo: 'b' }, { rotulo: 'c' }] })).join(' '), /sem rótulo/);
  assert.match(validarPergunta(tres({ opcoes: [{ rotulo: 'y'.repeat(LIMITE_ROTULO + 1) }, { rotulo: 'b' }, { rotulo: 'c' }] })).join(' '), /máximo/);
  assert.match(validarPergunta(tres({ opcoes: [{ rotulo: 'Vinland' }, { rotulo: 'vinland!' }, { rotulo: 'c' }] })).join(' '), /repete o id/);
  assert.deepEqual(validarPergunta(null), ['pergunta vazia']);
});

test('registrarPergunta grava só o que passou na validação e dá id e ids curtos às opções', () => {
  const dir = tmp();
  assert.throws(() => registrarPergunta(dir, tres({ opcoes: [] })), /exatamente 3/);
  assert.equal(fs.existsSync(path.join(dir, 'perguntas.jsonl')), false, 'pergunta inválida não deixa rastro');
  const p = registrarPergunta(dir, tres({ opcoes: [{ rotulo: 'Saga da Vinlândia', efeito: 'a Shamash monta o dossiê', valor: 'tema:vinland' }, { rotulo: 'Livro dos Mortos' }, { rotulo: 'Edda' }], origem: 'tema' }), new Date('2026-10-18T10:00:00Z'));
  assert.match(p.id, /^p[0-9a-f]{8}$/);
  assert.deepEqual(p.opcoes.map((o) => o.id), ['saga-da-vinlandia', 'livro-dos-mortos', 'edda']);
  assert.equal(p.opcoes[0].valor, 'tema:vinland');
  assert.equal(p.ts, '2026-10-18T10:00:00.000Z');
  assert.equal(lerCaixa(dir).length, 1);
});

// ------------------------------------------------------------------------------------------------ resposta
test('resposta: UMA das 3 opções OU texto digitado, uma vez só, e o agente consegue ler', () => {
  const dir = tmp();
  const p = registrarPergunta(dir, tres());
  assert.equal(respostaDe(dir, p.id), null, 'aberta: o agente ainda não tem resposta');
  assert.throws(() => registrarResposta(dir, { id: p.id }), (e) => e.status === 400 && /UMA das 3/.test(e.message));
  assert.throws(() => registrarResposta(dir, { id: p.id, opcao: 'edda', texto: 'outra' }), (e) => e.status === 400);
  assert.throws(() => registrarResposta(dir, { id: p.id, opcao: 'nao-existe' }), (e) => e.status === 400 && /não existe/.test(e.message));
  assert.throws(() => registrarResposta(dir, { id: p.id, texto: 'z'.repeat(LIMITE_DIGITADO + 1) }), (e) => e.status === 400);
  assert.throws(() => registrarResposta(dir, { id: 'pxxxx', opcao: 'edda' }), (e) => e.status === 404);
  const r = registrarResposta(dir, { id: p.id, opcao: 'edda' }, new Date('2026-10-18T11:00:00Z'));
  assert.deepEqual({ id: r.id, opcao: r.opcao }, { id: p.id, opcao: 'edda' });
  assert.deepEqual(respostaDe(dir, p.id), r);
  assert.throws(() => registrarResposta(dir, { id: p.id, opcao: 'vinland' }), (e) => e.status === 409);
  const [vista] = lerCaixa(dir);
  assert.equal(vista.estado, 'respondida');
  assert.equal(vista.resposta.opcao, 'edda');
  // texto digitado (nenhuma das 3 serviu)
  const q = registrarPergunta(dir, tres({ texto: 'E agora?' }));
  assert.equal(registrarResposta(dir, { id: q.id, texto: '  a saga de Ragnar  ' }).texto, 'a saga de Ragnar');
});

test('lerCaixa: mais nova primeiro, com estado aberta ou respondida; arquivo quebrado não derruba', () => {
  const dir = tmp();
  const a = registrarPergunta(dir, tres({ texto: 'primeira' })), b = registrarPergunta(dir, tres({ texto: 'segunda' }));
  registrarResposta(dir, { id: a.id, opcao: 'edda' });
  fs.appendFileSync(path.join(dir, 'perguntas.jsonl'), '{linha quebrada\n');
  assert.deepEqual(lerCaixa(dir).map((x) => [x.texto, x.estado]), [['segunda', 'aberta'], ['primeira', 'respondida']]);
  assert.deepEqual(lerCaixa(tmp()), [], 'andar sem caixa = lista vazia');
  assert.equal(b.estado, undefined);
});

// ------------------------------------------------------------------------------------------------ comando
test('comando: pendente → em andamento → feito, com nota; quem lê vê só os pendentes do seu agente', () => {
  const dir = tmp();
  assert.throws(() => registrarComando(dir, { agente: 'nabu', texto: '  ' }), /vazio/);
  assert.throws(() => registrarComando(dir, { texto: 'oi' }), /sem agente/);
  const c1 = registrarComando(dir, { agente: 'nabu', habilidade: 'rodar_ciclo', texto: 'roda um ciclo', via: 'voz' }, new Date('2026-10-18T12:00:00Z'));
  const c2 = registrarComando(dir, { agente: 'enki', texto: 'refaz o vídeo' }, new Date('2026-10-18T12:01:00Z'));
  assert.equal(c1.estado, 'pendente');
  assert.deepEqual(comandosPendentes(dir, 'nabu').map((c) => c.id), [c1.id]);
  assert.deepEqual(comandosPendentes(dir).map((c) => c.id), [c1.id, c2.id], 'na ordem em que chegaram');
  assert.throws(() => marcarComando(dir, c1.id, 'sumiu'), /inválido/);
  marcarComando(dir, c1.id, 'em_andamento');
  marcarComando(dir, c1.id, 'feito', 'ciclo rodou: 2 fichas');
  const lido = lerComandos(dir).find((c) => c.id === c1.id);
  assert.equal(lido.estado, 'feito');
  assert.equal(lido.nota, 'ciclo rodou: 2 fichas');
  assert.equal(lido.via, 'voz');
  assert.deepEqual(comandosPendentes(dir, 'nabu'), []);
  assert.equal(comandosPendentes(dir).length, 1);
});

// ------------------------------------------------------------------------------------------------ entender o comando
test('catálogo: todo agente entende os mesmos 5 comandos e mais as habilidades do contrato', () => {
  assert.deepEqual(COMANDOS_UNIVERSAIS.map((c) => c.id), ['status', 'motivo', 'pausar', 'retomar', 'priorizar']);
  const contrato = { habilidades: [{ id: 'rodar_ciclo', descricao: 'Roda um ciclo por pauta', efeito: 'leitura' }] };
  assert.deepEqual(opcoesDoAgente(contrato).map((o) => o.id), ['status', 'motivo', 'pausar', 'retomar', 'priorizar', 'hab:rodar_ciclo']);
  assert.equal(opcoesDoAgente(null).length, 5, 'sem contrato ainda entende os universais');
});

test('regra de palavras: frases naturais caem na opção certa; frase solta não decide', async () => {
  const contrato = { habilidades: [{ id: 'rodar_ciclo', descricao: 'Roda um ciclo por pauta e registra o estado de cada agente', efeito: 'leitura', entrada: 'pauta + brief do canal', saida: 'produto com status e motivo' }] };
  const nabu = { nome: 'Nabu', papel: 'Gerente de produção' };
  const casos = {
    'o que você está fazendo agora?': 'status', 'como está o andamento?': 'status', 'por que falhou?': 'motivo', 'o que aconteceu com o vídeo 12': 'motivo',
    pausar: 'pausar', 'pausa agora': 'pausar', 'desliga tudo': 'pausar', 'pare tudo': 'pausar', 'retomar a equipe': 'retomar', 'liga a equipe': 'retomar', 'volta a trabalhar': 'retomar',
    'faça um vídeo sobre o Galdrabók': 'priorizar', 'varre dentistas em Lisboa': 'priorizar', 'roda um ciclo por pauta': 'hab:rodar_ciclo',
  };
  for (const [frase, esperado] of Object.entries(casos)) {
    const r = await interpretarComando({ texto: frase, agente: nabu, contrato });
    assert.equal(r.origem, 'palavras');
    assert.equal(r.claro, true, frase);
    assert.equal(r.ranking[0].id, esperado, frase);
  }
  for (const solta of ['blá blá bla', 'oi', 'bom dia']) assert.equal((await interpretarComando({ texto: solta, agente: nabu, contrato })).claro, false, solta);
  // armadilhas de português: "para" é preposição no meio da frase; "desliga" contém "liga"; "quero ver" não é pedido de trabalho
  assert.notEqual((await interpretarComando({ texto: 'faça um vídeo para o canal sobre vikings', agente: nabu })).ranking[0].id, 'pausar');
  assert.equal((await interpretarComando({ texto: 'quero ver o status', agente: nabu })).ranking[0].id, 'status');
  const r = ranquearPorPalavras('pausar', opcoesDoAgente(null));
  assert.ok(Math.abs(r.reduce((s, x) => s + x.p, 0) - 1) < 1e-9, 'vira distribuição de probabilidade');
});

test('o modelo é confiante demais: sozinho nunca decide; só vale quando concorda com a regra de palavras', async () => {
  const agente = { nome: 'Nabu', papel: 'Gerente' };
  const modelo = (probs) => async () => ({ answers: { comando: { coverage: 1, probabilities: probs } } });
  // "blá blá bla": o modelo jura 66% em "status", mas nenhuma palavra concorda → o agente pergunta
  const lixo = await interpretarComando({ texto: 'blá blá bla', agente, decidir: modelo({ status: 0.66, motivo: 0.1, pausar: 0.1, retomar: 0.07, priorizar: 0.07 }) });
  assert.equal(lixo.origem, 'modelo+palavras');
  assert.equal(lixo.claro, false);
  // modelo e palavras concordam → decide
  const certo = await interpretarComando({ texto: 'pausar o andar', agente, decidir: modelo({ status: 0.03, motivo: 0.02, pausar: 0.9, retomar: 0.03, priorizar: 0.02 }) });
  assert.equal(certo.claro, true);
  assert.equal(certo.ranking[0].id, 'pausar');
  // modelo discorda da regra ("pausar" vs 90% em retomar): não é claro, vai para as 3 caixinhas
  const choque = await interpretarComando({ texto: 'pausar o andar', agente, decidir: modelo({ status: 0.02, motivo: 0.02, pausar: 0.03, retomar: 0.9, priorizar: 0.03 }) });
  assert.equal(choque.claro, false);
  // modelo fora do ar ou sem cobertura: cai na regra de palavras e diz isso
  const fora = await interpretarComando({ texto: 'pausar', agente, decidir: async () => { throw new Error('ollama fora'); } });
  assert.equal(fora.origem, 'palavras');
  assert.equal(fora.claro, true);
  const sem = await interpretarComando({ texto: 'pausar', agente, decidir: async () => ({ answers: { comando: { coverage: 0.2, probabilities: {} } } }) });
  assert.equal(sem.origem, 'palavras');
});

test('as 3 caixinhas: as 3 mais prováveis; sem opção suficiente completa com saídas seguras; nunca repete id', () => {
  const rk = (...ids) => ids.map((id, i) => ({ id, rotulo: `Rótulo ${id}`, efeito: 'leitura', p: 1 / (i + 2) }));
  assert.deepEqual(tresOpcoes(rk('a', 'b', 'c', 'd', 'e')).map((o) => o.id), ['a', 'b', 'c']);
  const poucas = tresOpcoes(rk('a'));
  assert.equal(poucas.length, N_OPCOES);
  assert.deepEqual(poucas.map((o) => o.id), ['a', 'depois', 'cancelar']);
  assert.equal(new Set(poucas.map((o) => o.id)).size, N_OPCOES);
  assert.ok(tresOpcoes(rk('a', 'b', 'c')).every((o) => o.valor === o.id), 'a opção carrega o valor que será executado');
  assert.equal(vencedorClaro(rk('a', 'b')), false, 'p=0,5 contra 0,33 não passa do limiar de 0,55');
  assert.deepEqual(validarPergunta({ agente: 'x', texto: 't', opcoes: tresOpcoes(rk('a')) }), [], 'o que a caixa gera é pergunta válida');
});

// ------------------------------------------------------------------------------------------------ rotas
class HttpError extends Error { constructor(status, message) { super(message); this.status = status; } }
let raiz, antes, rotas, eventos, pausas, comandosDoPredio, dirDaCaixa;
const chamar = (metodo, caminho, { params = {}, body = {} } = {}) => rotas[`${metodo} ${caminho}`]({ params, body });
const ANDARES_FAKE = [
  { id: 'paraiso', nome: 'Paraíso Artificial', numero: 11, rotulo: 'Cobertura' },
  { id: 'canais', nome: 'Fábrica de Canais', numero: 9, rotulo: 'Andar 9', runtime: { estado: 'runtime-falso/canais', equipe_controle: true, comandos: true } },
  { id: 'fabrica', nome: 'Fábrica de Produtos', numero: 10, rotulo: 'Andar 10', runtime: { estado: 'runtime-falso/fabrica' } },
  { id: 'comercio', nome: 'E-commerce', numero: 8, rotulo: 'Andar 8' },
];
const TORRE_FAKE = () => ({
  gerente_empresa: { id: 'alva', nome: 'Alva', cargo: 'Gerente da empresa', cor: '#d9468f' },
  andares: [
    { id: 'paraiso', nome: 'Paraíso Artificial', numero: 11, rotulo: 'Cobertura', gerente: null, agentes: [{ id: 'atlas', nome: 'Atlas', papel: 'Inteligência de mercado', status: 'ocioso' }] },
    { id: 'canais', nome: 'Fábrica de Canais', numero: 9, rotulo: 'Andar 9', runtime: ANDARES_FAKE[1].runtime, gerente: { id: 'nabu', nome: 'Nabu', papel: 'Gerente de produção', status: 'ocioso' }, agentes: [{ id: 'enki', nome: 'Enki', papel: 'Edição', status: 'ocioso' }] },
    { id: 'fabrica', nome: 'Fábrica de Produtos', numero: 10, rotulo: 'Andar 10', runtime: ANDARES_FAKE[2].runtime, gerente: { id: 'hefesto', nome: 'Hefesto', papel: 'Gerente da fábrica', status: 'trabalhando', tarefa: 'ficha 12' }, agentes: [] },
    { id: 'comercio', nome: 'E-commerce', numero: 8, rotulo: 'Andar 8', gerente: null, agentes: [{ id: 'lojista', nome: 'Lojista', papel: 'a definir', status: 'em construção' }] },
    { id: 'vazio', status: 'livre', numero: 4 },
  ],
});

before(() => {
  raiz = tmp(); antes = process.env.CAIXA_DIR; process.env.CAIXA_DIR = path.join(raiz, 'caixa');
  rotas = {}; eventos = []; pausas = []; comandosDoPredio = [];
  const db = { prepare: () => ({ get: () => ({ ts: '2026-10-18T09:30:00Z', msg: 'varredura de dentistas terminou' }) }) };
  const info = registrarRotasCaixa({
    rota: (metodo, caminho, fn) => { rotas[`${metodo} ${caminho}`] = fn; }, HttpError, db, dataDir: raiz,
    carregarAndares: () => ANDARES_FAKE, dirDoAndar: (a) => path.join(raiz, 'runtime', a.id), andaresDir: ANDARES, torre: TORRE_FAKE, decidir: null,
    registrar: (_db, agente, tipo, msg) => eventos.push({ agente, tipo, msg }), pausarParaiso: (v) => pausas.push(v),
    // MOCK do interpretador do prédio: frase com "incerto" faz ele se abster (3 alternativas); com intenção forçada executa
    comandoDoPredio: async (fala, { forcar = null } = {}) => {
      comandosDoPredio.push(forcar ? `${fala} [${forcar}]` : fala);
      if (/incerto/.test(fala) && !forcar) return { resposta: 'Não tenho certeza (31%). Você quis varrer um ramo numa cidade?', incerto: true, alternativas: [{ intencao: 'varrer', rotulo: 'Varrer um ramo numa cidade' }, { intencao: 'resumo', rotulo: 'Ver o resumo do dia' }, { intencao: 'retomar', rotulo: 'Retomar os agentes' }], comando: { intencao: 'outro', confianca: 0.31 } };
      return { resposta: `feito: ${fala}${forcar ? ` (como ${forcar})` : ''}`, comando: { intencao: forcar ?? 'varrer' } };
    },
  });
  dirDaCaixa = info.dirDaCaixa;
});
after(() => { if (antes === undefined) delete process.env.CAIXA_DIR; else process.env.CAIXA_DIR = antes; fs.rmSync(raiz, { recursive: true, force: true }); });

test('onde cada andar guarda a caixa: CAIXA_DIR de teste, senão o runtime do andar, senão data/caixa', () => {
  const dirDoAndar = (a) => `/runtime/${a.id}`;
  assert.equal(criarDirDaCaixa({ dataDir: '/dados', dirDoAndar, base: '/t' })({ id: 'canais', runtime: {} }), path.join('/t', 'canais'));
  assert.equal(criarDirDaCaixa({ dataDir: '/dados', dirDoAndar, base: null })({ id: 'canais', runtime: {} }), '/runtime/canais');
  assert.equal(criarDirDaCaixa({ dataDir: '/dados', dirDoAndar, base: null })({ id: 'paraiso' }), path.join('/dados', 'caixa', 'paraiso'));
});

test('GET /api/caixa: agentes reais da Torre com as habilidades dos contratos, sem vazar o contrato inteiro', async () => {
  const j = await chamar('GET', '/api/caixa');
  assert.equal(j.opcoes_por_pergunta, 3);
  const ids = j.agentes.map((a) => a.id);
  assert.deepEqual(ids, ['alva', 'atlas', 'nabu', 'enki', 'hefesto', 'lojista'], 'andar livre não entra; Alva (gerente da empresa) vem primeiro');
  const nabu = j.agentes.find((a) => a.id === 'nabu');
  assert.ok(nabu.habilidades.some((h) => h.id === 'rodar_ciclo'), 'a habilidade vem do contrato andares/canais/agentes/nabu.md');
  assert.equal(nabu.contrato, undefined);
  assert.equal(nabu.suporta_comandos, true, 'o andar 9 declara runtime.comandos');
  assert.equal(nabu.leitor, false, 'mas sem batimento do laço (laco.json) a caixa não promete que alguém lê');
  assert.equal(j.agentes.find((a) => a.id === 'hefesto').suporta_comandos, false, 'o andar 10 ainda não lê comandos sozinho');
  assert.equal(j.agentes.find((a) => a.id === 'atlas').leitor, true, 'o Paraíso lê pelo interpretador do prédio');
  assert.deepEqual(j.abertas, []);
});

test('batimento do laço: recente = lê; velho ou ausente = não promete (a caixa nunca diz que alguém vai ler quando ninguém vai)', async () => {
  const dir = dirDaCaixa(ANDARES_FAKE[1]);
  fs.mkdirSync(dir, { recursive: true });
  const bater = (ms) => fs.writeFileSync(path.join(dir, 'laco.json'), JSON.stringify({ em: new Date(Date.now() - ms).toISOString() }));
  assert.equal(lacoVivo(dir), false, 'sem arquivo');
  bater(60_000);
  assert.equal(lacoVivo(dir), true);
  assert.equal((await chamar('GET', '/api/caixa')).agentes.find((a) => a.id === 'nabu').leitor, true);
  bater(BATIMENTO_MAX_MS + 60_000);
  assert.equal(lacoVivo(dir), false);
  assert.equal((await chamar('GET', '/api/caixa')).agentes.find((a) => a.id === 'nabu').leitor, false);
  fs.writeFileSync(path.join(dir, 'laco.json'), '{quebrado');
  assert.equal(lacoVivo(dir), false, 'arquivo quebrado não conta como vivo');
  const sem = (await chamar('POST', '/api/agentes/:id/comando', { params: { id: 'nabu' }, body: { texto: 'faça um vídeo sobre os vikings' } })).card;
  assert.match(sem.linhas.join(' '), /não está rodando agora/);
  bater(1000);
  const com = (await chamar('POST', '/api/agentes/:id/comando', { params: { id: 'nabu' }, body: { texto: 'faça um vídeo sobre os egípcios' } })).card;
  assert.match(com.linhas.join(' '), /lê na próxima rodada/);
  fs.rmSync(path.join(dir, 'laco.json'));
});

test('comando entendido vira card de template, honesto sobre quem executa (nunca texto de modelo)', async () => {
  const status = (await chamar('POST', '/api/agentes/:id/comando', { params: { id: 'hefesto' }, body: { texto: 'o que você está fazendo?' } })).card;
  assert.equal(status.tipo, 'resposta');
  assert.match(status.titulo, /o que está fazendo/);
  assert.match(status.linhas.join(' '), /trabalhando — ficha 12/);
  const motivo = (await chamar('POST', '/api/agentes/:id/comando', { params: { id: 'atlas' }, body: { texto: 'por que parou?' } })).card;
  assert.match(motivo.linhas.join(' '), /varredura de dentistas terminou/, 'o motivo vem do banco, não de um modelo');
  // andar que lê comandos: fica registrado e o card promete leitura; andar que não lê: diz a verdade
  const lido = (await chamar('POST', '/api/agentes/:id/comando', { params: { id: 'nabu' }, body: { texto: 'faça um vídeo sobre os vikings', via: 'voz' } })).card;
  assert.equal(lido.tipo, 'registrado');
  assert.match(lido.linhas.join(' '), /não está rodando agora/, 'sem batimento do laço o card não promete leitura');
  assert.equal(lido.comando.via, 'voz');
  assert.ok(comandosPendentes(dirDaCaixa(ANDARES_FAKE[1]), 'nabu').some((c) => c.id === lido.comando.id), 'o pedido ficou pendente para o laço ler');
  const mudo = (await chamar('POST', '/api/agentes/:id/comando', { params: { id: 'hefesto' }, body: { texto: 'faça a ficha 12 de novo' } })).card;
  assert.match(mudo.linhas.join(' '), /ainda não lê comandos sozinho/);
  assert.ok(eventos.some((e) => e.tipo === 'comando' && /Fábrica de Produtos/.test(e.msg)), 'o pedido aparece no feed da Alva');
});

test('comando no Paraíso vai para o interpretador do prédio; pausar vale para a equipe toda', async () => {
  const r = (await chamar('POST', '/api/agentes/:id/comando', { params: { id: 'atlas' }, body: { texto: 'varre dentistas em Lisboa' } })).card;
  assert.deepEqual(comandosDoPredio, ['varre dentistas em Lisboa']);
  assert.equal(r.tipo, 'resposta');
  assert.deepEqual(r.linhas, ['feito: varre dentistas em Lisboa']);
  const p = (await chamar('POST', '/api/agentes/:id/comando', { params: { id: 'alva' }, body: { texto: 'pausa tudo' } })).card;
  assert.deepEqual(pausas, [true]);
  assert.equal(p.tipo, 'registrado');
  await chamar('POST', '/api/agentes/:id/comando', { params: { id: 'alva' }, body: { texto: 'retoma a equipe' } });
  assert.deepEqual(pausas, [true, false]);
});

test('pausar e retomar o andar 9 mexem só no runtime de teste; andares sem botão de equipe dizem que não têm', async () => {
  const dir = dirDaCaixa(ANDARES_FAKE[1]);
  definirEquipe(dir, true);
  const p = (await chamar('POST', '/api/agentes/:id/comando', { params: { id: 'enki' }, body: { texto: 'pausa o andar' } })).card;
  assert.equal(p.tipo, 'registrado');
  assert.equal(lerEquipe(dir).ativa, false);
  assert.match(p.linhas.join(' '), /em espera/);
  await chamar('POST', '/api/agentes/:id/comando', { params: { id: 'nabu' }, body: { texto: 'retomar a equipe' } });
  assert.equal(lerEquipe(dir).ativa, true);
  const sem = (await chamar('POST', '/api/agentes/:id/comando', { params: { id: 'hefesto' }, body: { texto: 'pausa o andar' } })).card;
  assert.equal(sem.tipo, 'erro');
  assert.match(sem.titulo, /sem botão de equipe/);
  assert.match(sem.linhas.join(' '), /só Fábrica de Canais e o Paraíso têm hoje/, 'a lista de quem tem botão vem dos andares (runtime.equipe_controle), não de um texto fixo');
  const obra = (await chamar('POST', '/api/agentes/:id/comando', { params: { id: 'lojista' }, body: { texto: 'o que você faz?' } })).card;
  assert.equal(obra.tipo, 'erro');
  assert.match(obra.titulo, /em construção/);
});

test('comando mal entendido: o agente devolve 3 opções; escolher uma executa; digitar interpreta de novo', async () => {
  const dir = dirDaCaixa(ANDARES_FAKE[1]);
  definirEquipe(dir, true);
  const c = (await chamar('POST', '/api/agentes/:id/comando', { params: { id: 'nabu' }, body: { texto: 'blá blá bla' } })).card;
  assert.equal(c.tipo, 'pergunta');
  assert.equal(c.pergunta.opcoes.length, 3);
  assert.deepEqual(validarPergunta(c.pergunta), []);
  const aberta = (await chamar('GET', '/api/caixa')).abertas.find((p) => p.id === c.pergunta.id);
  assert.equal(aberta.agente.id, 'nabu', 'a pergunta aparece na caixa com quem perguntou');
  assert.equal(aberta.andar.id, 'canais');
  // escolher a caixinha "Pausar o andar" (se não estiver entre as 3 do sorteio, a 1ª serve): vira a ação de verdade
  const escolhida = aberta.opcoes.find((o) => o.valor === 'pausar') ?? aberta.opcoes[0];
  const r = (await chamar('POST', '/api/caixa/responder', { body: { andar: 'canais', id: aberta.id, opcao: escolhida.id } })).card;
  assert.ok(['resposta', 'registrado'].includes(r.tipo));
  assert.equal((await chamar('GET', '/api/caixa')).abertas.some((p) => p.id === aberta.id), false);
  await assert.rejects(() => chamar('POST', '/api/caixa/responder', { body: { andar: 'canais', id: aberta.id, opcao: escolhida.id } }), (e) => e.status === 409);
  // digitar: nenhuma das 3 serviu → o texto é interpretado de novo
  const d = (await chamar('POST', '/api/agentes/:id/comando', { params: { id: 'nabu' }, body: { texto: 'hmm' } })).card;
  assert.equal(d.tipo, 'pergunta');
  const dig = (await chamar('POST', '/api/caixa/responder', { body: { andar: 'canais', id: d.pergunta.id, texto: 'desliga tudo' } })).card;
  assert.equal(dig.tipo, 'registrado');
  assert.equal(lerEquipe(dir).ativa, false, '"desliga tudo" digitado pausou a equipe do andar');
});

test('pergunta que o próprio agente faz: a resposta fica registrada para ele ler, uma vez só', async () => {
  const dir = dirDaCaixa(ANDARES_FAKE[1]);
  const p = registrarPergunta(dir, tres({ origem: 'tema' }));
  const j = await chamar('GET', '/api/caixa');
  assert.ok(j.abertas.some((x) => x.id === p.id && x.agente.nome === 'Nabu'));
  const r = (await chamar('POST', '/api/caixa/responder', { body: { andar: 'canais', id: p.id, opcao: 'edda' } })).card;
  assert.equal(r.tipo, 'registrado');
  assert.equal(respostaDe(dir, p.id).opcao, 'edda');
  assert.ok(eventos.some((e) => e.tipo === 'resposta' && /Edda/.test(e.msg)));
  await assert.rejects(() => chamar('POST', '/api/caixa/responder', { body: { andar: 'canais', id: p.id, texto: 'outra' } }), (e) => e.status === 409);
  await assert.rejects(() => chamar('POST', '/api/caixa/responder', { body: { andar: 'andar-que-nao-existe', id: p.id, opcao: 'edda' } }), (e) => e.status === 404);
});

test('erros claros: agente desconhecido (404) e comando vazio (400)', async () => {
  await assert.rejects(() => chamar('POST', '/api/agentes/:id/comando', { params: { id: 'fantasma' }, body: { texto: 'oi' } }), (e) => e.status === 404);
  await assert.rejects(() => chamar('POST', '/api/agentes/:id/comando', { params: { id: 'nabu' }, body: { texto: '   ' } }), (e) => e.status === 400);
});

test('Paraíso com pouca certeza: a Alva NÃO responde parágrafo, pergunta com 3 caixinhas; escolher uma executa como se ele tivesse dito', async () => {
  const antes = comandosDoPredio.length;
  const c = (await chamar('POST', '/api/agentes/:id/comando', { params: { id: 'alva' }, body: { texto: 'faça algo incerto por favor' } })).card;
  assert.equal(c.tipo, 'pergunta');
  assert.equal(c.pergunta.opcoes.length, 3);
  assert.deepEqual(c.pergunta.opcoes.map((o) => o.valor), ['int:varrer', 'int:resumo', 'int:retomar']);
  assert.deepEqual(validarPergunta(c.pergunta), []);
  assert.equal(comandosDoPredio.length, antes + 1, 'nada foi executado ainda');
  const resumo = c.pergunta.opcoes.find((o) => o.valor === 'int:resumo');
  const r = (await chamar('POST', '/api/caixa/responder', { body: { andar: 'paraiso', id: c.pergunta.id, opcao: resumo.id } })).card;
  assert.equal(r.tipo, 'resposta');
  assert.deepEqual(comandosDoPredio.at(-1), 'faça algo incerto por favor [resumo]', 'a frase original + a intenção que ele escolheu');
});

test('"O que vamos prospectar hoje?": a caixinha escolhida roda a frase do Painel; "hoje não" deixa a equipe em espera; digitar interpreta de novo', async () => {
  const dir = dirDaCaixa(ANDARES_FAKE[0]);
  const pergunta = (chave) => registrarPergunta(dir, { agente: 'alva', texto: 'O que vamos prospectar hoje?', origem: 'prospeccao', contexto: { chave, tipo: 'prospeccao' },
    opcoes: [{ rotulo: 'Mais um lote: Odontologia em Franca', valor: 'cmd:busca mais empresas' }, { rotulo: 'Odontologia em SP inteiro', valor: 'cmd:varre dentista em SP inteiro' }, { rotulo: 'Hoje não varrer', valor: 'cmd:nada' }] });
  const a = pergunta('prospeccao:t1');
  const aberta = (await chamar('GET', '/api/caixa')).abertas.find((p) => p.id === a.id);
  assert.equal(aberta.agente.nome, 'Alva');
  const r = (await chamar('POST', '/api/caixa/responder', { body: { andar: 'paraiso', id: a.id, opcao: aberta.opcoes[1].id } })).card;
  assert.deepEqual(comandosDoPredio.at(-1), 'varre dentista em SP inteiro');
  assert.equal(r.titulo, 'Alva · prospecção do dia');
  assert.match(r.linhas[0], /feito: varre dentista em SP inteiro/);
  const b = pergunta('prospeccao:t2');
  const antesDoNada = comandosDoPredio.length;
  const nada = (await chamar('POST', '/api/caixa/responder', { body: { andar: 'paraiso', id: b.id, opcao: b.opcoes[2].id } })).card;
  assert.match(nada.linhas[0], /segue em espera/);
  assert.equal(comandosDoPredio.length, antesDoNada, 'e nenhum comando foi executado');
  const c = pergunta('prospeccao:t3');
  const dig = (await chamar('POST', '/api/caixa/responder', { body: { andar: 'paraiso', id: c.id, texto: 'varre pizzaria em Franca SP' } })).card;
  assert.equal(dig.tipo, 'resposta');
  assert.equal(comandosDoPredio.at(-1), 'varre pizzaria em Franca SP', 'texto digitado é interpretado como qualquer comando');
});
