import { randomUUID } from "node:crypto";
import type {
  BoardPos,
  CreatureState,
  GamePhase,
  GameState,
  SpellTarget,
  WizardState,
} from "./types.js";
import { SPELLS, dealHand, isUndead, WIZARD_BASE_COMBAT, WIZARD_BASE_DEFENCE, WIZARD_BASE_MAGIC_RESISTANCE, WIZARD_BASE_MOVEMENT, CREATURE_MAGIC_RESISTANCE } from "./spells.js";
import { BOARD_WIDTH, BOARD_HEIGHT, inBounds, isAdjacent, samePos, spawnPositions } from "./board.js";
import { castChance, applyEnvironmentShift } from "./environment.js";
import { meleeAttackWins, spellAttackKills } from "./combat.js";

const DEFAULT_TURN_LIMIT = 30;

export class EngineError extends Error {}

export interface CastResult {
  seatId: number;
  spellId: string;
  success: boolean;
}

interface Seat {
  seatId: number;
  name: string;
  color: string;
  isAi: boolean;
}

type Entity = WizardState | CreatureState;

function isCreature(e: Entity): e is CreatureState {
  return "spellId" in e;
}

export class GameEngine {
  readonly state: GameState;
  private readonly aiSeats: Set<number>;
  private lastCastResults: CastResult[] = [];

  constructor(seats: Seat[]) {
    this.aiSeats = new Set(seats.filter((s) => s.isAi).map((s) => s.seatId));
    const positions = spawnPositions(seats.length);
    const wizards: WizardState[] = seats.map((s, i) => ({
      seatId: s.seatId,
      name: s.isAi ? `${s.name || "AI"} (AI)` : s.name,
      color: s.color,
      alive: true,
      pos: positions[i],
      movesLeft: WIZARD_BASE_MOVEMENT,
      hand: dealHand(),
    }));

    this.state = {
      board: { width: BOARD_WIDTH, height: BOARD_HEIGHT },
      alignment: { law: 0, chaos: 0 },
      wizards,
      creatures: [],
      round: 1,
      turnLimit: DEFAULT_TURN_LIMIT,
      phase: "selection",
      activeSeat: null,
      pendingSelections: new Map(),
      winnerSeat: null,
    };

    this.autoSubmitAiSelections();
  }

  consumeCastResults(): CastResult[] {
    const results = this.lastCastResults;
    this.lastCastResults = [];
    return results;
  }

  // ---- selection phase ----

  submitSelection(
    seatId: number,
    handIndex: number,
    asIllusion: boolean,
    target?: SpellTarget,
  ): void {
    if (this.state.phase !== "selection") throw new EngineError("Not in the selection phase.");
    const wizard = this.requireAliveWizard(seatId);
    if (this.state.pendingSelections.has(seatId)) {
      throw new EngineError("You've already selected a spell this round.");
    }
    const spellId = wizard.hand[handIndex];
    if (!spellId) throw new EngineError("Invalid hand index.");
    const spell = SPELLS[spellId];
    this.validateTarget(wizard, spell.targetKind, target);
    this.state.pendingSelections.set(seatId, { handIndex, spellId, asIllusion, target });
    this.maybeResolveCasting();
  }

  private validateTarget(
    wizard: WizardState,
    targetKind: "adjacentTile" | "creatureOrWizard" | "none",
    target: SpellTarget | undefined,
  ): void {
    if (targetKind === "none") return;
    if (targetKind === "adjacentTile") {
      const pos = target as BoardPos | undefined;
      if (!pos || typeof pos.x !== "number" || typeof pos.y !== "number") {
        throw new EngineError("This spell needs a target tile.");
      }
      if (!isAdjacent(wizard.pos, pos) || !inBounds(pos)) {
        throw new EngineError("Target tile must be adjacent and in bounds.");
      }
      if (this.entityAt(pos)) throw new EngineError("Target tile is occupied.");
      return;
    }
    if (targetKind === "creatureOrWizard") {
      if (!target || (!("creatureId" in target) && !("wizardSeat" in target))) {
        throw new EngineError("This spell needs a target creature or wizard.");
      }
      if ("creatureId" in target && !this.state.creatures.some((c) => c.id === target.creatureId)) {
        throw new EngineError("No such creature.");
      }
      if ("wizardSeat" in target && !this.state.wizards.some((w) => w.seatId === target.wizardSeat)) {
        throw new EngineError("No such wizard.");
      }
    }
  }

  private autoSubmitAiSelections(): void {
    for (const wizard of this.state.wizards) {
      if (!wizard.alive || !this.aiSeats.has(wizard.seatId)) continue;
      if (this.state.pendingSelections.has(wizard.seatId)) continue;
      this.autoSubmitOneAi(wizard);
    }
    this.maybeResolveCasting();
  }

  private autoSubmitOneAi(wizard: WizardState): void {
    for (let handIndex = 0; handIndex < wizard.hand.length; handIndex++) {
      const spell = SPELLS[wizard.hand[handIndex]];
      const target = this.pickAiTarget(wizard, spell.targetKind);
      if (spell.targetKind !== "none" && target === undefined) continue; // no legal target, try next spell
      try {
        this.validateTarget(wizard, spell.targetKind, target);
        this.state.pendingSelections.set(wizard.seatId, {
          handIndex,
          spellId: spell.id,
          asIllusion: false,
          target,
        });
        return;
      } catch {
        continue;
      }
    }
    // no castable spell had a legal target this round -- AI passes by "casting" nothing.
    // Represented as an empty selection with an out-of-range handIndex, resolved as a no-op.
    this.state.pendingSelections.set(wizard.seatId, { handIndex: -1, spellId: "", asIllusion: false });
  }

  private pickAiTarget(
    wizard: WizardState,
    targetKind: "adjacentTile" | "creatureOrWizard" | "none",
  ): SpellTarget | undefined {
    if (targetKind === "none") return undefined;
    if (targetKind === "adjacentTile") {
      const deltas = [
        { x: 0, y: -1 }, { x: 0, y: 1 }, { x: -1, y: 0 }, { x: 1, y: 0 },
      ];
      for (const d of deltas) {
        const pos = { x: wizard.pos.x + d.x, y: wizard.pos.y + d.y };
        if (inBounds(pos) && !this.entityAt(pos)) return pos;
      }
      return undefined;
    }
    const enemyCreature = this.state.creatures.find((c) => c.ownerSeat !== wizard.seatId);
    if (enemyCreature) return { creatureId: enemyCreature.id };
    const enemyWizard = this.state.wizards.find((w) => w.seatId !== wizard.seatId && w.alive);
    if (enemyWizard) return { wizardSeat: enemyWizard.seatId };
    return undefined;
  }

  private maybeResolveCasting(): void {
    const aliveSeats = this.state.wizards.filter((w) => w.alive).map((w) => w.seatId);
    if (aliveSeats.every((seatId) => this.state.pendingSelections.has(seatId))) {
      this.resolveCasting();
    }
  }

  private resolveCasting(): void {
    this.state.phase = "casting";
    const results: CastResult[] = [];

    for (const [seatId, sel] of this.state.pendingSelections) {
      const wizard = this.requireWizard(seatId);
      if (sel.handIndex < 0 || !sel.spellId) continue; // AI pass
      if (sel.spellId !== "disbelieve") wizard.hand.splice(sel.handIndex, 1);
      const spell = SPELLS[sel.spellId];

      let success: boolean;
      if (spell.id === "disbelieve") {
        success = this.resolveDisbelieve(sel.target);
      } else if (sel.asIllusion) {
        success = true;
      } else {
        success = Math.random() < castChance(spell, this.state.alignment);
      }

      if (success) {
        if (!sel.asIllusion && spell.id !== "disbelieve") applyEnvironmentShift(this.state.alignment, spell);
        this.applyEffect(wizard, spell, sel.asIllusion, sel.target);
      }
      results.push({ seatId, spellId: spell.id, success });
    }

    this.lastCastResults = results;
    this.state.pendingSelections.clear();
    if (!this.checkWinCondition()) this.startMovementPhase();
  }

  private resolveDisbelieve(target: SpellTarget | undefined): boolean {
    if (!target || !("creatureId" in target)) return false;
    const creature = this.state.creatures.find((c) => c.id === target.creatureId);
    if (!creature) return false;
    const wasIllusion = !creature.real;
    if (wasIllusion) {
      this.state.creatures = this.state.creatures.filter((c) => c.id !== creature.id);
    }
    return wasIllusion;
  }

  private applyEffect(
    wizard: WizardState,
    spell: (typeof SPELLS)[string],
    asIllusion: boolean,
    target: SpellTarget | undefined,
  ): void {
    if (spell.category === "creature") {
      const pos = target as BoardPos;
      const creature: CreatureState = {
        id: randomUUID(),
        spellId: spell.id,
        ownerSeat: wizard.seatId,
        pos,
        real: !asIllusion,
        movesLeft: spell.movementAllowance ?? 0,
      };
      this.state.creatures.push(creature);
    } else if (spell.category === "attack") {
      const entity = this.resolveTargetEntity(target);
      if (!entity) return;
      const magicResistance = isCreature(entity)
        ? CREATURE_MAGIC_RESISTANCE[entity.spellId] ?? 2
        : WIZARD_BASE_MAGIC_RESISTANCE;
      if (spellAttackKills(spell.combatRating ?? 0, magicResistance)) {
        this.destroyEntity(entity);
      }
    }
  }

  private resolveTargetEntity(target: SpellTarget | undefined): Entity | null {
    if (!target) return null;
    if ("creatureId" in target) {
      return this.state.creatures.find((c) => c.id === target.creatureId) ?? null;
    }
    if ("wizardSeat" in target) {
      return this.state.wizards.find((w) => w.seatId === target.wizardSeat && w.alive) ?? null;
    }
    return null;
  }

  private destroyEntity(entity: Entity): void {
    if (isCreature(entity)) {
      this.state.creatures = this.state.creatures.filter((c) => c.id !== entity.id);
    } else {
      entity.alive = false;
      this.state.creatures = this.state.creatures.filter((c) => c.ownerSeat !== entity.seatId);
    }
  }

  // ---- movement / combat phase ----

  private startMovementPhase(): void {
    this.state.phase = "movement";
    for (const wizard of this.state.wizards) wizard.movesLeft = WIZARD_BASE_MOVEMENT;
    for (const creature of this.state.creatures) {
      creature.movesLeft = SPELLS[creature.spellId].movementAllowance ?? 0;
    }
    const first = this.state.wizards.find((w) => w.alive);
    this.state.activeSeat = first ? first.seatId : null;
    this.autoPlayWhileAi();
  }

  private autoPlayWhileAi(): void {
    while (
      this.state.phase === "movement" &&
      this.state.activeSeat !== null &&
      this.aiSeats.has(this.state.activeSeat)
    ) {
      this.advanceActiveSeat();
    }
  }

  moveEntity(seatId: number, entityKind: "wizard" | "creature", entityId: string, dx: number, dy: number): void {
    this.requireActiveSeat(seatId);
    if (![-1, 0, 1].includes(dx) || ![-1, 0, 1].includes(dy) || (dx === 0 && dy === 0)) {
      throw new EngineError("Invalid move direction.");
    }
    const mover = this.requireOwnedEntity(seatId, entityKind, entityId);
    if (mover.movesLeft <= 0) throw new EngineError("No movement left.");
    const newPos = { x: mover.pos.x + dx, y: mover.pos.y + dy };
    if (!inBounds(newPos)) throw new EngineError("Out of bounds.");
    if (this.entityAt(newPos)) throw new EngineError("Tile is occupied.");
    mover.pos = newPos;
    mover.movesLeft -= 1;
  }

  attackEntity(seatId: number, entityKind: "wizard" | "creature", entityId: string, targetId: string): void {
    this.requireActiveSeat(seatId);
    const attacker = this.requireOwnedEntity(seatId, entityKind, entityId);
    if (attacker.movesLeft <= 0) throw new EngineError("No actions left.");
    const target = this.findEntityById(targetId);
    if (!target) throw new EngineError("No such target.");
    const targetOwner = isCreature(target) ? target.ownerSeat : target.seatId;
    if (targetOwner === seatId) throw new EngineError("Cannot attack your own entity.");
    if (!isAdjacent(attacker.pos, target.pos)) throw new EngineError("Target is not adjacent.");

    if (isCreature(target) && isUndead(target.spellId) && !(isCreature(attacker) && isUndead(attacker.spellId))) {
      throw new EngineError("Undead creatures can only be harmed by other undead, magic weapons, or attack spells.");
    }

    const attackerCombat = isCreature(attacker) ? SPELLS[attacker.spellId].combatRating ?? 0 : WIZARD_BASE_COMBAT;
    const defenderDefence = isCreature(target) ? SPELLS[target.spellId].defenceRating ?? 0 : WIZARD_BASE_DEFENCE;

    attacker.movesLeft -= 1;
    if (meleeAttackWins(attackerCombat, defenderDefence)) {
      this.destroyEntity(target);
      this.checkWinCondition();
    }
  }

  endTurn(seatId: number): void {
    this.requireActiveSeat(seatId);
    this.advanceActiveSeat();
  }

  private advanceActiveSeat(): void {
    const order = this.state.wizards.map((w) => w.seatId);
    const current = this.state.activeSeat!;
    const currentIdx = order.indexOf(current);
    let wrapped = false;
    let nextIdx = currentIdx;
    for (let i = 1; i <= order.length; i++) {
      nextIdx = (currentIdx + i) % order.length;
      if (nextIdx <= currentIdx) wrapped = true;
      const candidate = this.state.wizards.find((w) => w.seatId === order[nextIdx]);
      if (candidate?.alive) break;
    }
    const nextSeatId = order[nextIdx];

    if (wrapped) {
      this.state.round += 1;
      if (this.state.round > this.state.turnLimit) {
        this.state.phase = "gameOver";
        this.state.winnerSeat = null;
        this.state.activeSeat = null;
        return;
      }
      this.state.activeSeat = null;
      this.state.phase = "selection";
      this.autoSubmitAiSelections();
      return;
    }

    this.state.activeSeat = nextSeatId;
    this.autoPlayWhileAi();
  }

  private checkWinCondition(): boolean {
    const alive = this.state.wizards.filter((w) => w.alive);
    if (alive.length <= 1) {
      this.state.phase = "gameOver";
      this.state.winnerSeat = alive[0]?.seatId ?? null;
      this.state.activeSeat = null;
      return true;
    }
    return false;
  }

  // ---- shared helpers ----

  private entityAt(pos: BoardPos): boolean {
    if (this.state.wizards.some((w) => w.alive && samePos(w.pos, pos))) return true;
    return this.state.creatures.some((c) => samePos(c.pos, pos));
  }

  private findEntityById(id: string): Entity | null {
    if (id.startsWith("wizard:")) {
      const seatId = Number(id.slice("wizard:".length));
      return this.state.wizards.find((w) => w.seatId === seatId && w.alive) ?? null;
    }
    return this.state.creatures.find((c) => c.id === id) ?? null;
  }

  private requireOwnedEntity(seatId: number, entityKind: "wizard" | "creature", entityId: string): Entity {
    if (entityKind === "wizard") {
      if (entityId !== `wizard:${seatId}` && entityId !== String(seatId)) {
        throw new EngineError("Cannot control another wizard.");
      }
      return this.requireAliveWizard(seatId);
    }
    const creature = this.state.creatures.find((c) => c.id === entityId && c.ownerSeat === seatId);
    if (!creature) throw new EngineError("No such creature under your control.");
    return creature;
  }

  private requireWizard(seatId: number): WizardState {
    const wizard = this.state.wizards.find((w) => w.seatId === seatId);
    if (!wizard) throw new EngineError("No such wizard.");
    return wizard;
  }

  private requireAliveWizard(seatId: number): WizardState {
    const wizard = this.requireWizard(seatId);
    if (!wizard.alive) throw new EngineError("Your wizard is dead.");
    return wizard;
  }

  private requireActiveSeat(seatId: number): void {
    if (this.state.phase !== "movement") throw new EngineError("Not in the movement phase.");
    if (this.state.activeSeat !== seatId) throw new EngineError("Not your turn.");
  }

  snapshotFor(seatId: number | null) {
    return {
      board: this.state.board,
      alignment: this.state.alignment,
      wizards: this.state.wizards.map((w) => ({
        seatId: w.seatId,
        name: w.name,
        color: w.color,
        alive: w.alive,
        pos: w.pos,
        movesLeft: w.movesLeft,
        handCount: w.hand.length,
        hand: w.seatId === seatId ? w.hand : undefined,
      })),
      creatures: this.state.creatures.map((c) => ({
        id: c.id,
        spellId: c.spellId,
        ownerSeat: c.ownerSeat,
        pos: c.pos,
        real: c.ownerSeat === seatId ? c.real : true,
        movesLeft: c.movesLeft,
      })),
      round: this.state.round,
      turnLimit: this.state.turnLimit,
      phase: this.state.phase as GamePhase,
      activeSeat: this.state.activeSeat,
      winnerSeat: this.state.winnerSeat,
      yourSeat: seatId,
    };
  }
}
