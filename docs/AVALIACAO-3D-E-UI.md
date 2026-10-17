# Avaliação do escritório 3D e da interface web — 17/10/2026

Feita por medição, não por opinião: um navegador automatizado (Chromium do Playwright, 1280×800 e 390×844) abriu 16 páginas
com o servidor real e mediu erros de console, rolagem horizontal, controles sem nome acessível, alvos de toque, títulos e
`prefers-reduced-motion`; e o código das 4 cenas 3D foi comparado linha a linha. O que foi consertado vai marcado ✅; o que
continua aberto vai marcado ⏳. Nada aqui promete desempenho: o navegador de teste renderiza por software (3 a 15 FPS) e
não mede a sua placa.

## 1. Interface web (painel, páginas de apoio)
Páginas medidas: `index`, `inicio`, `producao`, `agentes`, `nichos`, `engine`, `fluxos`, `conforto`, `configurador`, `entrar`,
`creditos`, `base`, `sala`, `andar2`, `andar9`, `andar10`, em desktop e em celular.

| Achado | Medida | Estado |
|---|---|---|
| Erros de console / JavaScript | **0** em todas as páginas | ok |
| Rolagem horizontal no celular (390 px) | **nenhuma** | ok |
| Botões, links e campos sem nome acessível | **0** | ok |
| Imagens sem `alt`, `tabindex` positivo, campos sem rótulo | **0** | ok |
| `prefers-reduced-motion` e `:focus-visible` no CSS | presentes | ok |
| Página `conforto` sem `<h1>` | 1 página | ✅ `h1` só para leitor de tela (`.so-leitor`) |
| Alvos de toque abaixo de 24 px (WCAG 2.2, 2.5.8) | Nichos 17, Créditos 78, Início 2 | ✅ `min-height: 24px` em chips e links (`ui/orbita.css`, `creditos.html`) |
| Caixas de seleção de 13–16 px (Conforto, Painel) | 4 | ⏳ pequenas; o rótulo ao lado também clica, mas o alvo da caixa em si é menor que 24 px |
| Campo "Comando para o Etbaal" (andar 2) com 19 px de altura | 1 | ⏳ |
| `andar9`/`andar10`/`sala`: "requisição falhou" no relatório | arquivos pessoais opcionais (foto de fundo, vídeo de chuva) que a página só sonda e aborta | não é erro |
| Tempo até a página responder | 2,6 s a 3,0 s nas páginas comuns; 8 a 13 s nas cenas 3D por software | ⏳ medir na sua placa |

Limites desta avaliação: não medi contraste de cor, leitor de tela real, nem navegação inteira só por teclado nas cenas 3D.

## 2. Mundos 3D: o que cada cena tem (verificado no código)
| Capacidade | Paraíso (`sala.js`) | Andar 10 | Andar 9 | Deck Etbaal (`andar2.js`) |  
<!-- o andar 7 (andar7.js) nasce já pelo montador comum e tem tudo que o andar 9 tem -->
|---|---|---|---|---|
| Clique no agente → ficha | sim (própria) | **não** → ✅ sim | ✅ sim | não |
| Clique na maquete da Torre (sala de reunião) → trocar de andar | sim | **não** → ✅ sim | **não** → ✅ sim | sem maquete (o Deck não tem sala de reunião) |
| Botão "Torre" do topo | sim | sim | sim | sim |
| Nome sobre o agente clicável (teclado e mouse) | sim | **não** → ✅ sim | ✅ sim | não |
| Agentes se movem (café, reunião das 9 h) | sim | **não: bonecos parados** → ✅ sim | **não** → ✅ sim | não |
| Agentes digitam quando trabalham | sim | não → ✅ sim | ✅ sim | não |
| Conversa em roda e olhar para quem fala | sim | ⏳ não | ⏳ não | não |
| Agentes criados no Configurador ganham mesa | sim | ⏳ não | ⏳ não | não |
| Ciclo dia/noite | pelo relógio real | fixo (anoitecer, de propósito) | fixo (fim de tarde, de propósito) | fixo |
| Pausar agentes / TV / Som | sim | desativados (sem o que pausar ainda) | desativados | parcial |

### O que estava errado (e por quê)
1. **Só a cobertura trocava de andar pelo prédio.** O clique na maquete e a ficha viviam dentro de `sala.js` (911 linhas que misturam cena, vida dos agentes, painel e SSE); cada andar novo copiava só o que lembrava. Resultado: os andares 9 e 10 abriam, mas o prédio da mesa de reunião não respondia.
   ✅ Extraído para `public/sala/ficha-andar.js` (`montarFicha`, `ligarCliques`, `ligarBotaoTorre`), usado por 9 e 10.
2. **Agentes "bonecos".** Nos andares 9 e 10 o agente sentava na carga da página e nunca mais se mexia, mesmo com o runtime dizendo que estava trabalhando. ✅ `public/sala/vida.js` aplica os mesmos módulos puros do Paraíso (`comportamento`, `rotina`, `vagas`, `multidao`, `caminhos`) ao estado real do runtime do andar.
   Medido no navegador: o agente ocioso por mais de 2 min sai da mesa, anda até a copa (9,6 / 0,4), fica 1 a 2 min e volta a sentar; às 9 h todos vão à reunião, o gerente apresenta na TV e quem não cabe nas 4 cadeiras fica em pé. Com movimento reduzido ou modo calmo ninguém sai da mesa.
3. **Duas fontes da verdade para os andares.** `andar.json` (`cena`, `nome`) e `public/ui/elevador.js` (`ANDARES`) podiam divergir. Era assim: o andar 9 entrou no elevador como "Fábrica de Canais" enquanto o `andar.json` diz "Fábrica de Canais Dark". ✅ Corrigido, e um teste novo (`test/andares-comum.test.mjs`) falha se algum andar com sala não tiver página, entrada no elevador e o mesmo nome.

## 3. Dívida técnica que continua (honesta)
- **O Paraíso ainda tem a lógica própria** (`sala.js`). Ela faz conversa em roda e olhar para quem fala, que `vida.js` ainda não faz. Migrar o Paraíso para `vida.js` (e levar conversa e olhar para lá) é o passo que acaba com as duas versões da mesma lógica; não foi feito porque mexe na parte mais frágil do projeto e não há teste automatizado de comportamento na cena. Recomendo fazer com gravação de referência (vistas + estado de cada agente) antes e depois.
- **Andares 8 e 6 não têm sala 3D.** O andar 7 ganhou a dele em 17/10/2026 já pelo **montador comum** (`public/sala/montar-andar.js` + `andar-tema.js`): uma página de ~5 linhas (`andar7.js`) escolhe o id do `andar.json`, o número do elevador e o tema (piso, tapete, luz); paredes, planta, ficha, cliques na Torre, vida e fila de produtos vêm do montador. É a fase 2 do `docs/PLANO-ANDARES-3D.md` em versão enxuta. Para o 8 e o 6 falta só ter agentes com runtime e declarar um tema.
- **Andares 9 e 10 migrados para o montador (17/10/2026).** `andar9.js` (7 linhas) e `andar10.js` (9 linhas) só escolhem id, número e tema; o que é só do 10 (piso de borracha, placa de circuito, props, murais) vive em `public/andar10-extras.js`. Conferido no navegador: ficha abre com 7 seções, clique no prédio abre a Torre e a vida (café → copa → volta à mesa) roda nos dois. Mudanças visíveis do 10: tapetes rosa do kit antigo viraram grafite, e a parede escura segue como exceção (confirmada pelo Victor em 17/10).
- **Sem teste visual automático das cenas.** Os testes cobrem regras puras e que o código está ligado (`test/andares-comum.test.mjs`); o comportamento no 3D foi conferido por script de navegador, que não está no repositório.
