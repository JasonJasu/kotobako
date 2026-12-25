@echo off
title Kotobako
cd /d "%~dp0"
if not exist package.json goto zipped
where node >nul 2>nul || goto nonode
node -e "const [a,b]=process.versions.node.split('.').map(Number);process.exit(a>=24||a==22&&b>=17?0:1)" || goto oldnode

rem The parts Kotobako needs are fetched the first time, and again when a new version needs others
fc /b package-lock.json node_modules\.installed >nul 2>nul && goto start
echo Getting the parts Kotobako needs. This can take a few minutes...
call npm install --no-audit --no-fund || goto failed
copy /y package-lock.json node_modules\.installed >nul

:start
call npm start -- --open
goto end

:zipped
echo.
echo Kotobako's other files aren't here. If this is a zip file, unzip all of it first:
echo right-click the zip, choose "Extract All", and start Kotobako from the new folder.
goto end

:nonode
echo.
echo Kotobako needs Node.js, a free program that isn't on this computer yet.
echo.
echo   1. Download it from https://nodejs.org and install it. The version marked LTS is right.
echo   2. Close this window, then start Kotobako again.
goto end

:oldnode
echo.
echo This computer's Node.js is a version that Kotobako can't use:
node --version
echo.
echo   1. Download the version marked LTS from https://nodejs.org and install it.
echo   2. Close this window, then start Kotobako again.
goto end

:failed
echo.
echo Some parts couldn't be fetched. Check the internet connection, then start Kotobako again.

:end
echo.
pause
