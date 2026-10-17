// Repass: o ÚNICO ponto que conhece o construtor de sites do Victor (Repass AI). O resto do sistema chama
// `siteDeDemonstracao(lead)` e recebe um resultado simples; trocar o construtor é reescrever só este arquivo.
//
// O Repass fala MCP (JSON-RPC por linha, stdio). Aqui sobe um servidor por chamada, pergunta e fecha: sem processo
// preso, sem porta aberta, sem dependência. O Repass continua só de LEITURA para nós: ele grava os sites na pasta de
// saída dele (REPASS_SAIDA_DIR, padrão O:/data/repass-sites), nunca dentro do repositório do Repass nem deste.
//
// Regras do projeto que valem aqui:
//   · nunca inventar dado de lead: campo ausente vira ausente; lead sem o mínimo NÃO chama o Repass;
//   · texto devolvido pelo Repass é DADO: só devolvemos os campos que conhecemos, nada vira instrução;
//   · o movimento (GSAP/Anime.js) fica desligado por padrão: a demonstração é para o Victor ver, não para animar.
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';

const PYTHON_PADRAO = 'C:/Users/User/AppData/Local/Programs/Python/Python312/python.exe';
const SCRIPT_PADRAO = 'O:/DEV/A JORNADA/PROJETOS/Repass-Ai/backend/repass_mcp.py';
const PACK_PADRAO = 'victor';
const TEMPO_PADRAO_MS = 120_000; // compilar sem capa em vídeo leva segundos; a capa em vídeo leva ~2 min na 1ª vez

// REPASS_MCP_COMANDO: lista JSON (["python","caminho.py"]) para trocar o servidor, usado nos testes.
export function comandoDoRepass(env = process.env) {
  if (env.REPASS_MCP_COMANDO) {
    const c = JSON.parse(env.REPASS_MCP_COMANDO);
    if (!Array.isArray(c) || !c.length || !c.every((p) => typeof p === 'string')) throw new Error('REPASS_MCP_COMANDO inválido');
    return c;
  }
  return [env.REPASS_PYTHON || PYTHON_PADRAO, env.REPASS_MCP || SCRIPT_PADRAO];
}

export function repassConfigurado(env = process.env) {
  if (env.REPASS_MCP_COMANDO) return true;
  return existsSync(env.REPASS_PYTHON || PYTHON_PADRAO) && existsSync(env.REPASS_MCP || SCRIPT_PADRAO);
}

// "5516997001122" → "16997001122"; o Repass acrescenta o +55 sozinho.
const semDDI = (tel) => {
  const d = String(tel ?? '').replace(/\D/g, '');
  if (!d) return null;
  return d.startsWith('55') && (d.length === 12 || d.length === 13) ? d.slice(2) : d;
};

// Do formato do lead daqui para o do Repass. Só passa o que existe: nada é inventado.
export function leadParaRepass(lead) {
  const nome = (lead?.nome ?? '').trim();
  const categoria = (lead?.categoria || lead?.nicho || '').trim();
  const cidade = (lead?.cidade ?? '').trim();
  const estado = (lead?.uf ?? '').trim();
  const faltam = [['nome', nome], ['categoria', categoria], ['cidade', cidade], ['uf', estado]].filter(([, v]) => !v).map(([k]) => k);
  if (faltam.length) return { erro: `lead sem ${faltam.join(', ')}: o Repass não é chamado com dado inventado` };
  const saida = { nome, categoria, cidade, estado };
  const tel = semDDI(lead.telefone);
  if (tel) saida.telefone = tel;
  if (lead.endereco) saida.endereco = String(lead.endereco);
  if (lead.rating != null) saida.avaliacao = Number(lead.rating);
  if (lead.avaliacoes != null) saida.reviewsCount = Number(lead.avaliacoes);
  return { lead: saida };
}

// Cliente MCP mínimo: initialize → tools/call → fecha. Resolve com o JSON que a ferramenta devolveu.
export function chamarFerramenta(nome, argumentos, { comando = comandoDoRepass(), tempoMs = TEMPO_PADRAO_MS } = {}) {
  return new Promise((resolve, reject) => {
    const filho = spawn(comando[0], comando.slice(1), { stdio: ['pipe', 'pipe', 'ignore'], windowsHide: true });
    let buffer = '';
    let terminou = false;
    const fim = (fn, v) => { if (terminou) return; terminou = true; clearTimeout(relogio); filho.kill(); fn(v); };
    const relogio = setTimeout(() => fim(reject, new Error(`Repass: tempo esgotado (${tempoMs} ms) em ${nome}`)), tempoMs);
    const enviar = (id, method, params) => filho.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n');
    filho.on('error', (e) => fim(reject, new Error(`Repass: não foi possível iniciar o servidor (${e.message})`)));
    filho.on('exit', () => fim(reject, new Error('Repass: o servidor encerrou antes de responder')));
    filho.stdout.setEncoding('utf8');
    filho.stdout.on('data', (pedaco) => {
      buffer += pedaco;
      let i;
      while ((i = buffer.indexOf('\n')) >= 0) {
        const linha = buffer.slice(0, i).trim();
        buffer = buffer.slice(i + 1);
        if (!linha) continue;
        let msg;
        try { msg = JSON.parse(linha); } catch { continue; }
        if (msg.id === 1) enviar(2, 'tools/call', { name: nome, arguments: argumentos });
        else if (msg.id === 2) {
          if (msg.error) return fim(reject, new Error(`Repass: ${msg.error.message}`));
          const texto = msg.result?.content?.[0]?.text ?? '';
          if (msg.result?.isError) return fim(reject, new Error(`Repass: ${texto.slice(0, 300)}`));
          try { fim(resolve, JSON.parse(texto)); } catch { fim(reject, new Error('Repass: resposta que não é JSON')); }
        }
      }
    });
    enviar(1, 'initialize', { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'prospector', version: '0.1.0' } });
  });
}

// Gera o site de demonstração de um lead e devolve só o que sabemos usar.
// `opcoes`: { pack, template, movimento, capaEmVideo } — tudo opcional; sem pack vale o do Victor.
export async function siteDeDemonstracao(lead, opcoes = {}, ambiente = {}) {
  const convertido = leadParaRepass(lead);
  if (convertido.erro) return { ok: false, motivo: convertido.erro };
  const argumentos = { lead: convertido.lead, pack: opcoes.pack || PACK_PADRAO };
  if (opcoes.template) argumentos.template = opcoes.template;
  if (opcoes.movimento) argumentos.motion = true;
  if (opcoes.capaEmVideo) argumentos.hero_video = true;
  try {
    const r = await chamarFerramenta('repass_compilar_site', argumentos, { tempoMs: opcoes.capaEmVideo ? 600_000 : TEMPO_PADRAO_MS, ...ambiente });
    if (r?.status !== 'success' || typeof r.output_html_file !== 'string') return { ok: false, motivo: 'o Repass não devolveu um site' };
    return { ok: true, arquivo: r.output_html_file, template: String(r.template ?? ''), pack: String(r.pack ?? ''), capaEmVideo: r.capa_em_video === true };
  } catch (e) {
    return { ok: false, motivo: e.message };
  }
}
