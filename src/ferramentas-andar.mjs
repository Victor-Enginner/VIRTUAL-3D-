// Ferramentas REAIS de um andar (menu em forma de jogo na sala 3D). A lista vive em andares/<id>/ferramentas.json e só entra ali
// o que existe de verdade nesta máquina (porta registrada em PORTAS.md). O estado "no ar" é medido na hora, nunca escrito à mão.
// Só endereços locais: o menu não leva o navegador a lugar nenhum fora de 127.0.0.1.
import fs from 'node:fs';
import path from 'node:path';

const LOCAL = /^http:\/\/(127\.0\.0\.1|localhost)(:\d{2,5})?(\/|$)/;

export function lerFerramentas(pasta) {
  let lista;
  try { lista = JSON.parse(fs.readFileSync(path.join(pasta, 'ferramentas.json'), 'utf8')).ferramentas; } catch { return []; }
  if (!Array.isArray(lista)) return [];
  // `planejada: true` = ferramenta que o Victor vai usar mas que ainda não tem endereço local; aparece no menu dizendo o que falta, nunca como "no ar"
  return lista.filter((f) => f?.id && f.nome && (LOCAL.test(f.url || '') || (f.planejada === true && f.falta))).map((f) => ({
    id: String(f.id), nome: String(f.nome), para_que: String(f.para_que || ''), icone: String(f.icone || 'ferramenta'), como_ligar: f.como_ligar ? String(f.como_ligar) : null,
    ...(f.planejada === true ? { planejada: true, falta: String(f.falta), url: null } : { planejada: false, falta: null, url: f.url }) }));
}

// Sonda cada ferramenta (GET com tempo curto). Qualquer resposta HTTP conta como "no ar"; erro ou tempo esgotado, "desligada".
export async function sondar(ferramentas, { buscar = fetch, limiteMs = 700 } = {}) {
  return Promise.all(ferramentas.map(async (f) => {
    if (f.planejada) return { ...f, no_ar: null }; // não existe ainda: não tem o que sondar
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), limiteMs);
    try { await buscar(f.url, { signal: ctl.signal, redirect: 'manual' }); return { ...f, no_ar: true }; }
    catch { return { ...f, no_ar: false }; }
    finally { clearTimeout(t); }
  }));
}
