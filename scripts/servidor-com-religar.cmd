@echo off
rem Mantém o servidor do Prospector de pé: se ele cair, religa em 3 s. O motivo da queda fica em data\servidor.log.
rem Para desligar de verdade: feche esta janela.
chcp 65001 >nul
title Prospector - servidor (feche para desligar)
cd /d "%~dp0.."
rem 1a subida: equipe em espera (regra normal). Depois de uma queda: volta como estava (RELIGANDO=1).
set RELIGANDO=0
:loop
node src\server.mjs
echo.
echo  [%date% %time%] O servidor parou (codigo %errorlevel%). Motivo em data\servidor.log.
echo  Religando em 3 segundos... (feche esta janela para desligar)
timeout /t 3 >nul
set RELIGANDO=1
goto loop
