# Chaos: Battle of Wizards — Browser Remake, Design Doc

Status: draft, v1 scope. Companion to [chaos-battle-of-wizards-research.md](chaos-battle-of-wizards-research.md), which is the source of truth for the original ruleset/spell list.

## Decisions locked in

| Area | Decision |
|---|---|
| Backend | Node.js + TypeScript |
| Frontend rendering | HTML5 Canvas, hand-rolled (no game framework) |
| Session model | Single game per running server process |
| Joining | Server serves the frontend AND hosts the WebSocket on one port — a player joins by pointing a browser at `http://<host-ip>:<port>` |
| Ruleset scope | Full ruleset from the manual (all 31 creatures, all object/attack/wizard/misc spells, alignment feedback loop, Real/Illusion + Disbelieve, undead rules) |
| AI opponents | Included in v1 — empty seats can be filled with a basic bot |
| Art | Simple original placeholder tiles/icons — not a copy of the 1985 Spectrum sprites (Games Workshop IP) |
| Board size | 15×10 tiles (best-effort estimate, unconfirmed against a primary source — see Open Questions) |
| Disconnect handling | Game pauses until the disconnected human reconnects (no session-token system for v1 — same WebSocket reconnecting is enough, no need to persist identity beyond the live connection) |
| Turn timeouts | None for v1 — server waits indefinitely for human input each phase |
| Turn limit / draw | Configurable at game setup (host picks a round cap, or "no limit") |

## Project structure

Monorepo, two packages, no shared build tooling beyond TypeScript project references so game-state types are literally shared, not duplicated:

```
chaos/
  backend/
    src/
      server.ts            # HTTP (serves frontend/dist) + WebSocket upgrade, entry point
      protocol.ts           # shared wire message types (also imported by frontend)
      game/
        types.ts            # Wizard, Creature, Spell, Board, WorldAlignment
        spells.ts            # full spell data table (from research doc)
        board.ts             # grid, line-of-sight, adjacency helpers
        environment.ts       # Law/Chaos counters -> % modifier
        combat.ts            # attack resolution
        turnEngine.ts         # phase state machine (selection/casting/move-combat)
        session.ts            # lobby state, seat assignment, start-game gate
        ai.ts                 # bot policy for AI-controlled seats
      __tests__/
    package.json
    tsconfig.json
  frontend/
    src/
      main.ts
      net/client.ts           # WebSocket client, reconnect handling
      render/
        board.ts               # canvas grid + camera
        sprites.ts              # placeholder tile/icon rendering
      ui/
        lobby.ts                # seat picker, name/colour, start button
        spellMenu.ts             # select/examine spell screen
        hud.ts                   # world-alignment indicator, turn/phase banner
    index.html
    package.json
    tsconfig.json
  chaos-battle-of-wizards-research.md
  DESIGN.md
```

## Networking model

- Single `ws://<host>:<port>/ws` endpoint. Server is fully authoritative — clients send *intents*, never state.
- Message shapes (draft, in `protocol.ts`):

```ts
// client -> server
type ClientMsg =
  | { type: "join"; name: string; color: string }
  | { type: "claimSeat"; seatId: number; mode: "human" }
  | { type: "setSeatMode"; seatId: number; mode: "ai" | "empty" } // host only, pre-start
  | { type: "startGame" }
  | { type: "selectSpell"; handIndex: number; asIllusion: boolean }
  | { type: "castTarget"; target: { x: number; y: number } | { creatureId: string } }
  | { type: "move"; entityId: string; dir: Direction }
  | { type: "attack"; entityId: string; targetId: string }
  | { type: "endTurn" };

// server -> client(s)
type ServerMsg =
  | { type: "lobbyState"; seats: SeatInfo[] }
  | { type: "gameState"; state: PublicGameState }   // full snapshot, filtered per-recipient for hidden info (opponents' unrevealed hands)
  | { type: "castResult"; wizardId: string; spellId: string; success: boolean }
  | { type: "phaseChange"; phase: Phase; activeSeat?: number }
  | { type: "gameOver"; winnerSeatId: number };
```

- Hidden information matters here (each wizard's hand, and whether a creature is Real or Illusion should be hidden from opponents until Disbelieve is attempted). `gameState` snapshots must be filtered per-recipient server-side — the client never receives data it shouldn't see. This is a correctness-critical detail, not an optimization.
- On disconnect: server marks that seat's connection as dropped and **pauses phase progression** (won't advance selection/casting/movement while a human seat is disconnected) until the same seat reconnects over a new WebSocket — no session token needed since it's a small trusted LAN group; a reconnecting client just re-sends `join` and the server matches it back to its seat (by name, for v1 — good enough given the trust model).

## Core data model

```ts
// Law and Chaos are independent counters — per the manual's own errata, casting
// Chaos spells only ever makes Chaos spells easier; it does NOT make Law harder,
// and vice versa. A single -10..+10 scalar (the first draft of this doc) is wrong.
interface WorldAlignment { law: number; chaos: number } // each 0..N, rises only from same-alignment casts

interface SpellDef {
  id: string;
  name: string;
  alignment: "law" | "chaos" | "neutral";
  alignmentTier: 0 | 1 | 2; // 0 = neutral; magnitude of environment shift on successful cast, per manual's "(Law 2)"/"(Chaos 1)" tags
  category: "creature" | "object" | "attack" | "wizardBuff" | "misc";
  baseCastChance: number; // 0-1, see "Cast-chance formula" below; confirmed real range is 1.0 (Giant Rat) down to 0.1 (Golden Dragon)
  uses?: number;          // Vengeance/Justice = 1, Decree/Dark Power = 3 (confirmed from manual — corrects the initial draft, which had these backwards)
  // creature-only fields:
  combatRating?: number; defenceRating?: number;
  rangedCombat?: number; range?: number;
  manoeuvreRating?: number; magicResistance?: number;
  flying?: boolean; rideable?: boolean; undead?: boolean; armed?: "bow" | "fire" | null;
}

interface Creature {
  id: string; spellId: string; ownerSeat: number;
  pos: { x: number; y: number };
  real: boolean; // false = illusion
  hp: number; hasActedThisTurn: boolean;
}

interface Wizard {
  seat: number; name: string; alive: boolean;
  powerLevel: number; // 1-8, chosen at setup; drives hand size ("magic rating determining the number of initial spells" — see research doc)
  pos: { x: number; y: number };
  hand: string[];       // spellIds dealt once at game start from the ~50-spell pool; consumed on selection whether or not the cast succeeds (Disbelieve excepted)
  buffs: { armour?: boolean; shield?: boolean; sword?: boolean; knife?: boolean; bow?: boolean; wings?: boolean; castleAt?: {x:number;y:number}; shadowForm?: boolean };
}

interface GameState {
  board: { width: number; height: number; tiles: TileType[][] };
  alignment: WorldAlignment;
  wizards: Wizard[];
  creatures: Creature[];
  round: number;
  turnLimit: number; // manual confirms games can end in a draw if no one wins by a turn cap; exact original number unknown, needs a chosen default
  phase: "selection" | "casting" | "movement" | "gameOver";
  activeSeat: number | null; // whose movement/combat turn it is
}
```

## Turn/phase state machine

Matches the manual exactly:

1. **Selection phase** — server broadcasts prompt; every *alive* human wizard picks a spell (+ Real/Illusion, + target if applicable) from their hand; AI seats resolve immediately. Server advances once all alive humans have submitted.
2. **Casting phase** — resolve all submitted spells simultaneously (order doesn't affect success, only environment shift from earlier casts in the *same* round should NOT retroactively affect other casts already submitted this round — apply environment shift *after* all this round's casts resolve, using the pre-round alignment value for every roll). Broadcast `castResult` per cast.
3. **Movement & combat phase** — sequential, seat order 1..N (matches "player 1 moves first" from the manual). Each seat gets an activation window to move/attack all their entities, then explicit `endTurn`. AI seats resolve instantly.
4. Check win condition (≤1 wizard alive) → `gameOver`, else round++ → back to 1.

## AI bot policy (v1, "basic")

Given full ruleset is in scope but bot sophistication wasn't asked to be deep, v1 bot should be simple and not block the rest of the build:

- **Selection**: pick a random castable spell from hand; prefer Real over Illusion unless no target makes sense; if a creature-type spell, cast adjacent to itself; if attack spell, target nearest enemy creature/wizard in range if one is castable, else pick something else.
- **Movement/combat**: for each own entity, if an enemy is in attack range, attack the lowest-HP reachable enemy; otherwise move toward the nearest enemy wizard.
- No lookahead, no bluffing logic (no strategic Illusion use) in v1 — flagged as a natural place to improve later once the human game loop is proven.

## Cast-chance formula (revised — confirmed against the official manual + a fan-made stats chart)

The manual's own errata rules out a cross-alignment penalty: *"as the universe becomes more chaotic, or lawful, then spells of the opposing alignment become less likely to cast successfully, however this is not true for the final game."* So Law and Chaos are independent, one-directional counters — casting Chaos only ever helps future Chaos casts, never hurts Law. Creature/spell data also carries an explicit magnitude tag (`Law 1`, `Chaos 2`, etc.), confirming the shift-per-cast isn't a flat ±1.

```
finalChance = clamp(baseCastChance + alignmentCounter[spell.alignment] * 0.03, 0.05, 0.95)
// alignmentCounter[spell.alignment] is 0 for Neutral spells (always unaffected)
// each successful cast of a tiered spell adds its own alignmentTier (1 or 2) to that alignment's counter
```
- `baseCastChance` per spell: real anchor points are now confirmed — **100% (Giant Rat)** down to **10% (Golden Dragon)**, roughly inverse to Combat rating. A fan-made creature-stats chart (found via spectrumcomputing.co.uk, saved locally during this research pass) gives real Combat/Defence/Movement/Manoeuvre/Magic-Resistance numbers for a sample of ~9 creatures spanning the full power range — a full transcription of all ~32 creatures from that chart (plus the non-creature spells, which aren't covered by it) is the last piece needed before this table can be built for real rather than estimated. Treat as a dedicated pre-implementation data-entry task.

## Rendering plan

- Single `<canvas>`, tile grid drawn from a `tiles: TileType[][]` board plus entity sprites layered on top.
- Placeholder art: flat-colored tiles for terrain (grass/wood/wall/fire/blob), simple geometric/icon glyphs per creature type (e.g. colored circles/letters keyed by creature, distinguishing undead with a visual marker) rather than pixel-art recreations.
- HUD overlays (non-canvas DOM): world-alignment meter, current phase/whose-turn banner, spell hand + Examine panel.

## Open questions

Resolved by further research (see [chaos-battle-of-wizards-research.md](chaos-battle-of-wizards-research.md) for full sourcing):

1. ~~Hand-dealing mechanic~~ — **resolved**: it's not a fixed 10-card hand. Each wizard has a **power level (1–8)**, chosen at setup, which determines how many spells they're dealt from the ~50-spell pool at game start. Hand is dealt once, not redealt per round; spells are consumed on selection whether or not the cast succeeds; Disbelieve is the sole permanent exception.
2. ~~Cross-alignment penalty in cast-chance formula~~ — **resolved**: the manual's own errata rules it out. Law and Chaos are independent counters; see the revised formula above.
3. ~~Exact cast-chance numbers~~ — **partially resolved**: real anchor points confirmed (100% Giant Rat, 10% Golden Dragon), and a fan-made stats chart gives real numbers for ~9 sample creatures across the power range. Full transcription of all ~32 creatures (plus non-creature spells) from that chart is still a pending pre-implementation task.

All open questions from the previous pass are now settled — see the "Decisions locked in" table at the top for board size, disconnect handling, turn timeouts, and turn limit. Remaining known gaps are tracked in the research doc (full ~32-creature stat transcription, non-creature spell cast chances, and the SLUG/Gollop credit discrepancy) — none of these block starting to build.

## Suggested build order

1. Backend skeleton: HTTP + WS server, serves a static frontend shell, lobby join/seat-claim flow only (no game logic yet).
2. Frontend skeleton: connect, show lobby, claim seat, start game button — proves the "join by IP" flow end to end.
3. Turn engine with a *minimal* spell subset (a few creatures + Disbelieve + one attack spell) to prove selection → casting → movement/combat → next round, no AI yet.
4. Combat resolution + undead rule.
5. Full spell table wired in (using the cast-chance formula above).
6. AI bot policy for empty seats.
7. Canvas rendering polish + HUD.

---

Next step: I can scaffold `backend/` and `frontend/` (package.json, tsconfig, entry files, empty stubs per the structure above) so you have a running "hello lobby" you can connect two browser tabs to. Want me to go ahead with that, or do you want to settle the open questions (especially board size and the hand-dealing mechanic) first?
