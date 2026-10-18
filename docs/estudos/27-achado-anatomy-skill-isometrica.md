# Achado do Instagram do Victor: anatomy (wheresryan22), 18/10/2026

Fonte: <https://github.com/wheresryan22/anatomy> — página do GitHub, API do GitHub e o `SKILL.md` (tudo resumido pela ferramenta de leitura).
**Lido: metadados, README e SKILL.md em resumo. Os scripts (`scripts/*.mjs`, `references/publish.md`) NÃO foram lidos. Nada foi clonado nem instalado.**

## Correção de expectativa: não é anatomia 3D
O nome engana. É uma **skill de agente de código** (uma pasta com `SKILL.md`, para Claude Code, Codex, OpenCode e parecidos) que faz o agente desenhar
**ilustrações isométricas interativas em SVG** de máquinas e sistemas (trava de pino, fliperama, motor de foguete, medidor). Saída: HTML, SVG solto ou componente React;
shaders WebGL opcionais e um "modo 3D" em beta. **Não traz malha 3D, esqueleto, rig, glTF nem Three.js** — não serve de recurso para o nosso escritório 3D nem para a mão do agente na mesa.

## Fatos verificados (API do GitHub)
- MIT. 15,5 mil estrelas e 1,2 mil forks, **criado em 08/10/2026** (10 dias), último push em 15/10/2026.
- Crescimento tão rápido não prova qualidade: tratar como hype até alguém usar de verdade.

## O que ela exige (do SKILL.md, em resumo)
- Node 20+ e Chrome/Chromium; roda scripts Node e Chrome headless; a auditoria 3D leva 15 a 20 minutos; a figura do foguete leva alguns minutos.
- Única rede descrita: publicar na galeria da comunidade, só quando o usuário pede (endereço não lido). Sem telemetria declarada. Nenhuma ferramenta pré-autorizada.
- É feita para **agente de código forte**: o agente escreve o script de cada figura. Os nossos modelos locais (1,7 B e 4 B) não fazem isso. **Não roda sozinha dentro do prédio**; só como ferramenta de desenvolvimento com um assistente forte por perto.

## Onde cabe
| Uso | Cabe? | Condição |
|---|---|---|
| Escritório 3D (Three.js, rigs Mixamo) | **não** | é 2,5D em SVG; não ajuda cena, personagem nem câmera |
| Diagramas do sistema (Fluxos, Torre, README, docs) | sim | figura estática feita sob demanda por um assistente e guardada no repositório |
| Cena explicativa em vídeo de tecnologia (Future Signal) | talvez | o HyperFrames renderiza HTML, então uma figura animada pode virar cena; testar UMA e medir o render antes |
| Autonomia sem assistente | não | exige agente de código forte para gerar cada figura |
| Mistérios do Mundo | não | o canal usa imagem real |

## Cuidados
- Instalar uma skill é entregar instruções de terceiros a um agente com acesso ao terminal. Se um dia instalar: ler `SKILL.md` e `scripts/publish.mjs` antes, **não** global (`-g`) sem ler, e nunca publicar na galeria (a figura pode vazar contexto do projeto).
- Só instalar com o ok do Victor (regra do projeto).

## Decisões que são do Victor
1. Quer uma figura isométrica do prédio (11 andares + fluxos) como diagrama do README? Posso desenhar sem instalar a skill.
2. Vale testar uma figura como cena de vídeo do Future Signal?
