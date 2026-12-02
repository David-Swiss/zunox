# CRYSTAL DUEL – Phase 2

Eigenständiges 3D-Block-Arena-Spiel für ZUNOX. Blocktexturen werden zur Laufzeit mit Canvas erzeugt; Three.js r128 wird als einziges externes Paket von cdnjs.cloudflare.com geladen.

## Start
GitHub Pages: `/zunox/games/crystal-duel/`. Lokal wegen ES-Modulen über einen HTTP-Server starten, nicht per `file://`.

## Steuerung
- WASD: bewegen · Maus: umsehen (Pointer Lock)
- Leertaste: springen · Shift: sprinten · Strg: schleichen
- Linksklick: Schwert-/Axt-Angriff oder Block abbauen
- Rechtsklick: Block platzieren
- 1–9 / Mausrad: Hotbar · E/F/Q: Hinweise
- Mobil/iPad: linker Stick zum Bewegen, rechte Fläche zum Umsehen, Aktionsbuttons für Angriff, Abbau, Bauen und Sprung; Hotbar-Slots direkt antippen
- Esc / Pause-Button: pausieren

## Phase 2 – Bot-Duelle
- Fünf echte Gegnerstufen von 250 bis 2000 ELO mit unterschiedlicher Reaktionszeit, Trefferquote und Laufgeschwindigkeit
- Bot verfolgt den Spieler über den A*-Pathfinder und läuft um Säulen und Deckung herum
- Sichtlinienprüfung, sichtbarer Angriffsvorlauf und Treffer-/Fehlschlag-Feedback
- Schwert- und Axttreffer erkennen den Bot vor Blöcken; Axt verursacht mehr Schaden
- Runden mit automatischem Neustart, Siegen, Niederlagen und Kristallbelohnungen
- Gegner-HP-Leiste, ELO-Anzeige und persistente Match-Statistik
- Spielstand v1 wird beim Laden automatisch auf Schema v2 migriert
- Touch-Hotbar mit direkter Slot-Auswahl und sichere Pause bei Tab-Wechsel

## QA-Checkliste
1. Alle fünf Gegnerstufen auswählen und starten.
2. Bot verfolgt den Spieler, umgeht Säulen und bleibt nicht an der Arena-Grenze hängen.
3. Schwert und Axt treffen den Bot nur bei freier Sicht; Wände blockieren Treffer.
4. Bot-Angriff wird angekündigt und zieht bei einem Treffer 2–3 HP ab.
5. Nach Sieg werden Kristalle und Siege gespeichert; nach Niederlage wird die Serie zurückgesetzt.
6. Reload erhält Kristalle, ausgewählte Gegnerstufe und Match-Bilanz.
7. Touch-Stick, Blickfläche, Aktionsbuttons und direkt antippbare Hotbar funktionieren.
8. Esc pausiert; Tab-Wechsel pausiert und setzt keine gehaltene Taste fort.

## Noch nicht in dieser Umgebung verifiziert
- Echter Browser-Render und iPad-Safari-Touch-Test
- Live-GitHub-Pages-Deployment nach dem Merge


## Phase 3 – Combat Mastery
- E / DASH: kurzer Richtungs-Boost mit 0,23 s Ausweichfenster; kostet 28 Energie.
- Q / PARRY: 0,34 s Konterfenster; ein perfekt getimter Bot-Angriff wird abgewehrt und der Gegner 1,05 s gestaffelt.
- Energie regeneriert mit 17 Punkten pro Sekunde; Dash und Parry haben getrennte Cooldowns.
- Neue Energieanzeige, Trefferfenster-Feedback und dedizierte Touch-Aktionen für iPad/Mobilgeräte.
