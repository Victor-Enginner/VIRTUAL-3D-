// Decisões visuais do andar 9 em dado puro (sem three), para o teste conferir o que a cena faz:
// o piso é pedra clara, os tapetes são azul-lápis (nada de rosa) e tapete é "todo grupo no chão com menos de 6 cm de altura".
export const PEDRA = { cor: 0xbdb09a, rugosidade: 0.55 };
export const AZUL_LAPIS = { cor: 0x1f3a68 };
export const ALTURA_MAX_TAPETE = 0.06;
export const LADO_MIN_TAPETE = 1.0;

export const ehTapete = ({ largura, altura, profundidade }) => altura < ALTURA_MAX_TAPETE && largura >= LADO_MIN_TAPETE && profundidade >= LADO_MIN_TAPETE;

// caixa (min/max em x,z) → centro e tamanho no chão
export const pegadaDeTapete = (c) => ({ x: (c.min.x + c.max.x) / 2, z: (c.min.z + c.max.z) / 2, largura: c.max.x - c.min.x, profundidade: c.max.z - c.min.z });

// um tom é "rosado" quando o vermelho domina o azul e o verde com saturação visível (usado para provar que a paleta do andar não tem rosa)
export function ehRosado(hex) {
  const r = (hex >> 16) & 255, g = (hex >> 8) & 255, b = hex & 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  return r === max && b > g && max - min > 20 && r > 150;
}
