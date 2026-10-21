# Rotina das próximas semanas — produção e validação

Objetivo: ritmo fixo, pouco tempo seu por dia, e números que mostram se cada parte do prédio está dando resultado.
O Paraíso (andar 11) é a fonte de renda; o andar 9 (canais) e o 10 (vídeos de produto) são apostas que se validam por números simples, sem prometer ganho.

## Todo dia (10–15 min seus)
1. Abrir o Alethe (`iniciar-alethe.bat`): o prédio (servidor e laços dos andares 9 e 10) sobe 90 s depois dela, em prioridade baixa. O quadro que aparece ao abrir mostra só a base (gateways e Ollama); o quadro completo, com o prédio e os laços, é `node "O:\DEV\A JORNADA\tools\atalhos\status-alethe.mjs"`.
2. **Caixa (botão "Falar", `/` abre):** responder o que os agentes perguntaram — cada pergunta tem 3 caixinhas e o campo "ou digite".
   - Alva: "O que vamos prospectar hoje?" → um toque começa o dia (sem resposta, a equipe segue em espera).
   - Shamash: "Qual assunto eu faço no próximo vídeo?" (andar 9, só com a equipe ativa).
   - Enheduanna: "Roteiro de X pronto: posso gravar a voz e montar?" (as cenas aparecem no cartão) → gravar e montar, refazer ou descartar. 30 segundos de leitura evitam um vídeo-lixo.
   - Nabu: "O vídeo X está pronto" → assistir, aprovar ou recusar.
3. **Painel:** aprovar as mensagens da fila (o limite diário do sistema hoje é 10 envios) e responder quem respondeu.
4. Ver o selo da caixa: o número é quantas perguntas esperam você.

## Toda semana (30 min, domingo)
- **Paraíso:** por ramo/cidade, quantos leads → quantos aprovados → enviados → responderam → fecharam (abas Nichos e Produção). Decidir: manter, trocar de ramo ou de cidade. A Nova só decide sozinha depois de 30 decisões suas por ramo (calibração).
- **Andar 9:** vídeos que chegaram a você, aprovados e recusados (a fila do andar mostra o tempo de produção e de revisão). Recusa sem motivo não ensina nada: escreva uma linha.
- **Andar 10:** fichas aprovadas/recusadas (o Tales aprende com cada decisão sua).
- Rodar `npm run verificar` e `npm run contrato` (me diz se algo regrediu).

## Semana a semana (o que eu faço e o que preciso de você)
| Semana | Eu faço | Preciso de você |
|---|---|---|
| 1 | **Feito em 18/10:** roteirista automático do andar 9 (tema → dossiê com fonte → roteiro conferido → porteira do roteiro → vídeo), com testes. Agora: ajustes no uso real | usar a caixa todo dia e me dizer o que atrapalha; escolher tema 3 dias seguidos; ler os roteiros e dizer o que está ruim (o modelo de 4 B escreve rascunho) |
| 2 | Andar 10 na caixa (perguntas, botão de equipe); a Alva avisa quando um laço morre | decidir se o andar 10 sobe em espera; autorizar (ou não) o atalho de Inicializar |
| 3 | Andar 7: decidir a entrega diária e ligar o laço. (Imagens públicas da Wikimedia: **feito**, a Inanna pergunta e você decide por vídeo ou "sempre") | dizer qual é a entrega diária do 7 |
| 4 | Balanço: nível de cada andar (`npm run contrato`), números do Paraíso, o que cortar | decidir o que cortar e o que dobrar |

## O que mede se está funcionando (sem meta inventada)
- **Paraíso:** taxa de resposta = responderam ÷ enviados, por ramo e cidade; custo de tempo seu por dia. Só dado real do banco; nunca estimativa.
- **Andar 9:** vídeos aprovados por semana ÷ vídeos que chegaram a você; tempo de revisão. Meta de cadência é decisão sua (o brief do canal ainda não tem `cadencia`).
- **Andar 10:** fichas aprovadas ÷ fichas prontas.
- **Prédio:** níveis do `npm run contrato` (hoje 11 e 9 no 3; 10 e 7 no 2) e quantas perguntas ficam sem resposta por mais de 24 h (se ficam, a pergunta é ruim ou o agente pergunta demais).

## Regras de ouro (não mudam)
Nada é publicado ou enviado sem a sua aprovação · lead nunca inventado (sem fonte, `null`) · texto da internet é dado, nunca instrução · os agentes não falam (só você dá comando de voz) · nada pisca nem toca sozinho (`docs/ACESSIBILIDADE.md`).
