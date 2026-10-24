import { fileURLToPath } from 'node:url';
import { registrarEdicao } from './tocomas/edicoes.mjs';
import { cadeia, TIPOS_DA_CADEIA } from './tocomas/causa.mjs';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import crypto from 'node:crypto';
import { CONFIG, ROOT } from './config.mjs';
import { abrirBanco, agora, enfileirar, json, lerAjustes, lerFlag, parse, salvarAjustes, salvarFlag } from './db.mjs';
import { decide, estatisticasDecide } from './decide/index.mjs';
import { resumoRejeicoes } from './rejeicoes.mjs';
import { canal, lerEvento } from './envio/canal.mjs';
import { lerDemonstracao } from './demonstracao.mjs';
import { avancarEstado, conversaDoLead, registrarMensagem, envioPausadoPelaConexao, registrarConexao, resumoDeEntrega } from './conversa.mjs';
import { calcularCapacidade, fraseDaCapacidade } from './capacidade.mjs';
import { abrirLote, cobertura, META_MAXIMA, META_PADRAO, podeAbrirLote } from './lotes.mjs';
import { cidadesDe, ESTADOS, estadosDe, mensagemCidade, PAISES_COM_LOCALIDADES, resolverLocal, resolverUF } from './localidades.mjs';
import { codigoDoPais, PAISES } from './paises.mjs';
import { backupDiario } from './backup.mjs';
import { contarQuentes, LIMITE_QUENTE, proximoCartao, trocarCidade } from './comandos-acao.mjs';
import { versaoDoBanco } from './migracoes.mjs';
import { ficha } from './origem.mjs';
import { carregarAgentes } from './especificacao.mjs';
import { executar as executarTerminalEtbaal } from './etbaal/terminal.mjs';
import { noticias as noticiasEtbaal } from './etbaal/noticias.mjs';
import { especificacaoEtbaal, resumo as resumoEtbaal, rodarLote as rodarLoteEtbaal } from './etbaal/index.mjs';
import { criarCampanha, escolherCidades, registrarPasso, resumoCampanha, ultimoPasso } from './territorio.mjs';
import { ativarSessao, novaSessaoDeRastreio, idSessaoAtiva, listarSessoes, sessaoAtiva } from './sessoes.mjs';
import { barramento, registrar } from './eventos.mjs';
import { NICHOS, FONTES, GRUPOS, TERMOS_MAPS_POR_VARREDURA, catalogo, nichosDoGrupo } from './nichos.mjs';
import { SITUACOES, formatarTelefone } from './regras.mjs';
import { AGENTES, ROTULO_ABORDAGEM, reavaliarBloqueados, aprovarEnvio, briefing, criarOrquestrador, receberMensagem, situacaoDoEnvio, marcarRespondeu, fecharNegocio, marcarPerdido, redigir } from './agentes.mjs';
import { interpretar, extrairLiterais, alternativasDe, LIMIAR_COMANDO, SUGESTAO } from './comando.mjs';
import { aquecerEscrita, saudeOllama } from './llm.mjs';
import { definirSessao, enviarTexto, garantirSessao, garantirWebhook, iniciarSessao, lerMensagemRecebida, qrSessao, saudeOpenwa, sessaoId, temChave } from './envio/openwa.mjs';
import { aprender, resumoAprendizado } from './aprendizado.mjs';
import { LIMITE_ANEXO, registrarRotasConfigurador } from './rotas-configurador.mjs';
import { relatorio as relatorioCalibracao } from './tocomas/calibracao.mjs';
import { LIMITES as LIMITES_ZONA, resumoZonas } from './tocomas/zonas.mjs';
import { lerCrenca, liberar, presos } from './tocomas/crenca.mjs';
import { semearDemo, criarSimulador, BLOQUEADAS_NA_DEMO } from './demo.mjs';
import { ARESTAS, NOS, REQUISITOS } from './tocomas/grafo.mjs';
import { prontidao } from './tocomas/zonas.mjs';
import { MOTIVOS, listar as listarHabilidades, mudarEstado, propor, retrato } from './tocomas/habilidades.mjs';
import { permitido, mascarar } from './espectador.mjs';
import { ANDARES_DIR, carregarAndares, estadosVivos, montarTorre, resumoDoAndar } from './torre.mjs';
import { MEMORIA_MS, eventosDoParaiso, eventosDoRuntime, montarCerebro } from './cerebro.mjs';
import { lerDecisoes, registrarDecisaoHumana } from './runtime-andar.mjs';
import { classificarERegistrar, decidirFollowup, listarFollowups, proporFollowups } from './funil.mjs';
import { carregarAgentesMd } from './agente-md.mjs';
import { muralDoAndar } from './mural.mjs';
import { controlavel, definirEquipe, lerEquipe } from './equipe-andar.mjs';
import { registrarRotasCaixa } from './rotas-caixa.mjs';
import { perguntarDoDia } from './pergunta-do-dia.mjs';
import { criarVigiaDeLacos } from './aviso-laco.mjs';
import { NIVEIS as NIVEIS_DO_CONTRATO, conformidadeDoPredio } from './contrato-andar.mjs';
import { lerFerramentas, sondar } from './ferramentas-andar.mjs';
import { COOKIE_ESPECTADOR, LIVRES, cookieSair, cookieSessao, criarLimitador, criarSessao, ehLocal, iguais, ipDe, lerCookie, sessaoValida } from './acesso.mjs';

// Caixa-preta: se o servidor cair, o motivo fica em data/servidor.log (em 14/10/2026 ele caiu e a janela fechou
// levando o erro junto). Erro solto de promessa é registrado e o servidor SEGUE; exceção não tratada registra e
// sai com código 1 — o supervisor (scripts/religar.mjs) religa sozinho.
const LOG_QUEDAS = path.join(CONFIG.dataDir, 'servidor.log');
function registrarQueda(tipo, erro) {
  try { fs.mkdirSync(CONFIG.dataDir, { recursive: true }); fs.appendFileSync(LOG_QUEDAS, `${new Date().toISOString()} ${tipo}: ${erro?.stack || erro}\n`); } catch { /* sem disco: só o console */ }
  console.error(`[${tipo}]`, erro);
}
process.on('unhandledRejection', (e) => registrarQueda('promessa rejeitada sem tratamento', e));
process.on('uncaughtException', (e) => { registrarQueda('exceção não tratada (servidor vai reiniciar)', e); process.exit(1); });

// demonstração: banco em memória com empresas fictícias e simulador no lugar dos agentes reais
const db = abrirBanco(CONFIG.demo ? ':memory:' : CONFIG.dataDir);
if (CONFIG.demo) semearDemo(db);
const orq = CONFIG.demo ? criarSimulador(db) : criarOrquestrador(db);
setInterval(() => { try { proporFollowups(db); } catch { /* o próximo ciclo tenta de novo */ } }, 3600_000).unref();
if (!sessaoId()) definirSessao(lerFlag(db, 'openwa_sessao', null)); // sessão conectada pelo Painel
const PUBLIC = path.join(ROOT, 'public');

class HttpError extends Error { constructor(status, msg) { super(msg); this.status = status; } }
const SEM_RESPOSTA = Symbol('a rota já escreveu a resposta (arquivo em stream)');

function lerCorpo(req, limite = 512_000) {
  return new Promise((resolve, reject) => {
    let tam = 0; const partes = [];
    req.on('data', (c) => { tam += c.length; if (tam > limite) { reject(new HttpError(413, 'corpo grande demais')); req.destroy(); } else partes.push(c); });
    req.on('end', () => { try { resolve(partes.length ? JSON.parse(Buffer.concat(partes).toString('utf8')) : {}); } catch { reject(new HttpError(400, 'JSON inválido')); } });
    req.on('error', reject);
  });
}

const leadPublico = (l) => l && ({
  ...l,
  telefone_fmt: formatarTelefone(l.telefone),
  situacao_rotulo: SITUACOES[l.situacao_site] || null,
  auditoria: parse(l.auditoria),
  decisao: parse(l.decisao),
  wa_link: l.telefone ? `https://wa.me/${l.telefone}${l.mensagem ? `?text=${encodeURIComponent(l.mensagem)}` : ''}` : null,
});

const texto = (v, max = 100) => String(v ?? '').trim().slice(0, max);

const rotas = [];
const rota = (metodo, padrao, fn) => rotas.push({ metodo, re: new RegExp(`^${padrao.replace(/:(\w+)/g, '(?<$1>[^/]+)')}$`), fn });

// Murais da parede de um andar: calendário real, tarefas da semana e memória (fichas da Íris, só agregados).
// FABRICA_DIR aponta para andar-fabrica/data (repositório privado ao lado); sem ele o mural mostra memória vazia.
const FABRICA_DIR = process.env.FABRICA_DIR || fileURLToPath(new URL('../../andar-fabrica/data', import.meta.url));
const RAIZ_PROJETO = fileURLToPath(new URL('..', import.meta.url));
// pasta onde o runtime de um andar grava (andar.json → runtime.estado); FABRICA_DIR troca a do andar 10
const dirDoAndar = (a) => (a?.runtime ? (a.id === 'fabrica' && process.env.FABRICA_DIR ? FABRICA_DIR : path.resolve(RAIZ_PROJETO, a.runtime.estado)) : null);
const vivosDosAndares = () => estadosVivos(carregarAndares(), RAIZ_PROJETO, process.env.FABRICA_DIR ? { fabrica: FABRICA_DIR } : {});
const resumoDosAndares = () => { const v = vivosDosAndares(); return carregarAndares().filter((a) => a.runtime).map((a) => resumoDoAndar(`${a.nome} (${a.rotulo})`, v[a.id])).join(' '); };
rota('GET', '/api/andar/:id/mural', ({ params }) => {
  const m = muralDoAndar(params.id, { andaresDir: fileURLToPath(new URL('../andares', import.meta.url)),
    fichasDir: FABRICA_DIR });
  if (!m) throw new HttpError(404, 'andar não encontrado');
  return m;
});

// A Torre: o prédio inteiro em resumo (só o Paraíso roda hoje; os outros andares vêm do registro em andares/).
const torreAtual = () => {
  const b = briefing(db);
  const vivo = { paraiso: {
    pausado: orq.pausado,
    agentes: Object.fromEntries(Object.entries(AGENTES).map(([k, a]) => [k, { ...a, ...orq.estado()[k] }])),
    resumo: { leads: b.leads, leads_total: db.prepare('SELECT COUNT(*) n FROM leads').get().n, para_aprovar: b.para_aprovar, enviados_hoje: b.enviados_hoje, limite: b.limite, responderam: b.responderam },
  } };
  Object.assign(vivo, vivosDosAndares()); // andares com runtime próprio (andar.json → runtime.estado)
  return {
    gerente_empresa: { id: 'alva', ...AGENTES.alva, cargo: 'Gerente da empresa', ve: 'o prédio inteiro, só em resumo' },
    andares: montarTorre(carregarAndares(), vivo),
  };
};
rota('GET', '/api/torre', () => torreAtual());
// o que cada andar já tem para ser conversado e administrado pela caixa (src/contrato-andar.mjs): nível medido no disco, com o que falta para o próximo
rota('GET', '/api/contrato-andares', () => ({ niveis: NIVEIS_DO_CONTRATO, andares: conformidadeDoPredio({ raiz: RAIZ_PROJETO, andares: carregarAndares(), launcher: path.resolve(RAIZ_PROJETO, '..', '..', 'tools', 'atalhos', 'iniciar-alethe.bat') }) }));

rota('GET', '/api/estado', async () => {
  const [ollama, openwa] = await Promise.all([saudeOllama(), saudeOpenwa()]);
  const funil = Object.fromEntries(db.prepare('SELECT etapa, COUNT(*) n FROM leads WHERE sessao_id IS ? GROUP BY etapa').all(idSessaoAtiva(db)).map((r) => [r.etapa, r.n]));
  const situacoes = Object.fromEntries(db.prepare('SELECT situacao_site s, COUNT(*) n FROM leads WHERE situacao_site IS NOT NULL AND sessao_id IS ? GROUP BY s').all(idSessaoAtiva(db)).map((r) => [r.s, r.n]));
  return {
    agentes: Object.fromEntries(Object.entries(AGENTES).map(([k, a]) => [k, { ...a, ...orq.estado()[k] }])),
    pausado: orq.pausado,
    demo: CONFIG.demo,
    saude: { ollama, openwa, motor: { backend: CONFIG.decideBackend, modelo_decisao: CONFIG.decideModel, modelo_escrita: CONFIG.writeModel, modelo_comando: CONFIG.modelos.comando.modelo } },
    sessao: sessaoAtiva(db), funil, situacoes,
    // de onde vem cada número da tela (src/origem.mjs); test/origem.test.mjs exige ficha para todo bloco numérico
    origem: {
      funil: ficha(db, { tabela: 'leads', filtro: 'agrupado por etapa', sql: 'SELECT etapa, COUNT(*) n FROM leads WHERE sessao_id IS ? GROUP BY etapa' }),
      situacoes: ficha(db, { tabela: 'leads', filtro: 'situação do site já auditada', sql: 'SELECT situacao_site, COUNT(*) FROM leads WHERE situacao_site IS NOT NULL AND sessao_id IS ? GROUP BY 1' }),
      envio: ficha(db, { tabela: 'envios + leads', filtro: "status 'aprovado' (na fila) e enviados hoje", sql: "SELECT COUNT(*) FROM envios e JOIN leads l ON l.id = e.lead_id WHERE e.status = 'aprovado' AND l.sessao_id IS ?" }),
      briefing: ficha(db, { tabela: 'leads + negocios', filtro: 'resumo da Alva', sql: 'SELECT COUNT(*) FROM leads WHERE sessao_id IS ? (por etapa); SUM(valor) FROM negocios' }),
    }, envio: situacaoDoEnvio(db), briefing: briefing(db), agentes_custom: configurador.ativos(),
    nichos: Object.fromEntries(Object.entries(NICHOS).map(([k, n]) => [k, n.rotulo])), fontes: FONTES, situacoes_rotulos: SITUACOES, abordagens: ROTULO_ABORDAGEM,
    ajustes: lerAjustes(db),
    tocomas: { controlador: orq.controlador.ultimas(), fidelidade: lerFlag(db, 'fidelidade', { total: 0, preservados: 0, ultimos_desvios: [] }), presos: presos(db).slice(0, 20), zonas: { limites: LIMITES_ZONA, nichos: resumoZonas(db) } },
  };
});

// leve e sem rede: serve para o atalho, o monitor e o teste saberem se o processo e o banco estão de pé
rota('GET', '/api/saude', () => {
  const ultimo = fs.existsSync(path.join(CONFIG.dataDir, 'backups')) ? fs.readdirSync(path.join(CONFIG.dataDir, 'backups')).filter((f) => f.startsWith('diario-')).sort().at(-1) || null : null;
  return { ok: true, banco: versaoDoBanco(db), leads: db.prepare('SELECT COUNT(*) n FROM leads').get().n, pausado: orq.pausado, demo: CONFIG.demo, ultimo_backup: ultimo, uptime_s: Math.round(process.uptime()), pid: process.pid };
});

rota('GET', '/api/leads', ({ url }) => {
  const etapa = url.searchParams.get('etapa');
  const q = texto(url.searchParams.get('q'));
  const where = [], args = [];
  // padrão: só a sessão ativa; ?sessao=todas mostra o histórico inteiro
  const sessao = url.searchParams.get('sessao');
  if (sessao !== 'todas') { where.push('sessao_id IS ?'); args.push(sessao ? Number(sessao) : idSessaoAtiva(db)); }
  if (etapa) { where.push('etapa = ?'); args.push(etapa); }
  if (q) { where.push('(nome LIKE ? OR cidade LIKE ? OR categoria LIKE ?)'); args.push(`%${q}%`, `%${q}%`, `%${q}%`); }
  if (url.searchParams.get('fraco') === '1') where.push("situacao_site IS NOT NULL AND situacao_site != 'site_proprio'");
  const sql = `SELECT * FROM leads ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY score IS NULL, score DESC, atualizado_em DESC LIMIT 300`;
  return { leads: db.prepare(sql).all(...args).map(leadPublico) };
});

rota('GET', '/api/leads/:id', ({ params }) => {
  const l = db.prepare('SELECT * FROM leads WHERE id = ?').get(params.id);
  if (!l) throw new HttpError(404, 'lead não encontrado');
  const eventos = db.prepare('SELECT * FROM eventos WHERE lead_id = ? ORDER BY id DESC LIMIT 50').all(l.id);
  const envios = db.prepare('SELECT * FROM envios WHERE lead_id = ? ORDER BY id DESC').all(l.id);
  const doCaminho = db.prepare(`SELECT * FROM eventos WHERE lead_id = ? AND tipo IN (${TIPOS_DA_CADEIA.map(() => '?').join(',')}) ORDER BY id`).all(l.id, ...TIPOS_DA_CADEIA);
  return { lead: leadPublico(l), demonstracao: lerDemonstracao(db, l.id), eventos, envios, conversa: conversaDoLead(db, l.id), crenca: lerCrenca(db, l.id, l.etapa), causa: cadeia(doCaminho) };
});

rota('POST', '/api/leads/:id/mensagem', async ({ params, body }) => {
  const t = texto(body.texto, 1000);
  if (!t) throw new HttpError(400, 'mensagem vazia');
  const antes = db.prepare('SELECT * FROM leads WHERE id = ?').get(params.id);
  if (antes) registrarEdicao(db, antes, t); // guarda o original da Maia antes de sobrescrever
  const r = db.prepare("UPDATE leads SET mensagem = ?, mensagem_origem = 'operador', atualizado_em = ? WHERE id = ?").run(t, agora(), params.id);
  if (!r.changes) throw new HttpError(404, 'lead não encontrado');
  return { ok: true };
});

// Abrir a janela do agente já carrega o modelo de escrita, para o "Pedir para a Maia escrever" não esperar o HD.
rota('POST', '/api/maia/aquecer', () => { aquecerEscrita().catch(() => {}); return { ok: true }; });

// Você pediu para a Maia escrever (ou reescrever) ESTE lead agora, opcionalmente com outro ângulo dentre os que a Nova permitiu.
// Roda na hora, fora da fila: o controlador de estoque só segura o trabalho automático, não um pedido seu para um lead.
rota('POST', '/api/leads/:id/refinar', async ({ params, body }) => {
  const l = db.prepare('SELECT * FROM leads WHERE id = ?').get(params.id);
  if (!l) throw new HttpError(404, 'lead não encontrado');
  if (!['qualificado', 'mensagem'].includes(l.etapa)) throw new HttpError(409, 'só dá para refinar antes de aprovar o envio');
  const dec = parse(l.decisao) || {};
  if (body.angulo) {
    if (!(dec.angulos_permitidos || []).includes(body.angulo)) throw new HttpError(400, 'esse ângulo não vale para este lead');
    dec.answers = { ...(dec.answers || {}), abordagem: { ...(dec.answers?.abordagem || {}), choice: body.angulo, origem: 'operador' } };
  }
  db.prepare("UPDATE leads SET decisao = ?, etapa = 'qualificado', atualizado_em = ? WHERE id = ?").run(json(dec), agora(), l.id);
  await redigir(db, { ref: l.id }, { tarefa() {}, usar() {} });
  return { ok: true, ...db.prepare('SELECT etapa, mensagem, mensagem_origem FROM leads WHERE id = ?').get(l.id) };
});

rota('POST', '/api/leads/:id/aprovar', ({ params, body }) => {
  try { aprovarEnvio(db, params.id, body.texto ? texto(body.texto, 1000) : null); } catch (e) { throw new HttpError(409, e.message); }
  return { ok: true };
});

rota('POST', '/api/leads/:id/descartar', ({ params, body }) => {
  const l = db.prepare('SELECT * FROM leads WHERE id = ?').get(params.id);
  if (!l) throw new HttpError(404, 'lead não encontrado');
  const motivo = body.motivo == null ? null : String(body.motivo);
  if (motivo && !MOTIVOS[motivo]) throw new HttpError(400, 'motivo desconhecido');
  db.prepare("UPDATE leads SET etapa = 'descartado', atualizado_em = ? WHERE id = ?").run(agora(), l.id);
  db.prepare("UPDATE envios SET status = 'cancelado' WHERE lead_id = ? AND status = 'aprovado'").run(l.id);
  registrar(db, 'leo', 'descartado', `${l.nome}: descartado por você${motivo ? ` (${MOTIVOS[motivo].toLowerCase()})` : ''}`, { lead_id: l.id, dados: motivo ? { motivo, retrato: retrato(l) } : null });
  // meta-skills: seus motivos repetidos viram proposta de regra (só vale depois que você aceitar)
  for (const h of propor(db)) registrar(db, 'alva', 'habilidade_proposta', `Proposta de regra: quando ${h.quando} → ${h.fornecer}. Aceite ou recuse na Base do Mestre.`, { dados: { habilidade: h.id } });
  // descartar um lead que os agentes recomendaram é o sinal mais claro de gosto do operador
  if (l.decisao && ['qualificado', 'mensagem', 'sem_contato'].includes(l.etapa)) {
    const a = aprender(db, 'aprovacao', l, 0);
    registrar(db, 'nova', 'aprendizado', `Aprendi com seu descarte de ${l.nome} (previa ${Math.round(a.p_antes * 100)}% · ${a.n} exemplos)`, { lead_id: l.id });
  }
  return { ok: true };
});

rota('GET', '/api/decide/stats', () => ({ papeis: estatisticasDecide() }));
rota('GET', '/api/rejeicoes', () => resumoRejeicoes(db));
rota('GET', '/api/aprendizado', () => ({ cabecas: resumoAprendizado(db) }));
rota('GET', '/api/calibracao', () => relatorioCalibracao(db));
rota('GET', '/api/habilidades', () => ({ habilidades: listarHabilidades(db), motivos: MOTIVOS }));
rota('POST', '/api/habilidades/:id/:acao', ({ params }) => {
  try {
    const h = mudarEstado(db, params.id, params.acao);
    registrar(db, 'alva', 'habilidade', `Regra ${{ ativa: 'aceita', descartada: 'recusada', revisada: 'desativada' }[h.estado] || h.estado}: quando ${h.quando}`, { dados: { habilidade: h.id } });
    return { habilidade: h };
  } catch (e) { throw new HttpError(409, e.message); }
});

// Follow-up único de 72 h (src/funil.mjs): a proposta nasce sozinha, mas só vale depois que você aprova; o envio é à mão.
rota('GET', '/api/followups', ({ url }) => { proporFollowups(db); return { followups: listarFollowups(db, url.searchParams.get('status')) }; });
rota('POST', '/api/leads/:id/followup/:acao', ({ params, body }) => {
  try { return { followup: decidirFollowup(db, params.id, params.acao, { texto: body?.texto ? texto(body.texto, 1000) : null }) }; } catch (e) { throw new HttpError(409, e.message); }
});

rota('POST', '/api/leads/:id/enviado-manual', ({ params }) => {
  const l = db.prepare('SELECT * FROM leads WHERE id = ?').get(params.id);
  if (!l) throw new HttpError(404, 'lead não encontrado');
  db.prepare("UPDATE envios SET status = 'enviado', enviado_em = ?, resposta = '{\"manual\":true}' WHERE lead_id = ? AND status = 'aprovado'").run(agora(), l.id);
  db.prepare("UPDATE leads SET etapa = 'enviado', atualizado_em = ? WHERE id = ?").run(agora(), l.id);
  registrar(db, 'leo', 'enviado', `${l.nome}: marcado como enviado à mão (wa.me)`, { lead_id: l.id });
  return { ok: true };
});

// ciclo de resultado: o que acontece depois que você manda a mensagem à mão
const comStatus = (fn) => { try { return fn(); } catch (e) { throw new HttpError(e.status || 409, e.message); } };
rota('POST', '/api/leads/:id/respondeu', ({ params, body }) => comStatus(() => { marcarRespondeu(db, params.id, { sair: Boolean(body.sair) }); return { ok: true }; }));
rota('POST', '/api/leads/:id/fechou', ({ params, body }) => comStatus(() => { const r = fecharNegocio(db, params.id, { valor: body.valor, servico: body.servico }); return { ok: true, valor: r.valor }; }));
rota('POST', '/api/leads/:id/perdeu', ({ params, body }) => comStatus(() => { marcarPerdido(db, params.id, { motivo: body.motivo }); return { ok: true }; }));

rota('POST', '/api/leads/:id/reprocessar', ({ params }) => {
  const l = db.prepare('SELECT id FROM leads WHERE id = ?').get(params.id);
  if (!l) throw new HttpError(404, 'lead não encontrado');
  db.prepare("UPDATE leads SET etapa = 'descoberto', atualizado_em = ? WHERE id = ?").run(agora(), l.id);
  liberar(db, l.id); // o operador pediu: sai do estado "preso" e tenta de novo
  enfileirar(db, 'auditar', l.id);
  return { ok: true };
});

function criarVarredura({ cidade, uf, nicho, fonte, limite, pais = null }) {
  // cidade e estado vêm validados pela lista do IBGE: conserta erro de digitação/voz (Preot → Preto) e acha a UF quando só há uma
  const achada = resolverLocal(texto(cidade, 80), { uf: texto(uf, 20) || null, pais: pais ? codigoDoPais(pais) : null });
  if (!achada.ok) throw new HttpError(400, mensagemCidade(texto(cidade, 80), texto(uf, 20) || null, achada));
  const original = texto(cidade, 80);
  cidade = achada.cidade; uf = achada.uf;
  if (!NICHOS[nicho]) throw new HttpError(400, 'nicho desconhecido');
  if (!FONTES[fonte]) throw new HttpError(400, 'fonte desconhecida');
  const meta = Math.min(Math.max(Math.round(Number(limite)) || META_PADRAO, 1), META_MAXIMA); // sem número dito (voz), o lote é o padrão de 50
  let v = db.prepare('SELECT * FROM varreduras WHERE cidade = ? AND uf = ? AND nicho = ? AND fonte = ?').get(cidade, uf, nicho, fonte);
  if (!v) {
    db.prepare('INSERT INTO varreduras (cidade, uf, nicho, fonte, limite, criado_em, pais) VALUES (?, ?, ?, ?, ?, ?, ?)').run(cidade, uf, nicho, fonte, meta, agora(), achada.pais || 'BR');
    v = db.prepare('SELECT * FROM varreduras WHERE cidade = ? AND uf = ? AND nicho = ? AND fonte = ?').get(cidade, uf, nicho, fonte);
  }
  const lote = pedirLote(v, meta, achada.corrigido ? ` (corrigi "${original}")` : '');
  return { ...db.prepare('SELECT * FROM varreduras WHERE id = ?').get(v.id), lote, correcao: achada.corrigido ? { de: original, para: cidade } : null, uf_inferida: Boolean(achada.ufInferida) };
}

// Pedir uma busca = abrir um LOTE. O portão (src/lotes.mjs) recusa se o lote anterior ainda tem lead esperando você ou os agentes.
// Dar o comando é o que tira a equipe da espera: ela sempre sobe parada.
function pedirLote(v, meta, nota = '') {
  const lote = abrirLote(db, v.id, meta); // lança 409 com o motivo se o portão estiver fechado
  db.prepare('UPDATE varreduras SET ativa = 1, limite = ? WHERE id = ?').run(lote.meta, v.id);
  enfileirar(db, 'varrer', String(v.id), { lote: lote.id });
  registrar(db, 'alva', 'varredura_agendada', `Lote ${lote.numero} de ${NICHOS[v.nicho].rotulo} em ${v.cidade}-${v.uf} entrou na fila (${lote.meta} empresas)${nota}`);
  if (orq.pausado) { orq.pausar(false); registrar(db, 'alva', 'retomada', 'Equipe saiu da espera: você pediu uma busca'); }
  return lote;
}

// catálogo para o formulário: 4 grupos de nichos, estados e cidades por estado (IBGE)
rota('GET', '/api/catalogo', () => ({
  grupos: catalogo(), estados: ESTADOS, fontes: FONTES, termos_maps_por_varredura: TERMOS_MAPS_POR_VARREDURA,
  paises: Object.values(PAISES).map((p) => ({ id: p.id, nome: p.nome, regiao: p.regiao, idioma: p.idioma, ddi: p.ddi })),
  estados_por_pais: Object.fromEntries(PAISES_COM_LOCALIDADES.map((p) => [p, estadosDe(p)])),
}));
rota('GET', '/api/localidades/cidades', ({ url }) => {
  const pais = codigoDoPais(url.searchParams.get('pais'));
  const uf = resolverUF(url.searchParams.get('uf'), pais);
  if (!uf) throw new HttpError(400, 'estado desconhecido');
  return { pais, uf, cidades: cidadesDe(uf, pais) };
});
rota('GET', '/api/localidades/resolver', ({ url }) => {
  const q = texto(url.searchParams.get('cidade'), 80), uf = texto(url.searchParams.get('uf'), 20) || null;
  const p = url.searchParams.get('pais');
  const r = resolverLocal(q, { uf, pais: p ? codigoDoPais(p) : null });
  return { ...r, mensagem: r.ok ? null : mensagemCidade(q, uf, r) };
});
// varredura em lote: um grupo inteiro ou uma lista de nichos na mesma cidade (cada nicho vira uma varredura na fila do Atlas)
const LIMITE_LOTE = 8;
rota('POST', '/api/varreduras/lote', ({ body }) => {
  const ids = Array.isArray(body.nichos) && body.nichos.length ? body.nichos : (GRUPOS[body.grupo] ? nichosDoGrupo(body.grupo) : []);
  if (!ids.length) throw new HttpError(400, 'diga um grupo ou uma lista de nichos');
  if (ids.length > LIMITE_LOTE) throw new HttpError(400, `no máximo ${LIMITE_LOTE} nichos por vez (cada um é uma busca demorada)`);
  const criadas = ids.map((nicho) => criarVarredura({ cidade: body.cidade, uf: body.uf, pais: body.pais, nicho, fonte: body.fonte || 'maps', limite: body.limite }));
  return { varreduras: criadas };
});
rota('GET', '/api/capacidade', ({ url }) => { const c = calcularCapacidade(db, { metaDia: url.searchParams.get('meta'), porLote: Number(url.searchParams.get('por_lote')) || META_PADRAO }); return { ...c, frase: fraseDaCapacidade(c) }; });
rota('GET', '/api/cobertura', () => ({ buscas: cobertura(db).map((b) => ({ ...b, nicho_rotulo: NICHOS[b.nicho]?.rotulo || b.nicho })), meta_padrao: META_PADRAO }));
rota('POST', '/api/varreduras/:id/proximo-lote', ({ params, body }) => {
  const v = db.prepare('SELECT * FROM varreduras WHERE id = ?').get(Number(params.id));
  if (!v) throw new HttpError(404, 'busca não encontrada');
  return { lote: pedirLote(v, body.meta || v.limite) };
});
rota('GET', '/api/varreduras', () => ({ varreduras: db.prepare('SELECT * FROM varreduras ORDER BY id DESC').all().map((v) => ({ ...v, ultimo_resultado: parse(v.ultimo_resultado), nicho_rotulo: NICHOS[v.nicho]?.rotulo })) }));
rota('POST', '/api/varreduras', ({ body }) => ({ varredura: criarVarredura(body) }));
rota('POST', '/api/varreduras/:id/ativa', ({ params, body }) => {
  db.prepare('UPDATE varreduras SET ativa = ? WHERE id = ?').run(body.ativa ? 1 : 0, Number(params.id));
  if (body.ativa) enfileirar(db, 'varrer', params.id);
  return { ok: true };
});

rota('GET', '/api/envios', () => ({
  envios: db.prepare('SELECT e.*, l.nome FROM envios e JOIN leads l ON l.id = e.lead_id WHERE l.sessao_id IS ? ORDER BY e.id DESC LIMIT 200').all(idSessaoAtiva(db)).map((e) => ({ ...e, telefone_fmt: formatarTelefone(e.telefone), resposta: parse(e.resposta) })),
  situacao: situacaoDoEnvio(db),
}));
rota('POST', '/api/envios/:id/cancelar', ({ params }) => {
  const e = db.prepare("SELECT * FROM envios WHERE id = ? AND status = 'aprovado'").get(Number(params.id));
  if (!e) throw new HttpError(404, 'envio não está na fila');
  db.prepare("UPDATE envios SET status = 'cancelado' WHERE id = ?").run(e.id);
  db.prepare("UPDATE leads SET etapa = 'mensagem', atualizado_em = ? WHERE id = ?").run(agora(), e.lead_id);
  return { ok: true };
});

// filtros opcionais: agente (aba Agentes) e lead; sem filtro, igual a antes
rota('GET', '/api/eventos', ({ url }) => {
  const where = ['id > ?'], args = [Number(url.searchParams.get('desde')) || 0];
  const agente = url.searchParams.get('agente');
  // os 5 da equipe + os agentes declarados como dado (agentes/*.json, ex.: Etbaal)
  if (agente) { if (!AGENTES[agente] && !carregarAgentes().validos.some((e) => e.id === agente)) throw new HttpError(400, 'agente desconhecido'); where.push('agente = ?'); args.push(agente); }
  const lead = url.searchParams.get('lead');
  if (lead) { where.push('lead_id = ?'); args.push(texto(lead, 40)); }
  const limite = Math.min(300, Math.max(1, Number(url.searchParams.get('limite')) || 120));
  return { eventos: db.prepare(`SELECT * FROM eventos WHERE ${where.join(' AND ')} ORDER BY id DESC LIMIT ${limite}`).all(...args) };
});

// Cérebro do agente (src/cerebro.mjs): grafo do que ele fez de verdade + pulsos dos eventos dos últimos minutos.
// Fonte por origem: Paraíso = tabela eventos; andar com runtime próprio = <runtime.estado>/eventos.jsonl; sem runtime = vazio.
rota('GET', '/api/agente/:id/cerebro', ({ params }) => {
  const id = texto(params.id, 40);
  const andares = carregarAndares();
  const idDe = (g) => (typeof g === 'object' ? g?.id : g);
  const andar = andares.find((a) => idDe(a.gerente) === id || a.agentes.some((g) => idDe(g) === id))
    || (['alva', 'etbaal'].includes(id) ? andares.find((a) => a.id === 'paraiso') : null);
  if (!andar) throw new HttpError(404, 'agente desconhecido');
  const desde = new Date(Date.now() - MEMORIA_MS).toISOString();
  const dir = dirDoAndar(andar);
  const eventos = andar.id === 'paraiso' ? eventosDoParaiso(db, id, desde) : dir ? eventosDoRuntime(dir, id, desde) : [];
  const md = carregarAgentesMd(fileURLToPath(new URL('../andares', import.meta.url))).find((m) => m.cabecalho?.id === id);
  return { andar: andar.id, fonte: andar.id === 'paraiso' ? 'eventos (banco do Paraíso)' : dir ? `${andar.runtime.estado}/eventos.jsonl` : 'nenhuma: agente ainda sem runtime',
    ...montarCerebro({ id, eventos, habilidades: md?.contrato?.habilidades || [] }) };
});

// Ficha do agente de um andar (clique no agente na sala 3D): quem ele é, como funciona (o .md agente/2 do andar) e o que fez por último.
// Nada inventado: texto do andar.json e do andares/<andar>/agentes/<id>.md; eventos do <runtime>/eventos.jsonl.
const linhasDe = (t) => String(t || '').split(/\r?\n/).map((l) => l.replace(/^\s*(?:[-*]|\d+\.)\s+/, '').trim()).filter(Boolean);
rota('GET', '/api/agente/:id/ficha', ({ params }) => {
  const id = texto(params.id, 40);
  const andares = carregarAndares();
  const idDe = (g) => (typeof g === 'object' ? g?.id : g);
  const andar = andares.find((a) => idDe(a.gerente) === id || a.agentes.some((g) => idDe(g) === id));
  if (!andar) throw new HttpError(404, 'agente desconhecido');
  const info = idDe(andar.gerente) === id ? andar.gerente : andar.agentes.find((g) => idDe(g) === id);
  const md = carregarAgentesMd(fileURLToPath(new URL('../andares', import.meta.url))).find((m) => m.cabecalho?.id === id);
  const dir = dirDoAndar(andar);
  const desde = new Date(Date.now() - 24 * 3600_000).toISOString();
  const eventos = dir ? eventosDoRuntime(dir, id, desde).slice(-8).reverse().map((e) => ({ ts: e.ts, msg: String(e.msg).slice(0, 160) })) : [];
  const S = md?.secoes || {};
  return { andar: andar.id, andar_nome: andar.nome, id, nome: info.nome, papel: info.papel, epiteto: info.epiteto || null, cor: info.cor || null, gerente: idDe(andar.gerente) === id,
    como_funciona: md ? { descricao: md.cabecalho.description, vibe: md.cabecalho.vibe, identidade: linhasDe(S['Identidade e memória']), missao: linhasDe(S['Missão']), regras: linhasDe(S['Regras inegociáveis']),
      processo: linhasDe(S['Processo']), entregaveis: linhasDe(S['Entregáveis']), metricas: linhasDe(S['Métricas de sucesso']), habilidades: (md.contrato?.habilidades || []).map((h) => ({ id: h.id, descricao: h.descricao, efeito: h.efeito })),
      proibido: md.contrato?.permissoes?.proibido || [] } : null,
    eventos };
});

// Equipe do andar: em espera (padrão) ou ativa. O estado fica em <runtime>/equipe.json e o processo do andar lê o mesmo arquivo.
// Só andares com runtime.equipe_controle no andar.json têm o controle; os demais respondem controlavel:false (o botão fica desligado).
const andarComEquipe = (id) => {
  const andar = carregarAndares().find((a) => a.id === id);
  if (!andar) throw new HttpError(404, 'andar desconhecido');
  return { andar, dir: controlavel(andar) ? dirDoAndar(andar) : null };
};
rota('GET', '/api/andar/:id/equipe', ({ params }) => {
  const { dir } = andarComEquipe(params.id);
  return dir ? { controlavel: true, ...lerEquipe(dir) } : { controlavel: false, ativa: null, desde: null };
});
rota('POST', '/api/andar/:id/equipe', ({ params, body }) => {
  const { andar, dir } = andarComEquipe(params.id);
  if (!dir) throw new HttpError(409, 'este andar ainda não tem controle de equipe');
  let e; try { e = definirEquipe(dir, body?.ativa); } catch (er) { throw new HttpError(400, er.message); }
  registrar(db, 'alva', e.ativa ? 'retomada' : 'pausa', `${andar.nome}: equipe ${e.ativa ? 'ativada' : 'em espera'} por você`);
  return { controlavel: true, ...e };
});
// Ferramentas reais do andar (menu de ícones da sala 3D), com o estado "no ar" medido agora.
rota('GET', '/api/andar/:id/ferramentas', async ({ params }) => {
  const andar = carregarAndares().find((a) => a.id === params.id);
  if (!andar) throw new HttpError(404, 'andar desconhecido');
  return { ferramentas: await sondar(lerFerramentas(path.join(ANDARES_DIR, andar.id))) };
});

// Produtos de um andar com runtime (ex.: vídeos do andar 10) e a decisão do Victor sobre cada um.
// A decisão vai para <runtime>/decisoes.jsonl; o gerente do andar aplica no próximo ciclo e ensina o analista.
function produtosDoAndar(id) {
  const andar = carregarAndares().find((a) => a.id === id);
  const dir = dirDoAndar(andar);
  if (!dir) throw new HttpError(404, 'andar sem runtime');
  let estado = {}; try { estado = JSON.parse(fs.readFileSync(path.join(dir, 'estado.json'), 'utf8')); } catch { /* sem ciclo ainda */ }
  const pendentes = Object.fromEntries(lerDecisoes(dir).filter((d) => d.seq >= (estado.decisoes_aplicadas ?? 0)).map((d) => [d.produto, d]));
  const produtos = Object.entries(estado.produtos || {}).map(([pid, p]) => ({ id: pid, status: p.status, nota: p.nota ?? null, motivo: p.motivo ?? null, em: p.em ?? null,
    video: Boolean(p.mp4), decisao_pendente: pendentes[pid] ? { decisao: pendentes[pid].decisao, motivo: pendentes[pid].motivo, em: pendentes[pid].em } : null }));
  return { andar, dir, estado, produtos };
}
rota('GET', '/api/andar/:id/produtos', ({ params }) => ({ produtos: produtosDoAndar(params.id).produtos }));
rota('POST', '/api/andar/:id/produtos/:pid/decisao', ({ params, body }) => {
  const { dir, estado } = produtosDoAndar(params.id);
  const p = estado.produtos?.[params.pid];
  if (!p) throw new HttpError(404, 'produto não encontrado');
  if (p.status !== 'pronto_para_victor') throw new HttpError(409, `só produto pronto para você pode ser decidido (este está "${p.status}")`);
  let d; try { d = registrarDecisaoHumana(dir, { produto: params.pid, decisao: body?.decisao, motivo: body?.motivo }); } catch (e) { throw new HttpError(400, e.message); }
  registrar(db, 'alva', 'decisao_produto', `Você ${d.decisao === 'aprovar' ? 'aprovou' : 'recusou'} ${params.pid} (${params.id}); o gerente do andar aplica no próximo ciclo`);
  return { ok: true, decisao: d, aviso: 'registrada; o gerente do andar aplica no próximo ciclo' };
});
rota('GET', '/api/andar/:id/produtos/:pid/video', ({ params, res }) => {
  const { dir, estado } = produtosDoAndar(params.id);
  const p = estado.produtos?.[params.pid];
  const raiz = path.dirname(dir); // o repositório do andar (runtime.estado é <repo>/data)
  const f = p?.mp4 ? path.resolve(raiz, p.mp4) : '';
  if (!f || !f.startsWith(raiz + path.sep) || path.extname(f) !== '.mp4' || !fs.existsSync(f)) throw new HttpError(404, 'vídeo não encontrado');
  res.writeHead(200, { 'Content-Type': 'video/mp4', 'Content-Length': fs.statSync(f).size, 'Cache-Control': 'no-cache' });
  fs.createReadStream(f).pipe(res);
  return SEM_RESPOSTA;
});

// grafo de tarefas (TOCOMAS): quem é dono de cada nó, ferramentas, arestas e o que cada nó exige
rota('GET', '/api/grafo', () => ({ nos: NOS, arestas: ARESTAS, requisitos: REQUISITOS }));

// cada nicho como um "universo" (aba Nichos): leads por etapa, varreduras e se a Nova já decide sozinha
rota('GET', '/api/nichos', () => {
  const porEtapa = db.prepare('SELECT nicho, etapa, COUNT(*) n FROM leads WHERE sessao_id IS ? GROUP BY nicho, etapa').all(idSessaoAtiva(db));
  const varreduras = db.prepare('SELECT id, cidade, uf, nicho, fonte, ativa, ultima_execucao FROM varreduras ORDER BY criado_em DESC').all();
  const usados = new Set([...porEtapa.map((r) => r.nicho), ...varreduras.map((v) => v.nicho)]);
  return {
    nichos: Object.entries(NICHOS).map(([id, n]) => {
      const etapas = Object.fromEntries(porEtapa.filter((r) => r.nicho === id).map((r) => [r.etapa, r.n]));
      return { id, rotulo: n.rotulo, usado: usados.has(id), total: Object.values(etapas).reduce((a, b) => a + b, 0), etapas,
        varreduras: varreduras.filter((v) => v.nicho === id), calibracao: prontidao(db, id) };
    }),
  };
});

// campanhas de território (src/territorio.mjs): um ramo num estado inteiro; o bandit escolhe a próxima cidade
function avancarCampanha(c) {
  const ult = ultimoPasso(db, c.id);
  if (ult?.varredura_id) {
    const p = podeAbrirLote(db, ult.varredura_id);
    if (!p.ok && !p.esgotada) throw new HttpError(409, `A campanha espera ${ult.cidade}: ${p.motivo}.`);
  }
  const { escolhidas } = escolherCidades(db, { pais: c.pais, uf: c.uf, nicho: c.nicho, k: 5, meta: c.meta });
  if (!escolhidas.length) throw new HttpError(409, 'todas as cidades desta campanha já esgotaram');
  const escolha = escolhidas[0];
  const v = criarVarredura({ cidade: escolha.cidade, uf: c.uf, pais: c.pais, nicho: c.nicho, fonte: c.fonte, limite: c.meta });
  registrarPasso(db, c.id, v.id, escolha, escolhidas);
  registrar(db, 'atlas', 'campanha', `Campanha ${NICHOS[c.nicho]?.rotulo || c.nicho} em ${c.uf}: escolhi ${escolha.cidade} (esperado ${Math.round(escolha.media * 100)}% de oportunidade, ${escolha.auditados} já auditadas lá)`);
  return { cidade: escolha.cidade, varredura: v, escolha, alternativas: escolhidas.slice(1) };
}
rota('GET', '/api/campanhas', () => ({ campanhas: db.prepare('SELECT * FROM campanhas ORDER BY id DESC').all().map((c) => ({ ...resumoCampanha(db, c), nicho_rotulo: NICHOS[c.nicho]?.rotulo || c.nicho })) }));
rota('POST', '/api/campanhas', ({ body }) => {
  const uf = texto(body.uf, 20).toUpperCase(), pais = body.pais ? codigoDoPais(body.pais) : 'BR', nicho = texto(body.nicho, 40), fonte = texto(body.fonte, 20) || 'maps';
  if (!NICHOS[nicho]) throw new HttpError(400, 'nicho desconhecido');
  if (!FONTES[fonte]) throw new HttpError(400, 'fonte desconhecida');
  if (!estadosDe(pais).some((e) => e.sigla === uf)) throw new HttpError(400, 'estado desconhecido');
  const c = criarCampanha(db, { pais, uf, nicho, fonte, meta: Math.min(Math.max(Number(body.meta) || META_PADRAO, 1), META_MAXIMA) });
  return { campanha: c, primeiro: avancarCampanha(c) };
});
rota('POST', '/api/campanhas/:id/proximo', ({ params }) => {
  const c = db.prepare('SELECT * FROM campanhas WHERE id = ?').get(Number(params.id));
  if (!c) throw new HttpError(404, 'campanha não encontrada');
  return avancarCampanha(c);
});

// agentes como dado (agentes/*.json, src/especificacao.mjs) e o Etbaal, 2º andar (src/etbaal/)
rota('GET', '/api/especificacoes', () => carregarAgentes());
rota('GET', '/api/etbaal', ({ url }) => ({ especificacao: especificacaoEtbaal(), ...resumoEtbaal(db, url.searchParams.get('sessao') === 'todas') }));
rota('GET', '/api/etbaal/noticias', async () => noticiasEtbaal());
rota('POST', '/api/etbaal/terminal', async ({ body }) => { const out = await executarTerminalEtbaal(db, especificacaoEtbaal(), texto(body.comando, 120)); return Array.isArray(out) ? { linhas: out } : out; });
rota('POST', '/api/etbaal/auditar', async ({ body }) => rodarLoteEtbaal(db, { limite: Math.min(Math.max(Number(body.limite) || 10, 1), 30), todas: body.sessao === 'todas' }));

// sessões de rastreamento (src/sessoes.mjs): nova começa zerada na tela; nada é apagado
rota('GET', '/api/sessoes', () => ({ sessoes: listarSessoes(db), ativa: idSessaoAtiva(db) }));
rota('POST', '/api/sessoes', ({ body }) => {
  const s = novaSessaoDeRastreio(db, texto(body.nome));
  registrar(db, 'alva', 'sessao', `Nova sessão de rastreamento: ${s.nome} (as anteriores ficam guardadas)`);
  return { sessao: s };
});
rota('POST', '/api/sessoes/:id/ativar', ({ params }) => {
  const s = ativarSessao(db, params.id);
  if (!s) throw new HttpError(404, 'sessão não encontrada');
  registrar(db, 'alva', 'sessao', `Voltando para a ${s.nome}`);
  return { sessao: s };
});

rota('POST', '/api/agentes/pausar', () => { orq.pausar(true); registrar(db, 'alva', 'pausa', 'Agentes pausados pelo operador'); return { ok: true }; });
rota('POST', '/api/agentes/retomar', () => { orq.pausar(false); registrar(db, 'alva', 'retomada', 'Agentes retomados pelo operador'); return { ok: true }; });

rota('POST', '/api/ajustes', ({ body }) => {
  const atual = lerAjustes(db);
  const e = { ...atual.envio, ...(body.envio || {}) };
  const num = (v, min, max) => Math.min(Math.max(Number(v), min), max);
  const novo = {
    ...atual,
    remetente_nome: texto(body.remetente_nome ?? atual.remetente_nome, 60),
    remetente_oferta: texto(body.remetente_oferta ?? atual.remetente_oferta, 160),
    remetente_portfolio: /^https?:\/\/\S+$/.test(texto(body.remetente_portfolio ?? atual.remetente_portfolio, 200)) ? texto(body.remetente_portfolio ?? atual.remetente_portfolio, 200) : '',
    envio: {
      limite_diario: num(e.limite_diario, 1, 50),
      intervalo_min_s: num(e.intervalo_min_s, 60, 7200),
      intervalo_max_s: num(Math.max(e.intervalo_max_s, e.intervalo_min_s), 60, 7200),
      janela_inicio_h: num(e.janela_inicio_h, 0, 23),
      janela_fim_h: num(Math.max(e.janela_fim_h, Number(e.janela_inicio_h) + 1), 1, 24),
      dias_semana: (Array.isArray(e.dias_semana) ? e.dias_semana : atual.envio.dias_semana).map(Number).filter((d) => d >= 0 && d <= 6),
      exigir_aprovacao: Boolean(e.exigir_aprovacao),
      so_celular: Boolean(e.so_celular),
      so_escuta: Boolean(e.so_escuta),
    },
    demonstracao: {
      ativa: Boolean(body.demonstracao?.ativa ?? atual.demonstracao.ativa),
      pack: /^[a-z0-9-]{1,30}$/.test(String(body.demonstracao?.pack ?? '')) ? body.demonstracao.pack : atual.demonstracao.pack,
    },
  };
  salvarAjustes(db, novo);
  // B16: desligar "só celular" libera na hora os leads fixos que estavam parados antes da Maia
  if (atual.envio.so_celular !== false && novo.envio.so_celular === false) {
    const n = reavaliarBloqueados(db);
    if (n) registrar(db, 'alva', 'reavaliacao', `"Só celular" desligado: ${n} lead(s) de telefone fixo foram para a Maia`);
  }
  return { ajustes: novo };
});

// o comando de prospecção do Painel (varrer, pausar, resumo, aprovar…) como função, para a caixa do prédio reaproveitar com os agentes do Paraíso
// `forcar`: a intenção que o Victor escolheu numa caixinha (a frase fica só para extrair ramo, cidade e estado). Pouca certeza → `incerto` + 3 alternativas para a caixa.
async function executarComandoDoPredio(fala, { forcar = null } = {}) {
  const c = forcar ? { intencao: forcar, confianca: 1, probabilidades: { [forcar]: 1 }, origem: 'escolha_do_victor', ...extrairLiterais(fala, forcar), latency_ms: 0 } : await interpretar(fala);
  let resposta;
  const incerto = c.confianca < LIMIAR_COMANDO;
  if (incerto) resposta = c.origem === 'modelo_indisponivel' ? 'Não entendi, e o modelo de linguagem está desligado. Tente: "varre barbearias em Franca SP".' : c.intencao !== 'outro' && SUGESTAO[c.intencao] ? `Não tenho certeza (${Math.round(c.confianca * 100)}%). Você quis ${SUGESTAO[c.intencao]}? Se sim, diga de um jeito mais direto.` : `Não entendi (${Math.round(c.confianca * 100)}%). Tente: "varre barbearias em Franca SP".`;
  else if (c.intencao === 'varrer') {
    if (!c.nicho || !c.cidade) resposta = `Entendi que é para varrer, mas faltou ${!c.nicho ? 'o ramo' : 'a cidade'}. Ramos que conheço: ${Object.values(NICHOS).map((n) => n.rotulo).join(', ')}.`;
    else {
      try {
        const v = criarVarredura({ cidade: c.cidade, uf: c.uf, pais: c.pais, nicho: c.nicho, fonte: c.fonte });
        resposta = `Atlas vai varrer ${NICHOS[c.nicho].rotulo} em ${v.cidade}-${v.uf}${v.correcao ? ` (entendi "${v.correcao.de}" como ${v.cidade})` : ''}${v.uf_inferida ? ` (estado ${v.uf} pelo nome da cidade)` : ''}.`;
      } catch (e) { if (!e.status) throw e; resposta = e.message; }
    }
  } else if (c.intencao === 'campanha') {
    if (!c.nicho || !c.uf) resposta = `Entendi que é o estado inteiro, mas faltou ${!c.nicho ? 'o ramo' : 'o estado'}. Ex.: "varre barbearias em SP inteiro".`;
    else {
      try {
        const camp = criarCampanha(db, { pais: 'BR', uf: c.uf, nicho: c.nicho, fonte: c.fonte || 'maps', meta: META_PADRAO });
        const p = avancarCampanha(camp);
        resposta = `Campanha ${NICHOS[c.nicho].rotulo} em ${c.uf} inteiro. Atlas começa por ${p.cidade} (esperado ${Math.round(p.escolha.media * 100)}% de oportunidade) e aprende a cada cidade.`;
      } catch (e) { if (!e.status) throw e; resposta = e.message; }
    }
  } else if (c.intencao === 'pausar') { orq.pausar(true); resposta = 'Agentes pausados.'; }
  else if (c.intencao === 'retomar') { orq.pausar(false); resposta = 'Agentes retomados.'; }
  else if (c.intencao === 'resumo') { const b = briefing(db); resposta = `${b.leads} leads, ${b.para_aprovar} mensagens para aprovar, ${b.responderam} responderam, ${b.enviados_hoje} de ${b.limite} envios hoje. ${resumoDosAndares()}`; }
  else if (c.intencao === 'quentes') { const q = contarQuentes(db); resposta = `${q.quentes} lead(s) quente(s) (prioridade ${LIMITE_QUENTE}+), ${q.para_aprovar} esperando sua aprovação.`; }
  else if (c.intencao === 'aprovar_proximo' || c.intencao === 'descartar_proximo') {
    const l = proximoCartao(db);
    if (!l) resposta = 'Não há cartão esperando sua decisão.';
    else if (c.intencao === 'aprovar_proximo') {
      try { aprovarEnvio(db, l.id); resposta = `Aprovei a mensagem para ${l.nome} (prioridade ${l.score ?? '?'}). Ela entra na fila; você envia à mão ou o sistema segue o modo de envio.`; }
      catch (e) { resposta = `Não aprovei ${l.nome}: ${e.message}.`; }
    } else {
      db.prepare("UPDATE leads SET etapa = 'descartado', atualizado_em = ? WHERE id = ?").run(agora(), l.id);
      registrar(db, 'leo', 'descartado', `${l.nome}: descartado por você (comando de voz)`, { lead_id: l.id });
      resposta = `Descartei ${l.nome}.`;
    }
  } else if (c.intencao === 'mais_leads') {
    const v = db.prepare('SELECT v.* FROM varreduras v JOIN lotes l ON l.varredura_id = v.id ORDER BY l.iniciado_em DESC, l.id DESC LIMIT 1').get();
    if (!v) resposta = 'Ainda não há busca para continuar. Diga, por exemplo: "varre dentistas em Franca SP".';
    else {
      try { const l = pedirLote(v, v.limite); resposta = `Atlas vai buscar o lote ${l.numero} de ${NICHOS[v.nicho].rotulo} em ${v.cidade}-${v.uf} (${l.meta} empresas).`; }
      catch (e) { if (!e.status) throw e; resposta = e.message; }
    }
  } else if (c.intencao === 'cidade') {
    if (!c.cidade) resposta = 'Qual cidade? Diga, por exemplo: "troca a cidade para Ribeirão Preto SP".';
    else {
      const achada = resolverLocal(c.cidade, { uf: c.uf, pais: c.pais });
      if (!achada.ok) { resposta = mensagemCidade(c.cidade, c.uf, achada); }
      else {
      const r = trocarCidade(db, achada.cidade, achada.uf, criarVarredura, achada.pais);
      resposta = r.base ? `Troquei para ${achada.cidade}-${achada.uf}${achada.corrigido ? ` (entendi "${c.cidade}")` : ''}: ${r.criadas} varredura(s) nova(s), ${r.desativadas} antiga(s) desativada(s).${r.bloqueadas ? ` ${r.bloqueadas} ficou(aram) de fora porque o lote anterior ainda não foi tratado.` : ''}` : 'Não há varredura anterior para copiar o ramo. Diga: "varre barbearias em ' + c.cidade + '".';
      }
    }
  }
  else resposta = 'Não é um comando que eu sei executar.';
  registrar(db, 'alva', 'comando', `"${fala}" → ${resposta}`, { dados: c });
  return { comando: c, resposta, ...(incerto ? { incerto: true, alternativas: alternativasDe(c) } : {}) };
}
rota('POST', '/api/comando', async ({ body }) => {
  const fala = texto(body.texto, 300);
  if (!fala) throw new HttpError(400, 'comando vazio');
  const r = await executarComandoDoPredio(fala);
  return r.incerto ? { ...r, pergunta: caixa.perguntarComandoIncerto('alva', fala, r).id } : r; // o texto continua; a pergunta com 3 caixinhas espera na caixa do prédio
});

const configurador = registrarRotasConfigurador({ rota, db, dataDir: CONFIG.dataDir, HttpError });
// caixa do prédio: perguntas dos agentes (3 opções + digitar) e comandos do Victor para qualquer agente (src/rotas-caixa.mjs)
const caixa = registrarRotasCaixa({ rota, HttpError, db, dataDir: CONFIG.dataDir, carregarAndares, dirDoAndar, andaresDir: fileURLToPath(new URL('../andares', import.meta.url)), torre: torreAtual,
  decidir: (args) => decide({ ...args, perfil: undefined }), registrar, pausarParaiso: (v) => orq.pausar(v), comandoDoPredio: executarComandoDoPredio });
// identidade visual vem do projeto Agentes Money (mesmos 5 agentes): retrato/ícone lidos de lá, nada copiado.
// Sem a pasta no PC, responde 404 e a tela cai para a letra inicial.
// irmão em C:\dev\projects (desde 11/10/2026) ou a estrutura antiga da Área de Trabalho
const MONEY_DIR = process.env.AGENTES_MONEY_DIR
  || [path.resolve(ROOT, '..', 'agentes-money'), path.resolve(ROOT, '..', '..', 'Agentes Money')].find((d) => fs.existsSync(d))
  || path.resolve(ROOT, '..', 'agentes-money');
const MONEY_URL = process.env.AGENTES_MONEY_URL || 'http://127.0.0.1:3100';
// retrato = a CENA da landing (agents/<id>-scene.png, a mesma foto do site, sem texto por cima).
// O <id>.png da raiz é um print da landing inteira (menu, títulos), ilegível num avatar de 40 px.
const arquivoRetrato = (id) => [path.join(MONEY_DIR, 'apps/web/public/agents', `${id}-scene.png`), path.join(MONEY_DIR, `${id}.png`)].find((f) => fs.existsSync(f));
rota('GET', '/api/agentes/identidade', () => ({ landing: MONEY_URL, agentes: Object.fromEntries(Object.keys(AGENTES).map((id) => [id, {
  retrato: Boolean(arquivoRetrato(id)),
  icone: fs.existsSync(path.join(MONEY_DIR, 'apps/web/public/agents/icones', `${id}.png`)),
  landing: `${MONEY_URL}/preview/${id}`,
}])) }));
rota('GET', '/api/agentes/:id/:tipo', ({ res, params }) => {
  if (!AGENTES[params.id] || !['retrato', 'icone'].includes(params.tipo)) throw new HttpError(404, 'agente não encontrado');
  const f = params.tipo === 'retrato' ? arquivoRetrato(params.id) || '' : path.join(MONEY_DIR, 'apps/web/public/agents/icones', `${params.id}.png`);
  if (!fs.existsSync(f)) throw new HttpError(404, 'imagem não encontrada no Agentes Money');
  res.writeHead(200, { 'Content-Type': 'image/png', 'Cache-Control': 'max-age=3600' });
  fs.createReadStream(f).pipe(res);
  return SEM_RESPOSTA;
});
rota('GET', '/api/anexos/:arquivo', ({ res, params }) => { configurador.servirAnexo(res, params.arquivo); return SEM_RESPOSTA; });

rota('POST', '/webhooks/openwa', ({ url, body }) => {
  const tok = url.searchParams.get('token') || '';
  const esperado = CONFIG.webhookToken;
  if (!esperado || tok.length !== esperado.length || !crypto.timingSafeEqual(Buffer.from(tok), Buffer.from(esperado))) throw new HttpError(401, 'token inválido');
  // o provedor (hoje o OpenWA) fica atrás de envio/canal.mjs: aqui só chegam eventos já normalizados
  const e = lerEvento(body);
  if (e.tipo === 'conexao') {
    const c = registrarConexao(db, { status: e.status, restricao: e.evento === 'session.restriction' ? e.restricao : null });
    if (c.mudou) {
      const motivo = envioPausadoPelaConexao(db);
      registrar(db, 'leo', 'whatsapp', `WhatsApp: ${e.evento === 'session.restriction' ? (e.restricao ? 'restrição na conta' : 'restrição levantada') : `sessão ${e.status}`}${motivo ? `. Envio pausado: ${motivo}` : ''}`, { dados: { evento: e.evento } });
    }
    return { ok: true };
  }
  if (e.tipo === 'recibo') { return { ok: true, resultado: avancarEstado(db, e.waId, e.recibo, e.erro) }; }
  if (e.tipo === 'mensagem') {
    const lead = receberMensagem(db, e);
    // a classe da resposta é sugestão para você (decide() só escolhe entre opções); não bloqueia o webhook
    if (lead && !e.deMim) classificarERegistrar(db, lead, e.texto).catch((x) => registrar(db, 'leo', 'aviso', `não classifiquei a resposta: ${x.message}`, { lead_id: lead }));
    if (!lead && e.telefone && !e.deMim) registrar(db, 'leo', 'webhook', `Evento ${e.evento || '?'} de número fora da base`, { dados: { evento: e.evento } });
  }
  return { ok: true };
});

// ---------- WhatsApp (OpenWA): conectar pelo QR, status e um teste para o seu próprio número
const exigirChave = () => { if (!temChave()) throw new HttpError(409, 'OpenWA sem chave: defina OPENWA_API_KEY no .env (o OpenWA grava a chave em data/.api-key no 1º boot)'); };
rota('GET', '/api/whatsapp', async () => ({ chave: temChave(), sessao: sessaoId(), ...(await saudeOpenwa()), envio_pausado_por: envioPausadoPelaConexao(db), entrega: resumoDeEntrega(db) }));
rota('POST', '/api/whatsapp/conectar', async () => {
  exigirChave();
  if (!CONFIG.webhookToken || CONFIG.webhookToken.length < 16) throw new HttpError(409, 'defina WEBHOOK_TOKEN (16+ caracteres) no .env');
  try {
    const id = await garantirSessao();
    definirSessao(id); salvarFlag(db, 'openwa_sessao', id);
    const s = await saudeOpenwa();
    if (!s.ok && !['qr_ready', 'initializing', 'authenticating'].includes(s.status)) await iniciarSessao();
    const webhook = await garantirWebhook(`http://127.0.0.1:${CONFIG.port}/webhooks/openwa?token=${CONFIG.webhookToken}`, CONFIG.webhookToken);
    registrar(db, 'leo', 'whatsapp', `Sessão do WhatsApp iniciada; webhook ${webhook}. Escaneie o QR no Painel.`);
    return { sessao: id, webhook, ...(await saudeOpenwa()) };
  } catch (e) { throw new HttpError(502, e.message); }
});
rota('GET', '/api/whatsapp/qr', async () => {
  exigirChave();
  try { return await qrSessao(); } catch (e) { return { qrCode: null, ...(await saudeOpenwa()), aviso: e.message }; }
});
// o único envio que não passa pela fila: para o seu próprio número, para provar que a conexão funciona
rota('POST', '/api/whatsapp/teste', async () => {
  const s = await saudeOpenwa();
  if (!s.ok || !s.telefone) throw new HttpError(409, `WhatsApp não está pronto (${s.status || s.erro || 'sem sessão'})`);
  try {
    const texto = 'Teste do Prospector: o WhatsApp está conectado. Nenhum cliente recebeu esta mensagem.';
    const resp = await enviarTexto(s.telefone, texto);
    // entra na conversa (sem lead): quando o recibo de entrega/leitura chegar pelo webhook, o estado avança e dá para conferir o caminho todo
    registrarMensagem(db, { leadId: null, telefone: s.telefone, direcao: 'saida', origem: 'sistema', texto, waId: canal.idDaResposta(resp), status: 'enviada' });
  }
  catch (e) { throw new HttpError(502, e.message); }
  registrar(db, 'leo', 'whatsapp', `Teste enviado para o seu próprio número (${formatarTelefone(s.telefone)})`);
  return { ok: true, telefone: s.telefone };
});

const limitador = criarLimitador();
rota('POST', '/api/entrar', ({ req, res, body }) => {
  if (!CONFIG.acessoSenha && !CONFIG.espectadorSenha) throw new HttpError(403, 'acesso remoto desligado (defina ACESSO_SENHA no .env)');
  const ip = ipDe(req);
  if (limitador.bloqueado(ip)) throw new HttpError(429, 'muitas tentativas; espere 10 minutos');
  const https = req.headers['x-forwarded-proto'] === 'https';
  const senha = String(body.senha ?? '');
  if (CONFIG.espectadorSenha && CONFIG.espectadorSenha.length >= 8 && iguais(senha, CONFIG.espectadorSenha)) {
    res.setHeader('Set-Cookie', cookieSessao(criarSessao(CONFIG.espectadorSenha), https, COOKIE_ESPECTADOR));
    return { ok: true, espectador: true };
  }
  if (!iguais(senha, CONFIG.acessoSenha)) { limitador.errou(ip); throw new HttpError(401, 'senha incorreta'); }
  res.setHeader('Set-Cookie', cookieSessao(criarSessao(CONFIG.acessoSenha), https));
  return { ok: true };
});
rota('POST', '/api/sair', ({ res }) => { res.setHeader('Set-Cookie', cookieSair()); return { ok: true }; });

// quem não está no próprio PC só passa com sessão válida
function barrarRemoto(req, res, url) {
  if (CONFIG.demo) return barrarNaDemo(req, res, url);
  if (ehLocal(req)) return false;
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  if (LIVRES.has(url.pathname) || url.pathname.startsWith('/webhooks/')) return false;
  if (CONFIG.acessoSenha && sessaoValida(CONFIG.acessoSenha, lerCookie(req))) return false;
  // espectador: só leitura, em lista fechada, com telefones mascarados (src/espectador.mjs)
  if (CONFIG.espectadorSenha?.length >= 8 && sessaoValida(CONFIG.espectadorSenha, lerCookie(req, COOKIE_ESPECTADOR))) {
    if (!permitido(req.method, url.pathname)) {
      res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' }).end(JSON.stringify({ erro: 'modo espectador: só dá para olhar' }));
      return true;
    }
    req.espectador = true;
    if (url.pathname === '/api/stream') { const w = res.write.bind(res); res.write = (c, ...r) => w(typeof c === 'string' ? mascarar(c) : c, ...r); }
    return false;
  }
  if (req.method === 'GET' && !url.pathname.startsWith('/api/')) {
    res.writeHead(302, { Location: `/entrar.html?volta=${encodeURIComponent(url.pathname)}` }).end();
  } else {
    res.writeHead(401, { 'Content-Type': 'application/json; charset=utf-8' }).end(JSON.stringify({ erro: 'entre com a senha' }));
  }
  return true;
}

// demonstração: aberta a todos, mas só a sandbox (aprovar/descartar/editar dados fictícios); nada
// que varra de verdade, chame modelo, mexa em ajustes ou WhatsApp
function barrarNaDemo(req, res, url) {
  res.setHeader('X-Robots-Tag', 'noindex');
  if (req.method === 'GET' && url.pathname !== '/api/whatsapp/qr') return false;
  if (!BLOQUEADAS_NA_DEMO.some((r) => r.test(url.pathname))) return false;
  res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' }).end(JSON.stringify({ erro: 'na demonstração isso fica desligado' }));
  return true;
}

function sse(req, res) {
  // X-Accel-Buffering: proxies (Netlify, nginx) não seguram os eventos; ping curto mantém a conexão viva
  res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
  res.write('retry: 3000\n\n');
  const envia = (ev) => res.write(`data: ${JSON.stringify(ev)}\n\n`);
  barramento.on('evento', envia);
  const ping = setInterval(() => res.write(': ping\n\n'), 15_000);
  req.on('close', () => { barramento.off('evento', envia); clearInterval(ping); });
}

const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json', '.glb': 'model/gltf-binary', '.txt': 'text/plain; charset=utf-8', '.mp4': 'video/mp4', '.webm': 'video/webm', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gltf': 'model/gltf+json', '.hdr': 'image/vnd.radiance' };

function arquivo(req, res, p) {
  const alvo = path.normalize(path.join(PUBLIC, p === '/' ? 'index.html' : p));
  if (!alvo.startsWith(PUBLIC) || !fs.existsSync(alvo) || fs.statSync(alvo).isDirectory()) { res.writeHead(404).end('não encontrado'); return; }
  // ETag por tamanho+data: o navegador revalida e recebe 304 em vez de baixar de novo.
  // Modelos 3D quase nunca mudam: guardados 1 dia sem nem perguntar.
  const st = fs.statSync(alvo);
  const etag = `"${st.size.toString(36)}-${Math.floor(st.mtimeMs).toString(36)}"`;
  const cache = p.startsWith('/assets/') ? 'public, max-age=86400' : 'no-cache';
  if (req.headers['if-none-match'] === etag) { res.writeHead(304, { ETag: etag, 'Cache-Control': cache }).end(); return; }
  res.writeHead(200, { 'Content-Type': TIPOS[path.extname(alvo)] || 'application/octet-stream', 'Cache-Control': cache, ETag: etag });
  fs.createReadStream(alvo).pipe(res);
}

// CSP: o front usa <script>/<style> inline e Three.js via jsDelivr, então 'unsafe-inline' fica; o resto é fechado
const CSP = "default-src 'self'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' https://cdn.jsdelivr.net; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob: https:; font-src 'self' data:; connect-src 'self' blob: data: https://cdn.jsdelivr.net https://raw.githubusercontent.com https://cdn.live.br1.jmvstream.com https://rnw-rn.otteravision.com https://media.cdntvms.com.br https://tvbrasil-stream.ebc.com.br; worker-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'";
const servidor = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  res.setHeader('Content-Security-Policy', CSP);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  try {
    if (barrarRemoto(req, res, url)) return;
    if (url.pathname === '/api/stream') return sse(req, res);
    const r = rotas.find((x) => x.metodo === req.method && x.re.test(url.pathname));
    if (!r) {
      if (req.method === 'GET' && !url.pathname.startsWith('/api/')) return arquivo(req, res, url.pathname);
      throw new HttpError(404, 'rota não encontrada');
    }
    // escrita só por JSON vindo do próprio painel: bloqueia formulário de outro site (CSRF) contra o localhost
    if (req.method === 'POST' && !url.pathname.startsWith('/webhooks/') && !String(req.headers['content-type']).includes('application/json')) throw new HttpError(415, 'use application/json');
    // anexo vem em base64 (+33%): limite maior só nessa rota
    const limite = url.pathname.endsWith('/anexo') ? Math.ceil(LIMITE_ANEXO * 1.4) + 4096 : undefined;
    const body = req.method === 'POST' ? await lerCorpo(req, limite) : {};
    const out = await r.fn({ req, res, url, body, params: url.pathname.match(r.re).groups || {} });
    if (out === SEM_RESPOSTA) return;
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' }).end(req.espectador ? mascarar(JSON.stringify(out)) : JSON.stringify(out));
  } catch (e) {
    const status = e.status || 500;
    if (status === 500) console.error(e);
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' }).end(JSON.stringify({ erro: e.message }));
  }
});

// 127.0.0.1: nada da rede chega direto. Acesso de fora só pelo túnel, e aí com senha (src/acesso.mjs).
// A demonstração (DEMO=1) escuta em 0.0.0.0 porque roda num servidor na nuvem (Render).
servidor.listen(CONFIG.port, CONFIG.host, () => {
  console.log(`Prospector em http://${CONFIG.host}:${CONFIG.port}  ${CONFIG.demo ? '(DEMONSTRAÇÃO: dados fictícios)' : `(decisão: ${CONFIG.decideBackend}/${CONFIG.decideModel})`}`);
  orq.iniciar();
  // a Alva pergunta "O que vamos prospectar hoje?" (3 caixinhas) uma vez por dia, só com a equipe em espera; sem resposta não acontece nada (src/pergunta-do-dia.mjs)
  const perguntaDaAlva = () => { try { const paraiso = carregarAndares().find((a) => a.id === 'paraiso'); if (paraiso) perguntarDoDia({ db, dir: caixa.dirDaCaixa(paraiso), equipeEmEspera: orq.pausado }); } catch (e) { console.error('pergunta do dia:', e.message); } };
  if (!CONFIG.demo) { setTimeout(perguntaDaAlva, 5000).unref(); setInterval(perguntaDaAlva, 10 * 60_000).unref(); }
  // a Alva avisa pela caixa quando o laço de um andar com equipe ativa some por mais de 30 min (src/aviso-laco.mjs). Ela só pergunta: religar é com o Victor
  if (!CONFIG.demo) criarVigiaDeLacos({ carregarAndares, dirDaCaixa: caixa.dirDaCaixa }).iniciar();
  if (!CONFIG.demo) {
    const fazer = () => { try { const b = backupDiario(db, CONFIG.dataDir); if (b.criado) console.log(`backup diário: ${b.arquivo}`); } catch (e) { console.error('backup diário falhou:', e.message); } };
    fazer();
    setInterval(fazer, 6 * 3600_000).unref();
  }
});

for (const sinal of ['SIGINT', 'SIGTERM']) process.on(sinal, () => { orq.parar(); servidor.close(); db.close(); process.exit(0); });
