# ZUNOX

**Play beyond ordinary.** ZUNOX ist ein kostenloses Browsergame-Portal mit eigenen Spielen – direkt im Browser, ohne Download und ohne Build-Schritt.

🌐 **Website:** https://david-swiss.github.io/zunox/

## Entwicklung
- GitHub Pages mit reinem HTML, CSS und JavaScript.
- Neue Spiele liegen bevorzugt unter `games/<slug>/` und besitzen eine eigene `index.html`.
- Relative Pfade verwenden, damit das Projekt unter `/zunox/` funktioniert.
- Das Portal und die Spiele müssen auf Desktop, iPad und Touch-Geräten bedienbar bleiben.
- Kein Service-Role-Key und keine geheimen Supabase-Schlüssel in Frontend-Dateien.

## Rangsystem
- Kostenlose Spielzeit-Ränge plus Premium-Ränge VIP, VIP+, MVP und MVP+.
- ZUNOX-Coins, tägliche Belohnungen und serverseitige Coin-Käufe.
- Admin kann Premium-Ränge vergeben und entfernen.

## Portal-Funktionen
- Spielekatalog mit Suche, Genre-Filtern, Favoriten und Sortierung.
- ZUNOX-Account, globale Rangliste und Spieler-Postfach mit Benachrichtigungen.
- Bug-Reports, private Admin-Nachrichten und globale Ankündigungen.
- Separates Admin-Panel für Reports und Moderation.

## QA
Vor einem Merge mindestens JavaScript-Syntax, relative Imports, DOM-IDs, Save-Kompatibilität und mobile Layouts prüfen. Ein Syntaxcheck ersetzt keinen echten Browser-Playtest. iPad/Safari und schwächere Hardware müssen bei Gameplay-Änderungen zusätzlich manuell geprüft werden.

© ZUNOX
