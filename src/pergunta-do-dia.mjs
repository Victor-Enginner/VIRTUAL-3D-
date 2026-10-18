// A Alva pergunta ao Victor "O que vamos prospectar hoje?" com 3 caixinhas (o mesmo de digitar o comando no Painel, só que num toque).
// Só dado do banco: a última busca, os ramos que já foram varridos e os que nunca foram. Nenhum modelo escolhe nada aqui.
// Regra do Paraíso (CLAUDE.md): a equipe sobe em espera e SÓ trabalha depois de um comando ou "Retomar": a pergunta só aparece com a equipe em espera
// e, sem resposta, não acontece nada. Quem executa a opção escolhida é o interpretador de comandos do prédio (server.mjs), como se ele tivesse digitado.
import { NICHOS } from './nichos.mjs';
import { lerCaixa, registrarPergunta } from './caixa.mjs';

const PAIS_POR_CODIGO = { PT: 'Portugal', PY: 'Paraguai' }; // o país vai por extenso na frase: o interpretador entende "Lisboa Portugal"
export const diaLocal = (d) => d.toLocaleDateString('sv-SE'); // AAAA-MM-DD no fuso da máquina

const lugarDe = (v) => `${v.cidade}${(v.pais ?? 'BR') === 'BR' ? ` ${v.uf}` : ` ${PAIS_POR_CODIGO[v.pais] ?? v.pais}`}`;

// até 3 caminhos para o dia, cada um com a frase exata que o comando do Painel receberia (valor = "cmd:<frase>")
export function opcoesDoDia(db, { nichos = NICHOS } = {}) {
  const ultima = db.prepare('SELECT * FROM varreduras ORDER BY COALESCE(ultima_execucao, criado_em) DESC LIMIT 1').get();
  if (!ultima) return [];
  const rotulo = (id) => nichos[id]?.rotulo ?? id;
  const termo = (id) => nichos[id]?.maps ?? id;
  const usados = new Set(db.prepare('SELECT DISTINCT nicho FROM varreduras').all().map((r) => r.nicho));
  const opcoes = [{ valor: 'cmd:busca mais empresas', rotulo: `Mais um lote: ${rotulo(ultima.nicho)} em ${ultima.cidade}`, efeito: 'continua de onde parou: o Atlas busca o próximo lote da busca atual' }];
  if ((ultima.pais ?? 'BR') === 'BR' && /^[A-Z]{2}$/.test(ultima.uf)) {
    opcoes.push({ valor: `cmd:varre ${termo(ultima.nicho)} em ${ultima.uf} inteiro`, rotulo: `${rotulo(ultima.nicho)} em ${ultima.uf} inteiro`, efeito: 'o Atlas escolhe a cidade pelo que já aprendeu e vai de uma em uma' });
  }
  const novo = Object.keys(nichos).find((id) => !usados.has(id));
  if (novo) opcoes.push({ valor: `cmd:varre ${termo(novo)} em ${lugarDe(ultima)}`, rotulo: `Ramo novo: ${rotulo(novo)} em ${ultima.cidade}`, efeito: 'ramo que ainda não foi varrido; a Nova aprende a cada decisão sua' });
  return opcoes;
}

// registra a pergunta do dia UMA vez (chave = dia local). Devolve a pergunta ou null (já perguntou hoje, equipe ativa, ou o banco não tem busca nenhuma).
export function perguntarDoDia({ db, dir, agora = new Date(), equipeEmEspera = true, nichos = NICHOS }) {
  if (!equipeEmEspera) return null; // equipe já trabalhando: ele já começou o dia
  const chave = `prospeccao:${diaLocal(agora)}`;
  if (lerCaixa(dir, { limite: 300 }).some((p) => p.contexto?.chave === chave)) return null;
  const opcoes = opcoesDoDia(db, { nichos });
  if (!opcoes.length) return null;
  while (opcoes.length < 3) opcoes.push({ valor: 'cmd:nada', rotulo: 'Hoje não varrer', efeito: 'a equipe segue em espera; você comanda quando quiser' });
  return registrarPergunta(dir, { agente: 'alva', texto: 'O que vamos prospectar hoje?', opcoes: opcoes.slice(0, 3), origem: 'prospeccao', contexto: { chave, tipo: 'prospeccao', dia: diaLocal(agora) } }, agora);
}
