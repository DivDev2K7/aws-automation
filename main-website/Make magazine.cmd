@echo off
rem Drag the folder with this month's blog files onto this file.
setlocal
if "%~1"=="" (
  echo.
  echo Drag the folder with this month's files onto "Make magazine.cmd".
  echo The folder needs one file for each blog, and one of them needs the cover filled in.
  echo To see an example, drag docs\journal\Sample.docx here instead.
  echo.
  pause
  exit /b 1
)
cd /d "%~dp0"
if not exist node_modules\mammoth call npm install
if not exist dist\journal.html call npm run build
node tools\journal\journal.mjs make "%~1"
pause
