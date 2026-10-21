# Arquitetura dos agentes — auditoria de 17/10/2026

Auditoria **sem alterar código**: o que existe, o que está só no papel e o que falta para os agentes trabalharem com o
Victor sempre que o Alethe abre. Cada afirmação cita o arquivo onde foi conferida. `npm test` no VIRTUAL-3D:
**380 de 380 passam**; `npm test` em `../andar-fabrica`: **21 de 21** (rodados em 17/10/2026).

Metas aqui são só o que se **mede**: leads qualificados, mensagens aprovadas, respostas, fechamentos registrados
(`fecharNegocio`, `src/agentes.mjs`). Nenhuma estimativa de ganho financeiro: o sistema ainda não tem um envio real nem
resposta real registrados que sustentem número (ver §5, passo 1).

## 0. Duas correções ao ponto de partida

1. **Quem liga tudo é o `iniciar-alethe.bat`, não o `iniciar-escritorio.bat`.** O atalho `ALETHE.lnk` da área de trabalho aponta
   para `O:\DEV\A JORNADA\tools\atalhos\iniciar-alethe.bat`. Desde 21/10/2026 ele sobe em **duas etapas** (o PC engasgava com tudo junto, ver
   `docs/DESEMPENHO-21-10-2026.md`). Na 1ª, (a) confere os gateways 9router (41010) e OmniRoute (41030) e abre a Alethe. Na 2ª (`:predio`),
   **90 s depois e em prioridade baixa**, (b) sobe o servidor do Prospector na 4300 via `VIRTUAL-3D\scripts\servidor-com-religar.cmd` se a porta
   estiver livre e (c) liga os laços dos andares 10 e 9 (`andar-fabrica\scripts\hefesto-24h.cmd`, `andar-canais\scripts\nabu-24h.cmd`, com trava de
   cópia dupla). O Jev Showcase saiu do ícone (tem o próprio). O `iniciar-escritorio.bat` do VIRTUAL-3D só sobe o servidor e abre `/sala.html`; **não** liga os andares.
2. **"Já prontos ao abrir" é falso por regra do projeto, e é de propósito.** `criarOrquestrador` (`src/agentes.mjs`, linha ~690)
   começa com `pausado = true` a menos que seja religamento depois de queda (`RELIGANDO=1`). A equipe do Paraíso
   (Atlas, Nova, Maia, Leo) sobe **em espera** e só trabalha depois de um comando de prospecção ou de "Retomar".
   Já o andar 10 roda sozinho toda hora (mas só produz fichas e rascunhos; nada sai do PC).
   Mudar isso é decisão do Victor (ver §5, passo 3), não correção de bug.

## 1. Inventário

Legenda: **roda** = código + teste + estado real; **parcial** = código existe mas depende de algo fora; **papel** = só descrição.

### 1.1 Paraíso Artificial (andar 11, cena `/sala.html`) — o único que prospecta

| Agente | Papel | Estado | Onde está o código | Observação conferida |
|---|---|---|---|---|
| Alva | gerente da Torre, briefing, comando de voz/texto | **roda** | `src/agentes.mjs` (`abrirExpediente`, `briefing`), `src/comando.mjs`, `src/torre.mjs` | Não é um laço: é função chamada ao ligar e a cada 6 h. Abaixo de 0,5 de confiança no comando, pergunta em vez de agir (`andares/paraiso/agentes/alva.md`). |
| Atlas | T1 varrer, T2 auditar | **roda** | `varrer`, `auditar` em `src/agentes.mjs`; `src/fontes/` (Maps via Playwright, OSM), `src/auditoria.mjs` | Coleta do Maps é Python+Playwright (`src/fontes/maps_coletor.py`). Só busca quando o Victor pede, um lote por vez (`src/lotes.mjs`). |
| Nova | T3 qualificar, T8 aprender | **roda** | `qualificar` + `src/decide/index.mjs`, `src/aprendizado.mjs`, `src/tocomas/zonas.mjs`, `calibracao.mjs`, `habilidades.mjs` | Nível de oportunidade e ângulos são **regra**; o modelo só escolhe entre ângulos válidos e estima "ativo". Sem modelo, cai para regra (`decisaoSemModelo`). |
| Maia | T4 redigir (+ mini-site opcional) | **roda** | `redigir`, `contradicoes`, `mensagemFallback`; `src/demonstracao.mjs`, `src/repass.mjs` | Texto do modelo que contradiz os fatos é recusado e vira texto fixo. O mini-site (item 101) é opcional, desligado por padrão, só Brasil. |
| Leo | T6 despachar, T7 acompanhar | **parcial** | `despachar`, `receberMensagem`, `src/envio/` | **Padrão é "só escuta"** (`ajustes.envio.so_escuta !== false` retorna sem enviar): o Victor envia à mão e o Leo detecta. OpenWA real depende de instalação e teste (ROADMAP F3, item 81). |
| Etbaal | cibersegurança passiva do domínio do lead | **roda** (fora do grafo T1–T8) | `agentes/etbaal.json`, `src/etbaal/`, `test/etbaal.test.mjs` | Único agente declarado como dado (`agente/1`, `src/especificacao.mjs`) com permissões e "proibido". Não é um nó do grafo ToCoMAS: é uma extensão do domínio Coleta. |
| Victor | T5 aprovar | humano | Painel, Base do Mestre | O gargalo real e proposital: nada é enviado sem a aprovação dele. |

O `andares/paraiso/andar.json` declara `gerente: null` ("a definir"): a gerente de fato é a Alva, mas isso não está no registro.

### 1.2 Andar 10 — Fábrica de Produtos (Hefesto, Íris, Tales, Dédalo, Têmis)

Código no repositório irmão `../andar-fabrica` (privado; **não alterado** nesta auditoria). O VIRTUAL-3D só registra
(`andares/fabrica/andar.json`) e lê (`src/torre.mjs → lerEstadoAndar`, rotas `/api/torre`, `/api/andar/:id/produtos`).

| Agente | Estado | Evidência |
|---|---|---|
| Hefesto (gerente) | **roda** | `andar-fabrica/src/hefesto.mjs`; `data/estado.json` com ciclo de 17/10/2026 09:04Z: 18 fichas, 11 "construir", 7 paradas com motivo |
| Íris, Tales, Dédalo, Têmis | **roda** em modo roteiro/ficha | `src/iris.mjs`, `tales.mjs`, `dedalo.mjs`, `temis.mjs`; o render só acontece com `--render` (o `.cmd` passa a flag) |

Fato relevante: **nenhum produto está "pronto para Victor"** (`pronto_para_victor: 0`); 7 estão parados esperando revisão
nativa de es-PY/pt-PT, 2 aprovados e 2 recusados pelo Victor. O andar produz, mas o gargalo é a revisão humana.
Em `andares/fabrica/andar.json` cada agente **declara** um modelo JOSIEFIED-Qwen3 (8B, 4B, 1.7B, 0.6B), mas `grep` em
`../andar-fabrica/src` não acha chamada a Ollama, `fetch`, `decide` ou Jev: **hoje os cinco agentes são código determinístico**
(regras, fichas, roteiro); os modelos do registro são intenção, não uso. Isso é bom para custo e segurança, mas "agentes de IA" é
um rótulo generoso para o andar 10 por enquanto.

### 1.3 Outros andares

| Andar | Estado real |
|---|---|
| 9 Canais (Nabu, Shamash, Enheduanna, Inanna, Enki + Nisaba no runtime) | **ativo, sob demanda** (LivroSagrados + Engenheiro Ai) (atualizado 17/10, detalhe em 1.3.1): `andar.json` declara `runtime.estado = ../andar-canais/data`; `future-signal-01` em "pronto_para_victor" com laudo da Nisaba sem falhas. Roda por comando (`npm run nabu`, `radar`, `painel`), não há laço 24/7. **Desde 17/10:** a equipe sobe em espera (`<runtime>/equipe.json`, botão "Ativar equipe" no andar 9; `npm run nabu` recusa rodar em espera, `--forcar` ignora) e a sala tem o menu de ferramentas reais (`andares/canais/ferramentas.json`, estado medido na hora). Não é prospecção. |
| **7 Automação** (Quetzalcóatl, Tezcatlipoca, Xiuhtecuhtli, Xólotl, Tlazoltéotl) | **roda** (17/10/2026, repositório `../andar-automacao`, 8 testes): processo → fluxo n8n + guia → QA → pacote de venda para o Notion e o site Systèmes. **Foi executado num n8n real isolado com endpoints falsos (não com contas reais); tem sala 3D (`/andar7.html`, 17/10/2026); nada foi publicado; preço e teste ponta a ponta são do Victor. |
| 8 Comércio, 6 Freelance | **papel**: `status: em_construcao`, sem `runtime` (conferido por grep), agentes só com nome e epíteto. |
| 1–5 | `montarTorre` os mostra como "livre" (vagas). |

### 1.3.1 Andar 9 em detalhe (17/10/2026, `andar-canais` até o commit 22be779, 34/34 testes)

Todos os agentes são **regra sem modelo**; nenhum LLM escreve fato. Ciclo: Nabu → Shamash → Enheduanna → Inanna → Enki → Nisaba → Nabu.

| Peça | O que existe | O que falta |
|---|---|---|
| Brief de canal (`canais/future-signal.json`, `src/brief.mjs`) | identidade, paleta, formatos 9:16 (principal) e 4:5, regras editoriais (gancho, caracteres/s, duração, termos proibidos de promessa de ganho, meta 3–4/semana), radar; brief inválido barra no Nabu | personagem: nenhum por decisão do Victor (17/10); render 4:5 no Enki (hoje só 9:16) |
| Shamash — Trend Radar (`src/radar.mjs`, `npm run radar`) | RSS/Atom das fontes do brief, data conferida (sem data, futuro, fora de 7 dias = barrado), sem repetir pauta nem notícia entre fontes, tema por palavra inteira; candidato no formato de fonte do Shamash | primeira leitura real dos feeds (URLs `verificada: false`); escolha do candidato → pauta é do Victor |
| Nisaba — Quality Agent (`src/qualidade.mjs`) | laudo `saida/<id>/qualidade.json`: fonte e data por afirmação, número fora de afirmação, fonte com mais de 30 dias (aviso), duração, SRT contra o roteiro, arquivo de imagem por cena, resolução do formato | aparecer na Torre: o `andar.json` fixa 1 gerente + 4 agentes (decisão de 12/10, `test/torre.test.mjs`) |
| Fila e aprovação (`src/fila.mjs`; aprovação no próprio HUD da Torre) | estado por vídeo, agente onde parou, motivo; resumo no formato da Torre (fichas, construir, prontos, parados); a Torre só acrescenta em `decisoes.jsonl`, o Nabu aplica (`npm run nabu -- --conferir`) | retenção (depois do Publisher, pelos analytics) |
| Publisher (`src/publicador.mjs`) | só desenho: upload retomável da YouTube Data API v3, testado contra servidor falso local; travas (aprovado_victor, laudo limpo, nunca 2 vezes), ensaio por padrão, sobe privado com aviso de mídia sintética | OAuth (via darkflix-manager-next), conferir o campo de mídia sintética na doc oficial, decisão do Victor de ligar |
| Voice Studio | — | **voz escolhida pelo Victor** (VoiceStudio é AGPL: só como serviço isolado em Docker) |

### 1.4 O que a pasta `agentes/` contém

`agentes/etbaal.json` e uma pasta **vazia** `agentes/A2A PROTOCOL PEGASUS/` (criada em 14/10). Ou seja: o formato
"agente como dado" existe e tem um exemplo; o protocolo A2A é só o nome de uma pasta.

### 1.5 Agentes que precisam ser criados para o objetivo "gerar leads qualificados e respostas"

Honestamente, **poucos**. A cadeia de prospecção já tem dono em cada nó. As lacunas são de função, não de "mais agentes":

| Lacuna | Tipo | Por quê |
|---|---|---|
| Classificador de resposta (interessado / dúvida / não) | **função da Nova (T8)**, não agente novo | ROADMAP item 89; hoje o Victor marca "respondeu" à mão (`marcarRespondeu`). Já listado como tarefa do andar 10 em `tarefas.json` ("funil pós-envio"). |
| Follow-up de 72 h com aprovação | função do Leo (T7) | ROADMAP item 88; hoje 72 h sem resposta só vira exemplo negativo (`verificarSemResposta`). |
| Gerente formal do Paraíso | registro | `gerente: null` em `andares/paraiso/andar.json`. |
| Agente de **Avaliação** (bancada contínua) | novo, mas é código, não modelo | ROADMAP F6 e `docs/estudos/24-harness-pesquisa.md` (H9). Mede calibração e recusa por semana. |

Criar agentes novos antes de fechar essas funções aumenta a superfície sem aumentar o que é medido.

## 2. Mapa contra o ToCoMAS (arXiv 2609.37953)

O paper (lido na íntegra nos estudos: `docs/estudos/01-tocomas.md`) pede: **(a)** topologia de tarefas que define
**(b)** domínios de responsabilidade, **(c)** handoffs só onde há dependência, **(d)** fronteiras de memória, e **(e)** evolução
em que mudanças acopladas só ficam se respeitam as restrições estruturais e melhoram a recompensa.

| Conceito do ToCoMAS | Status | Onde / evidência |
|---|---|---|
| Grafo de tarefas T1..T8 como dado | **implementado** | `NOS` e `ARESTAS` em `src/tocomas/grafo.mjs` |
| Domínios com dono e ferramentas | **implementado** | `NOS[*].dominio/dono/ferramentas`; `fidelidade.mjs` marca desvio se o job usa ferramenta fora do nó |
| Handoff só por aresta | **implementado** | `exigirHandoff`, `passar` em `src/agentes.mjs`; `HandoffInvalido` testado em `test/tocomas.test.mjs` |
| Portão de handoff (o próximo nó tem o que precisa) | **implementado** | `REQUISITOS`, `POLITICAS`, `conferirHandoff`; falta vira pendência e evento `handoff_bloqueado` |
| Memória com fronteira | **parcial** | `visao(lead,'escrita')` corta HTML e tecnologias para a Maia (`grafo.mjs`). Só o domínio Escrita tem visão restrita; Coleta, Juízo e Envio leem a linha inteira do lead. Memória privada por domínio (tabela do `TOCOMAS.md` §2) é descrição, não isolamento no código. |
| Crença com fonte e validade (PoS 2610.01415) | **implementado** | `src/tocomas/crenca.mjs`, `test/crenca-validade.test.mjs`, `test/preso.test.mjs` |
| Controlador sob orçamento (2609.38147) | **implementado em modo regra** | `controlador.mjs`: segura `varrer` e `redigir` quando o estoque passa de 2 dias de mensagens / 4 dias de leads (`DIAS_DE_ESTOQUE`) |
| Fidelidade ao plano (2609.38108) | **implementado** | `fidelidade.mjs`, evento `fidelidade` |
| Aprender com o operador (2609.38143) | **implementado** | `habilidades.mjs`: regra só vale depois de aceita na Base do Mestre |
| Calibração e 3 zonas (2609.33401) | **implementado, desligado até haver amostra** | `calibracao.mjs`, `zonas.mjs`: só liga num nicho depois que a calibração dele mostrar que a probabilidade vale |
| Cadeia de causa por evento | **implementado** | `causa.mjs` |
| **Evolução coerente** (aceitar mudança acoplada só se melhora recompensa) | **lacuna** | Não há loop que proponha mudança em agente + colaboração + memória e meça a recompensa. `habilidades` propõe regras, mas a "recompensa" (resposta do lead) quase não existe ainda. ROADMAP item 13 aberto. |
| Escalada para verificador por baixa confiança | **parcial** | `zonas.mjs` manda o meio da probabilidade para o Victor; não há verificador automático. |
| Outros andares dentro do mesmo grafo | **lacuna proposital** | Andar 10 usa `src/runtime-andar.mjs` (grafo próprio por andar, só aresta declarada passa trabalho). O isolamento entre andares é por resumo (`src/torre.mjs`, 2609.39146). Funciona, mas são **dois** mecanismos de grafo (`tocomas/grafo.mjs` no Paraíso e `runtime-andar.mjs` nos andares); não há contrato comum entre eles. |

Leitura: o ToCoMAS **estrutural** está feito e testado. O que falta é o ToCoMAS **dinâmico** (evolução medida), e ele
depende de dado real: sem respostas de leads, qualquer "evolução" otimizaria um sinal vazio.

## 3. Outras famílias de agente (BDI, subsunção, MARL, normas, enxame) e Jev/Laya

Resposta direta à pergunta: sim, há muitas formas de construir agentes, e vários dos nomes que você colou já estão aqui
**sem terem esse nome**. Uma ressalva de método: a lista que você colou é um panorama geral, sem fonte primária citada. Eu
só afirmo o que o código mostra; onde aponto um paper, é da lista já lida em `docs/estudos/`. Complexidade não é
virtude: cada família só entra se resolver uma lacuna medida.

| Família | Já existe aqui? | Vale adicionar? |
|---|---|---|
| **BDI** (crença, desejo, intenção) | **Sim, na prática.** Crença = `crenca.mjs` (fatos com fonte e validade + pendências). Desejo = metas do controlador e teto de envios. Intenção/compromisso = plano declarado do job (`fidelidade.mjs`) e `estaPreso` (largar intenção sem progresso). Falta só dar esse nome e expor o "desejo" como dado (metas do mês, ROADMAP 145). | **Sim, como vocabulário e contrato**, não como motor de inferência novo. É o encaixe mais barato para os agentes do andar 10, que hoje não têm crença com validade. |
| **Subsunção** (camadas reativas por prioridade) | **Sim, nas travas.** A ordem real é: opt-out (`nao_contatar`) > modo só escuta > teto diário > intervalo humano (`envio/politica.mjs`) > aprovação do Victor > qualquer outra coisa. | Só formalizar essa pilha num lugar e testar a prioridade (hoje está espalhada). Bom para segurança de envio. |
| **Organização/normas (Moise+, Islander)** | **Parcial.** Papéis, missões e normas = `grafo.mjs` + `agentes/*.json` (`permissoes.proibido`) + CLAUDE.md. | O que falta é normas **checáveis** por agente do andar 10 (hoje só o Etbaal tem `proibido` validado). |
| **KQML / FIPA-ACL** (atos de fala) | **Equivalente enxuto**: contrato `envelope` e `decisao-controlador` em `src/tocomas/contratos.schema.json`. | Não adotar FIPA: é padrão para interoperar sistemas heterogêneos, e aqui são todos nossos. A pasta `A2A PROTOCOL PEGASUS` só faz sentido se um agente externo precisar conversar. |
| **MARL (CTDE, MAPPO, IQL)** | Não. | **Não agora.** Exige simulador do ambiente ou milhares de episódios, e a RX 580 não treina. O ambiente real (WhatsApp, 10 envios/dia) é lento e arriscado para explorar com RL. O equivalente barato e seguro já existe: **bandit** (`src/territorio.mjs`, Thompson Sampling, arXiv 1304.5758) e `aprendizado.mjs`. Estender o bandit ao ângulo da mensagem (ROADMAP 48) cobre o que RL ofereceria, sem treino. |
| **Enxame (PSO, ACO)** | Não, e não se aplica. | Problemas de otimização combinatória (rotas). O que temos é escolher a próxima cidade, que é bandit. Feromônio de ACO seria só outro nome para o mesmo placar de recompensa por cidade×nicho. Descartar. |

### Como o Jev e o Laya entram (raciocínio)

- O motor de decisão (`src/decide/index.mjs`) tem interface única `decide({state, questions})` com três backends:
  **local** (probabilidade do próximo token sobre `[1]..[n]`, método LLM2Jev, arXiv 2610.02076), **jev** (API paga TypeSafe) e
  **laya** (encoder em contêiner local, `LAYA_URL`, `test/decide-laya.test.mjs`). O "raciocínio" do sistema é, por desenho,
  **julgamento calibrado sobre opções fechadas**, nunca texto livre parseado (regra do CLAUDE.md).
- **Medido, não suposto** (`docs/estudos/25-jev-decision-index.md`): no placar público o Laya acerta 37,7% (ECE 0,140), então fica só
  de comparação; o candidato é o OneJev1.5-4B (74,2%, ECE 0,034, Apache-2.0, cabe na RX 580). Isso é de **terceiros**
  (Decision Index 0.3.2) e ainda **não** foi confirmado na nossa bancada. Baixar o modelo depende do Victor (CLAUDE.md).
- Hoje o papel `decisao` usa JOSIEFIED-Qwen3 1.7B (`modelos.json`). O Jev/Laya só são usados pela Nova e pelo comando da Alva;
  **o andar 10 não usa `decide()` nem nenhum modelo** (conferido em `../andar-fabrica/src`). Integrar o Jev ao andar 10
  é a lacuna real "agentes complexos + Jev": expor a decisão do Tales (construir / revisar / arquivar, hoje regra em
  `tales.mjs`) como `choice` com probabilidade registrada, mantendo a regra como piso.
- "Mais complexo" aqui significa **mais sinais de decisão calibrados**, não mais camadas de agente. Reasoning longo (cadeia de
  pensamento) não está no caminho de decisão por escolha; o modelo de raciocínio declarado para o Hefesto (deepseek-r1) não é chamado hoje.

## 4. 3DCodeVerse e a parte 3D do escritório

Fonte: página do repositório `github.com/gaoypeng/3dcodeverse`, lida em 17/10/2026 (só a página; nada baixado, nada instalado).

**O que é:** código do paper "Exploring 3D Worlds as Code" + corpus 3DCodeVerse-2M (~2 milhões de programas 3D executáveis) +
**harness** multiagente em DAG: planejador define o ativo; sub-agentes escrevem e montam código; o resultado é executado, medido,
renderizado e julgado; problemas viram tarefas de reparo; a nota final é calculada **em código** a partir de pesos da rubrica e
limites medidos, e a melhor rodada vence. Linguagens incluem Three.js. Código Apache-2.0; **datasets CC-BY-NC-SA (não comercial)**.

**Ressalva de maturidade:** 64 estrelas, 2 forks, badge de arXiv "coming soon" na página (o paper ainda não tinha link verificável).
É pesquisa recente e **não validada em produção**. Também: o agente de código do harness é um CLI de fornecedor (claude-code, codex etc.)
e o setup indicado é Linux/Python 3.13/Node 20.6; custo não informado na página.

| Ideia do harness | Serve ao escritório? | Como, sem importar o projeto |
|---|---|---|
| **Checagem de execução** (rodar e ler log) | **Sim, já temos metade** | `test/sala.test.mjs` (A*, comportamento) e `test/conforto.test.mjs` testam a lógica e o código-fonte do front, não a cena renderizada. Falta executar a cena de verdade (headless) e falhar se der erro de console. ROADMAP 134/200 (Playwright). |
| **Medições espaciais** (dimensões, contatos, colisões, posicionamento) | **Sim, é o ganho mais concreto** | Itens abertos do ROADMAP: 131 (agentes atravessam a mesa), 132 (pose sentada × altura da cadeira). Um teste que carrega os GLB e mede bounding boxes e interseção entre mobília e agentes é determinístico, sem modelo, e vira regressão. |
| **Feedback visual por juiz VLM** | **Cautela** | Um juiz de modelo é subjetivo e o nosso hardware (RX 580) não roda VLM bom. Preferir captura de tela + comparação por pixel (ROADMAP 134), que é código. |
| **DAG de agentes que escreve o 3D sozinho** | **Não agora** | O escritório é curado à mão, com licenças por arquivo e modelos `-nc` (CLAUDE.md). Gerar cena por agente quebra o controle de licença e o conforto sensorial (nada se move sozinho). |
| **Corpus 2M / LoRA** | **Não** | Sem GPU de treino, licença não comercial. |

Conclusão: usar 3DCodeVerse como **fonte de ideias de verificação** (medição + execução + nota em código), não como dependência.
Nada disso gera lead; é qualidade da Sala, prioridade baixa frente a §5.

## 5. Próximos passos, em ordem (pequenos e verificáveis)

**Andamento (17/10/2026):** passos **2, 4, 6, 7 e 9 (parcial) feitos** (commits `c87020d` e `fbb0a78`; `npm run verificar` com 396 testes).
Passo 2: `src/funil.mjs` + `test/funil.test.mjs` (falta a tela de follow-ups no Painel; a API `/api/followups` existe).
Passo 4: `src/envio/aprovacao.mjs` (hash de {lead, telefone, texto}; migração 14 preenche o que já estava aprovado).
Passo 6: `src/envio/travas.mjs` (ordem provada em `test/travas.test.mjs`; `despachar` agora usa a pilha e o opt-out vence tudo).
Passo 7: `src/tocomas/grafo-comum.mjs` + `$defs.grafo` no schema; `tocomas/grafo.mjs` e `runtime-andar.mjs` usam o mesmo contrato e a mesma regra de aresta
(`test/grafo-comum.test.mjs`; `andar-fabrica` 21/21 e `andar-canais` 10/10 continuam passando, pois importam o `runtime-andar.mjs`).
Passo 9 (parcial): `scripts/medicao-sala.mjs` mede os GLB e as posições da cena (`test/sala-espacial.test.mjs`): sem móvel fora da sala nem sobreposto.
Não cobre o kit Kenney, a colisão do agente andando nem a altura do assento (item 132 aberto).
Passo 5 (feito, resultado negativo): o OneJev1.5-4B não roda na RX 580 (ver `docs/estudos/25-jev-decision-index.md`).
Passo 3 (feito): decisão registrada no `CLAUDE.md`; o Paraíso sempre sobe em espera e a Alva avisa "Equipe em espera — N para aprovar" (commit `1af78e6`).
Passo 8 (feito, no repositório `andar-fabrica`, commits `03cb9a9` e `0848dd7`, 24/24 testes): cada evidência da Íris traz `valido_ate` (30 dias); evidência vencida
não sustenta nota e a ficha vira `revalidar` (contada no resumo do Hefesto), em vez de ser julgada. O ciclo horário do Alethe passa a usar o código novo no próximo ciclo.
Pendente só do Victor: 1 (lote real).
Operação real: o Victor roda tudo pelo Alethe (`iniciar-alethe.bat`); cada pasta é um projeto separado que se liga aos outros por
arquivo de estado (`runtime.estado`) e pela Torre, `andar-fabrica` e `andar-canais` importam `VIRTUAL-3D/src/runtime-andar.mjs` e gravam o estado que a Torre lê.

Cada passo diz como saber que acabou. Os 1–3 atacam o objetivo (leads qualificados, aprovações, respostas); 4–6, a robustez;
7–9, o que o Victor pediu de arquitetura.

1. **Colocar o primeiro lote real na régua (Victor).** Rodar um lote pequeno pelo Painel, aprovar mensagens, enviar pelo envio guiado e
   marcar respostas. *Pronto quando:* a Base do Mestre mostra n > 0 de enviados e respostas reais. Sem isso, calibração, zonas, bandit e
   "evolução" têm dado zero e não há como afirmar nenhum resultado.
2. **Funil pós-envio: classificar a resposta com `decide()` e agendar follow-up de 72 h com aprovação** (ROADMAP 88/89; já em
   `andares/fabrica/tarefas.json`). *Pronto quando:* teste com 10 respostas-modelo classifica e o follow-up só entra na fila após aprovação.
3. **Decisão do Victor: o Paraíso deve subir ligado?** Hoje sobe em espera por regra. Opção mínima: o `iniciar-alethe.bat` continua como
   está e a Alva mostra no topo "equipe em espera — N para aprovar" (já há o briefing); ou ligar `pausado=false` só para
   triagem (Atlas/Nova/Maia), mantendo Leo em "só escuta". *Pronto quando:* a escolha está registrada em `CLAUDE.md`/`docs/` e o teste de
   `criarOrquestrador` cobre o padrão escolhido.
4. **Aprovação amarrada por hash** (H1/H2 de `docs/estudos/24-harness-pesquisa.md`): o Victor aprova `{lead, telefone, texto}` e o envio recusa se algo mudou.
   *Pronto quando:* teste muda o texto depois de aprovar e o envio falha.
5. **Bancada OneJev1.5-4B × JOSIEFIED 1.7B × Laya** nas decisões reais da Nova (`docs/estudos/25-jev-decision-index.md`, passos). Exige o Victor
   autorizar baixar o modelo. *Pronto quando:* tabela de acerto, ECE por nicho e latência; só então trocar `modelos.json`.
6. **Pilha de prioridade das travas de envio num módulo único com teste de ordem** (subsunção, §3). *Pronto quando:* teste prova opt-out > escuta > teto > intervalo.
7. **Unir os dois grafos**: contrato comum para `tocomas/grafo.mjs` e `runtime-andar.mjs` (nó, dono, aresta, fronteira de memória), validado em `contratos.schema.json`.
   *Pronto quando:* os dois leem o mesmo esquema e um teste recusa aresta fora do grafo nos dois.
8. **Crença com validade no andar 10** (Íris/Tales): fichas com fonte e `valido_ate` (lição "sem evidência, a ficha não existe", `andares/fabrica/andar.json`).
   Mudança no repositório `andar-fabrica`, a ser feita lá, com sua autorização.
9. **Medição espacial da Sala** (§4): teste que carrega os GLB e falha em sobreposição mobília × agente. *Pronto quando:* itens 131/132 do ROADMAP viram teste verde.

Fora da lista, por decisão: MARL, enxame, FIPA, DAG gerador de 3D, qualquer agente novo antes dos passos 1–2.

## 6. Limites desta auditoria
- Li o código e rodei os testes; **não** subi o servidor nem abri a Sala, então "roda" significa código + testes + estado gravado, não observação ao vivo.
- Não verifiquei se o Ollama está ligado agora, nem se o OpenWA está instalado.
- A página do 3DCodeVerse foi lida por resumo automático da página, não o paper (que ainda não estava disponível).
- Os papers do ToCoMAS e afins foram conferidos pelos estudos do projeto (`docs/estudos/`), não relidos do arXiv nesta sessão.
- Nada foi alterado em `alethe`, `andar-fabrica`, `andar-canais` ou no Repass; nada foi commitado.
