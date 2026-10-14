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

## Próximos passos
- Migrar Alva, Atlas, Nova, Maia, Leo (cobertura) e Etbaal (Deck) para `.md` no mesmo formato.
- Próximos andares = próximas divisões (ex.: Engenharia, Vendas, Marketing), cada uma com 1 gerente + 4 agentes.
