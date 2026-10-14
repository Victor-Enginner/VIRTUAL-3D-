// Agente em Markdown ("agente/2") — fundação da Torre no modelo do agency-agents (github.com/msitarzewski/agency-agents, MIT):
// divisão = andar (andares/<andar>/agentes/), agente = um .md com cabeçalho e seções fixas, legível por gente E por código.
// O que o agency-agents não tem e nós exigimos: um bloco "## Contrato" (JSON) validado pelo agente/1 (src/especificacao.mjs):
// habilidades, permissões, o que precisa da aprovação do Victor e o teste que prova o agente. Persona sem contrato não entra.
// Base teórica: agente descrito em Markdown que o runtime valida (arXiv 2608.28027); capacidade segue a fonte (2609.14631).
import fs from 'node:fs';
import path from 'node:path';
import { validar as validarContrato } from './especificacao.mjs';

export const FORMATO_MD = 'agente/2';
export const CABECALHO = ['id', 'name', 'description', 'color', 'emoji', 'vibe', 'andar', 'base'];
export const SECOES = ['Identidade e memória', 'Missão', 'Regras inegociáveis', 'Processo', 'Entregáveis', 'Métricas de sucesso', 'Contrato'];

// cabeçalho no formato do agency-agents: "chave: valor" entre linhas "---" (só texto simples, sem YAML aninhado)
export function lerMarkdown(texto) {
  const m = String(texto).match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
  if (!m) return { cabecalho: null, secoes: {}, erros: ['falta o cabeçalho entre linhas ---'] };
  const cabecalho = {};
  for (const linha of m[1].split(/\r?\n/)) {
    const k = linha.match(/^([a-z_]+):\s*(.*)$/i);
    if (k) cabecalho[k[1]] = k[2].trim();
  }
  const secoes = {};
  let atual = null;
  for (const linha of m[2].split(/\r?\n/)) {
    const h = linha.match(/^##\s+(.+?)\s*$/); // "## 🧠 Identidade e memória" (o emoji na frente é opcional)
    if (h && !linha.startsWith('###')) { atual = SECOES.find((s) => h[1].endsWith(s)) || h[1]; secoes[atual] = ''; continue; }
    if (atual) secoes[atual] += `${linha}\n`;
  }
  return { cabecalho, secoes, erros: [] };
}

export function validarMarkdown(texto) {
  const { cabecalho, secoes, erros } = lerMarkdown(texto);
  if (!cabecalho) return { erros };
  for (const k of CABECALHO) if (!cabecalho[k]) erros.push(`cabeçalho sem "${k}"`);
  if (cabecalho.color && !/^#[0-9a-f]{6}$/i.test(cabecalho.color)) erros.push('color tem que ser #rrggbb');
  for (const s of SECOES) if (!(s in secoes) || !secoes[s].trim()) erros.push(`falta a seção "${s}"`);
  let contrato = null;
  const bloco = secoes.Contrato?.match(/```json\s*([\s\S]*?)```/);
  if (!bloco) erros.push('a seção Contrato precisa de um bloco ```json```');
  else {
    try { contrato = JSON.parse(bloco[1]); } catch (e) { erros.push(`Contrato não é JSON válido: ${e.message}`); }
    if (contrato) {
      if (contrato.id !== cabecalho.id) erros.push('o id do Contrato tem que ser o mesmo do cabeçalho');
      for (const e of validarContrato({ ...contrato, formato: 'agente/1' })) erros.push(`Contrato: ${e}`);
    }
  }
  // métrica inventada é o defeito nº 1 (lição do Dola e das personas do agency-agents): toda métrica diz como é medida
  for (const linha of (secoes['Métricas de sucesso'] || '').split('\n').filter((l) => /^\s*-/.test(l))) {
    if (!/medid|conta|\bteste\b|banco|evento|relatório|bancada|ficha/i.test(linha)) erros.push(`métrica sem forma de medir: "${linha.trim().slice(0, 60)}"`);
  }
  return { erros, cabecalho, secoes, contrato };
}

// todos os agentes de todos os andares (divisões)
export function carregarAgentesMd(raizAndares) {
  const lista = [];
  if (!fs.existsSync(raizAndares)) return lista;
  for (const andar of fs.readdirSync(raizAndares)) {
    const pasta = path.join(raizAndares, andar, 'agentes');
    if (!fs.existsSync(pasta)) continue;
    for (const f of fs.readdirSync(pasta).filter((x) => x.endsWith('.md'))) {
      const v = validarMarkdown(fs.readFileSync(path.join(pasta, f), 'utf8'));
      lista.push({ arquivo: `andares/${andar}/agentes/${f}`, andar, ...v });
    }
  }
  return lista;
}
