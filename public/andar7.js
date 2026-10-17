// Andar 7 · Templates de Automação (Quetzalcóatl, Tezcatlipoca, Xiuhtecuhtli, Xólotl, Tlazoltéotl).
// A sala inteira vem de sala/montar-andar.js (mesma planta e paredes do Paraíso, ficha, clique na Torre, vida dos agentes);
// aqui só o que é deste andar: o id no andar.json, o número no elevador e o tema (andar-tema.js).
import { montarAndar } from './sala/montar-andar.js';
import { TEMAS } from './andar-tema.js';

window.__andar = await montarAndar({ id: 'automacao', numero: 7, tema: TEMAS.automacao });
