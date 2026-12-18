# ZUNOX – manueller iPad-Testplan

**Zweck:** Echte Touch- und Layoutprüfung der aktuell im Portal registrierten Spiele. Dieser Plan ist eine Checkliste für einen Test direkt auf einem iPad; die Kästchen sind bewusst noch offen. Statische Codeprüfungen ersetzen keinen Test im Safari-/Chrome-Browser auf echter Hardware.

## Testumgebung

- Gerät: iPad (Modell: ____________________)
- iPadOS-Version: ____________________
- Browser: Safari / Chrome (Version: ____________________)
- Datum: ____________________
- Portal: https://david-swiss.github.io/zunox/

## Testablauf pro Spiel

1. **Portrait:** Spielseite öffnen; Menü, Text, HUD und Buttons dürfen nicht abgeschnitten oder überlagert sein.
2. **Landscape:** Gerät drehen; Spielfeld und Bedienelemente müssen weiterhin vollständig erreichbar sein.
3. **Touch:** Starten und alle sichtbaren Touch-/Pointer-Steuerungen mehrfach betätigen. Während des Spielens darf die Seite nicht ungewollt scrollen oder zoomen.
4. **Pause & Fokus:** Pause/Weiter testen, kurz zu einem anderen Tab wechseln und zurückkehren. Es dürfen keine Tasten, Joysticks oder Aktionen hängen bleiben.
5. **Neustart & Rückkehr:** Runde beenden oder zurück ins Menü gehen, erneut starten und über „Zurück zu ZUNOX“ zur Startseite wechseln.

## Spielmatrix

| Spiel | Pfad | Portrait | Landscape | Touch | Pause/Fokus | Neustart/Zurück |
|---|---|---:|---:|---:|---:|---:|
| ZUNOX Chess | `games/chess/` | ☐ | ☐ | ☐ | ☐ | ☐ |
| French Quest: Francoria | `games/french-quest/` | ☐ | ☐ | ☐ | ☐ | ☐ |
| Night Shift: Heist | `games/night-shift/` | ☐ | ☐ | ☐ | ☐ | ☐ |
| Big Baba | `games/big-baba/` | ☐ | ☐ | ☐ | ☐ | ☐ |
| Arena Clash | `games/arena-clash/` | ☐ | ☐ | ☐ | ☐ | ☐ |
| ZUNOX: The Lost Kingdom | `games/lost-kingdom/` | ☐ | ☐ | ☐ | ☐ | ☐ |
| Wobble Brawl | `games/wobble-brawl/` | ☐ | ☐ | ☐ | ☐ | ☐ |
| Lumen Realm | `games/lumen-realm/` | ☐ | ☐ | ☐ | ☐ | ☐ |
| Neon Swing | `games/neon-swing/` | ☐ | ☐ | ☐ | ☐ | ☐ |
| Chain Blast | `chain-blast/` | ☐ | ☐ | ☐ | ☐ | ☐ |
| Neon Bastion | `games/neon-bastion/` | ☐ | ☐ | ☐ | ☐ | ☐ |
| Void Survivors | `games/void-survivors/` | ☐ | ☐ | ☐ | ☐ | ☐ |
| Neon Orbit: Hyperdrive | `neon-orbit/` | ☐ | ☐ | ☐ | ☐ | ☐ |
| Drift Arena | `drift-arena/` | ☐ | ☐ | ☐ | ☐ | ☐ |
| Rival Strike: Zero Hour | `shooter/` | ☐ | ☐ | ☐ | ☐ | ☐ |
| Chicken Valley Tycoon | `farm/` | ☐ | ☐ | ☐ | ☐ | ☐ |
| Ballstorm: Breakout | `games/ballstorm/` | ☐ | ☐ | ☐ | ☐ | ☐ |
| Crystal Duel | `games/crystal-duel/` | ☐ | ☐ | ☐ | ☐ | ☐ |
| FRONTLINES 1939 | `games/frontlines-1939/` | ☐ | ☐ | ☐ | ☐ | ☐ |

| VIRUS.EXE — Security Lab | `games/virus-prank/` | ☐ | ☐ | ☐ | ☐ | ☐ |\n| ZUNOX AI Chess Lab | `games/chess-ai/` | ☐ | ☐ | ☐ | ☐ | ☐ |

## Ergebnisprotokoll

| Spiel | Fehler / Auffälligkeit | Browser + Ausrichtung | Schweregrad | Erledigt |
|---|---|---|---|---|
| | | | | ☐ |

## Abnahmekriterien

- Kein abgeschnittener oder überlappender Inhalt bei Hoch- und Querformat.
- Alle Spielaktionen sind mit Touch erreichbar; keine ausschliesslich hover-basierten Pflichtaktionen.
- Kein ungewolltes Seiten-Scrollen während aktiver Touch-Steuerung.
- Pause, Tab-Wechsel und Rückkehr hinterlassen keine festhängende Eingabe.
- Zurück-Navigation und Neustart funktionieren zuverlässig.
- Keine kritischen Fehler in der Browser-Konsole.

**Status:** Noch kein echter iPad-Lauf durchgeführt. Die automatisierte Repository-QA prüft nur statische Voraussetzungen wie Viewport-Metadaten, Responsive-CSS und Touch-Action-Regeln.
