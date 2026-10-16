# A Torre como agência — fundação (14/10/2026)

Decisão do Victor: o **agency-agents** (github.com/msitarzewski/agency-agents, MIT, ~160 mil estrelas) é a fundação de
conceitos da Torre, não um banco de prompts. Nós somamos o que ele não tem: **contrato validado, ferramentas reais,
travas no código e teste obrigatório** (formato `agente/1`, `src/especificacao.mjs`; pesquisa em `docs/estudos/24-harness-pesquisa.md`).

## Mapa de conceitos
| agency-agents | Torre | Onde |
|---|---|---|
| Divisão (pasta + `divisions.json`: nome, ícone, cor) | **Andar** | `andares/<id>/andar.json` |
| Agente = `.md` com cabeçalho (`name, description, color, emoji, vibe`) | **Agente = `.md` (formato `agente/2`)** | `andares/<id>/agentes/<agente>.md` |
| Seções: identidade/memória, missão, regras, processo, entregáveis, métricas | as mesmas 6, em português | idem |
| — (persona sem ferramenta) | **`## Contrato`** em JSON: habilidades com efeito, permissões, proibido, o que precisa do Victor, teste | validado por `agente/1` |
| `scripts/lint-agents.sh` | **`test/agentes-md.test.mjs`** no `npm run verificar` | agente fora do padrão bloqueia o commit |
| Orquestrador de agentes | **gerente do andar** (Hefesto no andar 10) + **Alva** como gerente da Torre | |

## O que NÃO herdamos
- Metas inventadas das personas ("garantir 25% de ROI"): toda métrica diz **como é medida**; o lint recusa as que não dizem.
- Agentes que agem sem trava: efeito `escrita` ou `envio` sem `precisa_aprovacao` não passa no contrato.

## Andar 10 — base de cada agente
| Agente | Papel | Origem no agency-agents |
|---|---|---|
| Hefesto | Gerente | project-management-studio-producer (sem as metas inventadas) |
| Íris | Caçadora de oportunidades | product-trend-researcher |
| Tales | Analista de viabilidade | sales-deal-strategist + specialized-pricing-analyst |
| Dédalo | Construtor | design-visual-storyteller + marketing-content-creator |
| Têmis | QA e vendas | testing-reality-checker + testing-evidence-collector |

## Criar um agente novo (qualquer andar)
1. Escolher o papel de origem no agency-agents (ler o arquivo inteiro, citar no campo `base`).
2. Copiar um `.md` do andar 10, trocar cabeçalho e seções, escrever o `## Contrato`.
3. Escrever o teste que o contrato aponta. Sem teste, ele não entra.
4. `npm run verificar`.

## Mapa da Torre (16/10/2026)
Fonte do que **existe**: código (`andares/*/andar.json`, `/api/torre`). Os andares 9 → 1 **nunca foram definidos** em documento
nenhum (levantamento com fonte arquivo:linha em 16/10, worker Codex só-leitura); no código são vagas `livre`. A distribuição
abaixo é **proposta**, tirada dos domínios de negócio já escritos (`PLANO-RECEITA.md`, `BACKLOG.md`, `voz-agentes/docs`,
`fabrica-frontend/docs`), em ordem de prioridade: as 2 frentes ativas ficam logo abaixo da Fábrica, porque a construção é
10 → 1. Um andar só entra em `andares/` (e no 3D) quando o Victor aprovar o domínio e der os nomes; cada agente nasce em
`agente/2` com contrato e teste. Nomes = escolha do Victor (como no andar 10).

| Andar | Divisão | Domínio (fonte) | Gerente + 4 agentes (papéis) | Situação |
|---|---|---|---|---|
| 11 · Cobertura | **Paraíso Artificial** | prospecção B2B local (`andares/paraiso/andar.json`) | gerente do andar: **vago** · Atlas (coleta e auditoria) · Nova (decisão) · Maia (mensagem) · Leo (fila; envio só à mão) | **ativo** em código; Alva é gerente da **Torre**, não deste andar |
| Mezanino | **Deck do Etbaal** | segurança passiva dos leads (`andares/paraiso/agentes/etbaal.md`) | Etbaal (sozinho) | **ativo** em código |
| 10 | **Fábrica de Produtos** | produtos com dado real (`andar-fabrica/ANDAR-2.md`) | Hefesto · Íris · Tales · Dédalo · Têmis | **ativo** desde 16/10: ciclo automático 24/7, estado real no 3D (ver "Estado do andar 10") |
| 9 | **Estúdio de Conteúdo** | vídeo piloto Future Signal; canais (`PLANO-RECEITA.md` linhas B/C; `BACKLOG.md` frente 2) | gerente de produção · pesquisador/checador de fatos · roteirista · diretor visual (prompts p/ ChatGPT/Flow, import manual) · editor (FFmpeg/HyperFrames). Publicar = Darkflix, com aprovação | proposto · **frente ativa** |
| 8 | **Fábrica de Sites** | site para negócio local (`PLANO-RECEITA.md` linha A; `fabrica-frontend/docs/VISAO.md`) | gerente · briefing do lead (dado do Paraíso) · designer UI · montador · QA (peso, fps, acessibilidade) | proposto · **frente ativa** |
| 7 | **Pesquisa & Conhecimento** | biblioteca-arxiv, verificação de fonte (`PLANO-RECEITA.md`:14) | gerente · bibliotecário (arXiv) · verificador de fatos · OSINT público · avaliador (evals) | proposto · serve todos os andares |
| 6 | **Voz & Atendimento** | Bina / Franca Atende (`voz-agentes/docs`); Toolzz só como referência | gerente · recepção por voz · chat/WhatsApp oficial · agenda · resumo para humano | proposto · congelado (linhas F/G) |
| 5 | **Automações por setor** | templates e integrações oficiais (`PLANO-RECEITA.md`:65–78) | gerente · mapeador de processo · montador de fluxo · integrador (API oficial) · QA | proposto · congelado |
| 4 | **Comércio** | Shop On SP, Shopify/Shopee/TikTok Shop (`PLANO-RECEITA.md`:52–63) | gerente · pesquisa de produto · catálogo · preço/estoque · campanhas | proposto · congelado |
| 3 | **Operações** | fila, prazos, cobrança, relatórios, aprovação (`PLANO-RECEITA.md`:87–89) | gerente · fila/prazos · financeiro (sem carteira) · relatórios · portão de aprovação | proposto |
| 2 | **Segurança & QA da Torre** | auditoria, testes, LGPD (`ARQUITETURA.md` §4) | gerente · revisor de código · testes · segredos/permissões · LGPD | proposto (o 2 antigo era a Fábrica, hoje no 10) |
| 1 | **Infraestrutura de agentes** | gateways 9router/OmniRoute, memória, custo, monitoramento (`tools/gateways`, `PORTAS.md`) | gerente · roteador de modelos · memória · custo/cota · monitor (religar, saúde) | proposto |
| Térreo | **Recepção** | portal de cliente/espectador (`src/torre.mjs`:9, `src/espectador.mjs`) | a definir | só nome no código |

Fora da Torre por ora: mercados (cripto/forex) só observam (`ARQUITETURA.md` §6); agentes-persona Clara, Dante, Maya, Nilo
(congelados no `BACKLOG.md`; "Íris" lá não é definida e não deve ser confundida com a Íris do andar 10).

## Estado do andar 10 (checkpoint, 16/10/2026)
| Agente | Código | Testes | Estado na Torre/3D |
|---|---|---|---|
| Hefesto | `andar-fabrica/src/hefesto.mjs` (ciclo, grafo, estado, resumo) | `test/hefesto.test.mjs` | real (`data/estado.json` → `/api/torre`) |
| Íris | `src/iris.mjs` (só agregados, banco só leitura) | `test/andar2.test.mjs` | real |
| Tales | `src/tales.mjs` (nota por regra) | `test/andar2.test.mjs` | real |
| Dédalo | `src/dedalo.mjs` + `src/render.mjs` (HyperFrames) | `test/dedalo.test.mjs`, `test/hefesto.test.mjs` | real |
| Têmis | `src/temis.mjs` (números do roteiro + ffprobe do vídeo) | `test/dedalo.test.mjs`, `test/hefesto.test.mjs` | real |

Evidência: ciclo real `npm run hefesto -- --render` em 16/10 → 18 fichas, 11 "construir", 4 vídeos 1080x1920 aprovados
pela Têmis (`pronto_para_victor`), 7 parados por idioma sem revisão nativa. Ativo desde 16/10: ciclo automático de hora em hora (`andar-fabrica/scripts/hefesto-24h.cmd`, sobe com o
`iniciar-alethe.bat`, trava de instância única) e a Alva diz o resumo do andar no comando "resumo". Decisão do Victor
pendente: aprovar ou recusar os 4 vídeos `pronto_para_victor` (`andar-fabrica/videos/saida/`).
