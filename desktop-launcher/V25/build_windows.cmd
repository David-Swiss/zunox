@echo off
setlocal
cd /d "%~dp0"
where python >nul 2>nul || (echo Python 3.10 oder neuer fehlt.& pause & exit /b 1)
python -m pip install --upgrade -r requirements.txt
if errorlevel 1 (echo Abhaengigkeiten konnten nicht installiert werden.& pause & exit /b 1)
python -m PyInstaller --noconfirm --clean --onefile --windowed --name ZUNOX_Launcher_V26 app.py
if errorlevel 1 (echo Build fehlgeschlagen.& pause & exit /b 1)
echo Build erstellt: %CD%\dist\ZUNOX_Launcher_V26.exe
certutil -hashfile "%CD%\dist\ZUNOX_Launcher_V26.exe" SHA256
pause
