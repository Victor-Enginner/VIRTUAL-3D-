# 25 — Jev Decision Index (multimodalart, Hugging Face): quem reproduz o Jev melhor, e o que serve para nós

Fonte: https://huggingface.co/spaces/multimodalart/jev-decision-index (Decision Index 0.3.2, edição de 2026-10-06; run do
Jev em 2026-10-14). Lido em 16/10/2026: `data/index.json` e `data/methodology.json` do próprio Space.

## O que é
Placar público das reproduções abertas do Jev (modelos "System One": estado + perguntas tipadas → probabilidades).
173 modelos × 37 benchmarks × ~110 mil pedidos, todos rodados pelo laboratório numa RTX PRO 6000 com o mesmo kit;
o Jev pago (TypeSafe, jev-1.14) entra pela API como referência (custo da rodada: US$ 12,26).
Mede **acerto e calibração (ECE)**: o que nos importa, porque as zonas da Nova (B3) só funcionam com probabilidade calibrada.

## Resultado (acerto médio / ECE; menor ECE = probabilidade mais honesta)
| Modelo | Tamanho | Acerto | ECE | Licença | Para nós |
|---|---|---|---|---|---|
| **Jev 1.14** (pago, API) | ? | 74,3% | 0,080 | fechado | referência |
| **StartLux-Decision v1.1** (fine-tune do Qwen3.8-27B, "Instant") | 27,8B | **82,8%** | **0,026** | **CC BY-NC 4.0 (não comercial)** | não serve para produção comercial; e treinou nos splits de treino de 33 dos 38 benchmarks do placar (vantagem de "estudar para a prova") |
| OneJev1.5-27B | 27,4B | 79,1% | 0,024 | — | só GPU remota |
| **OneJev1.5-4B** (fine-tune do Qwen3.5-4B, 320 mil perguntas de execuções reais de agentes) | 5,2B | **74,2%** | **0,034** | **Apache-2.0** | **cabe na RX 580 (GGUF Q4_K_M ~2,7 GB)**: acerto do Jev pago com calibração melhor |
| Perplexity Decider Flash v1.2 | 4,5B | 74,2% | 0,052 | Apache-2.0 | alternativa |
| LiquidAI d1-3B | 3,1B | 70,2% | 0,047 | "other" (conferir) | alternativa menor |
| OneJev1.5-0.8B | 1,1B | 68,0% | 0,031 | Apache-2.0 | para papéis rápidos |
| **Laya** (o que subimos em 16/10) | 421M | **37,7%** | 0,140 | Apache-2.0 | **fraco**: confirma o erro que vimos (ângulo "independência" para quem tem site) |

## Conclusões
1. **O melhor ganho para a Torre é trocar o modelo de decisão local, não o motor.** Hoje o papel `decisao` usa
   JOSIEFIED-Qwen3 1.7B (genérico). O OneJev1.5-4B foi treinado só para decisão tipada, tem licença comercial e roda
   na RX 580. Ele entra pela mesma `src/decide` (backend local, LLM2Jev), depois de vencer a bancada.
2. O Laya sai da frente: 37,7% no placar. Fica só como comparação.
3. Placar ≠ produção: o StartLux mostra que dá para subir no ranking treinando nos dados da prova. Nossa decisão é
   pela **nossa** bancada (casos reais da Nova, por nicho) e pela calibração medida aqui (B10).
4. O formato nativo do OneJev é o cliente `qev` (Noul/Choice); antes de trocar, conferir se a leitura de probabilidade
   do nosso backend local (logprobs sobre [1]..[n]) bate com o formato em que ele foi treinado.

## Próximos passos
- Baixar `prithivMLmods/OneJev1.5-4B-GGUF` (Q4_K_M) para o Ollama — **depende do Victor** (modelo novo) e do T0
  (Ollama apontando para `O:\data\ollama\models`).
- Bancada: JOSIEFIED 1.7B × OneJev1.5-4B × Laya nas perguntas reais da Nova; acerto, ECE por nicho e latência.
