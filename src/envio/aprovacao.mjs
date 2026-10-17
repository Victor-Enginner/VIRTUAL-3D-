// Aprovação amarrada por hash (docs/estudos/24-harness-pesquisa.md, H1/H2; arXiv 2609.38983, 2610.15137):
// o que o Victor aprova é {lead, telefone, texto}. No envio o código recalcula o hash com o que ESTÁ para sair e
// recusa se algo mudou depois da aprovação (texto editado no banco, telefone do lead trocado por uma nova varredura).
import crypto from 'node:crypto';

export const hashDaAprovacao = ({ leadId, telefone, texto }) =>
  crypto.createHash('sha256').update(JSON.stringify([String(leadId), String(telefone), String(texto)])).digest('hex');

// `envio` = linha de envios; `lead` = linha de leads. Devolve null se confere, ou o motivo da recusa.
// Envio sem hash (aprovado antes da migração 14 e sem preenchimento) não pode ser verificado: recusa por segurança.
export function conferirAprovacao(envio, lead) {
  if (!envio.hash_aprovado) return 'aprovação sem hash: reaprove a mensagem';
  const agora = hashDaAprovacao({ leadId: envio.lead_id, telefone: lead?.telefone ?? '', texto: envio.texto });
  return agora === envio.hash_aprovado ? null : 'o texto ou o telefone mudou depois da sua aprovação: reaprove';
}
