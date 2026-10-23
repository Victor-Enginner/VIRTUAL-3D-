// Tema de cada andar com sala 3D e regras puras da montagem (sem three, testadas no Node). As PAREDES nunca entram no tema:
// são sempre as do Paraíso. O andar escolhe piso, tapete e luz. Rosa nunca (pedido do Victor, 17/10/2026).
export { ALTURA_MAX_TAPETE, LADO_MIN_TAPETE, ehRosado, ehTapete, pegadaDeTapete } from './andar9-visual.js';

// Estações da planta, na ordem: o gerente na cabeceira ('alva'), depois atlas, nova, maia, leo. Da 6ª pessoa em diante entra uma mesa
// extra na 2ª fileira, identificada pelo id do próprio agente (escritorio.adicionarPosto).
export const ESTACOES = ['alva', 'atlas', 'nova', 'maia', 'leo'];
export const estacaoDoAgente = (indice, id) => ESTACOES[indice] ?? id;

// piso: cor da laje, cor da junta, rugosidade, veios [escuro, claro]; tapete: cor; ceu: [céu, chão]; sol e fundo: cores
export const TEMAS = {
  // Andar 9 · Fábrica de Canais (suméria e mesopotâmia): pedra clara e tapetes azul-lápis
  canais: { piso: { cor: 0xbdb09a, junta: '#a39782', rugosidade: 0.55, veios: ['#5b4a35', '#ffffff'] }, tapete: 0x1f3a68, ceu: [0xfff3e2, 0x8a7a68], sol: 0xffe2b8, fundo: 0xdfe9f2 },
  // Andar 10 · Fábrica de Produtos (cyber lanhouse): borracha preta (piso em andar10-extras.js), noite fixa, luz fria, HDRI noturno.
  // `parede` é EXCEÇÃO histórica (14/10): a lanhouse tem parede escura; todos os outros andares usam as paredes do Paraíso.
  // Os tapetes rosa do kit antigo viraram grafite (sem rosa, pedido do Victor, 17/10).
  fabrica: { piso: { cor: 0x111318 }, parede: 0x15151c, tapete: 0x23283a, fundo: 0x05060a, horaFachada: 0.15, fachadaAnimada: true, exposicao: 0.95,
    luz: { hemi: [0xa9b8ff, 0x1a1024, 1.1], sol: [0xc9d4ff, 0.9, [8, 16, 10]] }, hdr: { url: '/assets/andar10/hdri/blue_lagoon_night_2k.hdr', intensidade: 0.6 } },
  // Andar 7 · Templates de Automação (astecas: calendários, ciclos e códices): pedra vulcânica polida e tapetes de jade
  // Andar 6 · Trabalhos Freelance (maias: códices e mercadores): calcário claro e tapetes verde-floresta
  freelance: { piso: { cor: 0xcfc6b4, junta: '#b3a993', rugosidade: 0.6, veios: ['#6b5d45', '#ffffff'] }, tapete: 0x1f4d3a, ceu: [0xfff3e2, 0x8a7a68], sol: 0xffe2b8, fundo: 0xdfe9f2 },
  automacao: { piso: { cor: 0x6a625a, junta: '#4a443f', rugosidade: 0.45, veios: ['#2a2420', '#d9cfc2'] }, tapete: 0x0e6b55, ceu: [0xfff3e2, 0x8a7a68], sol: 0xffe2b8, fundo: 0xdfe9f2 },
};
