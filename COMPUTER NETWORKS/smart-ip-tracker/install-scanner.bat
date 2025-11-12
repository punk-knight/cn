@echo off
echo Installing Scanner Service Dependencies...
cd scanner-service
pip install -r requirements.txt
echo.
echo Installation complete!
echo.
echo To start the scanner, run: start-scanner.bat
pause
