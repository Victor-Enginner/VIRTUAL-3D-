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
| 10 Fábrica (Hefesto) | 2 | ler pedidos da caixa · Hefesto/Têmis perguntarem (vídeo barrado, pronto) · botão de equipe |
| 9 Canais (Nabu) | **3** | nada: `src/laco.mjs` (rodada a cada 5 min, `scripts/nabu-24h.cmd`) |
| 8 E-commerce | 0 (em construção) | contratos .md dos 5 agentes → estado → sala → laço |
| 7 Automação (Quetzalcoatl) | 2 | laço de 24 h (hoje só roda quando alguém aciona `npm run quetzalcoatl`) · caixa · botão de equipe |
| 6 Freelance | 0 (em construção) | igual ao 8 |

## Como um andar sobe de nível (o jeito já provado no andar 9)

1. **Contrato** (`andar.json` → `runtime`): `laco` (script do laço), `comandos: true`, `equipe_controle: true`. O teste confere o código atrás de cada flag.
2. **Laço do andar** = uma função `umaRodada(...)` que é idempotente e barata quando não há trabalho. No andar 9: `andar-canais/src/laco.mjs`.
   Ordem fixa: decisões do painel → respostas da caixa → pedidos do Victor → iniciativa (só com equipe ativa) → produção (1 item por rodada) → perguntas novas.
3. **Perguntas** = uma tabela "status → quem pergunta → 3 ações fechadas" (`andar-canais/src/caixa-nabu.mjs`). O agente que parou é quem pergunta. Pergunta velha é encerrada quando o Victor já resolveu no painel.
4. **Batimento**: o laço grava `<runtime>/laco.json` a cada rodada; sem batimento de até 15 min a caixa diz "o laço deste andar não está rodando agora" em vez de prometer leitura. Sem batimento por mais de 30 min **com a equipe ativa**, a Alva pergunta na caixa (3 caixinhas) e não religa nada sozinha (`src/aviso-laco.mjs`); ela só vigia andar que declara `comandos` **e** `equipe_controle`, então o laço precisa bater a cada ≤10 min.
5. **Launcher**: uma linha em `tools/atalhos/iniciar-alethe.bat` (`subir-oculto.vbs ...<laço>.cmd`); a trava do próprio `.cmd` impede cópia dupla.

### Andar 10 (Fábrica) — próximo da fila
O Hefesto já roda de hora em hora e aplica as decisões. Falta: (a) `caixa-hefesto.mjs` com a tabela de perguntas para `barrado_temis`, `parado_dedalo`, `falhou_render` e `pronto_para_victor`
(assistir / aprovar / recusar — a recusa de vídeo **pronto** continua ensinando o Tales; descartar vídeo parado não ensina nada); (b) `equipe_controle`. **Decisão sua:** o andar 10 deve subir em espera como o Paraíso e o 9?
Hoje ele renderiza toda hora; mudar o padrão muda o comportamento que você já tem.

### Andar 7 (Automação)
Falta definir o que ele produz sozinho (hoje: um processo por vez, a pedido). Sem isso um "laço de 24 h" seria laço vazio. **Decisão sua:** qual é a entrega diária do andar 7?

### Andares 8 e 6
São decisões de produto, não de código: o contrato de cada agente (`.md`), o que cada um entrega e quem pergunta o quê. O molde é o andar 9; o `npm run contrato` mostra o que falta a cada passo.

## Quando a "extração" valer a pena
O andar 9 tem o mecanismo (perguntar uma vez, aplicar uma vez, encerrar o velho, ler pedidos). Quando o andar 10 virar o 2º consumidor, o mecanismo sobe para `VIRTUAL-3D/src/ponte-caixa.mjs`
e cada andar fica só com a própria tabela de regras. Antes disso seria abstração com um uso só.

## Base
- Perguntar só quando há dúvida de verdade, com opções fechadas: KnowNo (Ren et al., arXiv 2307.01928: pede ajuda quando o conjunto de opções plausíveis não é uma só); decomposição entre "ação difícil" e "pedido ambíguo" (arXiv 2606.19559); detector de falta de informação separado de quem executa (arXiv 2603.26233).
- Decisão sobre opções fechadas por probabilidade: LLM2Jev (arXiv 2610.02076). Isolamento entre andares: arXiv 2609.39146.
