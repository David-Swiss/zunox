# ZUNOX Launcher V25

## Architekturwechsel
V25 ersetzt die HTML-Oberfläche und den lokalen HTTP-Server durch eine native Windows-Desktop-Oberfläche mit Python/Tkinter. Tkinter gehört zur Python-Standardbibliothek; es wird kein Browserfenster und keine `ui.html` mehr benötigt. Die bestehende lokale JSON-Bibliothek unter `%APPDATA%\ZUNOX\library.json` bleibt erhalten.

## Neues Startmenü
Beim Öffnen erscheint eine native Übersichtsseite vor der Spielbibliothek. Von dort führen Kacheln direkt zur Bibliothek, zum Spiele-Scan, zu Favoriten und zum Backup-Import. V25 wird in der Seitenleiste und im Fenstertitel angezeigt.

## Start aus Python
Python 3.10+ erforderlich. Im Projektordner: `python app.py`

## Windows-EXE bauen
`build_windows.cmd` doppelklicken. PyInstaller erstellt `dist\ZUNOX_Launcher_V25.exe`. Der Build muss auf Windows ausgeführt und dort getestet werden. Die EXE ist nicht Authenticode-signiert; SmartScreen kann deshalb weiterhin eine Warnung anzeigen.

## Hinweise
- Die Datenbank wird aus V24 weiterverwendet; das Format bleibt kompatibel.
- Die native V25-Oberfläche enthält Übersicht, Suche, Favoriten, manuelles Hinzufügen, Starten, Pfad ändern, Entfernen und Backup-Import.
- Die automatische Erkennung nutzt weiterhin die vorhandenen Steam-/Epic-/Windows-Scanner.
- Die bisherige V24 HTML-Oberfläche wird nicht mehr als Laufzeitkomponente verwendet.
- Spielzeit-Tracking ist in der nativen V25-Oberfläche noch nicht integriert.
