# CRYSTAL DUEL – Phase 4: Crystal Combat

Eigenständiges 3D-Block-Arena-Spiel für ZUNOX mit eigener Optik und prozeduralen Texturen. Three.js r128 ist die einzige externe Laufzeit-Abhängigkeit.

## CPvP-Kampfsystem
- Dunkelanker als gültiger Untergrund: Kristalle benötigen einen freien Ankerblock und zwei freie Zellen darüber.
- Sichtbare, rotierende Kristalle lassen sich gezielt mit Linksklick zünden.
- Explosionen berechnen Distanz, Sichtschutz und Rüstung und verursachen Rückstoß bei Spieler und Bot.
- Gegner ab 1450 ELO setzen selbst Kristalle und zünden sie nach kurzer Verzögerung.
- Pro Runde: zwölf Kristalle, drei Sonnenäpfel, zwei Heil-Elixiere und ein passiver Rückkehr-Talisman.
- Der Talisman verhindert einmal pro Runde den Knockout und gewährt Heilung, Absorption und ein kurzes Schutzfenster.
- Dash, Parieren, Bauen/Abbauen, A*-Navigation, Touch-Steuerung, Match-Bilanz und lokale Speicherung bleiben erhalten.

## Steuerung
- WASD: bewegen · Maus: umsehen · Leertaste: springen · Shift: sprinten · Strg: schleichen
- Linksklick: Klinge/Axt angreifen, Kristall zünden oder Verbrauchsgegenstand verwenden
- Rechtsklick: Block/Anker platzieren oder Kristall/Verbrauchsgegenstand verwenden
- E: Dash · Q: Parieren · 1–9/Mausrad: Hotbar
- Mobil/iPad: linker Stick, rechte Blickfläche, Aktionsbuttons und antippbare Hotbar

## QA
Statische Syntax- und Integrationsprüfungen der geänderten Module; echter Safari-/iPad-Browsertest muss nach Deployment erfolgen.
