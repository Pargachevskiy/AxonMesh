@echo off
title AxonMesh - Local Dev Server
cd /d "%~dp0"

where npm.cmd >nul 2>&1
if errorlevel 1 (
  echo [AxonMesh] ERROR: Node.js / npm not found in PATH.
  pause
  exit /b 1
)

if not exist "node_modules" (
  echo [AxonMesh] Installing dependencies...
  call npm.cmd install
  if errorlevel 1 (
    echo [AxonMesh] Dependency installation failed.
    pause
    exit /b 1
  )
)

echo [AxonMesh] Starting local server at http://localhost:5173/ ...
call npm.cmd run dev -- --port 5173 --open

echo.
echo [AxonMesh] Server stopped.
pause
