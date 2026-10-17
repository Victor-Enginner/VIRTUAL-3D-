// Andar 10 · Fábrica de Produtos (Hefesto, Íris, Tales, Dédalo, Têmis), estilo cyber lanhouse (docs/estudos/23-andar-10-cyber-lanhouse.md).
// A sala vem de sala/montar-andar.js (mesma planta e MESMAS estações do Paraíso: mesa, cadeira, computador e teclados intocáveis,
// test/nucleo-intocavel.test.mjs; ficha, clique na Torre, vida dos agentes, fila de produtos). O que é só deste andar (piso de borracha, trilhas
// de placa de circuito, props Quaternius, murais com dado real) está em andar10-extras.js; as cores, em andar-tema.js.
import { montarAndar } from './sala/montar-andar.js';
import { TEMAS } from './andar-tema.js';
import { extrasAndar10, materialDoPiso } from './andar10-extras.js';

window.__andar = await montarAndar({ id: 'fabrica', numero: 10, tema: { ...TEMAS.fabrica, pisoMaterial: materialDoPiso }, extras: extrasAndar10 });
