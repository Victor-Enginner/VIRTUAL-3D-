// A Alva avisa pela caixa quando o laço de um andar some (buraco 2 de docs/AUTONOMIA-SEM-ASSISTENTE.md: "ninguém avisa se um laço morrer").
// O laço de cada andar grava <runtime>/laco.json a cada rodada ("estou vivo"). Aqui o servidor confere esse batimento de tempos em tempos:
//   · passou de 30 min sem batimento E a equipe do andar está ATIVA → a Alva faz UMA pergunta com 3 caixinhas (nunca texto de modelo), na caixa do Paraíso, onde ela mora;
//   · equipe em espera não alarma: é o padrão ao subir (regra do projeto) e o andar só trabalha com pedido do Victor, então laço parado ali não é defeito;
//   · a pergunta não se repete enquanto estiver aberta nem depois de respondida no mesmo dia, e se encerra sozinha quando o laço volta a bater (ou a equipe vai para a espera);
//   · só vigia andar que lê pedidos (runtime.comandos) e tem botão de equipe (runtime.equipe_controle): sem os dois a pergunta não teria a saída "pôr em espera".
// O limite é o dobro da tolerância da caixa (BATIMENTO_MAX_MS = 15 min em rotas-caixa.mjs): aos 15 min a caixa só deixa de PROMETER leitura, aos 30 a Alva incomoda o Victor.
// O servidor NUNCA religa processo sozinho: subir laço e mexer no Windows é com o Victor (CLAUDE.md). A única ação possível é pôr a equipe em espera, e só se ele escolher
// essa caixinha (src/rotas-caixa.mjs). Se o servidor também estiver fora do ar, ninguém avisa: quem religa o servidor é o scripts/religar.mjs.
import fs from 'node:fs';
import path from 'node:path';
import { encerrarPergunta, lerCaixa, registrarPergunta } from './caixa.mjs';
import { controlavel, lerEquipe } from './equipe-andar.mjs';
import { diaLocal } from './pergunta-do-dia.mjs';

export const LIMITE_SEM_BATIMENTO_MS = 30 * 60_000;
export const CONFERE_A_CADA_MS = 5 * 60_000;
// computador que dormiu: o laço parou junto e volta logo ao acordar; sem esta carência o 1º tique depois do sono acusaria um laço que só está atrasado
const CARENCIA_APOS_SONO_MS = 10 * 60_000;

// as 3 caixinhas (`valor` é o que src/rotas-caixa.mjs executa); a única que mexe em algo é a 2ª, e mexe só na equipe desse andar
export const ACOES = { entendi: 'laco:entendi', espera: 'laco:espera', ignorar: 'laco:ignorar' };
export const OPCOES_DO_AVISO = [
  { valor: ACOES.entendi, rotulo: 'Entendi, religo eu', efeito: 'o laço é com você (o servidor não religa nada); a Alva não cobra de novo hoje' },
  { valor: ACOES.espera, rotulo: 'Pôr a equipe desse andar em espera', efeito: 'o andar só faz o que você pedir e a Alva para de cobrar esse laço' },
  { valor: ACOES.ignorar, rotulo: 'Ignorar por hoje', efeito: 'você sabe e não vai religar hoje; a Alva volta amanhã se continuar parado' },
];

// o andar entra na vigia só com os dois contratos (ler pedidos e ter botão de equipe)
export const vigiado = (andar) => andar?.runtime?.comandos === true && controlavel(andar);

// há quantos ms o laço bateu pela última vez; null = sem batimento legível (sem arquivo, JSON quebrado ou data inválida: conta como parado, igual a lacoVivo)
export function idadeDoBatimento(dir, agora = Date.now()) {
  try { const em = Date.parse(JSON.parse(fs.readFileSync(path.join(dir, 'laco.json'), 'utf8')).em); return Number.isFinite(em) ? Math.max(0, agora - em) : null; } catch { return null; }
}

export function situacaoDoLaco(dir, agora = Date.now()) {
  const idadeMs = idadeDoBatimento(dir, agora);
  return { idadeMs, equipeAtiva: lerEquipe(dir).ativa, parado: idadeMs === null || idadeMs > LIMITE_SEM_BATIMENTO_MS };
}

const curto = (s, n) => { const t = String(s ?? '').replace(/\s+/g, ' ').trim(); return t.length <= n ? t : `${t.slice(0, n - 1).trimEnd()}…`; };
const duracao = (ms) => { const min = Math.round(ms / 60_000); if (min < 120) return `${min} min`; const h = Math.round(min / 60); return h < 48 ? `${h} h` : `${Math.round(h / 24)} dias`; };

// texto fixo de template; o nome do andar é cortado para a pergunta nunca passar do limite da caixa (senão o registro falharia calado e ninguém seria avisado)
export function textoDoAviso(andar, idadeMs) {
  return `O laço do andar ${andar.numero ?? andar.id} (${curto(andar.nome, 50)}) ${idadeMs === null ? 'está sem sinal' : `não dá sinal há ${duracao(idadeMs)}`} e a equipe está ativa. O que faço?`;
}

// uma conferência. `dirDaCaixa(andar)` = pasta de runtime do andar (ou a de teste); a pergunta da Alva vai para a caixa do Paraíso, nunca para a pasta do andar
// (o andar é dono do próprio perguntas.jsonl: isolamento entre andares, arXiv 2609.39146). Devolve o que fez, para o teste e para o log.
export function avisarLacosParados({ andares, dirDaCaixa, agora = new Date() }) {
  const feito = { perguntadas: [], encerradas: [], erros: [] };
  const paraiso = andares.find((a) => a.id === 'paraiso');
  if (!paraiso) return feito; // sem Paraíso não há onde a Alva perguntar
  const dirAlva = dirDaCaixa(paraiso), dia = diaLocal(agora), porId = new Map(andares.map((a) => [a.id, a]));
  const existentes = lerCaixa(dirAlva, { limite: 500 }).filter((p) => p.contexto?.tipo === 'laco');
  const encerrar = (p, motivo) => { if (encerrarPergunta(dirAlva, p.id, motivo, agora)) feito.encerradas.push({ andar: p.contexto.andar, id: p.id, motivo }); };

  // pergunta aberta de um andar que saiu da vigia (sumiu do registro ou perdeu um dos contratos): perdeu o sentido
  for (const p of existentes) if (p.estado === 'aberta' && !vigiado(porId.get(p.contexto.andar))) encerrar(p, 'o andar deixou de ser vigiado');

  for (const andar of andares.filter(vigiado)) {
    try {
      const s = situacaoDoLaco(dirDaCaixa(andar), +agora);
      const doAndar = existentes.filter((p) => p.contexto.andar === andar.id), abertas = doAndar.filter((p) => p.estado === 'aberta');
      if (!s.equipeAtiva || !s.parado) { // o problema acabou: o laço voltou a bater ou o Victor pôs a equipe em espera
        for (const p of abertas) encerrar(p, s.equipeAtiva ? 'o laço voltou a bater' : 'a equipe do andar está em espera');
        continue;
      }
      const chave = `laco:${andar.id}:${dia}`;
      if (abertas.length || doAndar.some((p) => p.estado === 'respondida' && p.contexto.chave === chave)) continue; // uma por vez, e o que ele respondeu hoje vale o dia todo
      feito.perguntadas.push(registrarPergunta(dirAlva, { agente: 'alva', texto: textoDoAviso(andar, s.idadeMs), opcoes: OPCOES_DO_AVISO, origem: 'laco',
        contexto: { chave, tipo: 'laco', andar: andar.id, dia, idade_min: s.idadeMs === null ? null : Math.round(s.idadeMs / 60_000) } }, agora));
    } catch (e) { feito.erros.push(`${andar.id}: ${e.message}`); } // um andar com pasta ruim não pode calar o aviso dos outros
  }
  return feito;
}

// A vigia do servidor: `conferir` roda a cada 5 min (server.mjs). Guarda só o instante da conferência anterior, para reconhecer computador que dormiu.
export function criarVigiaDeLacos({ carregarAndares, dirDaCaixa, intervaloMs = CONFERE_A_CADA_MS, relogio = () => new Date(), erro = console.error }) {
  let anterior = null, carenciaAte = 0;
  const conferir = () => {
    const agora = relogio();
    try {
      if (anterior !== null && agora - anterior > 2.5 * intervaloMs) carenciaAte = +agora + CARENCIA_APOS_SONO_MS;
      anterior = agora;
      if (+agora < carenciaAte) return null;
      const feito = avisarLacosParados({ andares: carregarAndares(), dirDaCaixa, agora });
      if (feito.erros.length) erro('aviso de laço parado:', feito.erros.join('; '));
      return feito;
    } catch (e) { erro('aviso de laço parado:', e.message); return null; }
  };
  // sem conferência ao subir: o launcher sobe o servidor e os laços juntos, e o batimento de antes do reinício ainda é velho
  return { conferir, iniciar: () => setInterval(conferir, intervaloMs).unref() };
}
