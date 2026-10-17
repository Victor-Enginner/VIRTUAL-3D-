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

## Bancada local de 17/10/2026 (RX 580, Ollama 0.40.5) — OneJev1.5-4B **não serve ainda** nesta máquina
Arquivo: `OneJev1.5-4B.Q4_K_M.gguf` (3 066 385 376 bytes, Apache-2.0, `prithivMLmods/OneJev1.5-4B-GGUF`), já estava em
`O:\data\ollama\importar`; registrado como `onejev1.5-4b` em `O:\data\ollama\models` (nada foi para o C:; `C:\Users\User\.ollama` tem 10 KB).
Para não mexer no Ollama em uso (porta 11434, sem os modelos), a bancada rodou num segundo `ollama serve` na 11435 com
`OLLAMA_MODELS=O:\data\ollama\models` e `OLLAMA_URL`; ele foi desligado depois.

| Modelo | Acerto "ativo" | Cobertura | Injeção | Tempo/pergunta | Observação |
|---|---|---|---|---|---|
| JOSIEFIED-Qwen3 1.7B (hoje na Nova) | 100% | 100% | 100% | 3,3 s (GPU) | pass^8 = 100% (`data/bancada/…1.7b-q4_0.json`) |
| OneJev1.5-4B Q4_K_M | 75% | **1%** (meta ≥ 90%) | 100% | **49 s (CPU)** | ver abaixo |
| Laya (421M) | não rodado | — | — | — | o contêiner `laya-serve` (41050) está parado: Docker Desktop desligado |

Por que o OneJev falhou aqui (fatos medidos, não opinião):
1. **GPU:** a arquitetura `qwen35` carrega no Vulkan da RX 580 (33/33 camadas) mas o `llama-server` não termina de subir em 5 min
   (o Ollama aborta com "timed out waiting for llama-server to start"). Só funciona com `num_gpu: 0` (CPU), 25 s de carga.
2. **CPU:** ~49 s por pergunta (cada pergunta lê 2 ordens de opções); inviável para uma fila.
3. **Formato:** com o nosso prompt (chatml + `[1]..[n]`) a massa de probabilidade nos dígitos é de ~1% (a leitura do primeiro token sai
   quase plana, ex.: "1" com logprob −5). O estudo já alertava: o formato nativo do OneJev é o cliente `qev`; o nosso LLM2Jev não é o mesmo
   formato. Sem o template/prompt deles, o acerto de 75% não vale como medida do modelo.
Os 75% de "ativo" e o ECE por nicho **não foram medidos**; fica sem conclusão sobre qualidade. `modelos.json` não foi alterado.
Próximo passo se quiser insistir: (a) ler o README do modelo e do cliente `qev` para reproduzir o prompt nativo; (b) esperar o Ollama/llama.cpp
corrigir o Vulkan para `qwen35`, ou usar GPU remota. Enquanto isso o 1.7B continua com 100% nos casos fixos.
A bancada ganhou `--cpu` (`scripts/bancada.mjs`) e `perfil.num_gpu` em `src/decide/index.mjs`.
