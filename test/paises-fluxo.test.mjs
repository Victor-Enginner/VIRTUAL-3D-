import test from 'node:test';
import assert from 'node:assert/strict';
import { abrirBanco } from '../src/db.mjs';
import { carregaObservacao, contradicoes, mensagemFallback, observacao, promptMaia, receberMensagem, salvarLead, validarMensagem } from '../src/agentes.mjs';
import { IDIOMAS, idiomaDoPais } from '../src/idiomas.mjs';
import { resolverLocal, mensagemCidade } from '../src/localidades.mjs';
import { separarPais } from '../src/comando.mjs';
import { termosDoNicho } from '../src/nichos.mjs';
import { AJUSTES_PADRAO } from '../src/config.mjs';

const lead = (extra = {}) => ({ id: 'L1', nome: 'Clínica Sol', categoria: 'Dentista', cidade: 'Lisboa', nicho: 'odontologia', situacao_site: 'sem_site', ...extra });
const ajustes = { ...AJUSTES_PADRAO, remetente_nome: 'Victor', remetente_portfolio: '' };

test('Brasil: 1º contato é apresentação sutil (24/10/2026): quem é, achou pelo Google, ideias; sem diagnóstico nem preço', () => {
  const t = mensagemFallback(lead({ pais: 'BR', cidade: 'Franca' }), ajustes, 'ser_encontrado');
  assert.match(t, /^(Oi|Olá), tudo (bem|certo)\?\nMe chamo Victor, trabalho com design digital, tecnologia e inovação\./);
  assert.match(t, /pesquisa no Google/);
  assert.match(t, /Clínica Sol/);
  assert.match(t, /Se não quiser receber mensagens, é só responder SAIR\./);
  assert.doesNotMatch(t, /não encontra|porcentagem|mensalidade|[—–]/);
  assert.equal(mensagemFallback(lead({ cidade: 'Franca' }), ajustes, 'ser_encontrado'), t); // sem `pais` = Brasil
});

test('Portugal: português de Portugal, "website", tratamento por "lhe" e saída com "basta responder SAIR"', () => {
  const t = mensagemFallback(lead({ pais: 'PT' }), ajustes, 'ser_encontrado');
  assert.match(t, /Chamo-me Victor|O meu nome é Victor|Sou o Victor/);
  assert.match(t, /website da Clínica Sol/);
  assert.match(t, /Se não pretender receber mensagens, basta responder SAIR\./);
  assert.doesNotMatch(t, /\bsite da\b/);
  assert.doesNotMatch(t, /Posso te mostrar|te mandar/); // "te" é do Brasil
});

test('Paraguai: espanhol com "usted", observação e linha de saída em espanhol', () => {
  const t = mensagemFallback(lead({ pais: 'PY', cidade: 'Asunción' }), ajustes, 'ser_encontrado');
  assert.match(t, /Soy Victor|Mi nombre es Victor/);
  assert.match(t, /en Asunción/);
  assert.match(t, /sitio web de Clínica Sol/);
  assert.match(t, /Si no desea recibir mensajes, solo responda SALIR\./);
  assert.match(t, /creo sitios web y landing pages modernas/);
  assert.doesNotMatch(t, /\bvocê\b|\bnão\b/);
});

test('cada ângulo tem observação nos três idiomas e o texto pronto passa na própria conferência', () => {
  for (const pais of ['BR', 'PT', 'PY']) {
    for (const ang of ['ser_encontrado', 'modernizar', 'independencia', 'reputacao', 'recuperar']) {
      const l = lead({ pais, rating: 4.6, avaliacoes: 80, auditoria: JSON.stringify({ sinais: ['sem_https'] }), situacao_site: 'so_rede_social' });
      assert.ok(observacao(l, ang).includes('Clínica Sol'), `${pais}/${ang}`);
      const t = mensagemFallback(l, ajustes, ang);
      assert.deepEqual(contradicoes(t, l, ajustes), [], `${pais}/${ang}: ${t}`);
      // o Brasil não leva a observação no 1º contato (só a apresentação); PT e PY seguem levando
      if (pais !== 'BR') assert.ok(carregaObservacao(t, ang, idiomaDoPais(pais)), `${pais}/${ang} carrega a observação`);
    }
  }
});

test('o SAIR/SALIR é acrescentado na língua certa e o pedido de parar é entendido em cada idioma', () => {
  assert.match(validarMensagem('Olá', ajustes, IDIOMAS['pt-PT']).texto, /basta responder SAIR/);
  assert.match(validarMensagem('Hola', ajustes, IDIOMAS['es-PY']).texto, /responda SALIR/);
  assert.equal(validarMensagem('Hola\n\nSi no desea recibir mensajes, solo responda SALIR.', ajustes, IDIOMAS['es-PY']).texto.match(/SALIR/g).length, 1);
  assert.ok(IDIOMAS['es-PY'].sair.pedido.test('por favor no me escriban más'));
  assert.ok(IDIOMAS['es-PY'].sair.pedido.test('SALIR'));
  assert.ok(!IDIOMAS['es-PY'].sair.pedido.test('¿cuánto cuesta?'));
  assert.ok(IDIOMAS['pt-PT'].sair.pedido.test('não pretendo, obrigado'));
  assert.ok(IDIOMAS['pt-BR'].sair.pedido.test('SAIR'));
  assert.match(validarMensagem('Ya hice su sitio web', ajustes, IDIOMAS['es-PY']).problemas.join(), /promete algo/);
});

test('o prompt da Maia vem no idioma do país', () => {
  assert.match(promptMaia(lead({ pais: 'PY' }), ajustes, 'ser_encontrado').sistema, /español de Paraguay.*usted/s);
  assert.match(promptMaia(lead({ pais: 'PT' }), ajustes, 'ser_encontrado').sistema, /português de Portugal/);
  assert.match(promptMaia(lead(), ajustes, 'ser_encontrado').sistema, /português do Brasil/);
});

test('a oferta de cada idioma pode ser trocada em ajustes.ofertas', () => {
  const t = mensagemFallback(lead({ pais: 'PY' }), { ...ajustes, ofertas: { 'es-PY': 'hago páginas web para comercios' } }, 'ser_encontrado');
  assert.match(t, /hago páginas web para comercios/);
});

test('o telefone do lead é normalizado pelas regras do país da busca', () => {
  const db = abrirBanco(':memory:');
  db.prepare("INSERT INTO varreduras (cidade, uf, nicho, fonte, limite, criado_em, pais) VALUES ('Lisboa', 'LIS', 'odontologia', 'maps', 50, 't', 'PT'), ('Asunción', 'ASU', 'odontologia', 'maps', 50, 't', 'PY'), ('Franca', 'SP', 'odontologia', 'maps', 50, 't', 'BR')").run();
  const v = (id, pais, cidade, uf) => ({ id, pais, cidade, uf, nicho: 'odontologia', fonte: 'maps' });
  salvarLead(db, { nome: 'Clínica PT', telefone: '+351 912 345 678' }, v(1, 'PT', 'Lisboa', 'LIS'));
  salvarLead(db, { nome: 'Clínica PY', telefone: '0981 123 456' }, v(2, 'PY', 'Asunción', 'ASU'));
  salvarLead(db, { nome: 'Clínica BR', telefone: '(16) 99385-0531' }, v(3, 'BR', 'Franca', 'SP'));
  salvarLead(db, { nome: 'Clínica PT com número do Brasil', telefone: '(16) 99385-0531' }, v(1, 'PT', 'Lisboa', 'LIS'));
  const por = Object.fromEntries(db.prepare('SELECT nome, telefone, pais FROM leads').all().map((r) => [r.nome, r]));
  assert.deepEqual([por['Clínica PT'].telefone, por['Clínica PT'].pais], ['351912345678', 'PT']);
  assert.deepEqual([por['Clínica PY'].telefone, por['Clínica PY'].pais], ['595981123456', 'PY']);
  assert.deepEqual([por['Clínica BR'].telefone, por['Clínica BR'].pais], ['5516993850531', 'BR']);
  assert.equal(por['Clínica PT com número do Brasil'].telefone, null);
});

test('resposta de um lead no Paraguai que pede "no me escriban" vira não contatar', () => {
  const db = abrirBanco(':memory:');
  db.prepare("INSERT INTO leads (id, nome, fonte, etapa, telefone, pais, criado_em, atualizado_em) VALUES ('P1', 'Dentista PY', 'maps', 'enviado', '595981123456', 'PY', 't', 't')").run();
  receberMensagem(db, { telefone: '595981123456', texto: 'Por favor no me escriban más', deMim: false, waId: 'W1' });
  assert.equal(db.prepare("SELECT etapa FROM leads WHERE id = 'P1'").get().etapa, 'nao_contatar');
});

test('cidade sem país: acha o país sozinha e pede o país quando existe em dois', () => {
  const lisboa = resolverLocal('Lisboa');
  assert.deepEqual([lisboa.cidade, lisboa.uf, lisboa.pais], ['Lisboa', 'LIS', 'PT']);
  assert.equal(resolverLocal('Ciudad del Este').pais, 'PY');
  assert.equal(resolverLocal('Ribeirão Preot').pais, 'BR');
  const porto = resolverLocal('Porto');
  assert.equal(porto.ok, false);
  assert.equal(porto.motivo, 'pais_ambiguo');
  assert.match(mensagemCidade('Porto', null, porto), /mais de um país.*Portugal/);
  assert.equal(resolverLocal('Porto', { pais: 'PT' }).uf, 'POR');
  assert.equal(resolverLocal('Funchal', { uf: 'MAD' }).pais, 'PT');
});

test('comando: o país dito junto da cidade vira país', () => {
  assert.deepEqual(separarPais('Lisboa Portugal'), { cidade: 'Lisboa', pais: 'PT' });
  assert.deepEqual(separarPais('Ciudad Del Este No Paraguai'), { cidade: 'Ciudad Del Este', pais: 'PY' });
  assert.deepEqual(separarPais('Franca'), { cidade: 'Franca', pais: null });
});

test('termos de busca no idioma do país, com volta para os do Brasil quando não há tradução', () => {
  assert.deepEqual(termosDoNicho('academia', 'pt-BR').slice(0, 1), ['academia']);
  assert.equal(termosDoNicho('academia', 'pt-PT')[0], 'ginásio');
  assert.equal(termosDoNicho('academia', 'es-PY')[0], 'gimnasio');
  assert.equal(termosDoNicho('barbearia', 'pt-PT')[0], 'barbearia'); // sem tradução própria: usa o do Brasil
});

test('a Maia (redigir de verdade) escreve no idioma do país do lead: Portugal e Paraguai não saem em português do Brasil', async (t) => {
  const { redigir } = await import('../src/agentes.mjs');
  // testa o TEXTO FIXO de cada idioma, sem depender do Ollama (CLAUDE.md): desde 14/10 a Maia usa o 4b de verdade
  const { CONFIG } = await import('../src/config.mjs');
  const antes = CONFIG.modelos.escrita.modelo;
  CONFIG.modelos.escrita.modelo = null;
  t.after(() => { CONFIG.modelos.escrita.modelo = antes; });
  const db = abrirBanco(':memory:');
  const ins = db.prepare("INSERT INTO leads (id, nome, categoria, nicho, cidade, uf, pais, telefone, telefone_tipo, situacao_site, etapa, decisao, fonte, criado_em, atualizado_em) VALUES (?, ?, ?, 'salao_unhas', ?, ?, ?, ?, 'celular', 'so_rede_social', 'qualificado', ?, 'maps', 't', 't')");
  const decisao = JSON.stringify({ answers: { abordagem: { choice: 'independencia' } } });
  ins.run('pt1', 'Glitter Nails', 'Salão de unhas', 'Lisboa', 'LIS', 'PT', '351920428898', decisao);
  ins.run('py1', 'Uñas Bella', 'Salón de uñas', 'Asunción', 'ASU', 'PY', '595981123456', decisao);
  ins.run('br1', 'Studio Nails', 'Salão de unhas', 'Franca', 'SP', 'BR', '5516993850531', decisao);
  const ctx = { tarefa() {}, usar() {} };
  for (const ref of ['pt1', 'py1', 'br1']) await redigir(db, { ref }, ctx);
  const msg = Object.fromEntries(db.prepare('SELECT id, mensagem FROM leads').all().map((r) => [r.id, r.mensagem]));
  assert.match(msg.pt1, /Se não pretender receber mensagens, basta responder SAIR\./);
  assert.match(msg.pt1, /crio websites e landing pages modernos/);
  assert.doesNotMatch(msg.pt1, /Posso te|te mostrar|Meu nome é|Se não quiser/);
  assert.match(msg.py1, /responda SALIR\./);
  assert.match(msg.py1, /Si no desea|creo sitios web/);
  assert.doesNotMatch(msg.py1, /\bnão\b|\bvocê\b/);
  assert.match(msg.br1, /Se não quiser receber mensagens, é só responder SAIR\./); // Brasil não mudou
});

test('a fronteira de memória da Maia deixa passar o país (é ele que decide o idioma)', async () => {
  const { visao } = await import('../src/tocomas/grafo.mjs');
  assert.equal(visao({ id: 'x', nome: 'N', pais: 'PT', html: '<b>' }, 'escrita').pais, 'PT');
  assert.equal(visao({ id: 'x', nome: 'N', pais: 'PT', html: '<b>' }, 'escrita').html, undefined);
});

test('nome curto: a propaganda do Maps sai da mensagem, e a conferência continua aceitando o texto', async () => {
  const { nomeCurto } = await import('../src/agentes.mjs');
  assert.equal(nomeCurto('Joana Nail Designer | Unhas de Gel, Acrílico e Verniz Gel Lisboa Centro'), 'Joana Nail Designer');
  assert.equal(nomeCurto('Hit Nails Beauty Salon | Unhas De Gel e Acrílico Lisboa'), 'Hit Nails Beauty Salon');
  assert.equal(nomeCurto('Studio Bueno Lisboa - Especialista em Naturalidade'), 'Studio Bueno Lisboa');
  assert.equal(nomeCurto('Nails Booster Studio - Nails salon Lisbon'), 'Nails Booster Studio');
  assert.equal(nomeCurto('Barbearia do Zé'), 'Barbearia do Zé');
  assert.equal(nomeCurto('A - B'), 'A - B'); // pedaço curto demais: mantém o nome inteiro
  const l = lead({ pais: 'PT', nome: 'Joana Nail Designer | Unhas de Gel, Acrílico e Verniz Gel Lisboa Centro', situacao_site: 'so_rede_social' });
  const t = mensagemFallback(l, ajustes, 'independencia');
  assert.match(t, /a Joana Nail Designer depende hoje de/);
  assert.doesNotMatch(t, /Unhas de Gel/);
  assert.deepEqual(contradicoes(t, l, ajustes), []);
});
