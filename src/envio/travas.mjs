// Pilha de travas do envio (subsunção, Brooks): camadas reativas em ordem de prioridade; a PRIMEIRA que segura
// vence e as de baixo nem são olhadas. Antes a ordem estava espalhada em `despachar` (src/agentes.mjs) e no
// ritmo (politica.mjs); aqui ela é dado e tem teste de ordem (test/travas.test.mjs).
//
// Ordem (o que protege uma pessoa vem antes do que protege o ritmo):
//   opt_out     o contato pediu para não receber: nada sai, nunca
//   aprovacao   o que está para sair não é o que o Victor aprovou (hash, src/envio/aprovacao.mjs)
//   so_escuta   modo padrão: o Leo não envia sozinho
//   conexao     restrição da conta ou laço de reconexão do WhatsApp
//   sessao      WhatsApp desconectado
//   ritmo       teto diário, janela de horário e intervalo entre mensagens (politica.mjs)
export const ORDEM_DAS_TRAVAS = ['opt_out', 'aprovacao', 'so_escuta', 'conexao', 'sessao', 'ritmo'];

// `checagens`: { nome: () => falsy (livre) | texto (motivo) | { motivo, ...extra } }, pode ser async.
// Só roda a checagem de uma trava depois que as anteriores liberaram; trava sem checagem é ignorada.
export async function primeiraTrava(checagens) {
  for (const trava of ORDEM_DAS_TRAVAS) {
    const r = await checagens[trava]?.();
    if (r) return { trava, ...(typeof r === 'string' ? { motivo: r } : r) };
  }
  return null;
}
