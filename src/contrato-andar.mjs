// Contrato dos andares: o que TODO andar precisa ter para o Victor conversar e administrar os agentes dele pela caixa do prédio, e para o andar
// trabalhar sem ninguém pedindo (nem ele, nem um assistente de IA aberto). Medido, nunca declarado: cada nível só conta com evidência no disco.
//
//   Nível 0  PAPEL            andar.json completo (número, missão, gerente, agentes, ids únicos no prédio)
//   Nível 1  IDENTIDADE       cada agente tem o contrato em Markdown (agente/2) e ele valida
//   Nível 2  VIVO             o estado real do andar existe (estado.json com todos os agentes) e a sala 3D tem página
//   Nível 3  ADMINISTRÁVEL    laço de 24 h no launcher + lê comandos e respostas da caixa + equipe com botão de espera/ativa
//
// Quem declara flag sem evidência (runtime.comandos sem código que lê a caixa, runtime.laco sem script) reprova: a Torre e a caixa
// nunca podem prometer o que o andar não faz. O que falta para subir de nível vai em `falta`, em português, para virar tarefa.
import fs from 'node:fs';
import path from 'node:path';
import { carregarAgentesMd } from './agente-md.mjs';

export const NIVEIS = ['papel', 'identidade', 'vivo', 'administravel'];

const lerJson = (arq) => { try { return JSON.parse(fs.readFileSync(arq, 'utf8')); } catch { return null; } };
const existe = (arq) => { try { return fs.existsSync(arq); } catch { return false; } };
const lerTexto = (arq) => { try { return fs.readFileSync(arq, 'utf8'); } catch { return ''; } };
const arquivosJs = (dir) => { try { return fs.readdirSync(dir, { recursive: true }).filter((f) => /\.(mjs|js|cmd|bat)$/.test(f) && !String(f).includes('node_modules')).map((f) => path.join(dir, f)); } catch { return []; } };

// ids de todos os agentes do andar (gerente + agentes; o Paraíso lista os agentes como texto e tem a Alva como gerente da empresa, não do andar)
export const idsDoAndar = (a) => [a.gerente?.id, ...(a.agentes || []).map((x) => (typeof x === 'string' ? x : x?.id))].filter(Boolean);

// `raiz` = raiz do VIRTUAL-3D (runtime.estado e runtime.laco são relativos a ela). `launcher` = o .bat que sobe o prédio e os laços.
export function conformidade(andar, { raiz, andaresDir = path.join(raiz, 'andares'), launcher = null, todos = [] } = {}) {
  const itens = [];
  const item = (nivel, id, ok, detalhe) => itens.push({ nivel, id, ok: Boolean(ok), detalhe });
  const ativo = andar.status === 'ativo';
  const ids = idsDoAndar(andar), paraiso = andar.id === 'paraiso';
  const rt = andar.runtime ?? null;
  const dirEstado = rt?.estado ? path.resolve(raiz, rt.estado) : null;
  const repo = dirEstado ? path.dirname(dirEstado) : null; // andar-canais/data → andar-canais

  // ---- nível 0
  const faltaPapel = [];
  if (!andar.missao) faltaPapel.push('missão');
  if (!andar.nome) faltaPapel.push('nome');
  if (!andar.numero) faltaPapel.push('número');
  if (!ids.length) faltaPapel.push('agentes');
  if (!paraiso && !andar.gerente?.id) faltaPapel.push('gerente');
  const repetidos = ids.filter((id) => todos.filter((o) => o.id !== andar.id).some((o) => idsDoAndar(o).includes(id)));
  if (repetidos.length) faltaPapel.push(`ids que já existem em outro andar (${repetidos.join(', ')})`);
  item(0, 'andar-json', !faltaPapel.length, faltaPapel.length ? `falta: ${faltaPapel.join(', ')}` : `${ids.length} agentes, ids únicos no prédio`);
  if (!ativo) return resultado(andar, itens, `andar ${andar.status}: só o papel é cobrado até virar andar ativo`);

  // ---- nível 1
  const mds = carregarAgentesMd(andaresDir).filter((m) => m.andar === andar.id);
  const comMd = new Set(mds.filter((m) => !m.erros.length).map((m) => m.cabecalho?.id));
  const semMd = ids.filter((id) => !comMd.has(id)), invalidos = mds.filter((m) => m.erros.length).map((m) => m.arquivo);
  item(1, 'contratos-md', !semMd.length && !invalidos.length, semMd.length || invalidos.length ? `sem contrato válido: ${[...semMd, ...invalidos].join(', ')}` : `${ids.length}/${ids.length} contratos agente/2 válidos`);

  // ---- nível 2
  if (paraiso) item(2, 'estado-vivo', true, 'o estado vive no servidor (orquestrador do Paraíso, /api/estado)');
  else {
    const estado = dirEstado ? lerJson(path.join(dirEstado, 'estado.json')) : null;
    const semEstado = estado ? ids.filter((id) => !(id in (estado.agentes ?? {}))) : ids;
    item(2, 'estado-vivo', Boolean(estado) && !semEstado.length, !rt ? 'sem runtime.estado no andar.json' : !estado ? `sem estado.json em ${rt.estado} (o andar nunca rodou)` : semEstado.length ? `estado.json sem: ${semEstado.join(', ')}` : `estado.json com os ${ids.length} agentes`);
  }
  const cena = andar.cena ? path.join(raiz, 'public', andar.cena.replace(/^\//, '')) : null;
  item(2, 'sala-3d', cena && existe(cena), cena ? (existe(cena) ? `página ${andar.cena}` : `página ${andar.cena} não existe`) : 'sem cena no andar.json');

  // ---- nível 3
  const launcherTxt = launcher ? lerTexto(launcher) : '';
  if (paraiso) {
    item(3, 'laco-24h', existe(path.join(raiz, 'scripts', 'religar.mjs')), 'supervisor do servidor (scripts/religar.mjs) religa o orquestrador se cair');
    item(3, 'caixa-comandos', true, 'comandos pelo interpretador do prédio (src/rotas-caixa.mjs → comandoDoPredio: varrer, resumo, pausar…)');
    const pergunta = existe(path.join(raiz, 'src', 'pergunta-do-dia.mjs'));
    item(3, 'caixa-perguntas', pergunta, pergunta ? 'a Alva pergunta o que prospectar hoje com 3 caixinhas (src/pergunta-do-dia.mjs)' : 'nenhum agente do Paraíso pergunta pela caixa ainda (ex.: a Alva oferecer 3 caminhos para o dia)');
    item(3, 'equipe', true, 'botão Pausar/Retomar agentes (sobe em espera por regra do projeto)');
  } else {
    const laco = rt?.laco ? path.resolve(raiz, rt.laco) : null;
    item(3, 'laco-24h', laco && existe(laco) && launcherTxt.includes(path.basename(laco)), !rt?.laco ? 'sem runtime.laco: o andar só roda quando alguém aciona o ciclo' : !existe(laco) ? `script ${rt.laco} não existe` : !launcher || !launcherTxt ? 'launcher não encontrado' : launcherTxt.includes(path.basename(laco)) ? `${path.basename(laco)} no launcher` : `${path.basename(laco)} existe mas o launcher não o sobe`);
    const codigo = repo ? arquivosJs(path.join(repo, 'src')).map(lerTexto) : [];
    const lePedidos = codigo.some((t) => /comandosPendentes|processarComandos/.test(t)), fazPerguntas = codigo.some((t) => /registrarPergunta\(/.test(t));
    item(3, 'caixa-comandos', rt?.comandos === true && lePedidos, rt?.comandos !== true ? 'não declara runtime.comandos: o pedido do Victor só fica registrado, ninguém lê' : lePedidos ? 'declara runtime.comandos e o código do andar lê os pedidos (comandosPendentes)' : 'declara runtime.comandos mas nenhum código do andar lê os pedidos: a flag mente');
    item(3, 'caixa-perguntas', fazPerguntas, fazPerguntas ? 'os agentes do andar perguntam ao Victor pela caixa (3 opções)' : 'nenhum agente do andar pergunta ao Victor pela caixa (vídeo parado, escolha, permissão)');
    const lerEquipe = repo ? arquivosJs(repo).filter((f) => !f.includes(`${path.sep}test${path.sep}`)).some((f) => /lerEquipe/.test(lerTexto(f))) : false;
    item(3, 'equipe', rt?.equipe_controle === true && lerEquipe, rt?.equipe_controle !== true ? 'sem botão de equipe (runtime.equipe_controle): não dá para pôr o andar em espera' : lerEquipe ? 'botão de equipe e o laço respeita a espera' : 'declara equipe_controle mas o laço não lê equipe.json: a flag mente');
  }
  return resultado(andar, itens);
}

function resultado(andar, itens, nota = null) {
  let nivel = -1;
  for (let n = 0; n < NIVEIS.length; n++) { const doNivel = itens.filter((i) => i.nivel === n); if (!doNivel.length || !doNivel.every((i) => i.ok)) break; nivel = n; }
  return { id: andar.id, numero: andar.numero, nome: andar.nome, status: andar.status, nivel, nivel_nome: nivel >= 0 ? NIVEIS[nivel] : 'sem papel', itens, falta: itens.filter((i) => !i.ok).map((i) => `${i.id}: ${i.detalhe}`), nota };
}

// flag declarada sem evidência = mentira (o teste e o `npm run contrato` apontam)
export function mentiras(r) {
  return r.itens.filter((i) => !i.ok && /a flag mente/.test(i.detalhe)).map((i) => `${r.id}/${i.id}: ${i.detalhe}`);
}

export function conformidadeDoPredio({ raiz, andares, launcher = null }) {
  return andares.map((a) => conformidade(a, { raiz, launcher, todos: andares })).sort((a, b) => b.numero - a.numero);
}
