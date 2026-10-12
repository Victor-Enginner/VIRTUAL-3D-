// Ritmo de envio: teto diário, espera aleatória entre mensagens, só em horário comercial.
// Tudo no horário local da máquina. Função pura: recebe `agora` e `aleatorio` para ser testável.

export function inicioDoDia(d) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

function dentroDaJanela(d, cfg) {
  const h = d.getHours() + d.getMinutes() / 60;
  return cfg.dias_semana.includes(d.getDay()) && h >= cfg.janela_inicio_h && h < cfg.janela_fim_h;
}

// Próximo começo de janela estritamente depois do dia de `d` (ou no próprio dia, se ainda não abriu).
function proximaAbertura(d, cfg, aleatorio) {
  const x = new Date(d);
  const jitterMin = Math.floor(aleatorio() * 15); // não começa todo dia no mesmo minuto
  for (let i = 0; i < 8; i++) {
    const abre = new Date(x);
    abre.setHours(cfg.janela_inicio_h, jitterMin, 0, 0);
    if (cfg.dias_semana.includes(abre.getDay()) && abre > d) return abre;
    x.setDate(x.getDate() + 1);
  }
  throw new Error('nenhum dia da semana habilitado para envio');
}

export function intervaloAleatorioMs(cfg, aleatorio = Math.random) {
  const min = cfg.intervalo_min_s, max = Math.max(cfg.intervalo_max_s, min);
  return Math.round((min + aleatorio() * (max - min)) * 1000);
}

// ---------- proteção do número (chip novo, falhas, vários chips)
// Aquecimento: chip novo começa baixo e sobe por degraus até o teto. Número novo mandando muito para desconhecidos
// é o padrão que mais leva a bloqueio; a curva é conservadora de propósito e configurável em `cfg.aquecimento`.
export const AQUECIMENTO_PADRAO = [[3, 5], [7, 10], [14, 20], [21, 30]]; // [até o dia N, máximo por dia]; depois: teto

export function limiteDoChip(cfg, inicioChip, agora) {
  if (!inicioChip) return cfg.limite_diario; // chip sem data de início = já aquecido (decisão do operador)
  const dias = Math.floor((inicioDoDia(agora) - inicioDoDia(new Date(inicioChip))) / 86_400_000) + 1;
  const degrau = (cfg.aquecimento || AQUECIMENTO_PADRAO).find(([ate]) => dias <= ate);
  return Math.min(cfg.limite_diario, degrau ? degrau[1] : cfg.limite_diario);
}

// Disjuntor: olha os últimos envios do chip. Falha demais ou bloqueio = pausa o chip antes que o WhatsApp pause.
// Só conta envio com desfecho conhecido; "enviado" sem retorno ainda não diz nada.
export function saudeDoChip(desfechos, { minimo = 10, max_falha = 0.2 } = {}) {
  const conhecidos = desfechos.filter((d) => ['entregue', 'lida', 'respondida', 'falhou', 'bloqueado'].includes(d));
  if (conhecidos.includes('bloqueado')) return { pausar: true, motivo: 'um contato bloqueou o número: pausa de 24 h' };
  if (conhecidos.length < minimo) return { pausar: false };
  const falha = conhecidos.filter((d) => d === 'falhou').length / conhecidos.length;
  return falha > max_falha
    ? { pausar: true, motivo: `${Math.round(falha * 100)}% de falha nos últimos ${conhecidos.length} envios: pausa de 24 h` }
    : { pausar: false };
}

// Vários chips: manda pelo que está saudável, liberado e com MENOS envios hoje (divide o volume, não esgota um só).
export function escolherChip(chips, agora) {
  return chips
    .filter((c) => !c.pausado_ate || new Date(c.pausado_ate) <= agora)
    .filter((c) => c.enviados_hoje < c.limite_hoje)
    .sort((a, b) => a.enviados_hoje / a.limite_hoje - b.enviados_hoje / b.limite_hoje)[0] || null;
}

// Devolve { pode: true } ou { pode: false, proximo: Date, motivo }.
// `limiteHoje` (opcional) = limite do chip já com aquecimento; sem ele vale o teto da configuração.
export function avaliarEnvio({ agora, enviadosHoje, proximoPermitido, cfg, aleatorio = Math.random, limiteHoje = cfg.limite_diario }) {
  if (enviadosHoje >= limiteHoje) {
    const amanha = inicioDoDia(agora);
    amanha.setDate(amanha.getDate() + 1);
    const motivo = limiteHoje < cfg.limite_diario ? `aquecimento do chip: ${limiteHoje} por dia hoje` : `limite de ${cfg.limite_diario} por dia atingido`;
    return { pode: false, proximo: proximaAbertura(new Date(amanha.getTime() - 1), cfg, aleatorio), motivo };
  }
  if (!dentroDaJanela(agora, cfg)) return { pode: false, proximo: proximaAbertura(agora, cfg, aleatorio), motivo: 'fora do horário de envio' };
  if (proximoPermitido && agora < proximoPermitido) {
    if (dentroDaJanela(proximoPermitido, cfg)) return { pode: false, proximo: proximoPermitido, motivo: 'aguardando intervalo entre mensagens' };
    return { pode: false, proximo: proximaAbertura(proximoPermitido, cfg, aleatorio), motivo: 'intervalo passa do horário de hoje' };
  }
  return { pode: true };
}
