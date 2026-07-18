# Chaos: The Battle of Wizards — Research Notes

Compiled 2026-07-18, for use as background context when planning a browser-based remake.

## Origins

- Designed and coded single-handedly by **Julian Gollop**.
- Based on a 1982 card game Gollop designed, which was itself inspired by Games Workshop's board game **Warlock**.
- Published by **Games Workshop** in **1985** for the **ZX Spectrum** (Europe only — no US release).
- Gollop's stated motivation: computers could manage rulesets too complex for a physical card/board game, so he turned the card game's board into a tiled video-game map.

## Core gameplay (relevant for a remake's design doc)

- **2–8 wizards** per game, each either human or AI-controlled.
- Goal: be the last wizard standing by eliminating all opponents.
- **Spell system**: spells have three alignments — **Lawful, Neutral, Chaotic**. Each spell has a percentage chance of casting success.
- **Dynamic magic environment**: casting spells of a given alignment shifts the game's overall "magic environment" toward that alignment, which *increases the success rate* of future spells of the same alignment for all players. This creates a feedback loop / meta-strategy layer (e.g. everyone piling onto Chaotic spells makes Chaotic magic more reliable).
- **Turn structure**, per round:
  1. All players secretly select a spell/action.
  2. Casting attempts resolve simultaneously (success determined by alignment/environment odds).
  3. Movement and combat phase follows on the tiled map.
- Simultaneous secret selection + probabilistic resolution is the core tension mechanic — bluffing/reading opponents matters as much as raw stats.

## Reception (1985 original)

- **CRASH magazine**: 8/10 — praised presentation, sound effects, sprites, multiplayer depth.
- **Sinclair User**: 4/5 — "fast-moving and colourful," accessible complexity.
- **White Dwarf**: 7/10 — enjoyed the spell mechanics, criticized a weak instruction booklet.
- **Your Sinclair** (1993 readers' poll): ranked **#5** in all-time top 100 games — notable longevity for a game nearly a decade old at that point.

## Legacy / lineage

- Influenced **Darwinia** and **King's Bounty**.
- Jagex made **Cyber Wars**, a sci-fi online multiplayer clone of Chaos.
- Direct sequel: **Lords of Chaos** (1990).
- Gollop's later, better-known work: **Laser Squad**, **UFO: Enemy Unknown / X-COM**.
- Gollop returned to the concept directly with **Chaos Reborn** (Snapshot Games, October 2015) — described as "part sequel, part re-imagining" of the original. Worth studying as a prior-art modern remake — it already tackled the "how do you modernize this system" problem once.
- The original has spawned numerous homebrew remakes over the years; Gollop has said he regularly gets remake requests.

## Platform history — important nuance for provenance

- **No official Atari ST port ever existed.** Games Workshop / Gollop never released one commercially.
- Two known **fan/PD conversions** for Atari ST exist instead:
  1. **Martin Brownlow's ST conversion (1992)** — ported the original code, new graphics by Adam Turnbull, credited Julian Gollop for game design. Distributed as PD/freeware/shareware. Common surviving release is a "cut-down 1/2 meg version" with reduced audio samples vs. a fuller 1MB version that circulated separately.
  2. **"Chaos – The War of the Wizards"** — a separate recreation written in **STOS BASIC** by Mange Data / a coder credited as "Johan" (graphics by Mange Data, P. Magnus, Peppe, Johan). Also PD/freeware, also built "based on" Gollop's design rather than licensed.
- Neither ST version is mentioned in the game's Wikipedia article — this is folk/preservation-scene knowledge, not mainstream-documented. Good candidate to independently re-verify (screenshots, actual ROMs) before citing as authoritative in a remake's design doc.

## Sources

- [Chaos: The Battle of Wizards – Wikipedia](https://en.wikipedia.org/wiki/Chaos:_The_Battle_of_Wizards)
- [Chaos – Spectrum Computing](https://spectrumcomputing.co.uk/entry/894/ZX-Spectrum/Chaos)
- [Chaos – The Battle of the Wizards – Internet Archive (playable/download)](https://archive.org/details/zx_Chaos_The_Battle_of_the_Wizards_1985_Games_Workshop)
- [Chaos online (browser-playable Spectrum emulator)](https://torinak.com/qaop/play/chaos)
- [Julian Gollop reviving 1985's Chaos: The Battle Wizards – Engadget](https://www.engadget.com/2012-11-02-julian-gollop-reviving-1985s-chaos-the-battle-wizards.html)
- [X-COM's Julian Gollop making Chaos: The Battle of Wizards sequel – PC Gamer](https://www.pcgamer.com/x-coms-julian-gollop-making-chaos-the-battle-of-wizards-sequel/)
- [Killer Feature: Julian Gollop's Chaos, and its game-changing Disbelieve spell – Film Stories](https://filmstories.co.uk/features/killer-feature-julian-gollops-chaos/)
- [Chaos: The Battle Of Wizards (1985) ZX Spectrum Retro Review – RetroHeadz](https://www.retroheadz.com/retro-games/chaos-the-battle-of-wizards-spectrum-review/)
- [Chaos (1985) – MobyGames](https://www.mobygames.com/game/16724/chaos/)
- [Chaos – Atari ST game – Atari Legend](https://www.atarilegend.com/games/chaos)
- [Chaos (Atari ST) – Atari Mania](https://www.atarimania.com/game-atari-st-chaos_32191.html)
- [Chaos – The War of the Wizards (Atari ST) – Atari Mania](https://www.atarimania.com/game-atari-st-chaos-the-war-of-the-wizards_32192.html)
- [Chaos Remakes Wiki – Fandom (catalog of existing remakes, worth checking before starting a new one)](https://chaosremakes.fandom.com/wiki/Chaos_Remakes_Wiki)

## Notes for the next session (browser remake planning)

- Check the **Chaos Remakes Wiki** first — there's a long history of homebrew remakes; worth knowing what's already been done (and whether any are open-source / reusable) before designing from scratch.
- **Chaos Reborn** (2015, official) is the most relevant prior art for "how do you turn this into a modern game" — its design choices (3D, campaign mode, etc.) are worth reviewing as a contrast case, since a browser remake might instead want to stay closer to the original's minimalist tile-based UI.
- Core system to nail in a design doc: the **alignment/environment feedback loop** — it's the mechanic that makes Chaos distinct from a generic "wizard battle" game, not just the tile-based movement/combat.
- ~~Rules/spell list itself isn't fully detailed in this pass~~ — done, see full spell list below, sourced from the actual player manual.

## Full rules & spell list (from the original manual)

Source: instructions transcribed from *The Rebelstar Collection* Players' Manual by Julian Gollop (1991), with additions by Ian Coates — [rk.nvg.ntnu.no/sinclair/instructions/chaos.html](http://rk.nvg.ntnu.no/sinclair/instructions/chaos.html). This is the primary manual text and should be treated as authoritative for mechanics (more so than secondary/wiki summaries).

### Turn structure (confirmed detail)
1. **Spell selection phase** — every player selects a spell.
2. **Casting phase** — all selected spells resolve.
3. **Movement and combat phase** — player 1 moves/attacks first, then each subsequent player in turn.
- Player 1 has a first-mover advantage each round (attacks before anyone else can react). The **last** player is more exposed (can be attacked before moving) but gets one free benefit: illusions they cast can't be *Disbelieve*d until their opponents' next turn — useful for bluffing with illusion dragons.

### Real vs. Illusion casting
- Every creature/summon spell can be cast as **Real** (has a normal % chance of failing per the alignment/environment odds, but immune to Disbelieve) or **Illusion** (100% cast success, but destroyed instantly by an opponent's Disbelieve spell).
- **Disbelieve**: Neutral, 100% cast chance, always available regardless of hand — the universal counter to illusion bluffing. This is the bluff/counter-bluff core of the game.

### Combat rules
- Melee: move your creature into an enemy to attack. Ranged: flying creatures, or creatures carrying weapons (bow/fire), can attack at range once they've finished moving, if target is in line of sight.
- Outcome = attacker's combat rating vs. defender's defence rating + random factor.
- **Undead** creatures can only be harmed by: other undead, magic weapons, or attack spells (ordinary creature attacks don't work on them).

### Alignment/environment system (confirmed mechanic)
- Every spell is marked Chaos (*), Law (^), or Neutral (-).
- Casting Law spells raises the % chance of future Law spells succeeding; casting Chaos spells does the same for Chaos. Neutral spells don't shift the environment either way.
- In-game UI signals current world state via a row of symbols on the main menu (more symbols = further toward that pole) and by spell name brightness (lighter = higher current success chance) — worth carrying over as a UI affordance in the remake.

### Spell list

**Creatures** (summoned, controlled by caster once summoned):

| Creature | Undead | Flying | Rideable | Armed | Alignment |
|---|---|---|---|---|---|
| Bat | | X | | | Chaos |
| Bear | | | | | Law |
| Centaur | | | X | Bow | Law |
| Crocodile | | | | | Neutral |
| Dire Wolf | | | | | Chaos |
| Dragon, Red | | X | | Fire | Chaos |
| Dragon, Gold | | X | | Fire | Law |
| Dragon, Green | | X | | Fire | Chaos |
| Eagle | | X | | | Law |
| Elf | | | | Bow | Law |
| Faun | | | | | Chaos |
| Ghost | X | X | | | Chaos |
| Giant | | | | | Law |
| Giant Rat | | | | | Neutral |
| Goblin | | | | | Chaos |
| Gorilla | | | | | Neutral |
| Gryphon | | X | X | | Law |
| Harpy | | X | | | Chaos |
| Horse | | | X | | Law |
| Hydra | | | | | Chaos |
| King Cobra | | | | | Law |
| Lion | | | | | Law |
| Manticorn | | X | X | Bow | Chaos |
| Ogre | | | | | Chaos |
| Orc | | | | | Chaos |
| Pegasus | | X | X | | Law |
| Skeleton | X | | | | Chaos |
| Spectre | X | | | | Chaos |
| Unicorn | | | X | | Law |
| Vampire | X | X | | | Chaos |
| Wraith | X | | | | Chaos |
| Zombie | X | | | | Chaos |

**Object spells:**
- **Magic Wood** (Law) — auto-places ~8 magic trees near wizard; standing in one for a few turns grants a new spell.
- **Shadow Wood** (Chaos) — manually place ~8 shadow trees near wizard (no two adjacent, needs line of sight); the trees themselves can attack anything adjacent except undead.
- **Magic Fire** (Chaos) — kills enemy units it covers, spreads randomly across the map each turn.
- **Gooey Blob** (Chaos) — covers/attacks enemy units; a covered unit can resume once uncovered, except wizards, who die if covered.
- **Wall** (Neutral) — 4 wall blocks near wizard; blocks ground movement, can be flown over.

**Attack spells** (corrected use-counts per official manual — see corrections section below):
- **Magic Bolt** (Neutral) — single ranged attack on target creature (LOS required).
- **Lightning** (Neutral) — stronger, shorter-ranged than Magic Bolt (LOS required).
- **Vengeance** (Chaos, x1 use) — targets a creature (may kill, based on its Magic Resistance) or a wizard (vanishes their creations).
- **Justice** (Law, x1 use) — same dual-target behavior as Vengeance.
- **Dark Power** (Chaos, x3 uses) — same dual-target behavior.
- **Decree** (Law, x3 uses) — same dual-target behavior.

**Wizard self-buff spells:**
- **Magic Armour** (Law) — +4 defence. Mutually exclusive with Shield.
- **Magic Shield** (Law) — +2 defence. Mutually exclusive with Armour. (Missing from the first research pass — only found via the official manual.)
- **Magic Knife** (Law) — +2 combat, works on undead. Mutually exclusive with Sword.
- **Magic Sword** (Law) — +4 combat, works on undead. Mutually exclusive with Knife.
- **Magic Bow** (Law) — ranged weapon, works on undead.
- **Magic Wings** (Neutral) — transforms wizard into a flying creature, range 6.
- **Magic Castle** (Law) — building to hide in, impregnable but temporary.
- **Dark Citadel** (Chaos) — same as Magic Castle.
- **Shadow Form** (Neutral) — +3 defence, movement becomes 3, moves without becoming engaged; all effects vanish the instant the wizard attacks anything.

**Miscellaneous spells:**
- **Law-1 / Law-2** (Law) — shift the world toward Law; -2 is presumably a stronger shift than -1 (four distinct spells exist, not one "Law" spell as first assumed).
- **Chaos-1 / Chaos-2** (Chaos) — same, toward Chaos.
- **Raise Dead** (Chaos, LOS) — target a dead creature on the board; if successful, reanimates it as an Undead creature under your control.
- **Subversion** (Neutral, LOS) — realigns an enemy creature to your side; cannot target an illusory creature or a mounted wizard's mount; success scales with the target's (low) Magic Resistance.
- **Turmoil** (Chaos) — randomly relocates all objects on screen; only castable from within a Magic Wood.
- **Disbelieve** (Neutral) — destroys illusion creatures; 100% cast chance, unlimited uses, always in every wizard's spell list (see Real vs. Illusion above).

### Deck/hand mechanic — RESOLVED via official manual
- The "50 spell pool, 10-card hand" claim from a secondary source does **not** appear in the official manual and is superseded by this: **"You can have up to 8 wizards in the game... The highest level of wizard power is 8."** Combined with the Wikipedia detail that wizards have **"a magic rating determining the number of initial spells"** — hand size is driven by a per-wizard **power level (1–8)**, chosen at game setup, not a fixed count for everyone. Higher power level = more starting spells.
- **Blurb confirms the pool size**: "Chaos features over **50** fully animated spells and creatures."
- Spells are dealt once at game start (not redealt each round) and are **consumed once selected**, whether or not the cast actually succeeds — confirmed independently by a fan review ("your spellbook is random, finite, and ... spells are gone once chosen"). **Disbelieve is the sole exception**: always available, unlimited uses, 100% success rate, permanently in every wizard's list.

### Official manual corrections (supersede the fan transcription used in the first research pass)

The official "big box" manual (Games Workshop, 1984/85, credited on this scan to **"SLUG"** as programmer — worth reconciling with the "solely coded by Julian Gollop" claim elsewhere; possibly SLUG was Gollop's team/studio credit rather than a contradiction, not yet verified) gives several corrections to the earlier nvg.ntnu.no fan-instructions pass:

1. **No cross-alignment penalty (important, changes the design)**: the manual's own errata states outright — *"as the universe becomes more chaotic, or lawful, then spells of the opposing alignment become less likely to cast successfully, however this is not true for the final game."* So casting Chaos spells only ever makes **Chaos** spells easier; it does **not** make Law spells harder, and vice versa. Neutral is unaffected either way, as already known. **This invalidates the single-scalar `alignmentValue` model in the original design doc draft — Law and Chaos must be tracked as two independent counters, each only feeding its own alignment.**
2. **Casting chance range confirmed with real anchors**: "ranging from **100% for a Giant Rat to 10% for a Golden Dragon**." More powerful spell = lower base chance.
3. **Alignment has magnitude tiers, not just direction**: creature/spell data actually shows tags like `(Chaos 1)`, `(Law 2)` — e.g. Dire Wolf and Goblin are `Chaos 1`, Harpy is `Chaos 1`, Red Dragon is `Chaos 2`, Golden Dragon is `Law 2`, Centaur/Eagle are `Law 1`. Neutral creatures (e.g. Giant Rat) carry no tag. This means each spell nudges the world alignment counter by an amount tied to its own tier (1 or 2), not a flat ±1 — mirrors the dedicated **Law-1/Law-2/Chaos-1/Chaos-2** misc spells, which are four distinct spells (not the two, "Law"/"Chaos", assumed in the first design pass).
4. **Attack-spell use counts, corrected**: manual states plainly — *"Decree and Dark Power give you 3 attacks; Vengeance and Justice, 1."* (The earlier fan-transcription pass had Justice at 3 and Decree at 1 — backwards. Corrected: **Vengeance = 1, Justice = 1, Decree = 3, Dark Power = 3.**)
5. **Vengeance/Justice/Decree/Dark Power all share the same dual-target behavior** — not just Justice: *"If the target is a creature, it may die, depending on its Magic Resistance; if a wizard, then their creations may all vanish."* So any of these four can be aimed at a creature (kill chance) or a wizard (wipes that wizard's summons).
6. **A previously-missing spell — Magic Shield**: "**Magic Armour/Shield**: ... the Armour adding 4; and the Shield 2. You cannot possess both at the same time." (Same mutual-exclusivity pattern as Sword vs Knife.) Also newly precise: **Sword +4 combat, Knife +2 combat** (mutually exclusive), **Armour +4 defence, Shield +2 defence** (mutually exclusive), **Shadow Form: +3 defence, movement becomes 3, moves without becoming engaged, effects vanish the instant the wizard attacks**, **Magic Wings: flight with range 6**.
7. **Full creature stat schema, confirmed** (six numeric stats + optional ranged combat): **Combat, Ranged Combat + Range, Defence, Movement Allowance, Manoeuvre Rating (disengage ability), Magic Resistance** (resists Subversion/Raise Dead/attack-spell targeting). The original research pass only had Combat/Defence — Manoeuvre Rating and Magic Resistance were missing entirely.
8. **Diagonal movement costs 1.5 movement points** (vs 1 for orthogonal) — from the "PLACING SPELLS ON THE BOARD" section, describing spell casting range, but implies the same rule governs movement point accounting generally.
9. **The game has a turn limit and can end in a draw**: *"there is a limit to the number of game turns in which to achieve victory, and the contest could be drawn."* Not just "last wizard standing" — a round cap exists. Exact number of turns isn't given in this manual; needs a default value chosen for the remake (or made configurable).
10. **Magic Wood grants a spell only with "a chance"**, not guaranteed, on top of the multi-turn dwell requirement.

### Real creature stat samples (pulled directly from a fan-made reference chart, `Chaos_CreatureStats.png`, via spectrumcomputing.co.uk — likely reconstructed from the actual game's info screens)

| Creature | Alignment | Combat | Ranged / Range | Defence | Move | Manoeuvre | Magic Resist. |
|---|---|---|---|---|---|---|---|
| Giant Rat | Neutral | 1 | 0/0 | 1 | 3 | 8 | 2 |
| Dire Wolf | Chaos 1 | 3 | 0/0 | 2 | 3 | 7 | 2 |
| Goblin | Chaos 1 | 2 | 0/0 | 4 | 1 | 4 | 4 |
| Harpy | Chaos 1 | 4 | 0/0 | 2 | 5 | 8 | 5 |
| Centaur | Law 1 | 1 | 2/4 | 4 | 4 | ~5 | ~5 |
| Eagle | Law 1 | 3 | 0/0 | 3 | 6 | ~0 | 2 |
| Manticore | Chaos 1 | 3 | 1/3 | ~4 | 5 | 6 | ~8 |
| Red Dragon | Chaos 2 | 7 | 3/5 | ~9 | 3 | 4 | 5 |
| Golden Dragon | Law 2 | 9 | 5/4 | 9 | 3 | 5 | 5 |

Each creature's info screen also shows a full **Combat Probability** (and, where applicable, **Ranged Combat Probability**) matrix — precomputed head-to-head odds against every other creature type. This is a goldmine for calibrating the remake's combat formula. Full chart (all ~32 creatures) is saved locally at the scratchpad path used during this research pass; a dedicated data-entry session should transcribe all of it before implementation, rather than the handful sampled here.

### Board size — still unresolved
No source found so far (official manual, Wikipedia, or fan reviews) states the arena's tile dimensions explicitly, and an attempt to pull an actual gameplay screenshot from the Internet Archive item failed (empty downloads — likely needs the item's real file path from its metadata rather than a guessed URL). A web-search synthesis suggested **15×10**, but that's not been confirmed against a primary source or screenshot — treat as a low-confidence placeholder only. Counting tiles from the qaop.com browser emulator (linked in Sources) would settle this definitively if exact fidelity matters.

### Design-doc implications
- The Real/Illusion + Disbelieve system is a second, orthogonal bluffing layer on top of the alignment feedback loop — both should be first-class systems in the remake, not just "spell success %."
- Undead as a distinct damage-type/resistance category is a small but important combat rule to preserve.
- Turn-order asymmetry (player 1 advantage, last-player illusion grace) is a subtle balancing mechanic worth deciding whether to keep, randomize, or replace in a remake with more than the original's fixed player count feel.
- Law/Chaos must be modeled as two independent counters (see correction #1 above), each with tiered (1/2) shift magnitude per spell (correction #3) — this is a meaningfully different (and more nuanced) system than the single-scalar model first proposed.
