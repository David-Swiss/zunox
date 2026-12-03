# CRYSTAL DUEL – Phase 5: CPvP Physics

## CPvP systems
- End crystals require an unobstructed anchor placement and can only be detonated when visible and aimed at.
- Explosion damage falls off with distance and is fully blocked by solid cover.
- Blast knockback is integrated into player movement and is not overwritten by the next movement tick.
- Armor reduction uses armor and toughness; absorption is applied after armor.
- Totem pop leaves 1 HP and grants absorption, regeneration and a short protection window.
- Sword and axe have separate attack cooldowns; falling hits can deal critical damage.
- Hits apply knockback and interrupt golden-apple eating.
- Golden apples take 1.6 seconds to eat, slow movement and grant healing, absorption and regeneration.
- Ender pearls are simulated projectiles, check a safe landing spot and apply teleport damage.
- Higher-ranked bots use armor, knockback, one totem and timed golden-apple healing.
- Block placement checks collision and prevents placing blocks inside the player.

## Controls
WASD move · Mouse look · Space jump · Shift sprint
Slot 1 sword · Slot 2 obsidian · Slot 5 end crystal · Slot 6 golden apple · Slot 8 totem (passive) · Slot 9 ender pearl
Left click attack / detonate crystal / use selected consumable
Right click place block or crystal / eat golden apple / throw ender pearl
1–9 hotbar. Touch controls include quick-use buttons for golden apples and pearls.

## QA
All changed JavaScript modules are syntax-checked. Player and bot totem, apple interruption, knockback and pearl behavior receive isolated tests. A real browser/iPad Safari playtest is still required.
