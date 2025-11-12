@echo off
echo ========================================
echo   Fixing Frontend localStorage Error
echo ========================================
echo.

cd frontend

echo [Step 1/3] Cleaning old installation...
if exist node_modules (
    rmdir /s /q node_modules 2>nul
)
if exist package-lock.json (
    del package-lock.json 2>nul
)

echo [Step 2/3] Installing dependencies...
call npm install --legacy-peer-deps

echo.
echo [Step 3/3] Starting development server...
echo.
call npm start
