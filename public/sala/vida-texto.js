// Texto do que o agente está fazendo, para o nome sobre ele e para a ficha. Módulo puro (sem three), testado no Node.
// `a` = { estado, bloco } de sala/vida.js; `status`/`tarefa` vêm do runtime do andar (estado.json).
export function textoDoEstado(a, status = 'ocioso', tarefa = null) {
  return {
    trabalhando: tarefa || 'Trabalhando',
    na_mesa: status === 'ocioso' ? 'Na mesa, aguardando a próxima pauta' : status,
    espera: 'Em espera: aguardando você ativar a equipe',
    ativa: ['ocioso', 'aguardando a próxima tarefa'].includes(status) ? 'Equipe ativa, na mesa' : status, // falhou/bloqueado/sem sinal continuam visíveis
    pausa: 'Tomando um café',
    apresentando: a.bloco?.atividade === 'reuniao' ? 'Conduz a reunião diária' : 'Apresentando',
    reuniao: 'Na reunião diária',
    rotina: a.bloco?.rotulo || 'Pausa',
  }[a.estado] || 'Na mesa';
}
