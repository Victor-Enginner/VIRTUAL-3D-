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

## Decisões do Victor (12/10/2026)
1. **Hierarquia:** cada andar tem **1 gerente + 4 agentes**. A **Alva é a gerente da empresa** (a torre): vê o prédio
   inteiro só em resumo, como numa hierarquia real; o detalhe de cada andar é do gerente daquele andar.
2. **Etbaal = mezanino oculto da cobertura.** Não ganha andar na torre; só se chega a ele subindo pelo Paraíso.
   Consequência: o botão "↑ 2º andar" da Sala deve virar "↑ Deck do Etbaal", senão haverá dois "2º andar".
3. **Andar 2 = Fábrica de landing pages**, o primeiro andar que gera dinheiro.

## Andar 2 — Fábrica de landing pages
### O ciclo do dinheiro (usa o que já existe)
O Prospector já acha **empresas sem site ou com site fraco** (130 leads; 47 sem site). A fábrica pega um desses leads,
gera uma **prévia de site com os dados reais da empresa** (nome, ramo, cidade, nota e avaliações do Maps — nunca
inventados) e a Maia manda o link na abordagem: "fiz uma prévia do seu site". Você aprova antes de sair, como hoje.
Mostrar o produto pronto converte mais do que oferecer um serviço.

### Licenças: o que pode ir para site de cliente
- **React Bits (104 itens):** pode usar em site de cliente; não pode revender o componente em si. ✔
- **Templates `aura-template-*` (62):** os termos do Aura (lidos em 12/10/2026) não dão licença de uso; e os arquivos
  vieram da biblioteca 77lib, não do Aura. **Só como referência visual — nunca copiados para site vendido.**
- Por isso a fábrica gera páginas a partir de **seções próprias** (hero, serviços, avaliações, mapa, contato) com
  design tokens nossos + componentes React Bits.

### Os 5 do andar
| Papel | Faz | Decide como |
|---|---|---|
| **Gerente** | Fila de pedidos, prazo, prioriza, entrega para aprovação | Regras + resumo para a Alva |
| **Briefing** | Lê o pedido do Paraíso e monta a ficha da empresa (só fatos com fonte) | Determinístico |
| **Designer** | Escolhe estrutura, paleta e componentes **só do catálogo** (opções fechadas) | Modelo escolhe entre opções válidas |
| **Redator** | Textos a partir dos fatos; nada de prometer o que a empresa não disse | Modelo + checagem de contradição (já existe na Maia) |
| **Montador/QA** | Gera o HTML estático, checa acessibilidade, peso e celular, publica a prévia | Determinístico + medição |

### Fronteira com o Paraíso (isolamento na prática)
O Paraíso **não** compartilha banco com a fábrica. Ele envia um **pedido** com só os campos necessários
(envelope registrado, como os handoffs de hoje); a fábrica devolve o **link da prévia**. Telefone do lead não vai
para a fábrica: ela não precisa dele.

### Honestidade sobre "gerar nas próximas semanas"
- Construir a fábrica e gerar as primeiras prévias: viável em dias.
- **Vender** depende de a mensagem chegar ao cliente: hoje o WhatsApp está desconectado (esperando os chips) e o envio é
  manual pelo Painel — funciona, mas é um por vez.
- A prévia precisa de um **link público** para o cliente abrir: exige escolher hospedagem (Netlify, Cloudflare Pages)
  com uma conta sua. Até lá, a prévia pode ir como imagem.

## Fases
- ✅ (13/10/2026, commit 5b90719) **T1 — Torre visível:** `andar.json` da cobertura e do Deck, `/api/torre`, HUD na maquete (clicar no andar → painel
  com os agentes e o que fazem agora → "Entrar"). Andares futuros aparecem como "em construção".
- **T2 — Andar a partir de modelo:** criar andar novo = criar `andar.json` + banco próprio; mesma cena, 4 agentes.
- **T3 — Fila única de inferência** com prioridade por andar.
- **T4 — Primeiro andar de negócio** (decisão 3).
