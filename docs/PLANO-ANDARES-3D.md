# Plano — todos os andares com ambiente 3D e agentes trabalhando (17/10/2026)

Pedido do Victor: cada andar com a sua sala 3D, assets melhores (Sketchfab), quantos agentes a função pedir, e uma
empresa orquestrada (produção, engenharia, marketing, roteiro, gestão, dev, DevSecOps), com agentes de código que
também melhoram o próprio sistema. Estrutura do início ao fim, um sprint por fase, cada fase com teste.

## Regras que valem para todas as fases
- **Estação de trabalho padrão (Victor, 17/10):** mesa, cadeira, monitores, teclado, PC e o agente são **sempre iguais**
  em todos os andares. Um módulo só, repetido uma vez por agente do `andar.json`. Muda o andar, não a estação.
- **Sem limite de agentes** (17/10): o número de estações vem do `andar.json`.
- **Conforto sensorial** (`docs/ACESSIBILIDADE.md`): nada se move, pisca ou toca sozinho; agentes não falam. Estado do
  agente aparece como luz/texto **fixo** no monitor da estação, trocado só quando o estado muda.
- **Licença de cada asset** em `public/assets/creditos.json`: preferir CC0/CC-BY; `-nc` só em uso pessoal, nunca em
  material de cliente; Sketchfab Standard não é redistribuível. Token do Sketchfab só no `.env` da raiz, nunca no git.
- Agente de código **nunca** publica nem dá push: trabalha em Docker, em branch/worktree, com testes, e o Victor aprova.

## Fases
| # | Fase | Entrega | Pronto quando |
|---|---|---|---|
| 1 | **Estação padrão** | 1 GLB otimizado (mesa, cadeira, 2 monitores, teclado, PC) + agente; escolha de assets no Sketchfab com o Victor; créditos | carrega < 2 MB, licença registrada, teste de créditos |
| 2 | **Gerador de andar** | `andar.html?id=<andar>`: monta a sala a partir do `andar.json` (N estações em grade, gerente na cabeceira, cor do andar); substitui páginas por andar | os 6 andares abrem; nº de estações = nº de agentes; teste de medição espacial (nada sobreposto) | · **feito em parte (17/10):** `public/sala/montar-andar.js` + `andar-tema.js` montam a sala de um andar a partir do `andar.json` e do runtime (andar 7 já usa); falta o 8, o 6 e migrar o 9 e o 10 para ele.
| 3 | **Estado ao vivo** | monitor de cada estação mostra status/tarefa do `estado.json` do runtime do andar (fixo, sem animação) | Torre e sala mostram o mesmo estado; teste de conforto |
| 4 | **Andar 9 completo** | sala do andar 9 com Nabu + 5 agentes; fila de produtos na parede (aprovar/recusar como no HUD) | 1ª pauta real de cada canal visível na sala |
| 5 | **Andares 8, 7, 6** | agentes com runtime próprio (mesmo `runtime-andar.mjs`) | cada andar com 1 ciclo real e resumo na Torre |
| 6 | **Andar de Engenharia** (vaga livre, ex.: andar 5) | devs, DevSecOps, QA: propõem correções no código da Torre e dos andares em sandbox Docker, abrem diff para o Victor | diff com testes verdes; nada entra sem aprovação |

## Dependências do Victor
- Escolher os assets da estação padrão no Sketchfab (eu listo candidatos com licença; ele aprova).
- Aprovar a criação do andar de Engenharia e os papéis dele.
