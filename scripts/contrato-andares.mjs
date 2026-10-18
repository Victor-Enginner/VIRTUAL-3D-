// npm run contrato — o que cada andar já tem para ser conversado e administrado pela caixa do prédio (nível medido no disco, src/contrato-andar.mjs).
// Sai com código 1 se algum andar declarar uma flag sem evidência (a flag "mente"). Nível baixo não é erro: é a lista do que falta.
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { carregarAndares } from '../src/torre.mjs';
import { NIVEIS, conformidadeDoPredio, mentiras } from '../src/contrato-andar.mjs';

const raiz = fileURLToPath(new URL('..', import.meta.url));
const lista = conformidadeDoPredio({ raiz, andares: carregarAndares(), launcher: path.resolve(raiz, '..', '..', 'tools', 'atalhos', 'iniciar-alethe.bat') });
console.log(`Níveis: ${NIVEIS.map((n, i) => `${i}=${n}`).join('  ')}\n`);
for (const r of lista) {
  console.log(`Andar ${String(r.numero).padStart(2)}  ${r.nome.padEnd(28)} nível ${r.nivel} (${r.nivel_nome})${r.nota ? `  — ${r.nota}` : ''}`);
  for (const i of r.itens) console.log(`    ${i.ok ? 'ok ' : 'FALTA'} N${i.nivel} ${i.id.padEnd(14)} ${i.detalhe}`);
}
const mentem = lista.flatMap(mentiras);
if (mentem.length) { console.error(`\nFLAG SEM EVIDÊNCIA:\n${mentem.join('\n')}`); process.exitCode = 1; }
