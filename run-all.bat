@echo off
setlocal
cd /d "%~dp0"

echo ========================================
echo Teacher Schedule - Full Stack + Public Link
echo ========================================
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed. Download it at https://nodejs.org
  pause
  exit /b 1
)

echo Checking packages...
call npm install --no-audit --no-fund
if errorlevel 1 goto failed
pushd backend
call npm install --no-audit --no-fund
if errorlevel 1 goto failed
popd

echo Starting backend...
start "Teacher Schedule Backend" /d "%~dp0backend" cmd /k npm run dev

timeout /t 3 /nobreak >nul

echo Starting frontend...
start "Teacher Schedule Frontend" /d "%~dp0." cmd /k npm run dev

timeout /t 3 /nobreak >nul

echo.
echo Open on this computer: http://localhost:5173
echo.

where cloudflared >nul 2>nul
if errorlevel 1 (
  echo cloudflared is not installed, so no public link was created.
  pause
  exit /b 0
)

echo Starting Cloudflare Tunnel...
echo Set ADMIN_PASSWORD in backend\.env before sharing the link.
echo.
cloudflared tunnel --url http://localhost:5173
exit /b 0

:failed
echo.
echo Package installation failed. Check your internet connection and try again.
pause
exit /b 1
