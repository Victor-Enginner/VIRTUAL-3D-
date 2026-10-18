# Achado do Instagram do Victor: Open-Generative-AI (18/10/2026)

Fonte: <https://github.com/anil-matcha/open-generative-ai> — página do GitHub e API do GitHub, lidas em 18/10/2026.
**Lido: README (resumo da página) e metadados. O código NÃO foi lido. Nada foi clonado, baixado ou instalado.**
O que o texto da página afirma e eu não conferi aparece como **não verificado**.

## O que é (verificado nos metadados)
- Estúdio de geração de imagem, vídeo, áudio e lip sync, licença **MIT**, Next.js + Electron (web e desktop).
- 30,7 mil estrelas, 5,6 mil forks, último push em 15/10/2026, não arquivado.
- 14 "estúdios" no README: imagem, vídeo, áudio, lip sync, cinema (câmera/lente/abertura como parâmetros), fluxo em nós (workflow), agentes, marketing, MCP/CLI…
- A contagem de modelos muda no próprio README (200+, 400+, 600+): tratar como marketing.

## O que decide tudo: de onde vem a geração
| Caminho | Como | Custo | Cabe na nossa máquina? |
|---|---|---|---|
| **Nuvem (o principal)** | o app chama a API **Muapi.ai** com a sua chave | pago por geração (o README não traz o preço: **não verificado**) | funciona, mas é gasto recorrente e o conteúdo sai da máquina |
| Imagem local (só no app desktop) | sd.cpp embutido: SD 1.5, SDXL (6,9 GB), Z-Image; Vulkan, CUDA ou ROCm | grátis | RX 580 por Vulkan **não testado**; esperar lento |
| Vídeo local | Wan2GP (instalação à parte): Wan 2.x, Hunyuan Video, LTX-2 | grátis | pede GPU NVIDIA/AMD com ~8 GB; a RX 580 não tem suporte oficial a ROCm (conhecimento geral, **não verificado agora**) → inviável hoje |

"Grátis" no GitHub é a **licença do app**, não a geração. Para vídeo e imagem de qualidade o caminho real é a nuvem paga.

## Riscos
- **"Sem filtro / uncensored" é o argumento de venda.** Para canal monetizado e para cliente isso vira risco: política da plataforma para conteúdo sintético realista e direito de imagem/rosto (o app tem "Body Swap" e "AI Influencer"). Os canais do andar 9 usam **imagem real** por decisão do brief (crédito obrigatório); imagem gerada exigiria rótulo.
- Chave de API fica no `localStorage` do navegador; instaladores sem assinatura; o servidor MCP do Wan2GP escuta em 0.0.0.0 (a própria página manda usar só em rede confiável). Nossa regra: agente roda em sandbox, nunca solto no host.
- Boa parte do README é promocional (revenda "white label" a partir de US$ 49/mês, vídeo "spicy").

## Onde cabe de verdade
| Uso | Cabe? | Condição |
|---|---|---|
| Andar 9 — 3ª fonte de imagem (além do Commons real e das imagens do ChatGPT/Flow) | pouco ganho | **já temos imagem grátis**: `npm run imagens` gera por FLUX.1-schnell na GPU remota do Hugging Face (`andar-canais/src/gpu-remota.mjs`). O que o Open-Generative-AI acrescentaria é qualidade/variedade paga | decisão do Victor sobre custo, onde guardar a chave (`.env` do OmniRoute, nunca no front) e rótulo "feito com IA" |
| Andar 9 — vídeo gerado por IA (o que **ainda não temos**) | só com hardware novo, ou pago | depois do upgrade, testar Wan2GP/LTX-2 local (aí vira grátis de verdade) |
| Inanna / storyboard — referência de interface | sim, de graça | ideias: parâmetros de câmera por cena e editor de fluxo em nós (a Torre e o Fluxos já têm um desenho de nós para reaproveitar) |
| Ferramenta MCP/CLI para nossos agentes | talvez | contrato agente/2 com permissão explícita, sandbox, custo por chamada visível na caixa |
| **Sites** | **não** | o README não tem gerador de sites; sites vêm do pipeline do Repass |
| Substituir o que já temos (voz Kokoro, render HyperFrames, imagem real do Commons) | não | não há ganho |

## Decisões que são do Victor
1. Aceita gasto recorrente na Muapi? (e então: orçamento por mês e quem guarda a chave)
2. Conteúdo gerado nos canais pode sair, com rótulo "feito com IA"?
3. Depois de formatar e ter mais GPU: testar o caminho local (sd.cpp / Wan2GP).

## Próximo passo barato (sem instalar nada)
Ler só no GitHub o pacote `packages/studio` e o MCP/CLI para ver o contrato das ferramentas e a lista real de modelos. Clonar ou rodar só com o ok dele.
