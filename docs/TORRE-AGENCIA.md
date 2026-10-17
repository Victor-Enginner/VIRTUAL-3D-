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

## Padrão do agente da Torre — o que o andar da Alva (Paraíso) tem e os outros vão herdar
Levantado do código em 16/10/2026. "Genérica" = serve para qualquer andar sem mudar; "presa" = hoje só funciona com leads.

| Peça | Arquivo | Base (arXiv) | O que garante | Genérica? | Andar 10 | Andares 9/8/7 |
|---|---|---|---|---|---|---|
| Decisão por probabilidade sobre opções fechadas (nunca texto livre) | `src/decide/index.mjs` | LLM2Jev 2610.02076 | modelo pequeno escolhe; código executa | sim | não usa (Tales é só regra) | usar |
| Funciona com o modelo desligado (regra assume) | `src/agentes.mjs` (qualificar/redigir) | — | prédio não para sem GPU | padrão | sim (tudo regra) | obrigatório |
| 3 zonas: só age sozinho nos extremos; o meio é do Victor | `src/tocomas/zonas.mjs` | System One 2609.33401 | autonomia limitada | função `zona` sim | não | usar |
| Calibração (70% acerta ~70%?) | `src/tocomas/calibracao.mjs` | 2609.33401, 2610.02076 | probabilidade confiável antes de dar autonomia | `metricas` sim | não | usar quando houver decisões do Victor |
| Aprende com o Victor (aprovar/descartar) | `src/aprendizado.mjs` | regressão logística online | prioridade melhora com o uso | `prever`/`treinarPasso` sim; características não | não | sim, por andar |
| Grafo de tarefas: dono, ferramentas, arestas, memória | `src/tocomas/grafo.mjs` | TOCOMAS 2609.37953 | coordenação por estrutura | conceito sim | sim (`runtime-andar`) | sim (`runtime-andar`) |
| Fidelidade ao plano (ferramenta fora da lista = desvio) | `src/tocomas/fidelidade.mjs` | Planning-as-Routing 2609.38108 | agente não improvisa ferramenta | sim | não | usar |
| Crença por item + detecção de "preso" | `src/tocomas/crenca.mjs` | PoS 2610.01415 | não fica girando sem progresso | `diagnosticar` sim; tabela não | não | usar no item do andar |
| Cadeia de causa | `src/tocomas/causa.mjs` | ideia do semantica | "por que isso aconteceu?" com fato | presa a lead | `passa_para` | `passa_para` |
| Controlador de orçamento (vale a pena trabalhar mais?) | `src/tocomas/controlador.mjs` | Meta-Reasoning 2609.38147 | não produz o que não vai ser usado | presa ao envio | orçamento de GPU (só no contrato) | usar |
| Meta-habilidades (motivo repetido do Victor vira regra proposta) | `src/tocomas/habilidades.mjs` | 2609.38143 | o Victor ensina sem programar | presa a lead | não | usar |
| Edição do Victor vira dado de treino | `src/tocomas/edicoes.mjs` | — | correção não se perde | presa a mensagem | não | usar em roteiro/texto |
| Contrato validado + teste obrigatório | `src/agente-md.mjs`, `src/especificacao.mjs` | harness H5 2608.28027 | agente sem teste não entra | sim | sim | obrigatório |

Ordem para dar vida a um agente novo: contrato → regra que funciona sem modelo → decisão fechada (`decide`) com zona →
evento no runtime do andar → aprovação do Victor alimentando o aprendizado → calibração antes de qualquer autonomia.

## Mapa da Torre (16/10/2026) — definido pelo Victor
Regra: **cada andar é um nicho de negócio** (uma "empresa" de agentes: 1 gerente + quantos agentes a função pedir — limite de 4 retirado pelo Victor em 17/10/2026). Orquestração, estado, memória,
gateways de modelo e QA **não são andares**: são o backend que todos os andares usam (seção abaixo).

| Andar | Nicho | Missão | Situação |
|---|---|---|---|
| 11 · Cobertura | **Paraíso Artificial** — prospecção B2B local | achar empresas sem site/site fraco, auditar, decidir, preparar a abordagem (contato é só do Victor) | **ativo** |
| Mezanino | **Deck do Etbaal** — segurança passiva dos leads | auditar sem atacar o site e o e-mail do domínio | **ativo** |
| 10 | **Fábrica de Produtos Digitais** | achar oportunidades com evidência, construir, entregar pronto para o Victor | **ativo** |
| 9 | **Fábrica de Canais Dark** · Suméria/Mesopotâmia | Reels, Shorts e vídeos longos; produção local, distribuição pelo Darkflix com aprovação | em construção · Nabu (gerente) · Shamash (fatos) · Enheduanna (roteiro) · Inanna (visual) · Enki (edição) |
| 8 | **E-commerce de Produtos Virais** · Incas | caçar gadgets/brinquedos/achadinhos virais e vender no TikTok Shop, Shopee e Shopify sozinho; Victor só revisa (base: ShopOnSP em `Pages Freelances`) | em construção · Pachacuti (gerente) · Inti (virais) · Kipu (catálogo/fornecedor) · Ekeko (preço/margem) · Illapa (criativos/anúncios) |
| 7 | **Templates de Automação** · Astecas | nichos validados no andar 10 viram automações prontas para vender | em construção · Quetzalcóatl (gerente) · Tezcatlipoca (processo) · Xiuhtecuhtli (fluxo) · Xólotl (integrações) · Tlazoltéotl (QA) |
| 6 | **Trabalhos Freelance** · Maias | vagas de automação/n8n/WhatsApp/APIs/agentes de IA: coleta, triagem, proposta e entrega (base: `Pages Freelances/MAPA PROFUNDO DE TRABALHO`) | em construção · Itzamná (gerente) · Ek Chuah (coleta) · Ixchel (triagem) · Hunahpu (proposta) · Xbalanqué (entrega/QA) |
| 5 → 1 | nicho a definir pelo Victor | — | livre |

## Backend da Torre (não é andar)
O que faz os agentes **trabalharem**, igual para todo andar:
- **runtime de andar**: ciclo do gerente, grafo de quem passa trabalho para quem, estado persistente por agente, log de eventos;
- **registro**: cada `andar.json` aponta onde o runtime do andar grava o estado; a `/api/torre` lê todos e o 3D mostra a verdade;
- **supervisão**: laço 24/7 com trava de instância única e religamento (`scripts/religar.mjs`, `hefesto-24h.cmd`);
- **modelos**: 9router/OmniRoute no logon (`tools/gateways`), Ollama/JOSIEFIED nos agentes;
- **portões**: Têmis-style (nada chega ao Victor sem prova), aprovação humana em tudo que é externo.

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
