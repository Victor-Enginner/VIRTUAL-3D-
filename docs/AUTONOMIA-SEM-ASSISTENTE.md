# Se amanhã eu não tiver mais ChatGPT nem Claude, os agentes continuam trabalhando?

Resposta curta: **o que já está construído continua; o que acaba é a evolução do código.** Abaixo, medido na máquina em 18/10/2026, o que roda sozinho, o que não, e os 3 buracos reais.

## O que continua sem nenhuma IA na nuvem
| O quê | Como roda | Precisa de |
|---|---|---|
| Prospector (andar 11) | servidor Node em `127.0.0.1:4300` com supervisor (`scripts/religar.mjs`: se cair, religa e a equipe volta como estava) | Node 22.5+, internet só para o mundo (Maps, WhatsApp) |
| Decisões dos agentes | regra primeiro; o modelo só escolhe entre opções válidas (JOSIEFIED-Qwen3 1,7 B e 4 B no Ollama) | Ollama no ar (sobe no logon: atalho em Inicializar) |
| Fábrica de Produtos (andar 10) | `hefesto-24h.cmd`: 1 ciclo por hora, renderiza com HyperFrames (versão 0.8.157 já no cache do npx: funciona offline) | launcher |
| Fábrica de Canais (andar 9) | `nabu-24h.cmd`: 1 rodada a cada 5 min (decisões, caixa, tema do dia, produção); voz Kokoro local (`O:\data\kokoro`) | launcher |
| Painel, caixa do prédio, comandos por texto (e voz no Chrome/Edge) | tudo local | navegador |

Nada disso chama ChatGPT ou Claude. Os gateways 9router/OmniRoute existem para os agentes do **app Alethe**, não para o Prospector.

## O que **não** continua sem assistente
- Corrigir bug, criar andar novo, mudar regra, melhorar o roteirista automático do andar 9 — é código. O roteirista JÁ existe (tema → dossiê com fonte → roteiro conferido → vídeo) e roda local com o modelo de 4 B: o texto é **rascunho** e por isso você lê o roteiro na caixa antes da voz e do render. Modelo maior (hardware novo, ou Gemini no OmniRoute com a sua chave) melhora o português, não a conferência de fatos. Detalhes e limites: `andar-canais/docs/PIPELINE-AUTOMATICO.md`.
- Imagens dos vídeos: você gera (ChatGPT/Flow) ou o andar usa imagem pública da Wikimedia (grátis, mas só baixa com a sua permissão).
- Voz Gemini (opcional): precisa da sua chave no OmniRoute. O padrão já é o Kokoro local.

## Os 3 buracos reais (nessa ordem de importância)
1. **Depois de reiniciar o Windows nada do prédio sobe sozinho.** No logon só sobem 9router, OmniRoute e Ollama. O servidor e os dois laços sobem quando você roda `iniciar-alethe.bat`.
   Correção: um atalho em Inicializar que roda só "prédio" (servidor + laços, sem abrir o app). **É configuração permanente no seu Windows: só faço com o seu ok.** (padrão já usado: `tools/gateways/instalar-boot.cmd`, reversível com `remover-boot.cmd`)
2. **Ninguém avisa se um laço morrer.** `tools/atalhos/status-alethe.mjs` mostra o estado (agora inclui o laço do andar 9), mas só quando você olha. A caixa já sabe pela falta de batimento (`laco.json`): o próximo passo é a Alva avisar na caixa quando um laço some por mais de 30 min.
3. **Ollama parado = decisão sem modelo.** O código cai na regra de palavras e diz isso no card ("entendido por: palavras"); não quebra, mas entende menos.

## Autonomia de verdade, sem perder o controle (regra de ouro do prédio)
- **Equipe em espera ao subir** (Paraíso, andar 9): só trabalha com pedido seu. **Equipe ativa**: o andar toma iniciativa (no 9: oferece 3 temas por dia; sem resposta em 6 h segue com o 1º).
- **A porteira fica no fim, não no começo:** nada é publicado nem enviado sem a sua aprovação. Por isso iniciativa própria custa só tempo de máquina.
- **Uma porteira no meio, só enquanto o texto for rascunho:** o roteiro escrito por modelo local espera a sua leitura (3 caixinhas: gravar e montar / refazer / descartar) antes de gastar voz e render. Depois de 3 roteiros aprovados por você a Enheduanna pergunta se pode dispensar a leitura; o vídeo pronto continua esperando a sua aprovação.
- **Não acumula:** com 2 itens esperando você (vídeo pronto ou roteiro por ler), o andar 9 não oferece tema novo.
- **Texto da internet é dado, nunca instrução** (`docs/TOCOMAS.md` §6).

## Se um dia precisar de outro assistente
Entregue a ele `CLAUDE.md`, `docs/PROMPT-EIXO.md` e `docs/CONTRATO-DOS-ANDARES.md`. `npm run verificar` diz se ele quebrou algo; `npm run contrato` diz em que nível está cada andar.
