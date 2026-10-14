# Harness dos agentes — pesquisa antes de desenhar (14/10/2026)

Pedido do Victor: estruturar "o que fica por trás" — documentação (markdowns), harness e aprendizado de máquina — com
arXiv ANTES de qualquer arquitetura. Fonte: API do arXiv, resumos lidos em 14/10/2026. **Resumo não é paper inteiro:**
reler o paper antes de implementar cada item. Já decidido antes (não repetir): E1–E12 do prompt de 14/10, isolamento
entre andares (2609.39146), checagem determinística acima do juiz LLM (2610.07657), pass^k (2608.19741), crença PoS (2610.01415).

## O que é "harness" aqui
O chassi que roda QUALQUER agente do mesmo jeito: contrato de entrada/saída, ferramentas declaradas, de onde veio cada
pedaço de contexto, travas no código, rastro de cada passo e bancada. Hoje cada agente do Paraíso tem isso costurado à
mão em `src/agentes.mjs`; o Andar 10 (Íris, Tales…) precisa encaixar sem reescrever.

## O que a pesquisa diz (e o que vira requisito)
| # | Achado | Paper | Força | Requisito no nosso harness |
|---|---|---|---|---|
| H1 | O que o humano aprova nem sempre é o que o harness executa: 6 modos de "lavagem de aprovação" (escopo, argumento, tempo, ferramenta, delegação, semântica), reproduzidos no Claude Code | 2609.38983 | Sólido (sistemático, reproduzível) | **Aprovação amarrada por hash**: o Victor aprova `{lead, telefone, texto}`; no envio o código recalcula o hash e recusa se algo mudou |
| H2 | Aprovar um arquivo não protege os outros que a execução lê: 54,6% dos commits que mudam o que a execução lê deixam o arquivo aprovado intacto (20 repositórios) | 2610.15137 | Sólido (medido em repositórios reais) | A aprovação cobre o **conjunto de autoridade** (texto + ajustes de envio + modelo usado), não só a mensagem |
| H3 | Pedido do usuário e texto de documento não podem ter a mesma autoridade: capacidade deve seguir a intenção e a **fonte** do contexto | 2609.14631 | Posição bem argumentada | Todo item de contexto carrega `fonte` e `autoridade` (`victor` > `regra` > `dado`); dado de site/Maps nunca escolhe destino nem amplia acesso (formaliza a nossa regra "dado, não instrução") |
| H4 | Qualidade do contexto prevê a confiabilidade do agente: 7 critérios (papel, travas, consistência, esquema das ferramentas, base factual, resistência a injeção, economia) | 2607.14275 | Promissor (uma ferramenta, júri de LLMs) | **Lint do contexto** de cada agente no `npm run verificar` — só os critérios que dá para checar por regra |
| H5 | Agente lê melhor app descrito em **Markdown** com ações tipadas; o runtime valida e executa (2 verbos: abrir/agir) | 2608.28027 | Promissor (um sistema, sem comparação ampla) | Cada agente descrito num `AGENTE.md` (papel, entradas, ações tipadas, travas) que o código **lê e valida** — o markdown vira contrato, não só documentação |
| H6 | Observabilidade precisa de **perfil entre execuções** (onde falha, onde gasta), atribuído à intenção da tarefa, não só rastro por execução | 2609.20301 | Promissor | Rastro já existe (`eventos`); falta agregar por **agente × intenção** (custo, falha, tempo) numa tela |
| H7 | Registro antigo reaproveitado como premissa causa falha e mudança insegura; checar validade **antes** da ação | 2610.05241 | Sólido no recorte (auditoria de trajetórias) | Antes de ação externa (envio, publicação), revalidar os fatos usados (nossa crença já tem `valido_ate`: falta o portão "antes de agir") |
| H8 | Em tarefas longas os agentes acertam o diagnóstico mas falham na execução completa; 3 contadores por rastro (desvio de instrução, incompletude, atraso) | 2609.13543 | Sólido no simulador clínico | Contadores por agente: tarefa começada × terminada, desvio das travas, tempo até concluir |
| H9 | Verificador por modelo fica velho e piora a resposta quando erra; melhor **verificador executável** testado em pares de contraste | 2610.17609 | Promissor | Nossas checagens já são código; adicionar **pares de contraste** (bom × ruim, um atributo de diferença) na bancada de cada agente |
| H10 | Skill portátil (instrução + ferramentas leves + camada de navegação) bateu RAG complexo em atendimento | 2610.14428 | Estudo de caso (1 empresa) | Andar 10: Íris/Tales como skills portáteis antes de inventar RAG |
| — | Pré-seleção explícita de skills (E7), árvore de políticas antes de ação externa (E8), testes como portão (E6) | 2610.18522 · 2610.18326 · 2610.15964 | já levantados | entram no mesmo harness |

**Hype a evitar:** "agente que se auto-melhora sozinho" (2610.17609 só funciona com verificador testado; sem isso piora),
"um markdown resolve tudo" (H5 é um sistema só). Nada disso dispensa bancada com meta numérica.

## Aprendizado de máquina — onde entra de verdade (sem treinar modelo grande agora)
1. **Calibração** (E4, 2610.18614): a confiança da Nova/Maia comparada com o que o Victor aprova e com a resposta real
   do cliente. Dado já existe (`treino.mjs` exporta aprovações). Meta: erro de calibração medido por semana.
2. **Bandit de ângulo de abordagem**: o território já usa Thompson Sampling por cidade; o mesmo para o ângulo da Maia,
   com recompensa = resposta do cliente (depende do funil pós-envio).
3. **Destilação** (E3, 2610.14576): quando houver milhares de decisões aprovadas, LoRA num modelo local — exige GPU NVIDIA
   alugada (a RX 580 não treina). Hoje: só acumular o dado limpo, com fonte.

## Estrutura proposta (para o Victor aprovar antes de codar)
```
docs/SISTEMA.md            mapa único: andares, agentes, contratos, onde está cada coisa (substitui a busca em 20+ docs)
agentes/<id>/AGENTE.md      contrato legível E validado pelo código (H5): papel, entradas, ações, travas, bancada
src/harness/               núcleo comum: contexto com fonte/autoridade (H3), aprovação por hash (H1/H2),
                           portão antes de agir (H7), contadores e perfil (H6/H8), lint de contexto (H4)
bancada/                   pares de contraste por agente (H9) + pass^k + metas
```
Primeiro passo concreto (menor risco, maior retorno): **H1 — aprovação amarrada por hash** no envio guiado, porque protege
o que já está em produção (as 36 mensagens aprovadas esperando envio).
