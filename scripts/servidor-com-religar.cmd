@echo off
rem Mantem o servidor do Prospector de pe: scripts\religar.mjs religa se ele cair, e a equipe volta como estava.
rem 1a subida: equipe em espera (regra normal). Depois de uma queda: volta como estava (RELIGANDO=1).
rem O motivo de cada queda fica em data\servidor.log. Para desligar de verdade: feche esta janela.
chcp 65001 >nul
title Prospector - servidor (feche para desligar)
cd /d "%~dp0.."
node scripts\religar.mjs
echo.
echo  [%date% %time%] O supervisor parou (codigo %errorlevel%). Motivo em data\servidor.log.
pause
