@echo off
title Aviator Global Clicker Server
echo ==========================================
echo      INSTALANDO DEPENDENCIAS...
echo ==========================================
pip install -r requirements.txt

cls
echo ==========================================
echo      INICIANDO SERVIDOR DE CLICKS
echo ==========================================
python server.py
pause
