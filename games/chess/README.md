# ZUNOX CHESS

Eigenständiges Browser-Schachspiel für GitHub Pages. Alle Pfade sind relativ; Projektziel: `/zunox/games/chess/`.

## Phase 1 einrichten

### Aktuelle Engine-Anbindung

- Die Regelbibliothek **chess.js 1.4.0** wird beim Start von jsDelivr geladen; falls das fehlschlägt, wird unpkg als zweiter Anbieter versucht.
- Wenn beide Anbieter nicht erreichbar sind, erscheint eine verständliche Fehlermeldung mit Zurück-Link statt einer leeren Seite.
- Stockfish ist optional. Fehlt die lokale Datei `vendor/stockfish.js`, verwendet das Spiel den integrierten Worker-Fallback unter `js/fallback-worker.js`.
- Für vollständig offline-fähiges Schach muss chess.js später lokal in `vendor/` eingebunden und der Import auf diese Datei umgestellt werden.

## Verzeichnis

- `index.html`, `style.css`, `thumbnail.svg`: Oberfläche und Vorschaubild
- `js/main.js`: Einstieg und Screens
- `js/board.js`, `js/pieces.js`: Brett und SVG-Figuren
- `js/game.js`: Partie, Zeitkontrollen und Regelabfragen
- `js/bots.js`, `js/engine.js`, `js/fallback-worker.js`: Bots und Engine-Anbindung
- `js/analysis.js`, `js/openings.js`, `js/puzzles.js`: Grundlagen für weitere Phasen
- `js/net.js`, `js/profile.js`, `js/sound.js`, `js/ui.js`, `js/storage.js`: Erweiterungsmodule
- `puzzles/starter.json`: kleines Startpaket; das vollständige Puzzlepaket folgt in Phase 3.

## Lokal testen

Starte einen statischen Server im Repository-Root, z. B. `python -m http.server 8000`, und öffne `http://localhost:8000/games/chess/`. ES-Module funktionieren nicht zuverlässig über `file://`.

## Ehrliche Grenzen von Phase 1

Die Oberfläche, Bot-Auswahl, Partie-Steuerung und Basis-Engine-Anbindung sind der Startumfang. Vollständige Analyse, 40+ geprüfte Puzzles, Multiplayer, Profilarchiv, PWA, Pfeile/Premove-Interaktion und präzises Rating-Balancing werden in den späteren Phasen ergänzt. Multiplayer über Peer-to-Peer ist später kein Schutz vor Schummeln und bietet keine globale Lobby oder Konten.

## Hochladen

```bash
git add games/chess
git commit -m "Add ZUNOX Chess phase 1"
git push
```
