// Rotas da caixa do prédio (src/caixa.mjs): perguntas dos agentes com 3 opções, comandos do Victor para qualquer agente, respostas.
// Nenhuma rota devolve texto livre de modelo: o que sai é card de template (resposta, registrado, pergunta com 3 opções ou erro).
import path from 'node:path';
import fs from 'node:fs';
import { N_OPCOES, lerCaixa, lerComandos, registrarComando, registrarPergunta, registrarResposta } from './caixa.mjs';
import { interpretarComando, opcoesDoAgente, tresOpcoes } from './comando-agente.mjs';
import { carregarAgentesMd } from './agente-md.mjs';
import { controlavel, definirEquipe } from './equipe-andar.mjs';
import { ACOES as ACOES_DO_LACO } from './aviso-laco.mjs';

// pasta onde cada andar guarda perguntas.jsonl, respostas.jsonl e comandos.jsonl: o runtime dele (andar.json → runtime.estado) ou, no Paraíso, data/caixa/paraiso
export function criarDirDaCaixa({ dataDir, dirDoAndar, base = process.env.CAIXA_DIR || null }) {
  return (andar) => (base ? path.join(base, andar.id) : andar.runtime ? dirDoAndar(andar) : path.join(dataDir, 'caixa', andar.id));
}

// o laço do andar grava <runtime>/laco.json a cada rodada ("estou vivo"); sem batimento recente a caixa não promete que alguém vai ler o pedido
export const BATIMENTO_MAX_MS = 15 * 60_000;
export function lacoVivo(dir, agora = Date.now()) {
  try { const j = JSON.parse(fs.readFileSync(path.join(dir, 'laco.json'), 'utf8')); return agora - Date.parse(j.em) < BATIMENTO_MAX_MS; } catch { return false; }
}

export function registrarRotasCaixa({ rota, HttpError, db, dataDir, carregarAndares, dirDoAndar, andaresDir, torre, decidir, registrar, pausarParaiso, comandoDoPredio }) {
  const dirDaCaixa = criarDirDaCaixa({ dataDir, dirDoAndar });
  const txt = (v, max = 300) => String(v ?? '').trim().slice(0, max);

  // todos os agentes com nome, achados pela Torre (estado real) e pelos contratos .md (habilidades)
  function agentesDoPredio() {
    const contratos = new Map(carregarAgentesMd(andaresDir).map((m) => [m.cabecalho.id, m.contrato]));
    const lista = [];
    const t = torre(), alva = t.gerente_empresa;
    // a Alva é a gerente da empresa (não é gerente de um andar na Torre), mas atende em nome do Paraíso: é por ela que o prédio inteiro é comandado
    if (alva?.id) lista.push({ id: alva.id, nome: alva.nome, papel: alva.cargo ?? 'Gerente da empresa', cor: alva.cor ?? null, status: null, tarefa: null, gerente: true, contrato: contratos.get(alva.id) ?? null,
      andar: { id: 'paraiso', nome: 'Paraíso Artificial', numero: 11, rotulo: 'Cobertura' }, leitor: true });
    for (const a of t.andares) {
      if (a.status === 'livre' || !a.id) continue;
      const andar = { id: a.id, nome: a.nome, numero: a.numero, rotulo: a.rotulo, runtime: a.runtime, cena: a.cena };
      const todos = [a.gerente && { ...a.gerente, gerente: true }, ...(a.agentes || [])].filter((g) => g && typeof g === 'object' && g.id && g.nome && !lista.some((x) => x.id === g.id));
      for (const g of todos) lista.push({ id: g.id, nome: g.nome, papel: g.papel ?? null, cor: g.cor ?? null, status: g.status ?? null, tarefa: g.tarefa ?? null, gerente: Boolean(g.gerente), contrato: contratos.get(g.id) ?? null,
        andar, suporta_comandos: a.runtime?.comandos === true || a.id === 'paraiso', leitor: a.id === 'paraiso' || (a.runtime?.comandos === true && lacoVivo(dirDaCaixa(andar))) });
    }
    return lista;
  }
  const publico = ({ contrato, ...resto }) => ({ ...resto, habilidades: (contrato?.habilidades || []).map((h) => ({ id: h.id, descricao: h.descricao })),
    // as 3 coisas que dá para pedir a este agente com um clique: o que está fazendo, por que parou e a 1ª habilidade dele
    atalhos: [...opcoesDoAgente(contrato).filter((o) => ['status', 'motivo'].includes(o.id)), ...opcoesDoAgente(contrato).filter((o) => o.id.startsWith('hab:'))].slice(0, 3).map((o) => ({ id: o.id, rotulo: o.rotulo, efeito: o.efeito })) });
  const achar = (id) => { const ag = agentesDoPredio().find((x) => x.id === id); if (!ag) throw new HttpError(404, 'agente desconhecido'); return ag; };
  const andarPorId = (id) => { const a = carregarAndares().find((x) => x.id === id); if (!a) throw new HttpError(404, 'andar desconhecido'); return a; };
  // quem tem botão de equipe vem dos andar.json (runtime.equipe_controle), nunca de uma lista escrita à mão que envelhece a cada andar que sobe de nível
  const quemTemControle = () => { const nomes = carregarAndares().filter((a) => a.id !== 'paraiso' && controlavel(a)).map((a) => a.nome); return nomes.length ? `só ${nomes.join(', ')} e o Paraíso têm hoje` : 'só o Paraíso tem hoje'; };

  const cardDe = (ag, tipo, titulo, linhas, extra = {}) => ({ tipo, agente: { id: ag.id, nome: ag.nome, cor: ag.cor }, titulo, linhas, ...extra });

  // Pouca certeza no Paraíso (o interpretador do prédio se absteve): a Alva NÃO responde com parágrafo, pergunta com as 3 intenções mais prováveis
  function perguntarComandoIncerto(agenteId, texto, r) {
    const ag = achar(agenteId), andar = andarPorId(ag.andar.id), dir = dirDaCaixa(andar);
    const opcoes = tresOpcoes(r.alternativas.map((a) => ({ id: `int:${a.intencao}`, rotulo: a.rotulo, efeito: 'a Alva entende o pedido assim e executa' })));
    return { ...registrarPergunta(dir, { agente: ag.id, texto: 'Não tenho certeza do que você quer. Qual destas?', opcoes, origem: 'comando', contexto: { tipo: 'comando', texto } }), andar: { id: andar.id, nome: andar.nome, numero: andar.numero } };
  }

  // ---- executar um comando já entendido: sempre card de template, e honesto sobre quem de fato executa
  async function executar({ ag, valor, texto, via }) {
    const andar = andarPorId(ag.andar.id), dir = dirDaCaixa(andar);
    const card = (tipo, titulo, linhas, extra = {}) => cardDe(ag, tipo, titulo, linhas, extra);
    if (ag.status === 'em construção' || ag.status === 'a definir') return card('erro', `${ag.nome} · ainda em construção`, [`O andar ${ag.andar.numero ?? ag.andar.id} ainda não tem este agente funcionando: não há quem receba o pedido.`]);
    const acao = valor.startsWith('hab:') ? 'habilidade' : valor;
    if (valor === 'depois' || valor === 'cancelar') return card('resposta', `${ag.nome}`, [valor === 'depois' ? 'Fica para depois: nada foi feito.' : 'Cancelado: nada foi feito.']);

    if (acao === 'status') {
      const linhas = [`${ag.papel ?? 'agente'} · andar ${ag.andar.numero ?? ag.andar.id}`, `Agora: ${ag.status ?? 'sem informação'}${ag.tarefa ? ` — ${ag.tarefa}` : ''}.`];
      return card('resposta', `${ag.nome} · o que está fazendo`, linhas);
    }
    if (acao === 'motivo') {
      let ultimo = null;
      if (andar.runtime) {
        try { const ev = fs.readFileSync(path.join(dir, 'eventos.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)).filter((e) => e.agente === ag.id).at(-1); if (ev) ultimo = `${ev.ts?.slice(11, 16) ?? ''} ${ev.msg ?? ev.tipo ?? ''}`.trim(); } catch { /* sem eventos ainda */ }
      } else {
        const e = db.prepare('SELECT ts, msg FROM eventos WHERE agente = ? ORDER BY id DESC LIMIT 1').get(ag.id);
        if (e) ultimo = `${String(e.ts).slice(11, 16)} ${e.msg}`;
      }
      return card('resposta', `${ag.nome} · última coisa registrada`, [ultimo ?? 'Nada registrado ainda para este agente.']);
    }
    if (acao === 'pausar' || acao === 'retomar') {
      const ativa = acao === 'retomar';
      if (andar.id === 'paraiso') { pausarParaiso(!ativa); registrar(db, 'alva', ativa ? 'retomada' : 'pausa', `Caixa do prédio: ${ativa ? 'retomada' : 'pausa'} pedida a ${ag.nome}`); return card('registrado', `${ag.nome} · ${ativa ? 'retomado' : 'pausado'}`, [ativa ? 'Os agentes do Paraíso foram retomados.' : 'Os agentes do Paraíso foram pausados (vale para a equipe toda).']); }
      if (controlavel(andar)) { definirEquipe(dir, ativa); // `dir` = runtime do andar (ou a pasta de teste de CAIXA_DIR: o teste nunca mexe na equipe de verdade)
         registrar(db, 'alva', ativa ? 'retomada' : 'pausa', `${andar.nome}: equipe ${ativa ? 'ativada' : 'em espera'} pela caixa do prédio`); return card('registrado', `${andar.nome} · ${ativa ? 'ativada' : 'em espera'}`, [`A equipe do andar ${andar.numero} está ${ativa ? 'ativa' : 'em espera'}. Vale para o andar inteiro, não só para ${ag.nome}.`]); }
      return card('erro', `${ag.nome} · sem botão de equipe`, [`O andar ${andar.numero ?? andar.id} ainda não tem controle de equipe: ${quemTemControle()}.`]);
    }
    // priorizar e habilidades: no Paraíso o comando vai para o interpretador do prédio (varrer, resumo…); nos andares fica registrado para o laço do andar
    if (andar.id === 'paraiso') {
      const fala = valor === 'hab:resumir_dia' ? 'resumo do dia' : texto;
      const r = await comandoDoPredio(fala, { forcar: valor.startsWith('int:') ? valor.slice(4) : null });
      if (r.incerto) return { tipo: 'pergunta', agente: { id: ag.id, nome: ag.nome, cor: ag.cor }, pergunta: perguntarComandoIncerto(ag.id, texto, r) };
      return card('resposta', `${ag.nome} · ${r.comando?.intencao && r.comando.intencao !== 'outro' ? r.comando.intencao : 'comando'}`, [r.resposta]);
    }
    const c = registrarComando(dir, { agente: ag.id, habilidade: valor.startsWith('hab:') ? valor.slice(4) : null, texto, via });
    registrar(db, 'alva', 'comando', `"${texto}" → ${ag.nome} (${andar.nome}), registrado`, { dados: { comando: c.id } });
    const aviso = ag.leitor ? 'O laço do andar lê na próxima rodada (a cada uns 5 minutos) e avisa aqui o que fez.'
      : ag.suporta_comandos ? 'O laço deste andar não está rodando agora (sem sinal há mais de 15 minutos): o pedido fica registrado e é lido quando ele voltar.'
        : 'Este andar ainda não lê comandos sozinho: o pedido fica registrado e visível, mas ninguém o executa até o laço do andar ser ligado.';
    return card('registrado', `${ag.nome} · pedido registrado`, [`“${c.texto}”`, aviso], { comando: c });
  }

  // ---- GET /api/caixa: o que está esperando o Victor + agentes que dá para chamar
  rota('GET', '/api/caixa', () => {
    const agentes = agentesDoPredio();
    const porId = new Map(agentes.map((a) => [a.id, a]));
    const quem = (id) => { const a = porId.get(id); return a ? { id: a.id, nome: a.nome, cor: a.cor, papel: a.papel } : { id, nome: id, cor: null, papel: null }; };
    const perguntas = [], comandos = [];
    for (const andar of carregarAndares()) {
      const dir = dirDaCaixa(andar), meta = { id: andar.id, nome: andar.nome, numero: andar.numero };
      for (const p of lerCaixa(dir)) perguntas.push({ ...p, andar: meta, agente: quem(p.agente) });
      for (const c of lerComandos(dir, { limite: 8 })) comandos.push({ ...c, andar: meta, agente_info: quem(c.agente) });
    }
    const porData = (a, b) => String(b.ts).localeCompare(String(a.ts));
    const abertas = perguntas.filter((p) => p.estado === 'aberta').sort(porData);
    return { abertas, recentes: perguntas.filter((p) => p.estado !== 'aberta').sort(porData).slice(0, 8), comandos: comandos.sort(porData).slice(0, 8), agentes: agentes.map(publico), opcoes_por_pergunta: N_OPCOES };
  });

  // ---- POST /api/caixa/responder { andar, id, opcao | texto }
  rota('POST', '/api/caixa/responder', async ({ body }) => {
    const andar = andarPorId(txt(body.andar, 40)), dir = dirDaCaixa(andar);
    let r;
    try { r = registrarResposta(dir, { id: txt(body.id, 40), opcao: body.opcao ? txt(body.opcao, 60) : null, texto: body.texto ?? null }); }
    catch (e) { throw new HttpError(e.status || 400, e.message); }
    const p = lerCaixa(dir, { limite: 500 }).find((x) => x.id === r.id);
    registrar(db, 'alva', 'resposta', `Você respondeu ${p?.agente ?? 'um agente'}: ${r.opcao ? (p?.opcoes.find((o) => o.id === r.opcao)?.rotulo ?? r.opcao) : r.texto}`);
    // "O que vamos prospectar hoje?" (src/pergunta-do-dia.mjs): a caixinha escolhida é a frase que ele teria digitado no Painel
    if (p?.origem === 'prospeccao') {
      const ag = achar(p.agente), valor = r.opcao ? p.opcoes.find((o) => o.id === r.opcao)?.valor : null;
      if (valor === 'cmd:nada') return { ok: true, card: cardDe(ag, 'resposta', 'Alva · prospecção do dia', ['Ok: a equipe segue em espera até você comandar.']) };
      if (valor?.startsWith('cmd:')) {
        const rr = await comandoDoPredio(valor.slice(4));
        if (rr.incerto) return { ok: true, card: { tipo: 'pergunta', agente: { id: ag.id, nome: ag.nome, cor: ag.cor }, pergunta: perguntarComandoIncerto(ag.id, valor.slice(4), rr) } };
        return { ok: true, card: cardDe(ag, 'resposta', 'Alva · prospecção do dia', [rr.resposta]) };
      }
      return { ok: true, card: await comandoParaAgente(ag, r.texto, 'caixa') };
    }
    // "O laço do andar N parou" (src/aviso-laco.mjs): as caixinhas só confirmam, põem a equipe DESSE andar em espera ou adiam o aviso. Religar o laço é com o Victor: o servidor nunca sobe processo sozinho
    if (p?.origem === 'laco') {
      const ag = achar(p.agente), valor = r.opcao ? p.opcoes.find((o) => o.id === r.opcao)?.valor : null;
      if (!valor) return { ok: true, card: await comandoParaAgente(ag, r.texto, 'caixa') };
      const alvo = andarPorId(p.contexto?.andar), n = alvo.numero ?? alvo.id;
      if (valor === ACOES_DO_LACO.espera) {
        if (!controlavel(alvo)) return { ok: true, card: cardDe(ag, 'erro', `${alvo.nome} · sem botão de equipe`, [`O andar ${n} não tem controle de equipe: não dá para pôr em espera.`]) };
        definirEquipe(dirDaCaixa(alvo), false);
        registrar(db, 'alva', 'pausa', `${alvo.nome}: equipe em espera pela caixa do prédio (o laço do andar parou)`);
        return { ok: true, card: cardDe(ag, 'registrado', `${alvo.nome} · em espera`, [`A equipe do andar ${n} está em espera: só faz o que você pedir.`, 'Quando o laço estiver de volta, ative a equipe de novo no botão do andar.']) };
      }
      return { ok: true, card: cardDe(ag, 'resposta', `Alva · laço do andar ${n}`, [valor === ACOES_DO_LACO.ignorar ? 'Ok: não pergunto desse andar de novo hoje.' : 'Combinado: o laço é com você, o servidor não religa nada sozinho. Os pedidos do andar ficam registrados e o laço lê quando voltar.']) };
    }
    // pergunta que nasceu de um comando mal entendido: a escolha vira o comando; texto digitado é interpretado de novo
    if (p?.contexto?.tipo === 'comando') {
      const ag = achar(p.agente);
      const valor = r.opcao ? p.opcoes.find((o) => o.id === r.opcao)?.valor : null;
      if (valor) return { ok: true, card: await executar({ ag, valor, texto: p.contexto.texto, via: 'caixa' }) };
      return { ok: true, card: await comandoParaAgente(ag, r.texto, 'caixa') };
    }
    return { ok: true, card: { tipo: 'registrado', agente: p?.agente ? { id: p.agente } : null, titulo: 'Resposta registrada', linhas: [lacoVivo(dir) ? 'O agente lê na próxima rodada e aplica.' : andar.runtime?.comandos ? 'O laço do andar não está rodando agora: a resposta fica registrada e é aplicada quando ele voltar.' : 'Fica registrada para o agente ler quando o laço do andar rodar.'] } };
  });

  async function comandoParaAgente(ag, texto, via) {
    const interp = await interpretarComando({ texto, agente: ag, contrato: ag.contrato, decidir });
    const andar = andarPorId(ag.andar.id), dir = dirDaCaixa(andar);
    if (interp.claro) return { ...(await executar({ ag, valor: interp.ranking[0].id, texto, via })), entendido_por: interp.origem, confianca: +interp.confianca.toFixed(2) };
    const pergunta = registrarPergunta(dir, { agente: ag.id, texto: 'Não tenho certeza do que você quer. Qual destas?', opcoes: tresOpcoes(interp.ranking), origem: 'comando', contexto: { tipo: 'comando', texto } });
    return { tipo: 'pergunta', agente: { id: ag.id, nome: ag.nome, cor: ag.cor }, pergunta: { ...pergunta, andar: { id: andar.id, nome: andar.nome, numero: andar.numero } }, entendido_por: interp.origem };
  }

  // ---- POST /api/agentes/:id/comando { texto, via }
  rota('POST', '/api/agentes/:id/comando', async ({ params, body }) => {
    // botão da conversa focada num agente: a opção já vem escolhida, sem interpretar texto
    if (body.opcao) {
      const ag = achar(params.id);
      const op = opcoesDoAgente(ag.contrato).find((o) => o.id === String(body.opcao));
      if (!op) throw new HttpError(400, 'esse agente não tem essa opção');
      return { card: await executar({ ag, valor: op.id, texto: op.rotulo, via: 'botao' }) };
    }
    const texto = txt(body.texto, 300);
    if (!texto) throw new HttpError(400, 'comando vazio');
    return { card: await comandoParaAgente(achar(params.id), texto, body.via === 'voz' ? 'voz' : 'texto') };
  });

  return { dirDaCaixa, agentesDoPredio, perguntarComandoIncerto };
}
