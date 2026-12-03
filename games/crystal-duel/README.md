# CRYSTAL DUEL – Phase 5: CPvP Physics

- Kristall-Explosionen berücksichtigen Distanz und Sichtlinie; feste Blöcke blockieren Explosionsschaden.
- Explosionen erzeugen Rückstoß, der in die Spielerbewegung integriert wird.
- Rüstungsreduktion berücksichtigt Rüstung und Toughness; Absorption wird danach abgezogen.
- Totem-Pop: 1 HP, Absorption und Regeneration.
- Schwert/Axt haben getrennte Cooldowns; fallende Treffer können kritisch sein.
- Treffer verursachen Rückstoß und unterbrechen das Essen.
- Goldäpfel haben 1,6 Sekunden Essensdauer, verlangsamen und gewähren Heilung/Absorption.
- Enderperlen sind physische Projektile mit sicherer Teleportprüfung und Teleport-Schaden.
- Hochstufige Bots können Goldäpfel essen, Totems einsetzen, Rüstung verwenden und Rückstoß erhalten.
- Block-Placement verhindert ungültige Positionen und das Platzieren im eigenen Körper.

## Steuerung
WASD bewegen · Maus umsehen · Leertaste springen · Slot 1 Schwert · Slot 2 Obsidian · Slot 5 Kristall · Slot 6 Goldapfel · Slot 8 Totem (passiv) · Slot 9 Enderperle.
Linksklick angreifen / Kristall zünden / ausgewählten Verbrauchsgegenstand verwenden.
Rechtsklick Block oder Kristall platzieren / Goldapfel essen / Enderperle werfen.
E Dash · Q Parieren · 1–9 Hotbar. Touchsteuerung bleibt verfügbar.

## QA
Statische Syntax- und Verhaltenstests vor Merge; echter Browser-/iPad-Safari-Test nach Deployment.
