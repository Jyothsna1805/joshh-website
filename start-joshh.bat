@echo off
echo Starting JOSHH Storefront & Studio CMS on http://localhost:8080 ...
start "" http://localhost:8080
node "%~dp0server.js"
pause
