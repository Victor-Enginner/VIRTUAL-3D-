// Mini-site de demonstração (item 101 do roadmap): uma ferramenta da Maia (domínio Escrita), opcional e desligada
// por padrão. Depois que a mensagem do lead está pronta, o Repass monta um site de exemplo com o nome e os fatos do
// próprio lead, para o Victor mostrar antes de vender. Nada sai do PC: o resultado é um arquivo e uma linha no banco.
//
// Regras do projeto que esta etapa cumpre:
//   · não cria nó nem aresta no grafo: é a ferramenta `repass` do T4 (declarada em tocomas/grafo.mjs);
//   · NUNCA atrapalha a mensagem: qualquer falha vira uma linha "falhou" e um aviso, nunca uma exceção;
//   · só fatos do domínio Escrita (`visao`), e nada é inventado (src/repass.mjs recusa lead incompleto);
//   · só para leads do Brasil: o Repass escreve em português do Brasil e coloca +55 no telefone;
//   · gera uma vez por lead: quem já tem site pronto não é refeito.
import { agora, lerAjustes } from './db.mjs';
import { registrar } from './eventos.mjs';
import { visao } from './tocomas/grafo.mjs';
import { repassConfigurado, siteDeDemonstracao } from './repass.mjs';

export const STATUS_DEMONSTRACAO = ['pronta', 'falhou', 'nao_se_aplica'];

export function lerDemonstracao(db, leadId) {
  return db.prepare('SELECT status, arquivo, template, pack, motivo, em FROM demonstracoes WHERE lead_id = ?').get(leadId) ?? null;
}

function gravar(db, leadId, { status, arquivo = null, template = null, pack = null, motivo = null }) {
  db.prepare(`INSERT INTO demonstracoes (lead_id, status, arquivo, template, pack, motivo, em) VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(lead_id) DO UPDATE SET status = excluded.status, arquivo = excluded.arquivo, template = excluded.template,
      pack = excluded.pack, motivo = excluded.motivo, em = excluded.em`).run(leadId, status, arquivo, template, pack, motivo, agora());
  return lerDemonstracao(db, leadId);
}

// `ctx.usar` anota a ferramenta no relatório de fidelidade do job; `gerar` só existe para os testes trocarem o Repass.
export async function gerarDemonstracao(db, leadId, ctx = {}, gerar = siteDeDemonstracao) {
  try {
    const demo = lerAjustes(db).demonstracao;
    if (!demo?.ativa) return null;
    if (lerDemonstracao(db, leadId)?.status === 'pronta') return lerDemonstracao(db, leadId);
    const lead = visao(db.prepare('SELECT * FROM leads WHERE id = ?').get(leadId), 'escrita');
    if (!lead) return null;
    if ((lead.pais || 'BR') !== 'BR') {
      return gravar(db, leadId, { status: 'nao_se_aplica', motivo: 'o Repass gera sites em português do Brasil; este lead é de outro país' });
    }
    if (gerar === siteDeDemonstracao && !repassConfigurado()) {
      return gravar(db, leadId, { status: 'falhou', motivo: 'o Repass não está instalado neste PC' });
    }
    ctx.usar?.('repass');
    const r = await gerar(lead, { pack: demo.pack });
    if (!r.ok) {
      registrar(db, 'maia', 'aviso', `${lead.nome}: não consegui montar o mini-site (${String(r.motivo).slice(0, 140)})`, { lead_id: leadId });
      return gravar(db, leadId, { status: 'falhou', motivo: String(r.motivo).slice(0, 300) });
    }
    registrar(db, 'maia', 'demonstracao', `Mini-site de demonstração pronto para ${lead.nome} (modelo ${r.template}, estilo ${r.pack})`, { lead_id: leadId, dados: { template: r.template, pack: r.pack } });
    return gravar(db, leadId, { status: 'pronta', arquivo: r.arquivo, template: r.template, pack: r.pack });
  } catch (e) {
    try { return gravar(db, leadId, { status: 'falhou', motivo: String(e.message).slice(0, 300) }); } catch { return null; }
  }
}
