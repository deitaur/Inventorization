@echo off
title Inventory Backend Restart
echo Restarting the server...
taskkill /F /IM node.exe
node server.js
pause