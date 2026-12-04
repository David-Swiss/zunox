# ZUNOX – Game-by-game audit & overhaul plan

Stand: 4. Dezember 2026  
Basis: aktueller `main`-Branch, vollständige Dateiliste und Quellcode-Stichproben der 19 gelisteten Spiele. Dies ist ein **Code-/Struktur-Audit**, kein behaupteter vollständiger Browser-Playtest. Für echtes Spielgefühl müssen die Builds danach in Browsern/Geräten gespielt werden.

## Priorität 0 – Grundsatz
- Keine kosmetischen Massen-Patches als Ersatz für gutes Gameplay.
- Jedes Spiel erhält eine eigene Kern-Spielschleife, klare Ziele, Feedback, faire Schwierigkeit und einen Grund für einen weiteren Run.
- iPad/Safari und schwache Hardware berücksichtigen: kontrollierte DPR, begrenzte Partikel, keine unnötigen Blur-/Filter-Layer, Touch-Zonen testen.
- Jede Änderung: Syntax-/Import-/DOM-/Save-Migration prüfen; danach Browser-QA, wenn möglich.
- Keine Welt-/Boss-Ankündigung, bevor sie wirklich spielbar und erreichbar ist.

## Einzel-Audit

| Spiel | Erste Schwachstelle / Risiko aus dem Code | Was ein gutes Update liefern muss | Ausbau-Idee |
|---|---|---|---|
| Chain Blast | Kettenreaktions-Puzzle wirkt strukturell wie ein kurzer Score-/Level-Loop; aus dem Index allein ist die Puzzle-Kurve nicht bewiesen. | Handgemachte Level mit klarer Lernkurve, Vorschau der Kettenreaktion, Undo/Restart, tägliche Challenge und saubere Bewertung. | Kapitel 2 mit Spezialkugeln, Hindernissen und Boss-Puzzles. |
| Drift Arena | Grosses Feature-Set, aber das offene Upgrade-PR hat Merge-Konflikte; Code-Änderung allein beweist kein gutes Fahrgefühl. | Erst Handling, Kamera, Grip, Drift-Feedback und KI auf mehreren Strecken abstimmen; faire Zeitziele und Controller-/Touch-Tests. | Meisterschaft mit rivalisierenden Fahrern, Streckenbedingungen und Zeitfahren. |
| Chicken Valley Tycoon | 3D-Tycoon kann in repetitives Kaufen/Warten kippen; Tagesauftrag allein trägt keine Langzeitmotivation. | Klare Produktionsketten, Offline-Fortschritt mit Grenzen, sichtbare Tier-/Farm-Animationen, echte Entscheidungen und verständliche Wirtschaft. | Zweite Farmregion, seltene Tiere, Markt-/Auftrags-Boss-Events. |
| Aetherfall: The Lost Grove | Sehr kleines Single-HTML-Three.js-Abenteuer; im aktuellen Dateibaum nur Spielseite + Thumbnail, daher wenig modular und schwer sauber auszubauen. | Kernbewegung, Kamera, Trefferfeedback, Gegner-Telegraphen, Quests und Speichern stabilisieren; danach mehr echte Inhalte statt nur Deko. | Grosse Erweiterung in 10 Paketen: Waldgebiete, Höhlen, 3 Dungeons, 4 Bosses, Waffen/Skills, NPC-Questlinien, Crafting, Geheimnisse, New Game+, Sound/Performance. |
| Ballstorm: Breakout | Viele Systeme (Boss, Upgrades, Levels) bereits vorhanden; Risiko ist, dass Power-ups/Boss-Muster nicht klar lesbar und ausgewogen sind. | Boss-Telegraphen, abwechslungsreiche Arenen, kontrollierte Ballphysik, Upgrade-Synergien und verständliche Runs. | Zusätzliche Arena-Welt mit neuen Boss-Mustern und Challenge-Modus. |
| ZUNOX Chess Arena | README nennt lokal abzulegende chess.js-/Stockfish-Dateien; die Vendor-Dateien sind im Repository-Baum nicht vorhanden. Das ist ein konkretes Start-/Funktionsrisiko. | Fehlende Engine-Abhängigkeiten lösen, Start-/Regelprüfung, Bot-Stufen, Analyse und Öffnungstrainer vollständig testen. | Trainingskampagne, tägliche Taktik-Serie, Eröffnungslektionen und Match-Historie. |
| Courtside: 3PT Rush | Ein 3-Punkte-Spiel kann ohne Gegnerdruck/Turnierstruktur schnell monoton werden. | Wurf-Timing, Ballflug, Feedback und Schwierigkeit fein abstimmen; echte Gegner-/Rundenvarianten. | Streetball-Turnier, Rivalen-Boss und mehrere Courts. |
| Crystal Duel | Sehr kleines Einstiegserlebnis relativ zu vielen vorhandenen Modulen; Umfang/Flow muss gegen die Menüversprechen geprüft werden. | Vollständiger Match-Loop, verständliche Kits, Bot-Entscheidungen, Block-/Kristall-Interaktion und sauberes Rundenergebnis. | Ranglisten-Cup, neue Arenen, Boss-Bot und freischaltbare Kits. |
| Skyforge Flight Sim | Flugspiel mit Garage/Level-System; Risiko: Fluggefühl und Missionsziele sind nicht tief genug. | Trägheit, Stall-/Boost-Gefühl, Landung, Kamera und Missionsfeedback verbessern; Tutorial-Mission. | Zweite Insel-/Höhenwelt, Wettermissionen und Luft-Rivalen. |
| Frontlines 1939 | Sehr viele Strategie-Subsysteme; Gefahr von überladenem UI, unklaren Zügen und schwacher KI. | Tutorial-Szenario, klare Zugzusammenfassung, nachvollziehbare Versorgung/Kämpfe und KI-Tests. | Zusätzliche Kampagnen-Szenarien, historische alternative Ziele und Endgame-Herausforderungen. |
| Lumen Realm | Umfangreiche Module für Dungeons/Bosse/Quests vorhanden; bekannte Interaktions-/Portal-Probleme machen Zugänglichkeit und Quest-Flags zur Priorität. | Türen/Schlüssel/Portale zuverlässig, Ziele sichtbar, Kampf lesbar, Inventar/Save robust und alle fünf Shards erreichbar. | Nach Bugfix: Postgame-Schreine, weitere Gebiete und optionaler Endgame-Boss. |
| Neon Bastion | TD-Grundgerüst mit Maps/Relikten/Commandern; die tatsächliche Kampagnenlänge und Boss-Rotation müssen geprüft werden. | Wegfindung, Tower-Rollen, Gegnerkonter, Wellen-Telegraphen und Balance. | 30-Wellen-Kampagne, Boss alle 5 Wellen, Endless und zweite Map-Welt. |
| Neon Grapple | Bereits viele Bewegungs-/Upgrade-Systeme; Schwierigkeit und Erst-Schwung können zu hart sein (bekanntes Feedback). | Einstieg deutlich leichter, Physik lesbar, Checkpoints fair, Speedrun- und Trainingsoptionen. | Zweite Welt mit beweglichen Ankern, Wind und Boss-Parcours. |
| Pizza Panic Rush | Das aktuelle Konzept kombiniert Roller-Endless-Runner, Lieferzeit, Pizza-Stapelphysik, Crash-Recovery, Wurf-Wunsch, Verkehr und Upgrades – viele Systeme konkurrieren statt eine klare, befriedigende Kernmechanik zu bilden. | **Grundlegender Neuaufbau statt weiterer Patches**: eine klare Liefermission, präzise Steuerung, faire Hindernisse, kurze abwechslungsreiche Level, echte Routenwahl und sofort verständliches Feedback. | Kampagne mit Stadtvierteln, Rivalen-Lieferbossen, Spezialaufträgen und Koop-Idee erst nach stabilem Kernspiel. |
| Prism Relay | Puzzle-/Relay-System mit Levels/Upgrades; Risiko ist unklare Regelkommunikation und zu wenig Puzzle-Variation. | Regeln interaktiv erklären, Level manuell kuratieren, Hinweise/Undo und gute Schwierigkeitskurve. | Zweite Energie-Welt, neue Lichtregeln und Boss-Rätsel. |
| Void Survivors | Module für Boss-/Elite-Spawns existieren, aber UI/Index-Signale deuten auf wenig sichtbare Meta-Progression; Boss-Flow muss getestet werden. | Run-Builds unterscheidbarer machen, Boss-Telegraphen, faire Spawn-Dichte, Meta-Freischaltungen und Save robust. | Weitere Boss-Phasen, Sektoren und Raumschiff-Spezialisierungen. |
| Wobble Rumble | Bereits viele Features/Boss/Shop; Gefahr von unkontrollierter Physik und unfairem Gegnerverhalten (bekanntes Feedback zu Gegnerstärke). | Bewegung/Hitboxes stabil, Gegner lesbar und langsamer abstimmbar, klare Arena-Ziele. | Neue Arenen, Turnierbaum und Boss-Rivalen. |
| Neon Orbit | Arcade-Loop mit Shop/Touch; Langzeitmotivation könnte sich auf Highscore beschränken. | Mehrere Gegnermuster, faire Telegraphen, kurze Missionen und sauberer Difficulty-Ramp. | Sektor 2, Boss-Schiffe und Daily Runs. |
| Rival Strike: Zero Hour | Shooter hat Module, aber kein lokales Save im Hauptcode erkannt; Fortschritt/Match-Abwechslung prüfen. | Trefferfeedback, Bot-KI, Waffenbalance, Map-Rotation, Respawn und mobile Steuerung testen. | Zweite Map, Missionsziele, Elite-Bot-Boss und Trainingsrange. |

## Arbeitsreihenfolge
1. **Pizza Panic Rush – Core-Gameplay neu konzipieren**, nicht weiter an der alten Runner-Schleife herumflicken.
2. **Aetherfall – grosse Erweiterung in klaren, testbaren Paketen** (nicht 100 leere Commits).
3. **Start-/Blocker-Fixes**: Chess Vendor/Engine; Lumen Realm Türen/Portale/Questzustände; Save-/Import-Probleme bei kleinen Spielen.
4. **Neon Bastion / Void Survivors / Crystal Duel / Frontlines**: Content-Tiefe und Boss-/Kampagnen-Loop.
5. Danach die übrigen Spiele mit individuellen, genre-gerechten Updates.

## QA-Status
- Alle 19 Katalog-Spielseiten auf `main` identifiziert.
- Die Hauptdateien und ausgewählte Kernmodule/README-Dateien auf Funktionsumfang und Risiken geprüft.
- Keine Aussage, dass alle Spiele bereits manuell gespielt oder auf iPad getestet wurden.
- Vor jedem Merge: Syntax, Imports, DOM-IDs, Saves und Spielstart prüfen. Danach echte Spieltests dokumentieren.
