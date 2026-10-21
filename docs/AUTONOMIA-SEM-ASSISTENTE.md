# Se amanhã eu não tiver mais ChatGPT nem Claude, os agentes continuam trabalhando?

Resposta curta: **o que já está construído continua; o que acaba é a evolução do código.** Abaixo, medido na máquina em 18/10/2026, o que roda sozinho, o que não, e os 3 buracos reais (o 2º já foi fechado).

## O que continua sem nenhuma IA na nuvem
| O quê | Como roda | Precisa de |
|---|---|---|
| Prospector (andar 11) | servidor Node em `127.0.0.1:4300` com supervisor (`scripts/religar.mjs`: se cair, religa e a equipe volta como estava) | Node 22.5+, internet só para o mundo (Maps, WhatsApp) |
| Decisões dos agentes | regra primeiro; o modelo só escolhe entre opções válidas (JOSIEFIED-Qwen3 1,7 B e 4 B no Ollama) | Ollama no ar (sobe no logon: atalho em Inicializar) |
| Fábrica de Produtos (andar 10) | `hefesto-24h.cmd`: hoje 1 ciclo por hora, renderiza com HyperFrames (versão 0.8.157 já no cache do npx: funciona offline). O laço novo (1 rodada a cada 5 min, igual ao do 9; ciclo completo por hora só com a equipe ativa) está pronto (`npm run laco`) e entra com a troca segura do arquivo, que espera o seu ok | launcher |
| Fábrica de Canais (andar 9) | `nabu-24h.cmd`: 1 rodada a cada 5 min (decisões, caixa, tema do dia, produção); voz Kokoro local (`O:\data\kokoro`) | launcher |
| Painel, caixa do prédio, comandos por texto (e voz no Chrome/Edge) | tudo local | navegador |
| Aviso de laço parado | timer do servidor, a cada 5 min, lê o batimento de cada andar; a Alva pergunta na caixa (3 caixinhas) | servidor no ar |

Nada disso chama ChatGPT ou Claude. Os gateways 9router/OmniRoute existem para os agentes do **app Alethe**, não para o Prospector.

## O que **não** continua sem assistente
- Corrigir bug, criar andar novo, mudar regra, melhorar o roteirista automático do andar 9 — é código. O roteirista JÁ existe (tema → dossiê com fonte → roteiro conferido → vídeo) e roda local com o modelo de 4 B: o texto é **rascunho** e por isso você lê o roteiro na caixa antes da voz e do render. Modelo maior (hardware novo, ou Gemini no OmniRoute com a sua chave) melhora o português, não a conferência de fatos. Detalhes e limites: `andar-canais/docs/PIPELINE-AUTOMATICO.md`.
- Imagens dos vídeos: você gera (ChatGPT/Flow) ou o andar usa imagem pública da Wikimedia (grátis, mas só baixa com a sua permissão).
- Voz Gemini (opcional): precisa da sua chave no OmniRoute. O padrão já é o Kokoro local.

## Os 3 buracos reais (nessa ordem de importância)
1. **Depois de reiniciar o Windows nada do prédio sobe sozinho.** No logon só sobem 9router, OmniRoute e Ollama. O servidor e os dois laços sobem quando você abre o ícone ALETHE (`iniciar-alethe.bat`): a Alethe abre primeiro e o prédio sobe 90 s depois, em prioridade baixa (21/10/2026, para o PC não engasgar; o Jev Showcase tem ícone próprio).
   Correção: um atalho em Inicializar que roda só "prédio" (servidor + laços, sem abrir o app). **É configuração permanente no seu Windows: só faço com o seu ok.** (padrão já usado: `tools/gateways/instalar-boot.cmd`, reversível com `remover-boot.cmd`)
2. **Fechado em 18/10/2026: a Alva avisa quando um laço some.** (Antes, só o `tools/atalhos/status-alethe.mjs` mostrava, e só quando você olhava.) A cada 5 min o servidor confere o batimento (`<runtime>/laco.json`) de cada andar que lê pedidos e tem botão de equipe (hoje: o 9). Com **mais de 30 min sem batimento e a equipe do andar ativa**, a Alva faz UMA pergunta na caixa, com 3 caixinhas: "Entendi, religo eu" / "Pôr a equipe desse andar em espera" / "Ignorar por hoje" (`src/aviso-laco.mjs`, coberto por `test/aviso-laco.test.mjs`).
   - Não repete enquanto estiver aberta nem depois de você responder no dia (amanhã, se o laço continuar parado e a equipe ativa, ela volta). Some sozinha quando o laço volta a bater ou quando a equipe vai para a espera. **Equipe em espera não alarma**: é o padrão ao subir.
   - **O servidor só pergunta; não religa nada.** Subir o laço e mexer no Windows continua só com o seu ok. A única ação que uma caixinha faz é pôr a equipe daquele andar em espera.
   - Limites, para não prometer demais: quem avisa é o servidor (sem ele no ar ninguém avisa; o `scripts/religar.mjs` o religa se cair, mas computador desligado = nada roda, ver o buraco 1). Computador que dormiu não gera alarme falso (10 min de carência ao acordar). O andar 10 já declara os dois contratos (lê pedidos e tem botão de equipe), então está na vigia; o laço novo dele bate a cada 5 min, mas só depois da troca do `hefesto-24h.cmd` (hoje ainda o de hora em hora, que não bate). Até lá, ativar a equipe do 10 faria a Alva cobrar um laço que ainda não bate.
3. **Ollama parado = decisão sem modelo.** O código cai na regra de palavras e diz isso no card ("entendido por: palavras"); não quebra, mas entende menos.

## Autonomia de verdade, sem perder o controle (regra de ouro do prédio)
- **Equipe em espera ao subir** (Paraíso, andares 9 e 10): só trabalha com pedido seu. **Equipe ativa**: o andar toma iniciativa (no 9: oferece 3 temas por dia; sem resposta em 6 h segue com o 1º; no 10: o ciclo completo com vídeo, de hora em hora). No 10 a espera é uma suposição minha ainda sem o seu "sim" (CONTRATO-DOS-ANDARES.md).
  Em espera o Hefesto só pergunta, uma vez por dia, qual produto construir (3 fichas medidas); sem resposta nada acontece.
- **A porteira fica no fim, não no começo:** nada é publicado nem enviado sem a sua aprovação. Por isso iniciativa própria custa só tempo de máquina.
- **Uma porteira no meio, só enquanto o texto for rascunho:** o roteiro escrito por modelo local espera a sua leitura (3 caixinhas: gravar e montar / refazer / descartar) antes de gastar voz e render. Depois de 3 roteiros aprovados por você a Enheduanna pergunta se pode dispensar a leitura; o vídeo pronto continua esperando a sua aprovação.
- **Não acumula:** com 2 itens esperando você (vídeo pronto ou roteiro por ler), o andar 9 não oferece tema novo; no 10, com 2 vídeos prontos esperando, o Hefesto não oferece produto novo.
- **Texto da internet é dado, nunca instrução** (`docs/TOCOMAS.md` §6).

## Se um dia precisar de outro assistente
Entregue a ele `CLAUDE.md`, `docs/PROMPT-EIXO.md` e `docs/CONTRATO-DOS-ANDARES.md`. `npm run verificar` diz se ele quebrou algo; `npm run contrato` diz em que nível está cada andar.
