# ZUNOX General Overhaul – 6 December 2026

## Changes shipped to main

### Portal and player UI
- Added game sorting: recommended order, newly tagged titles first, A–Z, Z–A and genre.
- Kept existing search, category filters and local favorites.
- Updated the root README to describe the current GitHub Pages project rather than the obsolete `/zuno/` address.

### Admin panel
- Added live overview counters for players, open reports, active bans and active mutes.
- Added player status filtering and report search/status filtering.
- Replaced browser prompt-based ban/mute input with a touch-friendly modal form.
- Improved focus visibility, responsive spacing, mobile table scrolling and dashboard hierarchy.

### Games
- Pizza Rush: added a 55-second delivery timer per order, a visible countdown, late-order damage, time-based delivery rewards and clearer menu instructions.
- Neon Swing: made the opening 260 metres more forgiving, reduced initial speed and gravity, eased rope retraction and reduced the later speed cap. Adjusted perfect-release threshold to remain achievable.
- Chess: added a second CDN source for chess.js and a readable startup error screen if both sources fail. Removed a duplicate ZUNOX access script include. Stockfish remains optional and uses the local fallback worker when unavailable.

### Supabase
- Corrected anonymous SELECT grants for `profiles` and `game_scores`.
- Restored `security_invoker = true` on both leaderboard views so underlying RLS remains effective.
- Verified an anonymous-role SELECT against `leaderboard_overall` succeeds. Current row count is zero because no game scores have been submitted yet.
- Hardened `zunox_is_banned` and `zunox_is_muted` so authenticated callers can only query their own restriction state. Added the matching SQL file under `supabase/security-hardening.sql`.
- Updated Supabase setup documentation.

## QA performed
- JavaScript syntax parsed for all 19 game-page inline script sets found on main.
- Re-parsed modified portal, admin, Pizza Rush, Neon Swing and Chess scripts after their updates.
- Parsed the updated Chess module source after removing module-only import/export declarations for syntax validation.
- Confirmed the leaderboard views use `security_invoker = true` and anonymous SELECT privileges are present.
- Supabase Security Advisor no longer reports the two leaderboard views as security-definer views.

## Not claimed as tested
- No real iPad/Safari playtest or visual screenshot comparison was available.
- No authenticated end-to-end test was run for admin moderation, player messages or game score submission.
- The leaderboard is technically readable but empty until games submit scores.
- Chess still depends on a CDN for chess.js; the fallback improves availability but is not fully offline.
- Existing open PRs for Drift Arena, Lumen Realm and Abyss Diver were not blindly merged because their branches have merge conflicts or stacked branch dependencies. They need separate conflict resolution and game QA.
- Supabase Advisors still report existing warnings about moderation helper SECURITY DEFINER functions, anonymous-access policies, password leak protection and missing foreign-key indexes. The moderation helper functions now restrict lookups to the caller's own UUID, but the advisor warning remains because they intentionally use SECURITY DEFINER to read the private restrictions table.

## Next highest-priority work
1. Resolve and test the Drift Arena and Lumen Realm branches against current main.
2. Finish the Pizza Rush redesign beyond the new timed delivery loop.
3. Replace the Chess CDN dependency with a committed local chess.js build for offline reliability.
4. Add server-validated score submission before treating the leaderboard as competitive.
5. Perform actual iPad Safari tests for touch controls, layout, save migration and admin actions.

## Weitere Einzelspiel-Verbesserungen – 6. Dezember 2026

### Auf main umgesetzt
- **Drift Arena:** Gras bremst das Auto jetzt nur noch ungefähr 10 % gegenüber Asphalt statt durch einen separaten niedrigen Geschwindigkeitsdeckel massiv abzubremsen. Das Reifen-/Grip-Upgrade beeinflusst nun tatsächlich die seitliche Traktion; die zusätzliche Offroad-Abbremsung wurde reduziert.
- **Lumen Realm:** Das erste Runenrätsel widersprach seiner eigenen Beschreibung: Der Hinweis erlaubte beide Runen in beliebiger Reihenfolge, die Logik verlangte aber links vor rechts. Die Reihenfolge ist für diesen Runenraum jetzt tatsächlich frei; andere Dungeons behalten ihre angezeigten Reihenfolgen.
- **Pizza Rush:** Neustarts leeren alte Partikel, Kamera-Schütteln und Toast-Zeit. Die Partikelzahl ist begrenzt, damit Effekte bei längeren Runs nicht unbegrenzt anwachsen.
- **Wobble Rumble:** Bot-Geschwindigkeit und Aggressivität wurden über alle vier Bot-Stufen reduziert, um Treffer und Arena-Kämpfe fairer zu machen.

### Statische Prüfung
- Drift Arena: Inline-JavaScript syntaktisch geprüft.
- Pizza Rush: Inline-JavaScript syntaktisch geprüft.
- Lumen Realm Dungeon-Modul: Import-/Export-Deklarationen für die Syntaxprüfung entfernt; Modulrumpf syntaktisch geprüft.
- Wobble Rumble: Änderung an den vier Bot-Profilen gegen den aktuellen Quelltext geprüft.
- Keine Aussage über manuelle Browser-, iPad- oder vollständige Gameplay-Tests.

### Noch nicht abgeschlossen
Diese Änderungen sind nur der erste Teil der 19-Spiele-Überarbeitung. Für jedes übrige Spiel sind weiterhin eigene Gameplay-Änderungen und Laufzeittests nötig. Priorität bleibt: Chess-Abhängigkeiten, Void Survivors, Crystal Duel, Neon Bastion, Frontlines 1939 und danach die übrigen Titel.

## Qualitätsrunde 2 – 6. Dezember 2026

### Weitere Einzelspiel-Änderungen auf main
- **Neon Bastion:** Der bisherige Sound-Button war nur ein Platzhalter. Er schaltet jetzt echte, prozedural erzeugte Web-Audio-Effekte ein/aus und merkt sich die Einstellung lokal. Platzieren, Upgraden, Rückgängig, Wellen, Pause/Fortsetzen sowie Sieg/Niederlage haben eigene kurze Sounds. Die Audio-Wiedergabe wartet korrekt auf das Entsperren des AudioContext.
- **Void Survivors:** Boss-Angriffe erhalten eine sichtbare, in Angriffsrichtung ausgerichtete Telegraphed-Fläche, damit die Fächerattacke lesbar angekündigt wird. Gegnerische Projektile werden auf 280 begrenzt; eigene Projektile bleiben davon unberührt.
- **Frontlines 1939:** Speichern/Laden nutzt jetzt einen responsiven In-Game-Slotdialog statt Browser-Prompts. Überschreiben verlangt eine zweite Bestätigung. Rekrutierung, Forschung, Diplomatie, Luftwaffe, Marine, Nachrichtendienst und Politik verwenden nun auswählbare In-Game-Menüs statt Texteingaben per prompt(). Die automatische Speicherung nach Zügen, bei Seitenwechsel und beim Öffnen einer Partie bleibt erhalten.

### Prüfungen
- JavaScript-Syntax geprüft: Frontlines 1939 Hauptmodul, Neon Bastion Hauptmodul und Audio-Modul, Void Survivors Gegner-Modul, Pizza Rush, Drift Arena, Wobble Rumble sowie Lumen Realm Dungeon-Modul.
- Void Survivors Projektilbegrenzung mit einem kleinen Laufzeittest geprüft: 300 gegnerische Projektile werden auf 280 reduziert; 10 eigene Projektile bleiben erhalten.
- Frontlines 1939: keine verbleibenden prompt() oder alert() Aufrufe im Hauptmodul; Save-Slot- und Auswahlmenüs sind im HTML/CSS vorhanden.
- Neon Bastion: Sound-Toggle und alle definierten Soundereignisse sind mit den Gameplay-Aktionen verbunden; der frühere Platzhaltertext ist entfernt.

### Grenzen
- Keine echte Browser-/Safari-/iPad-Session und kein visueller Screenshotvergleich ausgeführt.
- Die Änderungen sind ein weiterer Teil der Gesamtüberarbeitung, nicht die Behauptung, dass bereits alle 19 Spiele fertig überarbeitet sind.

## Qualitätsrunde 3 – Chain Blast
- Daily Challenge verwendet jetzt das lokale Kalenderdatum statt UTC, damit der tägliche Seed in der Schweizer Zeitzone nicht am Abend vorzeitig wechselt.
- Ein neuer Daily-Lauf setzt die Streak zurück.
- Toast-Timer werden vor dem nächsten Toast bereinigt; dadurch verschwindet eine neuere Meldung nicht durch den Timeout einer älteren.
- Die Bestätigungen für Daily Challenge und Level-Neustart sowie die Erfolgsübersicht verwenden jetzt In-Game-Dialoge statt nativer Browser-Dialoge.
- Chain Blast pausiert automatisch, wenn der Tab in den Hintergrund wechselt.
- Inline-JavaScript nach der Änderung syntaktisch geprüft; keine verbleibenden nativen confirm- oder alert-Aufrufe in dieser Spielseite.

## Qualitätsrunde 4 – Prism Relay & Courtside: 3PT Rush
- **Prism Relay:** Ergänzt wurde eine beim ersten Besuch angezeigte, überspringbare Anleitung mit Spiegelregeln, Ziel-/Wand-Erklärung, Sternwertung und Touch-/Tastatursteuerung. Ein jederzeit erreichbarer Hilfe-Button öffnet dieselbe Anleitung erneut. Die Einstellung, die automatische Anzeige zu unterdrücken, wird lokal gespeichert.
- **Courtside: 3PT Rush:** Ergänzt wurde ein vollständiger Pause-Flow mit Pause-/Weiter-Button, Tastenkürzel P/Escape und Run-Neustart. Der aktuelle Wurf und die verbleibende Zeit bleiben beim Pausieren erhalten. Beim Wechsel in einen anderen Tab pausiert das Spiel automatisch, damit keine Zeit verloren geht. Die Bedienung ist auch auf schmalen Displays angepasst.
- **QA:** Beide geänderten Inline-JavaScript-Blöcke wurden nach dem Patch syntaktisch geprüft. Die Tutorial-Elemente und Pause-Steuerelemente wurden auf ihre HTML-/CSS-Verankerung geprüft.
- **Grenze:** Noch kein echter visueller Safari-/iPad-Test und kein manuelles Durchspielen der Level bzw. eines vollständigen 60-Sekunden-Runs.

## Qualitätsrunde 5 – Ballstorm: Breakout
- **Boss-Lesbarkeit:** Die Boss-Einheit zeigt jetzt einen sichtbaren Countdown samt Fortschrittsbalken bis zum nächsten Verstärkungsangriff. In der letzten Phase wechselt die Anzeige auf eine auffällige Warnfarbe und der Boss-Rahmen pulsiert. Die Anzeige verwendet denselben 4,5-Sekunden-Takt wie der vorhandene Spawn-Code und ist damit an die echte Spielmechanik gekoppelt.
- **QA:** Das aktualisierte Inline-JavaScript wurde syntaktisch geprüft. Countdown, Warnphase und Fortschrittsbalken wurden im Quellcode gegen den vorhandenen Boss-Timer abgeglichen.
- **Grenze:** Kein visueller Boss-Wellen-Playtest im Browser durchgeführt.

## Qualitätsrunde 6 – Skyforge Flight Sim
- **Eingabe-Stabilität:** Tastatur- und Touch-Steuerungszustände werden beim Pausieren, Missionswechsel sowie bei Missionsende/-abbruch zurückgesetzt. Dadurch bleibt nach einem Tab-Wechsel oder einem unterbrochenen Touch-/Tastaturkontakt kein Steuerinput hängen.
- **Pause-Bedienung:** Während der Pause werden neue Steuerungstasten (ausser Escape zum Fortsetzen) nicht mehr als Fluginput gespeichert.
- **QA:** Aktualisiertes Inline-JavaScript syntaktisch geprüft; Reset-Aufrufe in Pause, Missionsstart und beiden Ergebniswegen im Quellcode kontrolliert.
- **Grenze:** Kein echter Fluglauf auf iPad/Safari durchgeführt.

## Qualitätsrunde 7 – Aetherfall: The Lost Grove
- **Pause-System:** Ein eigenes Pause-Overlay mit Weiter-Button wurde ergänzt. Pausieren und Fortsetzen funktionieren über die HUD-Schaltfläche sowie P/Escape.
- **Automatische Pause:** Beim Wechsel in einen anderen Tab und beim Verlassen des Browserfensters wird das Abenteuer pausiert und gespeichert. So läuft die Welt nicht unbemerkt weiter.
- **Eingabe-Sicherheit:** Tastatur-, Touch-Stick- und Kamera-Zieheingaben werden beim Pausieren zurückgesetzt. Während der Pause wird die Spielsimulation angehalten.
- **Mobile UI:** Die Pause-Schaltfläche ist auf Touch-Geräten erreichbar und erscheint erst nach dem Start des Abenteuers.
- **QA:** Das Modulskript wurde nach Entfernen des externen Import-Headers syntaktisch geprüft. Pause-Overlay, CSS, Tastatursteuerung, automatisches Pausieren und Simulations-Stopp wurden im Quelltext geprüft.
- **Grenze:** Kein echter WebGL-/Safari-/iPad-Playtest durchgeführt; die externe Three.js-CDN-Abhängigkeit bleibt bestehen.

## Qualitätsrunde 8 – Crystal Duel
- **Touch-Steuerung:** Beim Pausieren werden jetzt neben Tastaturtasten auch der virtuelle Joystick und der Kamera-Touchzustand zurückgesetzt. Damit kann nach Pause, Tabwechsel oder Fokusverlust keine alte Bewegungsrichtung weiterlaufen.
- **QA:** `main.js` wurde nach Entfernen der ES-Modul-Importzeilen syntaktisch geprüft. Die Pause-Funktion und der Touch-Reset wurden anhand der tatsächlichen Handler geprüft.
- **Grenze:** Kein echter Touch-/Pointer-Playtest und kein vollständiger Bot-Kampf im Browser durchgeführt.

## Qualitätsrunde 9 – Panic Pizza / Pizza Rush
- **Canvas-Performance:** Gebäude ausserhalb des sichtbaren Kamerabereichs werden nicht mehr samt Fenstern gezeichnet. Verkehr und Partikel ausserhalb des Viewports werden ebenfalls übersprungen. Strassenmarkierungen werden nur noch für den sichtbaren Kartenausschnitt berechnet.
- **Mobile-Leistung:** Die maximale Canvas-Pixelratio wurde für Touch-Geräte von 1,25 auf 1,1 und für Desktop von 1,6 auf 1,5 reduziert, um die Zahl der zu zeichnenden Pixel auf schwächeren Geräten zu senken.
- **Eingabe-Sicherheit:** Bei Browser-Fokusverlust pausiert der Lauf automatisch, wie bereits beim Tabwechsel.
- **QA:** Inline-JavaScript syntaktisch geprüft; Gebäude-, Verkehrs-, Partikel- und Strassen-Culling sowie die Pixelratio-Grenzen im Code kontrolliert.
- **Grenze:** Die tatsächliche FPS-Verbesserung muss noch auf dem iPad und auf schwächerer Hardware gemessen werden.

## Qualitätsrunde 10 – ZUNOX Chess Arena
- **Bot-Auswahl:** Die bisherige lange Liste wurde auf die sieben vorgesehenen Gegner umgestellt: Martin (250), Emir (600), Sven (1000), Nadia (1300), Antonio (1500), Isabel (1800) und Meister-Bot (2200 Elo). Namen, Elo-Werte und kurze Persönlichkeiten sind im Auswahlmenü und in den Bot-Daten synchronisiert.
- **Standardgegner:** Sven mit 1000 Elo bleibt als Standard ausgewählt.
- **QA:** Sieben Auswahloptionen geprüft, Datenliste und Auswahlindex abgeglichen und `bots.js` nach dem Patch syntaktisch geprüft.
- **Grenze:** Keine vollständigen Partien gegen alle sieben Stufen und kein Online-Multiplayer-Verbindungstest durchgeführt.

## Qualitätsrunde 11 – Neon Orbit, Arena Shooter & Chicken Valley
- **Neon Orbit:** Ergänzt wurde automatisches Pausieren beim Verlust des Browser-Fokus, zusätzlich zur bereits vorhandenen Pause beim Tabwechsel.
- **Arena Shooter:** Beim Pausieren werden Tastatur-, Feuer-, Ziel-, Duck- und Touch-Joystick-Zustände zurückgesetzt. Das Match pausiert automatisch bei Tabwechsel und Fokusverlust; beim Fortsetzen startet es ohne hängende Eingabe.
- **Chicken Valley 3D:** Neues Pause-Overlay mit Weiter-Button und P/Escape-Steuerung. Die Hofsimulation stoppt in der Pause. Joystick, Kamera-Geste und Tastatureingaben werden zurückgesetzt; Tabwechsel und Fokusverlust lösen automatisch die Pause aus.
- **Chess-Portal-Synchronisierung:** Der Beschreibungstext auf der ZUNOX-Startseite nennt jetzt korrekt sieben statt zwölf Elo-Bots.
- **QA:** Die drei geänderten Spielskripte wurden syntaktisch geprüft. Pause-/Fokus-Handler, Touch-Reset und Simulations-Stopp wurden im Quelltext kontrolliert.
- **Inventar-Abgleich:** Das aktuelle `GAMES`-Array enthält 19 Spieleinträge. Davon liegen 14 Spielseiten unter `games/` und fünf ältere Spielordner auf oberster Ebene (`chain-blast`, `neon-orbit`, `drift-arena`, `shooter`, `farm`). Die Gesamtzahl 19 bezieht sich auf das Portal-Inventar, nicht nur auf `games/*`.
- **Grenze:** Kein echter iPad-/Safari-Playtest, keine Messung der FPS und keine vollständige Runde in diesen Spielen durchgeführt.

## Qualitätsrunde 12 – Courtside 3PT
- **Mobile-Rendering:** Die Canvas-Pixelratio ist auf Touch-Geräten auf maximal 1,25 und auf anderen Geräten auf maximal 1,75 begrenzt, statt bisher bis zu 2. Das reduziert die zu zeichnende Pixelmenge besonders auf Tablets und älteren Geräten.
- **Leerlauf-Performance:** Während Startmenü, Pause und Ergebnisbildschirm wird die Spielfeldgrafik nur noch zehnmal pro Sekunde neu gezeichnet. Während eines aktiven Runs bleibt die volle Animationsrate erhalten.
- **Pause-Sicherheit:** Das Spiel pausiert nun auch beim Verlust des Browser-Fokus. Beim Pausieren wird ein aktiver Pointer-Capture sicher freigegeben, damit ein unterbrochener Wurf nicht hängen bleibt.
- **QA:** Inline-JavaScript syntaktisch geprüft; Pixelratio-Grenzen, Idle-Render-Drosselung, Fokus-Pause und Pointer-Capture-Freigabe im Quelltext geprüft.
- **Grenze:** Keine echte FPS-Messung oder iPad-/Safari-Spielrunde durchgeführt.

## Gesamt-QA – Syntax- und Rätselprüfung
- **Alle Spielseiten:** Die 19 aktuellen Spiel-HTML-Dateien wurden erneut aus `main` geladen. Alle 15 Seiten mit Inline-JavaScript wurden syntaktisch geprüft; es wurden keine Syntaxfehler gefunden. Die übrigen vier Spielseiten verwenden externe JavaScript-Dateien.
- **Prism Relay:** Alle 18 Level wurden automatisiert gegen ihre gespeicherten Lösungspfade geprüft. Jeder Pfad bleibt innerhalb des 7×7-Rasters, enthält nur benachbarte Schritte, kreuzt keine Wand und wird durch die berechneten Spiegelstellungen vollständig bis zum Ziel geleitet: 18/18 erfolgreich.
- **Grenze:** Syntax- und Datenprüfung ersetzt keinen visuellen Browser-Test, keine Prüfung externer CDN-Abhängigkeiten und keinen vollständigen Spieltest.



## Runde 12 – ABYSS DIVER Complete Edition (2026-12-06)

- Die vollständigen Inhalte aus der Phasen-Kette 1–5 wurden direkt in `main` übernommen, ohne die veraltete Root-`index.html` aus dem PR-Zweig zu überschreiben.
- Enthalten: fünf Tiefsee-Zonen, 28 Kreaturenarten, fünf Bossbegegnungen, Wracks und Reliktfelder, Sonar, Fotomodus, Hangar, drei U-Boote, Lackierungen, 30 Aufträge, Tagesmission, Kodex und Erfolge.
- Save-Migration v1 → v2 und Erhalt bestehender Credits/Rekorde/Upgrades sind laut Phasen-QA vorgesehen.
- Katalogeintrag und Spielpfad `games/abyss-diver/` auf `main` registriert.
- Die ursprünglichen PRs #47–#49 hatten eine veraltete, mit der aktuellen ZUNOX-Startseite kollidierende Index-Änderung. Deshalb wurde nur der vollständige Spielordner aus dem finalen Phasenstand übernommen; die aktuelle Startseite blieb erhalten.
- Noch nicht in echter iPad-Safari / im Live-GitHub-Pages-Browser bestätigt. Vorhandene Phasen-QA ist keine Bestätigung eines manuellen End-to-End-Tests.

### Ergänzende statische Prüfung
- 20 ABYSS-DIVER-JavaScript-/Datenmodule mit Syntaxparser geprüft: alle bestanden.
- Alle relativen Imports der 15 JavaScript-Module gegen den finalen Repository-Baum geprüft: keine fehlenden Ziele.
- Die drei veralteten Phasen-PRs #47–#49 wurden nach der direkten Integration geschlossen.


## Admin-Dashboard-Reparatur (2026-12-06)

- Ursache eingegrenzt: Die Datenbank enthält weiterhin Accounts/Profile und Admin-Datensätze; die Edge Function `admin-api` ist aktiv und die Admin-Datenanfragen lieferten HTTP 200. Es wurden keine Spielerdaten gelöscht.
- Im letzten Admin-UI-Stand war `renderRankPlayers()` leer und der Rangbereich zeigte nur noch einen statischen Hinweis. Das wurde durch eine echte Spieler-Rangübersicht ersetzt.
- Rangübersicht zeigt jetzt Spielername/ID, erspielten Rang, Coins, Spielzeit und letzten Login. Premium-Rangvergabe bleibt deaktiviert.
- Stat-Karten werden jetzt vor den einzelnen Tabellen gerendert, damit ein Fehler in einem Detailbereich nicht mehr sämtliche Kennzahlen auf `—` stehen lässt.
- Inline-JavaScript von `admin.html` syntaktisch geprüft.
- Datenbank-Read-only-Prüfung: 3 Auth-Accounts/Profile, 2 Reports, 0 aktive Restriction-Datensätze, 3 Audit-Einträge, 1 Inbox-Nachricht und 2 Rang-Datensätze.
- Noch ausstehend: Sichtprüfung im Browser des Nutzers nach Aktualisierung der GitHub-Pages-Seite.


## Runde 13 – zentrale Spielerverwaltung (06.12.2026)
- Admin-Detailansicht je Spieler ergänzt: Account-Erstellungsdatum, letzter Login und Bestätigungsstatus sowie Profil, Economy, Scores, Transaktionen, Postfach und Einschränkungen.
- Owner können Benutzername, Coins und Spielzeit bearbeiten. Coins-Änderungen erzeugen einen nachvollziehbaren `admin_adjustment`-Eintrag.
- Highscores eines Spielers können einzeln angepasst oder gelöscht werden; Aktionen werden im Admin-Audit protokolliert.
- Team-Rang und kostenloser Spielerrang werden angezeigt; der kostenlose Rang bleibt aus der Spielzeit abgeleitet. Premium-Ränge bleiben entsprechend dem bestehenden Free-to-Play-System deaktiviert.
- Alle Detail-/Änderungsaktionen sind serverseitig Owner-geschützt; Passwörter werden weder angezeigt noch auslesbar gemacht.
- Verifikation: Edge-Function- und Admin-JS-Syntaxchecks sowie Datenbank- und RPC-Schema-Prüfung. Kein vollständiger Browser-/Safari-End-to-End-Test.


## Versionshistorie – rückwirkend aus Git-Historie rekonstruiert (06.12.2026)

Die Versionsliste wurde nicht als neuer Start bei 1.0.0 behandelt. Die bisherigen Commits wurden geprüft und die bereits umgesetzten Meilensteine rückwirkend in `assets/zunox-versions.json` eingetragen. Da zuvor keine konsistenten Release-Tags pro Bereich vorhanden waren, sind die Versionsnummern eine nachvollziehbare Rekonstruktion und keine Behauptung, dass diese Nummern früher schon veröffentlicht waren.

| Bereich | Rekonstruierter Stand | Nachweisbare bisherige Meilensteine |
|---|---:|---|
| ZUNOX Website | 1.4.0 | Spieleportal-/Mobile-UI, Account/Market, Kosmetik, Bannprüfung, gemeinsame Navigation |
| ZUNOX Admin | 1.5.0 | Admin-/Moderationsdashboard, Spielerprofile, Rangübersicht, Detailansicht, sichere Ban-/Unban-Aktionen |
| ZUNOX Clubs | 1.3.0 | Clubs-/Community-Hub, Chat, Owner-Moderation, aufgeräumte Club-Oberfläche |
| ZUNOX Chess Arena | 1.3.0 | Elo-Bots, Online-1v1/Raumcodes, Remis- und Verbindungslogik |
| Prism Relay | 1.1.0 | 18 Level, Tutorial, In-Game-Hilfe, iPad-Touch |
| Wobble Rumble | 1.3.0 | Rematch-Fixes, Dash/Bewegung, Save-Kompatibilität, Bot-Balance |
| Pizza Panic Rush | 1.4.0 | Rebuild als Stadt-Liefer-Spiel, Liefer-Loop, Restart-/Partikel- und Mobile-Performance-Fixes |
| SkyForge | 1.0.1 | Gemeinsame UI und Eingabestabilitäts-Fix |
| Lumen Realm | 1.6.0 | Kampf/Beute/Dorfquests, fünf Shards, fünf Dungeons, Startmenü-Fixes, Biome und drei Postgame-Welten |
| Aetherfall | 1.1.0 | Pause/Auto-Pause, Fokus-Sicherheit und mobile Steuerung |
| Neon Grapple | 1.1.0 | Verzeihender erster Swing und Streak-Tracking |
| Chain Reaction | 1.0.1 | Gemeinsame UI- und Navigationsverbesserungen |
| Neon Bastion | 1.4.0 | Mehrere Entwicklungsphasen, Maps/Relikte/Mutatoren, Turmklassen und Sound |
| Voidfall Survivors | 1.3.0 | Wellen-/Boss-Balance und Phantom-Schiff |
| Neon Orbit | 1.2.0 | Schwierigkeit/Leben angepasst und Fokus-Pause |
| Driftline Arena | 1.3.0 | Fahrgefühl/Grip, Storage-Fallbacks und Gras-/Grip-Balance |
| Rival Strike | 1.2.0 | QWERTZ-FPS-Steuerung und Bot-Balance |
| Chicken Valley | 1.2.0 | Tägliche Aufträge, persistente Farm-Wallet, Pause und Touch-UI |
| Ballstorm | 1.2.0 | Combo-Rekorde und Boss-Telegraph-/Pointer-Fixes |
| Courtside 3PT | 1.2.0 | Streak-Fortschritt, Pause/Resume/Restart und Mobile-Performance |
| Crystal Duel | 1.4.0 | Bot-Duelle, CPvP-Kampfsystem, Dash/Parry, Touch-Steuerung und Pause-Fixes |
| Frontlines 1939 | 1.1.0 | Vollständiges Strategiespiel und Kampagnen-/Touch-Fixes |
| ABYSS DIVER | 1.1.0 | Complete Edition mit fünf Zonen und Spielzeit-Tracking |

SemVer ab jetzt: PATCH für Bugfixes/kleine Verbesserungen, MINOR für neue Features/Inhalte, MAJOR für grundlegende inkompatible Änderungen. Gemeinsame Änderungen werden bei allen betroffenen Apps/Spielen nachgetragen. Künftige Änderungen müssen Versionsnummer und Eintrag in `versionHistory` im selben Commit aktualisieren.
