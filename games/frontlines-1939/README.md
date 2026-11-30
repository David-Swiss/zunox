# FRONTLINES 1939 – Phase 1

Eigenständiges, deutschsprachiges Grand-Strategy-Browserprojekt für ZUNOX.

## Start
Die Seite läuft ohne Build-Schritt als statische GitHub-Pages-Dateien. Öffne `index.html` über GitHub Pages oder einen lokalen HTTP-Server. ES-Module funktionieren nicht zuverlässig über `file://`.

## Steuerung
- Provinz antippen/klicken: Gebiet auswählen
- Karte ziehen: verschieben
- Mausrad oder +/−: Zoom
- „Zug beenden“: eine Woche fortschreiten
- „Pause“: Spiel anhalten

## Phase 1
Enthalten sind die zentrale State-Machine, 150 Kartenfelder, Fraktionen, Grundwirtschaft, deterministischer Rundenfortschritt, versionierte Speicherstände, Fehleranzeige und Debug-Overlay (`?debug=1`).

## Historische Einordnung
Die Karte ist in Phase 1 eine abstrahierte strategische Übersicht und keine präzise historische Grenzkarte. Militärische Operationen, Ereignisse und historische Szenarien folgen in späteren Phasen. Keine NS-Symbole oder Propaganda. Verbrechen und Völkermord sind keine Spielmechaniken.

## iPad-Testliste
1. Startseite öffnen und Fraktion wählen.
2. Kampagne starten.
3. Karte mit einem Finger verschieben.
4. Provinzen antippen und Gebietsinformation prüfen.
5. Zoom über +/− testen.
6. Ebenen wechseln.
7. Zug beenden und Datum/Ressourcen prüfen.
8. Speichern, neu laden und Spielstand laden.
9. Pause öffnen, fortsetzen und Tab wechseln.
10. `?debug=1` öffnen und Fehleranzeige prüfen.

## Git
```bash
git checkout -b feature/frontlines-1939-phase-1
git add games/frontlines-1939
git commit -m "Add FRONTLINES 1939 phase 1 engine"
git push -u origin feature/frontlines-1939-phase-1
```

## Bekannte Schwächen
- Geografie ist zunächst abstrahiert; Provinzfelder sind eine spielbare Lagekarte, keine maßstabsgetreue GIS-Karte.
- Phase 1 enthält noch keine Divisionen, Kämpfe, KI-Offensiven, Luft- oder Seeschlachten.
- Echter iPad-Safari-Test und Live-Deployment müssen nach dem PR-Merge erfolgen.
