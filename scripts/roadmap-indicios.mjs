// node scripts/roadmap-indicios.mjs — itens do docs/ROADMAP.md sem ✅ que citam um nome (entre crases) que existe em src/ ou test/.
// É só INDÍCIO: cada item listado precisa ser conferido (código + teste) antes de ganhar ✅.
import fs from 'node:fs';

const roadmap = fs.readFileSync('docs/ROADMAP.md', 'utf8');
const codigo = ['src', 'test'].flatMap((d) => fs.readdirSync(d, { recursive: true }).filter((f) => /\.m?js$/.test(f))
  .map((f) => fs.readFileSync(`${d}/${f}`, 'utf8'))).join('\n');
const escapar = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

let cat = null;
roadmap.split('\n').forEach((linha, i) => {
  const h = linha.match(/^### ([A-J])\. /);
  if (h) { cat = h[1]; return; }
  if (/^## /.test(linha) && !/215 melhorias/.test(linha)) cat = null;
  const it = linha.match(/^(\d+)\. (.+)/);
  if (!cat || !it || /✅/.test(linha)) return;
  const nomes = [...it[2].matchAll(/`([A-Za-z_][\w.]{2,})`/g)].map((m) => m[1].split('.').pop());
  const achados = nomes.filter((n) => new RegExp(`\\b${escapar(n)}\\b`).test(codigo));
  if (achados.length) console.log(`linha ${i + 1} [${cat}${it[1]}] ${it[2].slice(0, 120)}\n    achado no código: ${achados.join(', ')}`);
});
