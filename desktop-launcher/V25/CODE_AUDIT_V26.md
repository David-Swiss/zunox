# ZUNOX Launcher V26 — Code-Audit-Protokoll

**Prüfdatum:** 31.12.2026  
**Arbeitsbranch:** `launcher-v26-rebuild`  
**Ziel:** Native Windows-Desktop-App, zuverlässige Bibliotheksverwaltung, erreichbare GUI-Bedienelemente und robuste Datenspeicherung.

## 1. Geprüfter Umfang

Die folgenden Projektdateien wurden vollständig bzw. abschnittsweise im Quelltext geprüft:

- `app.py` — Tkinter-Fenster, Navigation, Bibliothek, Dialoge, Spielstart, Scan-Thread und Event-Verarbeitung.
- `backend.py` — Datenbank, Normalisierung, Import, stabile IDs, Scan-Routinen, Persistenz und Sitzungs-Tracking.
- `tests/test_backend.py` — bestehende Regressionstests und neue Settings-Import-Prüfung.
- `README.md` — Bedienumfang, Build-Ablauf und Einschränkungen.
- `build_windows.cmd` und `requirements.txt` — Windows-Build-Einstieg und Build-Abhängigkeit.
- `.github/workflows/v26-source-check.yml` und `.github/workflows/v26-windows-build.yml` — automatisierte Prüfungen und EXE-Build.

Die Prüfung umfasst die oben genannten Dateien und die darin gefundenen relevanten Abläufe. Sie ist kein Nachweis, dass jede mögliche Windows-Umgebung oder jedes externe Spiel getestet wurde.

## 2. Gefundene Schwachstellen und umgesetzte Korrekturen

### GUI und Bedienbarkeit

| Befund | Änderung | Zweck |
|---|---|---|
| Die Suchleiste, zwei Filter und mehrere Aktionen lagen in einer einzigen horizontalen Zeile. Bei schmaleren Fenstern konnten Bedienelemente aus dem sichtbaren Bereich laufen. | Suchfeld und Filter auf zwei Zeilen aufgeteilt. Aktionsbuttons in ein 3×2-Raster umgebaut. | Alle Kernaktionen bleiben besser erreichbar. |
| Die Bibliothek hatte nur einen vertikalen Scrollbalken. | Horizontalen Scrollbalken ergänzt und Treeview mit Grid-Gewichtung eingebaut. | Auch breite Spalten bleiben zugänglich. |
| Nach einem Scan wurde abhängig vom bisherigen Ablauf häufig zur Übersicht navigiert. | Scan-Abschluss aktualisiert jetzt die aktive Bibliotheks-/Favoriten-/Zuletzt-Seite; Plattformen und Übersicht werden nur auf ihrer jeweiligen Seite aktualisiert. | Der Scan reisst den Nutzer nicht mehr aus dem aktuellen Arbeitsbereich. |
| Ein sehr weit in der Zukunft liegender oder beschädigter Zeitstempel konnte bei der Datumsformatierung einen Fehler auslösen. | Datumsformatierung im GUI gegen `OverflowError`, `OSError` und `ValueError` abgesichert. | Ein fehlerhafter Zeitwert soll nicht die ganze Bibliotheksansicht blockieren. |
| Plattformen, die erst nach einem Scan auftauchen, fehlten bis zum Neuaufbau der Seite im Filter. | Die Plattform-Auswahlliste wird bei jeder Bibliotheksaktualisierung aus den aktuellen Einträgen neu aufgebaut. | Neu erkannte Quellen sind direkt filterbar. |
| Im Detaildialog konnte ein beliebiger Text als Startziel gespeichert werden und später erst beim Start fehlschlagen. | Vor dem Speichern wird ein vorhandenes Ziel mit erlaubter Dateiendung verlangt; Steam-URIs bleiben zulässig. | Fehlerhafte Startpfade früher abweisen. |

### Backend und Datensicherheit

| Befund | Änderung | Zweck |
|---|---|---|
| Backup-Import akzeptierte für Einstellungen beliebige Strings/Zahlen und konnte ungültige Werte in den Zustand übernehmen. | Zentrale Funktion `clean_settings()`; Sortierung, Theme und boolesche Optionen werden strikt geprüft. | Ungültige bzw. unbekannte Settings gelangen nicht mehr in die Laufzeitkonfiguration. |
| Der vorhandene Test deckte das Laden beschädigter Settings ab, aber nicht explizit den Importpfad. | Regressionstest für fehlerhafte Settings beim Backup-Import ergänzt. | Der zweite Eingangspfad ist nun separat abgesichert. |

## 3. Regressionstest-Abdeckung

Die Backend-Suite enthält jetzt **17 Tests**. Die Testfälle decken unter anderem ab:

- Hinzufügen desselben Startziels ohne Duplikat.
- Speichern und erneutes Laden.
- Ungültige Datensätze und beschädigte Metadaten.
- Scan-Fehler und Wiederherstellung vorheriger Installationsstatus.
- Doppelte IDs und Zeitstempel-Grenzwerte.
- Ändern von Startzielen und Kollisionserkennung.
- Backup-Import, Metadatenübernahme und Zusammenführen vorhandener Einträge.
- Atomisches Speichern und Verhalten bei fehlgeschlagener Dateiersetzung.
- Validierung gespeicherter und importierter Einstellungen.
- Spielzeit-Tracking und GUI-Event-Benachrichtigung.

## 4. Noch offene bzw. manuell zu prüfende Punkte

Diese Punkte werden ausdrücklich **nicht** als erledigt oder erfolgreich getestet ausgegeben:

1. Vollständiger interaktiver GUI-Durchlauf auf Windows (alle Seiten, Dialoge, Buttons, Tastatur- und Kontextmenüaktionen).
2. Tests bei unterschiedlichen Windows-DPI-Skalierungen und sehr kleinen Fenstergrössen.
3. Reale Starts von EXE-, LNK-, BAT-, CMD- und Steam-Zielen.
4. Spielzeitmessung für Steam-URI-Starts und Shell-Verknüpfungen. Aktuell wird die Laufzeit direkt gestarteter EXE-Prozesse gemessen; Shell-Starts werden nicht zuverlässig als Prozesssitzung verfolgt.
5. Erkennung von Steam-Installationen ausserhalb der üblichen Installationsorte und weitere Launcher-Sonderfälle.
6. Signierung der Windows-EXE. Der Build erzeugt keine Authenticode-Signatur.

## 5. Verifikation

Nach den Änderungen müssen die folgenden Prüfungen erneut über GitHub Actions ausgeführt und anhand des tatsächlichen Run-Status kontrolliert werden:

- Python-Kompilierung.
- Alle 17 Backend-Regressionstests.
- Windows-x64-PyInstaller-Build.
- Erfolgreicher Upload des Build-Artefakts.

Ein grüner CI-Lauf bestätigt diese automatisierten Prüfungen und den Build, ersetzt aber keinen interaktiven Windows-GUI-Test.

## 6. Änderungsprotokoll

- GUI-Bibliothekslayout für schmalere Ansichten verbessert.
- Horizontales Scrollen ergänzt.
- Scan-Aktualisierung auf die aktive Seite begrenzt.
- Fehlerbehandlung für Datumsanzeige ergänzt.
- Validierung des Startziels im Detaildialog verschärft.
- Settings-Validierung für Backup-Import zentralisiert.
- Regressionstest für ungültige importierte Settings ergänzt.
- README und dieses Audit-Protokoll aktualisiert.
