@echo off
echo Starting Frontend...
cd frontend
if not exist node_modules (
  echo Installing dependencies first...
  call npm install
)
call npm start
