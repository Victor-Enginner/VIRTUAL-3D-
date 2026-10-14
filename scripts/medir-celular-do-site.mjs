// Mede, SEM GRAVAR, quantos leads sem celular têm um celular publicado em link no próprio site.
// Uso: node scripts/medir-celular-do-site.mjs            só mede (banco em modo somente leitura)
//      node scripts/medir-celular-do-site.mjs --gravar   grava como o Atlas faria (evento + fato) e reavalia os barrados
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { auditarSite } from '../src/auditoria.mjs';
import { celularDoSite, reavaliarBloqueados } from '../src/agentes.mjs';
import { agora } from '../src/db.mjs';
import { registrar } from '../src/eventos.mjs';
import { registrarFatos, resolverConflito } from '../src/tocomas/crenca.mjs';

const GRAVAR = process.argv.includes('--gravar');

const db = new DatabaseSync(fileURLToPath(new URL('../data/prospector.db', import.meta.url)), { readOnly: !GRAVAR });
const leads = db.prepare("SELECT id, nome, pais, site, fonte, telefone, telefone_tipo FROM leads WHERE site IS NOT NULL AND (telefone_tipo IS NULL OR telefone_tipo != 'celular')").all();
let achou = 0, comNumero = 0, foraDoAr = 0;
for (const l of leads) {
  const aud = await auditarSite(l.site, l.fonte).catch((e) => ({ erro: e.message, telefones_site: [] }));
  if (aud.erro) { foraDoAr++; console.log(`  fora   ${l.nome.slice(0, 40)} (${aud.erro})`); continue; }
  if (aud.telefones_site?.length) comNumero++;
  const cel = celularDoSite(l, aud.telefones_site);
  if (cel) achou++;
  if (cel && GRAVAR) {
    db.prepare("UPDATE leads SET telefone = ?, telefone_tipo = 'celular', atualizado_em = ? WHERE id = ?").run(cel, agora(), l.id);
    registrar(db, 'atlas', 'auditoria', `${l.nome}: o site publica um celular (${cel}); ${l.telefone ? `o Maps só tinha o fixo ${l.telefone}` : 'o Maps não tinha telefone'}`, { lead_id: l.id, dados: { antes: l.telefone, depois: cel } });
    registrarFatos(db, l.id, [{ chave: 'telefone', valor: cel, fonte: 'auditoria' }]);
    resolverConflito(db, l.id, 'telefone'); // fixo do Maps e celular do site são contatos diferentes: a regra fica com o celular
  }
  console.log(`  ${cel ? 'CELULAR' : '-      '} ${l.pais} ${l.nome.slice(0, 40)} · links: ${(aud.telefones_site || []).join(', ') || 'nenhum'}`);
}
if (GRAVAR) console.log(`liberados no portão: ${reavaliarBloqueados(db)}`);
console.log(`\n${leads.length} leads sem celular com site · ${foraDoAr} fora do ar · ${comNumero} com número em link · ${achou} viram CELULAR`);
