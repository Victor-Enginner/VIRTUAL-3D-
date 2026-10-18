# Diagnóstico e retomada — 18/10/2026 (andar 9, narração e ferramentas)

Escrito depois que o Victor dormiu no meio do trabalho (17→18/10). Tudo abaixo foi conferido na máquina, não de memória.

## O que estava de pé às 03h

| Coisa | Estado | Por quê |
|---|---|---|
| PC | reiniciou às 01:56 de 18/10 | tudo que o ícone ALETHE sobe caiu junto |
| 9router (41010), OmniRoute (41030), Ollama (11434) | no ar | sobem no logon |
| Escritório Virtual 3D (4300) | **eu subi de novo** (oculto, equipe do Paraíso em espera) | o ALETHE sobe, mas o ícone não tinha sido aberto |
| Jev Showcase (4100…), ciclo do andar 10 (Hefesto) | fora do ar desde o reinício | o ícone ALETHE sobe os dois; abrir o ícone resolve |
| Docker Desktop | desligado | eu o liguei para o VoiceStudio; não volta sozinho |
| Equipe do andar 9 | **ativa** desde ontem 15:51 | eu ativei para rodar o ciclo; pausar no botão "Pausar equipe" |

O quadro com as portas medidas agora aparece no fim do `iniciar-alethe.bat` (`tools/atalhos/status-alethe.mjs`).

## O que ficou pronto (commits locais)

- **VIRTUAL-3D**: andares 7, 9 e 10 no mesmo montador; barra de vidro no lugar da faixa preta; botão Ativar equipe (sobe em espera; ativa = todos sentados digitando); menu de ferramentas com estado medido (Ollama, ComfyUI, VoiceStudio, AutoSocial reais; DarkFlix "a ligar").
- **andar-canais**: pauta com fonte por afirmação, imagens do Commons com autor e licença na tela, imagem larga inteira sobre fundo desfocado, zoom lento, **locução por cena (a voz manda no tempo), música medida e abaixada para 14 dB abaixo da voz, Nisaba barra vídeo mudo ou música alta**.
- `PORTAS.md` corrigido (LiteLLM e VoiceStudio estavam "ativos" mas são sob demanda; AutoSocial registrado).

## O que NÃO está resolvido

1. **A voz do narrador.** Hoje só existem vozes femininas genéricas:
   - Voz do Windows ("Maria"): funciona, é a provisória que está no vídeo.
   - gTTS pelo OmniRoute: funciona, grátis, voz genérica sem controle de estilo.
   - Os outros provedores de voz do OmniRoute (Gemini, Fish Audio, Hugging Face/Kokoro, MiMo, Cartesia…) existem no código, **mas nenhum tem chave cadastrada**. Os TTS da NVIDIA no OmniRoute (FastPitch, Tacotron2) são só em inglês.
   - VoiceStudio/OmniVoice (local): **o modelo (3,27 GB) baixou sozinho** ontem 16:56 (o `docker restart` não parou o download, que eu tinha disparado sem querer; sem OK do Victor). Dá para "desenhar" a voz (`male, middle-aged, very low pitch`), mas em CPU uma frase de 3 s passou de 600 s: **inviável nesta máquina**. Contêiner parado.
   - **Kokoro** (local, autorizado pelo Victor como plano B): instalado em `O:\data\kokoro` (venv + modelo de 325 MB + vozes de 28 MB). `pm_alex` com o tom abaixado 15% fica em ~112 Hz (voz grave masculina) e fala ~13 caracteres por segundo, perto do tempo real na CPU. É a voz do vídeo agora.
   - **Gemini** pelo OmniRoute: o provedor já está ligado no código (`provedor: omniroute`), falta só a chave grátis do AI Studio no OmniRoute.
   - Estilo "narrador de filme" sim; imitar a voz de um narrador real (Warner, Disney) não.
2. **Os agentes ainda não pensam sozinhos.** Tema e pauta desta vez fui eu que escolhi e escrevi. Falta o JOSIEFIED escolher entre opções fechadas e a Shamash montar o dossiê de fatos.
3. **O caminho até a publicação.** O vídeo aprovado no escritório ainda não vai para o DarkFlix (que lê de uma pasta do Google Drive). Correção do Victor (18/10): o DarkFlix tem as rotas de publicação no código (YouTube, TikTok), mas **não está configurado**, então hoje não publica. O plano do Victor é DarkFlix revisa e AutoSocial posta; o risco do AutoSocial (navegador com login salvo) fica registrado no `PORTAS.md`.
4. **Edição ainda é de slide com música e voz.** Faltam som de ambiente e efeitos, cortes no beat, transições, cor e b-roll em vídeo (referência mais completa já clonada: `tools/REPOSITORIOS/video-media-automation/OpenMontage`, AGPL, só estudar).

## Como retomar

1. `iniciar-alethe.bat` (ícone ALETHE) sobe Jev e Hefesto; o quadro final mostra as portas.
2. Andar 9: `npm run nabu -- pautas/galdrabok-01.json --render` em `andar-canais` (a equipe precisa estar ativa).
3. Para a voz definitiva: ver "3 opções" no relatório do dia.
