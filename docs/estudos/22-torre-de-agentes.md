# A Torre — o prédio vira o mapa da operação (proposta, 12/10/2026)

Ideia do Victor: a maquete "Base do Mestre" da mesa de reunião vira a torre inteira. Cada andar é uma "empresa"
de agentes; o Paraíso Artificial (Prospector) fica na **cobertura**, por ser o projeto nº 1. Um HUD estilo jogo
deixa clicar em cada andar e ver o que os agentes daquele andar estão planejando e fazendo. Entrando num andar,
a cena é a do Paraíso (mesmo cenário), com **4 agentes diferentes** por andar. Há andares **pessoais**
(experimentos) e andares de **clientes** (serviço prestado), que nunca podem se misturar. E nada de lag.

## O que já existe (não começa do zero)
- Sala 3D (`sala.html`) = o Paraíso Artificial · 2º andar já existe: **Deck do Etbaal** (`andar2.html`, cena própria).
- Maquete `base-do-mestre.glb` na mesa de reunião · criação de agentes (`agentes_custom`, botão "Criar agente").
- Grafo de tarefas, crença, decisão por opções fechadas: o núcleo TOCOMAS serve a qualquer andar.

## Base teórica (radar 12/10)
| Achado | Paper | Consequência |
|---|---|---|
| Debate/espaço compartilhado entre agentes **aumentou leituras e escritas não autorizadas**; 28% das respostas certas viraram sob conluio (3.958 casos) | 2609.39146 (MADBench) | Andares **não compartilham memória nem banco**. Só a torre lê resumos de todos. |
| Checagens **determinísticas** barraram 78% dos ataques bloqueados; ataque caiu de ~30% para ~3% | 2610.07657 | Isolamento entre andares é regra no código (caminho do banco, permissões), não instrução ao modelo. |
| Modelos locais > 2B com ciclo fechado + verificador determinístico: 85% de sucesso (1.500 tentativas) | 2610.11482 | Andares com modelo local funcionam se cada agente tiver verificador — o padrão que o Prospector já usa. |
| "Firmas" de agentes: reconhecem mudanças melhor do que decidem o que construir | 2609.36739 | Decisão de negócio de cada andar fica com você; agente propõe. |
| Agentes de LLM **não conseguiram retornos competitivos** em operação de opções | 2609.33470 (LiveOption) | Andares de mercado começam só observando (ver `C:\dev\ARQUITETURA.md` §6). |

## Arquitetura proposta
### 1. Cada andar é um registro, não uma página copiada
`andares/<id>/andar.json`:
```json
{ "id": "paraiso", "numero": "cobertura", "nome": "Paraíso Artificial", "tipo": "pessoal",
  "cena": "paraiso", "agentes": ["atlas", "nova", "maia", "leo"], "banco": "data/andares/paraiso.db",
  "cor": "#22d3ee", "status": "ativo" }
```
`tipo`: `pessoal` | `cliente`. `cena`: qual cenário carrega (`paraiso`, `deck-etbaal`, …) — todos os andares novos
reaproveitam a cena do Paraíso, então **nenhum modelo 3D novo** é baixado por andar.

### 2. Isolamento (pessoal × cliente)
- **Um banco SQLite por andar** (`data/andares/<id>.db`). O código de um andar recebe só o seu banco; não existe
  consulta entre andares. A torre lê apenas um **resumo** por andar (`/api/torre`).
- **O repositório `VIRTUAL-3D-` é PÚBLICO no GitHub.** Andar de cliente (código específico, prompts, dados) mora em
  **repositório privado** separado e é montado como pasta; nunca entra no repo público.
- Andar de cliente: exportar e apagar tudo do cliente em um comando (LGPD).

### 3. Desempenho ("sem lag no game")
- **Só o andar em que você está é renderizado.** Visão da torre = um modelo leve + HUD em HTML/CSS por cima
  (texto em DOM, não em WebGL). Agentes dos outros andares rodam só no servidor, sem custo de GPU no navegador.
- Mesmo cenário em todos os andares → modelos ficam em cache; entrar num andar não baixa nada novo.
- HUD atualiza por um endpoint agregado (`/api/torre`), não um por andar.
- Metas medidas: torre ≥ 60 fps, entrar num andar < 1,5 s com cache, Sala mantém o que tem hoje (qualidade automática).

### 4. O gargalo real: uma GPU para todos os andares
A RX 580 roda um modelo por vez. Com vários andares, os agentes disputam o Ollama. Precisa de **fila única de
inferência** com prioridade por andar (cliente > pessoal) e orçamento por andar — extensão do controlador que
já existe. Sem isso, um andar experimental pode travar o andar de um cliente.

### 5. Código organizado em camadas
```
src/            núcleo comum (TOCOMAS, decide, crença, controlador) — não sabe de andar nenhum
src/torre/      registro de andares, roteamento /andar/<id>/api/*, resumo /api/torre, fila de inferência
andares/<id>/   andar.json + agentes daquele andar (contratos + bancada)
public/torre/   visão da torre + HUD
```

## Decisões que são do Victor
1. **Alva:** hoje o Paraíso tem 5 agentes (Alva + 4). Proposta: a Alva vira a **gerente da torre** (resume todos os
   andares, vive na cobertura) e cada andar tem 4 agentes de trabalho — fecha com a regra dos 4.
2. **Repositório privado para andares de cliente** (recomendado, porque o atual é público).
3. **Qual é o próximo andar** (o primeiro que gera dinheiro): ex. fábrica de landing pages a partir do catálogo de assets.
4. **O Deck do Etbaal** continua como 2º andar com cena própria, ou passa para a cena padrão?

## Fases
- **T1 — Torre visível:** `andar.json` da cobertura e do Deck, `/api/torre`, HUD na maquete (clicar no andar → painel
  com os agentes e o que fazem agora → "Entrar"). Andares futuros aparecem como "em construção".
- **T2 — Andar a partir de modelo:** criar andar novo = criar `andar.json` + banco próprio; mesma cena, 4 agentes.
- **T3 — Fila única de inferência** com prioridade por andar.
- **T4 — Primeiro andar de negócio** (decisão 3).
