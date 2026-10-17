// Equipe de um andar: em espera (padrão) ou ativa. É o mesmo princípio do Paraíso ("a equipe sobe em espera, só trabalha depois
// que o Victor pede"), agora para andares que rodam fora deste servidor. O estado vive no runtime do andar (<runtime>/equipe.json),
// então o processo do andar (ex.: npm run nabu em andar-canais) lê o MESMO arquivo e recusa rodar enquanto estiver em espera.
// Só andares que declaram `runtime.equipe_controle: true` no andar.json têm esse controle; os outros não fingem ter.
import fs from 'node:fs';
import path from 'node:path';

export const controlavel = (andar) => Boolean(andar?.runtime?.equipe_controle);

export function lerEquipe(dir) {
  try {
    const e = JSON.parse(fs.readFileSync(path.join(dir, 'equipe.json'), 'utf8'));
    return { ativa: e.ativa === true, desde: e.desde ?? null };
  } catch { return { ativa: false, desde: null }; } // sem arquivo = nunca foi ativada = em espera
}

export function definirEquipe(dir, ativa, agora = new Date()) {
  if (typeof ativa !== 'boolean') throw new Error('"ativa" precisa ser true ou false');
  fs.mkdirSync(dir, { recursive: true });
  const e = { ativa, desde: agora.toISOString() };
  fs.writeFileSync(path.join(dir, 'equipe.json'), JSON.stringify(e, null, 2));
  return e;
}
