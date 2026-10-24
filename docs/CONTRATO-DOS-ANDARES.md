# Contrato dos andares — o que cada andar precisa para você conversar e administrar os agentes

Medido no disco, nunca declarado: `npm run contrato` (ou `GET /api/contrato-andares`) mostra o nível de cada andar e o que falta.
Código: `src/contrato-andar.mjs`. Teste: `test/contrato-andares.test.mjs` (o nível esperado de cada andar está lá; descer sem querer reprova).
Flag sem código atrás (ex.: `runtime.comandos` sem nada que leia a caixa) **reprova**: a caixa nunca promete o que o andar não faz.

## Os 4 níveis

| Nível | Nome | O que precisa existir (evidência no disco) |
|---|---|---|
| 0 | papel | `andar.json` completo (número, missão, gerente, agentes) e **ids de agente únicos no prédio** (a caixa chama o agente pelo id) |
| 1 | identidade | cada agente tem o contrato em Markdown (`andares/<andar>/agentes/<id>.md`, formato agente/2) e ele valida |
| 2 | vivo | `estado.json` do andar com todos os agentes + página da sala 3D |
| 3 | administrável | laço de 24 h que o launcher sobe · lê os **pedidos** da caixa · os agentes **perguntam** pela caixa (3 opções) · botão de equipe (espera/ativa) |

## Onde cada andar está hoje (18/10/2026)

| Andar | Nível | O que falta para o 3 |
|---|---|---|
| 11 Paraíso | **3** | nada: pedidos pelo interpretador do prédio, a Alva pergunta "O que vamos prospectar hoje?" (`src/pergunta-do-dia.mjs`) e avisa se o laço de um andar sumir (`src/aviso-laco.mjs`), sobe em espera |
| 10 Fábrica (Hefesto) | **3** | nada no contrato: `andar-fabrica/src/laco.mjs` (rodada a cada 5 min) e `src/caixa-hefesto.mjs`; sobe em espera (assumido, ver abaixo). Falta só a troca segura do `hefesto-24h.cmd` (hoje ainda o de hora em hora) |
| 9 Canais (Nabu) | **3** | nada: `src/laco.mjs` (rodada a cada 5 min, `scripts/nabu-24h.cmd`) |
| 8 E-commerce | 0 (em construção) | contratos .md dos 5 agentes → estado → sala → laço |
| 7 Automação (Quetzalcoatl) | **3** (24/10/2026) | nada: `andar-automacao/src/laco.mjs` (rodada a cada 5 min, `scripts/quetzalcoatl-24h.cmd`): pedidos da caixa rodam o ciclo do processo; com a equipe ativa o Quetzalcóatl pergunta qual processo fazer (3 caixinhas) |
| 6 Freelance | **2** (23/10/2026) | o código é o Verde Fluxo (`Trabalhos reais/dashboard`), que grava `runtime/estado.json` a cada busca; o ícone da Alethe roda a busca uma vez por dia. Falta para o 3: laço curto com batimento, caixa e botão de equipe |

## Como um andar sobe de nível (o jeito já provado no andar 9)

1. **Contrato** (`andar.json` → `runtime`): `laco` (script do laço), `comandos: true`, `equipe_controle: true`. O teste confere o código atrás de cada flag.
2. **Laço do andar** = uma função `umaRodada(...)` que é idempotente e barata quando não há trabalho. No andar 9: `andar-canais/src/laco.mjs`.
   Ordem fixa: decisões do painel → respostas da caixa → pedidos do Victor → iniciativa (só com equipe ativa) → produção (1 item por rodada) → perguntas novas.
3. **Perguntas** = uma tabela "status → quem pergunta → 3 ações fechadas" (`andar-canais/src/caixa-nabu.mjs`). O agente que parou é quem pergunta. Pergunta velha é encerrada quando o Victor já resolveu no painel.
4. **Batimento**: o laço grava `<runtime>/laco.json` a cada rodada; sem batimento de até 15 min a caixa diz "o laço deste andar não está rodando agora" em vez de prometer leitura. Sem batimento por mais de 30 min **com a equipe ativa**, a Alva pergunta na caixa (3 caixinhas) e não religa nada sozinha (`src/aviso-laco.mjs`); ela só vigia andar que declara `comandos` **e** `equipe_controle`, então o laço precisa bater a cada ≤10 min.
5. **Launcher**: uma linha na **2ª etapa** (`:predio`) de `tools/atalhos/iniciar-alethe.bat` (`start "" /low wscript.exe ...subir-oculto.vbs ...<laço>.cmd`); a trava do próprio `.cmd` impede cópia dupla. **Nunca na 1ª etapa**, que só abre a Alethe: o prédio sobe 90 s depois e em prioridade baixa. `test/launcher.test.mjs` reprova o laço na etapa errada.

### Andar 10 (Fábrica) — nível 3 (18/10/2026)
Código: `andar-fabrica/src/laco.mjs` (uma rodada: decisões do painel → respostas da caixa → pedidos → ciclo → perguntas), `src/caixa-hefesto.mjs` (as regras) e `scripts/hefesto-laco.mjs` (`npm run laco`). Testes: `andar-fabrica/test/laco.test.mjs`.
- **Equipe** (`equipe_controle`): **sobe em espera** (sem `data/equipe.json`). Em espera só faz o que você pediu (pedido, resposta ou decisão) e não roda ciclo por conta própria. Ativa: o ciclo completo com vídeo, de hora em hora, como o Hefesto sempre fez.
  **Assumido sim, falta a sua confirmação:** "o andar 10 deve subir em espera como o Paraíso e o 9?" (mudar o padrão muda o que ele fazia sozinho: renderizar toda hora). Se a resposta for não, basta ativar a equipe uma vez (botão do andar, ou "retomar" ao Hefesto na caixa); o estado fica em `data/equipe.json`.
- **Perguntas** (3 caixinhas, nunca texto de modelo; o agente que parou é quem pergunta):
  *ficha parada* — Dédalo (`parado_dedalo`, `falhou_render`) ou Têmis (`barrado_temis`): esperar / tentar de novo / descartar. Fichas paradas pelo MESMO motivo viram UMA pergunta (hoje: 6 fichas es-PY esperando a revisão nativa = 1 pergunta, não 6);
  *ficha pronta* — Hefesto: assistir / aprovar / recusar (a recusa de vídeo **pronto** ensina o Tales; descartar ficha parada não ensina nada);
  *escolha do próximo produto* — Hefesto, uma vez por dia e só com a equipe em espera: as 3 melhores fichas que ainda não viraram produto (nota e evidência medidas, nada de promessa). Sem resposta nada acontece; escolhida, o vídeo sai mesmo em espera.
- **Pedidos** (`comandosPendentes`, marcados feito/recusado com nota): `resumir_dia` responde na hora com as contagens reais; `gerar_fichas`/`pontuar_ficha` só varrem e pontuam; `roteirizar`/`checar_roteiro` param no roteiro; `renderizar_video` constrói o que o Tales mandou construir; texto ("faça primeiro a faxina de Franca") só vale se bater com UMA ficha medida — várias combinam: pergunta com as 3 melhores; nenhuma: recusa dizendo por quê (ficha só nasce de evidência).
- **Batimento**: `data/laco.json` a cada rodada (≤5 min). O pedido fica na fila do estado até terminar, então sobrevive a uma queda do computador.
- **Falta o seu ok:** o `hefesto-24h.cmd` que está rodando ainda é o de hora em hora (o arquivo não pode ser trocado no lugar: o laço vivo leria o arquivo novo no byte errado e morreria calado — testado). A versão nova (rodada a cada 5 min) põe o `goto loop` no byte exato em que o laço antigo retoma, então ele passa para ela sem ninguém matar ou reiniciar processo.

### Andar 7 (Automação)
Falta definir o que ele produz sozinho (hoje: um processo por vez, a pedido). Sem isso um "laço de 24 h" seria laço vazio. **Decisão sua:** qual é a entrega diária do andar 7?

### Andares 8 e 6
São decisões de produto, não de código: o contrato de cada agente (`.md`), o que cada um entrega e quem pergunta o quê. O molde é o andar 9; o `npm run contrato` mostra o que falta a cada passo.

## Quando a "extração" valer a pena
O andar 9 tinha o mecanismo (perguntar uma vez, aplicar uma vez, encerrar o velho, ler pedidos). O andar 10 virou o 2º consumidor (18/10/2026) e repetiu as mesmas peças (`chavesDe`, `curto`, `diaDe`, `caixa_aplicadas`, o batimento, `concluirComando`), cada uma
com a própria tabela de regras. Agora são dois usos iguais: é a hora de subir o mecanismo para `VIRTUAL-3D/src/ponte-caixa.mjs` e deixar cada andar só com a tabela. Ainda não foi feito (mexeria no andar 9, que está estável) — fica como próximo passo.

## Base
- Perguntar só quando há dúvida de verdade, com opções fechadas: KnowNo (Ren et al., arXiv 2307.01928: pede ajuda quando o conjunto de opções plausíveis não é uma só); decomposição entre "ação difícil" e "pedido ambíguo" (arXiv 2606.19559); detector de falta de informação separado de quem executa (arXiv 2603.26233).
- Decisão sobre opções fechadas por probabilidade: LLM2Jev (arXiv 2610.02076). Isolamento entre andares: arXiv 2609.39146.
