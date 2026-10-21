# Desempenho do PC — por que a Alethe engasgava, e o que mudou (21/10/2026)

Medido na máquina do Victor com as ferramentas do próprio Windows e com o log que a Alethe grava de si mesma
(`%LOCALAPPDATA%\com.kc1t.alethe.dev\logs\resource.log`, uma linha por minuto). Nada foi alterado durante a medição.

## O que a medição mostrou
- **O gargalo é RAM.** O PC é um i7-3770S de 2012 com 16 GB, SSD de 256 GB no `C:` e HDD de 1 TB (5400 rpm) no `O:`, onde ficam os projetos,
  os `node_modules` e o **arquivo de paginação (23,5 GB)**. Sem a Alethe já sobram só 3,6 a 5 GB livres: Brave (34 processos) 2,9 GB, Claude 2,4 GB,
  ChatGPT desktop 2,3 GB, WebView2 de outros apps 1,8 GB.
- **A Alethe pesa pelos terminais dos agentes, não pelo que o ícone sobe.** Com 3 terminais vivos ela usa ~5,5 GB; os picos medidos foram 8,6 GB
  (5 terminais) e 10,9 GB (16/10). Em 3.203 minutos de uso (14 a 20/10) o Windows ficou com menos de 2 GB livres em 28% do tempo, menos de 1 GB em 8%
  e chegou a **16 MB**; a própria Alethe registrou 538 avisos e 233 "críticos".
- **Sem RAM, o Windows joga memória no arquivo de paginação, que está no HDD.** É o que parece "lag estranho" e, no pior caso, congelamento.
- **Desligamentos inesperados** (Kernel-Power 41 / evento 6008, sem tela azul e sem erro de disco): 17/10 02:21, 17/10 16:42, 19/10 18:18 e 20/10 11:10.
  Em 17/10 16:42 e 19/10 18:18 o PC ficou ~17 min sem responder até o botão de energia ser pressionado (em 19/10 a Alethe tinha subido de 1,3 para
  2,9 GB minutos antes). As de 17/10 02:21 e 20/10 11:10 caíram sem o botão; a de 20/10 foi 40 min depois de ligar, **sem Alethe nem prédio**: pode ser
  energia ou calor, não software.
- **O que o ícone sobe além da Alethe é leve:** gateways e Ollama ocioso (já sobem no logon) ≈ 350 MB e ~0% de CPU; servidor + laços + Jev ≈ 1 GB (estimativa).

## O que mudou
- `tools/atalhos/iniciar-alethe.bat` sobe em **duas etapas**. 1ª: gateways + Alethe, sozinhas. 2ª (`:predio`): **90 s depois**, numa janela minimizada,
  sobe o servidor (prioridade abaixo do normal) e, com 10 s entre um e outro, os laços dos andares 10 e 9 (prioridade baixa). Todo filho herda a
  prioridade, inclusive o `ffmpeg` e o Chrome do render. O **Jev Showcase saiu do ícone** (tem o dele, `abrir-jev.vbs`). A prioridade baixa vale para o servidor
  e os laços; o Ollama sobe pelo logon do Windows e não é afetado.
- `tools/atalhos/status-alethe.mjs --so-base`: o quadro que o launcher mostra ao abrir cobre só a base (gateways e Ollama). Sem a flag, o quadro completo,
  com o prédio e os laços; o Jev passou para "sob demanda".
- `test/launcher.test.mjs` guarda a decisão: laço na etapa errada, Jev de volta no ícone, prioridade normal ou espera menor que 90 s reprovam.
- Cópias `iniciar-alethe.bat.bak` e `status-alethe.mjs.bak` ficam ao lado dos originais. Para voltar: copiar o `.bak` por cima.

## O que continua com o Victor (configuração do Windows ou compra: nada disto é feito sozinho)
1. **Mover o arquivo de paginação do `O:` para o `C:`** (o SSD tem folga). `Win+R` → `sysdm.cpl` → Avançado → Desempenho: Configurações → Avançado →
   Memória virtual: Alterar → desmarcar "gerenciar automaticamente" → `C:` em "tamanho gerenciado pelo sistema" → Definir → `O:` em "sem arquivo de
   paginação" → Definir → OK → reiniciar. É a correção que mais pesa para o custo.
2. **No máximo 2 terminais vivos na Alethe**, e fechar ChatGPT desktop e Codex enquanto usa Claude e Alethe (≈ 2,6 GB).
3. **Subir a RAM de 16 para 32 GB** (DDR3): a correção definitiva.
4. **Se o PC apagar de novo**, anotar a hora: o Windows guarda o último sinal de vida e dá para cruzar com o que estava aberto. Ver temperatura e energia.

## Terminais da Alethe: bugs achados nos logs (corrigidos no repositório dela em 21/10/2026)
Fonte: `%LOCALAPPDATA%\com.kc1t.alethe.dev\logs\frontend-*.log` (20 arquivos, 14 a 20/10) e leitura do código em `PROJETOS\alethe` (só leitura).
**Status:** itens 1 a 3 corrigidos e o item 4 ganhou log (`[pty.*]` em `app-events.log`), em 5 commits locais da Alethe (`29e66f5`, `0b8bb13`, `3f3798f`, `18bf77d`, `59b282e`; nada enviado ao GitHub).
`tsc` e os 1116 testes do vitest passam; **falta testar na interface**: na primeira exclusão de terminal a janela de confirmação precisa aparecer (se o `confirm` nativo faltar, o app nega a confirmação em vez de aceitar sem perguntar).
1. **`window.confirm` está quebrado em todo o app.** O `tauri-plugin-dialog` 2.7.2 injeta um script (`init-iife.js`) que troca `window.confirm` por uma função
   assíncrona que chama `plugin:dialog|confirm`, mas o plugin só registra `open`, `save` e `message`. O log mostra `dialog.confirm not allowed. Command not found` (8×) e,
   como o código faz `if (!window.confirm(...)) return`, recebe uma Promise (verdadeira) e **segue como se o Victor tivesse clicado em OK**: excluir terminal, fechar aba,
   descartar alterações do Git e até o reset de fábrica (`MainMenu`) passam sem perguntar. São mais de 20 pontos em `src/`. O `confirm` importado de `@tauri-apps/plugin-dialog`
   (`TerminalPane`, `useCloseConfirmation`) funciona. Correção pequena: restaurar o `confirm` nativo cedo no `main.tsx` (ex.: pegar o de um iframe oculto), com teste; ou migrar os pontos.
2. **xterm 5.5.0 dispara `Cannot read properties of undefined (reading 'dimensions')`** (16×) em `Viewport.syncScrollArea` quando o terminal é desmontado (trocar de página, fechar):
   um timer do xterm roda depois do `terminal.dispose()` de `useXtermSession.ts`. Inofensivo sozinho, mas aparece a cada desmontagem.
3. **`PTY not found: <id>`** (1×): a interface chama o backend para um PTY que ele já fechou (chamadas "dispara e esquece", como `void resizePty(...)`, sem `.catch`).
4. **Digitação perdida (hipótese, sem prova):** `queueInput` descarta teclas enquanto `writeRecoveryPending`. Uma escrita no PTY que passe de 5 s (`PTY_WRITE_TIMEOUT_MS`) dispara
   `alethe:terminal-restart-request`, que **reinicia o agente** (`TerminalPane` → `onRestart` → `relaunchAgentPty`) e ignora teclas por 5 s. Um terminal novo espera até 45 s por 400 MB livres
   (`pty.rs`, `SPAWN_MIN_AVAILABLE_MB`). Nenhum desses caminhos grava log persistente (o `frontend-*.log` só guarda `window.error` e `unhandledrejection`), então hoje não dá para provar qual pega.
   Primeiro passo: gravar esses eventos em `app-events.log`.
Os erros de 20/10 ~00:00 (confirm, dimensions, PTY not found) aconteceram quando o Victor fechava terminais (5 → 4 → 2 vivos) e com 2 a 3 GB livres: são bugs de limpeza, não de falta de RAM.

## Como medir de novo
- RAM livre e terminais da Alethe ao longo do tempo: `resource.log` (campos `windows_available_mb`, `app_total_mb`, `ptys_mb`, `live_ptys`).
- Quedas: Visualizador de Eventos → Sistema → `Kernel-Power` 41 e `EventLog` 6008.
- Quem está pesando agora: Gerenciador de Tarefas → Detalhes, coluna "Memória (conjunto de trabalho)".
