# Achado do Instagram do Victor: vibe-coding-toolkit (soumatheusgomes), 18/10/2026

Fonte: <https://github.com/soumatheusgomes/vibe-coding-toolkit> — página do GitHub e API do GitHub, resumidas pela ferramenta de leitura em 18/10/2026.
**Lido: README e metadados em resumo. Os prompts, os templates e os scripts NÃO foram lidos. Nada foi clonado, baixado nem instalado.**
O que a página afirma e eu não conferi aparece como **não verificado**.

## O que é
- **Não é software: é um pacote de documentação e prompts** para quem trabalha com agentes de código (Claude Code e Codex): guias, uns 14 prompts numerados por objetivo, modelos de arquivo de instruções para o agente, perfis de ESLint e scripts que validam os próprios documentos.
- Autor brasileiro (Matheus Gomes); README em inglês, com versão em português do Brasil e em espanhol. MIT.
- Foco: uma base Next.js (Tailwind, ESLint, Vitest e, opcional, Drizzle/PostgreSQL, Zod, Pino) para projeto novo e adoção sem quebrar projeto existente.
- Cita ferramentas de terceiros (Superpowers, RTK, Ponytail, Caveman, Graphify, Context7, agent-browser, skills da Vercel, Chrome DevTools MCP). **O que cada uma faz: não verificado.**

## Fatos (API do GitHub)
1,6 mil estrelas, 261 forks, 0 issues abertas, criado em 14/08/2026, último push em 17/10/2026, 808 KB. O texto se descreve como "testado em batalha / de uso real em produção": é afirmação do autor, **não verificada**.

## O ponto que decide tudo: como se usa
Você abre um agente com acesso ao terminal e cola uma instrução curta que aponta para um prompt no `raw.githubusercontent.com`; **o agente baixa a instrução na hora e executa os passos, que incluem instalar ferramentas do sistema, Node, Docker, clientes de agente e plugins** (com backup e manifesto, segundo a página).
Isso é o caminho clássico de risco de cadeia de suprimentos: instrução de terceiro, mutável, rodando com permissão de terminal. Contraria duas regras suas: *nada de instalar pacote sem pedir* (CLAUDE.md do projeto) e *agente em sandbox, nunca solto no host* (CLAUDE.md global).

## Onde cabe de verdade
| Uso | Cabe? | Condição |
|---|---|---|
| Rodar os prompts de "setup da máquina" no seu PC | **não** | instalam software a partir de texto baixado na hora; seu PC já está organizado (código em `C:\dev`/WSL, dados em `O:\data`) |
| Agentes do prédio (Alva, Nabu, Hefesto…) | **não** | é ferramenta de quem programa com assistente, não de quem trabalha dentro do prédio |
| Ler como referência de boas práticas (arquivo de instruções, portões de qualidade, ordem de adoção) | sim, de graça | só leitura; copiar à mão o que servir. Boa parte já temos: `CLAUDE.md`, `docs/PROMPT-EIXO.md`, `npm run verificar`, `npm run contrato` |
| Base Next.js como molde dos andares **6 (freelance) e 8 (e-commerce)**, que fazem site/loja para cliente | talvez | depois de ler e adaptar; o Prospector segue em Node sem dependências por regra |
| Substituir o que já temos | não | não há ganho |

## Decisões que são do Victor
1. Quer que eu **leia** os prompts e templates (só leitura, no GitHub) e te entregue um checklist curto do que vale copiar para os andares 6 e 8?
2. Combinado, então: os prompts de setup dele **não** rodam no seu PC.

## Como relatar esse tipo de achado
Quando o link é de "toolkit de prompts", a pergunta que decide é uma só: ele manda o agente instalar algo? Se sim, a resposta padrão é ler como referência e não executar.
