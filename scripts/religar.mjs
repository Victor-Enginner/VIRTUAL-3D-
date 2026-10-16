// Supervisor do servidor (prédio 24/7): se o servidor cair, religa sozinho e a equipe volta como estava
// (RELIGANDO=1, ver criarOrquestrador em src/agentes.mjs). Substitui o laço do servidor-com-religar.cmd (16/10/2026):
// lá o `timeout /t 3` falhava sem console e virava laço quente sem espera; aqui a espera é código e tem teste
// (test/religar-processo.test.mjs mata o processo de verdade e mede a volta).
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CONFIG, ROOT } from '../src/config.mjs';

export const ESPERA_MIN_MS = 1000;
export const ESPERA_MAX_MS = 30_000;
export const VIDA_ESTAVEL_MS = 30_000;

// Queda isolada (servidor viveu bem) religa rápido. Queda logo na subida é laço de erro: a espera dobra até 30 s,
// para não queimar CPU nem encher o log, e volta ao mínimo assim que o servidor fica de pé de novo.
export function proximaEspera(anteriorMs, viveuMs) {
  if (viveuMs >= VIDA_ESTAVEL_MS || !anteriorMs) return ESPERA_MIN_MS;
  return Math.min(ESPERA_MAX_MS, anteriorMs * 2);
}

const LOG = path.join(CONFIG.dataDir, 'servidor.log');
function anotar(texto) {
  const linha = `${new Date().toISOString()} supervisor: ${texto}`;
  console.log(linha);
  try { fs.mkdirSync(CONFIG.dataDir, { recursive: true }); fs.appendFileSync(LOG, linha + '\n'); } catch { /* sem disco: só o console */ }
}

export function supervisionar() {
  let espera = 0;
  let religando = false; // 1a subida: equipe em espera (regra). Depois de uma queda: volta como estava.
  let encerrando = false;
  let filho = null;

  function subir() {
    const inicio = Date.now();
    filho = spawn(process.execPath, ['src/server.mjs'], { cwd: ROOT, env: { ...process.env, RELIGANDO: religando ? '1' : '0' }, stdio: 'inherit' });
    filho.on('exit', (codigo, sinal) => {
      if (encerrando) return;
      espera = proximaEspera(espera, Date.now() - inicio);
      anotar(`servidor parou (${sinal ?? `código ${codigo}`}) depois de ${Math.round((Date.now() - inicio) / 1000)} s; religando em ${espera / 1000} s`);
      religando = true;
      setTimeout(subir, espera);
    });
  }

  // desligar o supervisor desliga o servidor junto (fechar a janela no Windows já derruba os dois)
  for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => { encerrando = true; filho?.kill(); process.exit(0); });
  subir();
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) supervisionar();
