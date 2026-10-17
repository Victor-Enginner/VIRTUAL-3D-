// Tema de cada andar com sala 3D e regras puras da montagem (sem three, testadas no Node). As PAREDES nunca entram no tema:
// são sempre as do Paraíso. O andar escolhe piso, tapete e luz. Rosa nunca (pedido do Victor, 17/10/2026).
export { ALTURA_MAX_TAPETE, LADO_MIN_TAPETE, ehRosado, ehTapete, pegadaDeTapete } from './andar9-visual.js';

// Estações da planta, na ordem: o gerente na cabeceira ('alva'), depois atlas, nova, maia, leo. Da 6ª pessoa em diante entra uma mesa
// extra na 2ª fileira, identificada pelo id do próprio agente (escritorio.adicionarPosto).
export const ESTACOES = ['alva', 'atlas', 'nova', 'maia', 'leo'];
export const estacaoDoAgente = (indice, id) => ESTACOES[indice] ?? id;

// piso: cor da laje, cor da junta, rugosidade, veios [escuro, claro]; tapete: cor; ceu: [céu, chão]; sol e fundo: cores
export const TEMAS = {
  // Andar 7 · Templates de Automação (astecas: calendários, ciclos e códices): pedra vulcânica polida e tapetes de jade
  automacao: { piso: { cor: 0x6a625a, junta: '#4a443f', rugosidade: 0.45, veios: ['#2a2420', '#d9cfc2'] }, tapete: 0x0e6b55, ceu: [0xfff3e2, 0x8a7a68], sol: 0xffe2b8, fundo: 0xdfe9f2 },
};
