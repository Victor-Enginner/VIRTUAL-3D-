# Andar 10 — Cyber lanhouse (estudo visual, 14/10/2026)

Pedido do Victor: o 2º andar de agentes (Fábrica de Produtos, andar 10) ganha cara de **cyber house / lanhouse japonesa
cheia de LED**, com assets de **referência real** (nada desenhado do zero por nós) e qualidade alta. Mesma planta do
Paraíso; muda o piso, os objetos e onde eles ficam.

## 1. O que NUNCA muda (em nenhuma sala, em nenhum andar)
| Peça | Arquivo | Trava |
|---|---|---|
| Mesa | `mesa-moderna.glb` | hash em `test/nucleo-intocavel.test.mjs` |
| Cadeira | `cadeira-gamer.glb` | idem |
| Computador | `monitor-iiyama-nc.glb` | idem |
| Teclados | `teclado-mecanico-azul.glb`, `teclado-vortex.glb` | idem |
| Agentes | Xbot (three.js r170) + `vestir(raiz, cor)` com a cor de cada um | idem |

Nos agentes só entra **acréscimo**: rosto de LED e detalhes tecnológicos no corpo, **mantendo a cor e a silhueta**.
Tecnicamente: material emissivo e peças acopladas aos ossos do Xbot (cabeça, antebraços), nunca troca do modelo.
Atenção: `monitor-iiyama-nc` é licença **não comercial** — vale para andar pessoal; andar de cliente precisa de outro.

## 2. Referência visual (o que é uma lanhouse japonesa de verdade)
- Manga kissa / net café: cabines individuais, estantes de mangá do chão ao teto, área de computadores, salas
  privadas com poltrona — "biblioteca + escritório + abrigo noturno"
  ([Wikipedia: Manga cafe](https://en.wikipedia.org/wiki/Manga_cafe)).
- Luz: fitas de LED em **ciano, magenta e verde** sobre base **preto/cinza/violeta**, no teto, paredes e rodapé.
- Consequência para o andar 10: divisórias de cabine entre as mesas (cada agente na sua "booth"), estantes,
  letreiros de neon, piso escuro de borracha/placa, teto com trilhos de LED. A paleta já existe: são as cores dos
  agentes (Hefesto, Íris, Tales, Dédalo, Têmis ganham cores próprias, diferentes das da cobertura).

## 3. Assets candidatos (todos com licença conferida em 14/10)
| O quê | Fonte | Licença | Uso |
|---|---|---|---|
| **Cyberpunk Game Kit** — 71 modelos, glTF | [quaternius.com](https://quaternius.com/packs/cyberpunkgamekit.html) | **CC0** (página oficial) | letreiros, máquinas, props, divisórias |
| Sci-Fi Essentials Kit — telas, robôs, glTF | [quaternius.com](https://quaternius.com/packs/scifiessentialskit.html) | CC0 | telas e painéis de LED |
| Piso de borracha preta `Rubber004` | ambientCG | CC0 | piso (PBR: cor, normal, rugosidade) |
| Metal escuro `Metal046B`, terrazzo `Terrazzo013` | ambientCG | CC0 | paredes, balcão |
| HDRI noturno urbano (`blue_lagoon_night`, `courtyard_night`) | Poly Haven | CC0 | reflexo no vidro e no piso |
| Kenney (já no projeto) | kenney.nl | CC0 | complementos |

Fora: pacotes de imagem pagos com cláusula de "não republicar" (ArtStation); qualquer Sketchfab sem licença
explícita; templates da 77lib (já decidido).

## 4. Motor e desempenho (resposta à pergunta do Gemini)
O mundo roda em **Three.js r170 no navegador**, sem React Three Fiber. Não migrar de motor: o ganho vem de material
PBR, HDRI, luz e pós-processamento (bloom para o neon), que o Three.js já faz. Unreal/Pixel Streaming exigiria GPU
NVIDIA em servidor — fora do hardware atual.
Na RX 580: medir antes e depois (FPS, memória de GPU, tempo de carga), como já fazemos na Sala. Bloom e LED
emissivo custam pouco; sombras de muitas luzes custam muito — LED vira **emissivo + bloom**, não 50 luzes reais.
Conforto sensorial: neon **fixo**; nada pisca sozinho (regra de `ACESSIBILIDADE.md`). Bloom desligável no modo calmo.

## 5. Ordem (uma estação primeiro, como sugerido — e é o certo)
1. Cena do andar 10 = cópia da Sala com o núcleo intocável no mesmo lugar (teste acima garante).
2. **Uma cabine**: piso de borracha + divisória + fita de LED + letreiro, ao redor de UMA mesa. Print antes/depois e FPS.
3. Victor aprova → replica para as 5 mesas; estantes de mangá; balcão.
4. Agentes: rosto de LED (emissivo) num agente primeiro; Victor aprova → os outros.
5. HDRI noturno e bloom; vista de fora (o mar) fica como está até ele pedir.
