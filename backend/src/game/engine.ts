import { randomUUID } from "node:crypto";
import type {
  BoardPos,
  CreatureState,
  GamePhase,
  GameState,
  ObjectState,
  SpellTarget,
  TargetKind,
  WizardState,
} from "./types.js";
import { freshBuffs } from "./types.js";
import {
  SPELLS,
  dealHand,
  drawRandomSpell,
  isUndead,
  BUFF_EXCLUSIONS,
  BUFF_KEY_BY_SPELL,
  CASTLE_LIFESPAN_ROUNDS,
  MAGIC_WOOD_SPELL_CHANCE,
  HAZARD_SPREAD_CHANCE,
  HAZARD_LIFESPAN_ROUNDS,
  WIZARD_BASE_COMBAT,
  WIZARD_BASE_DEFENCE,
  WIZARD_BASE_MAGIC_RESISTANCE,
  WIZARD_BASE_MOVEMENT,
  CREATURE_MAGIC_RESISTANCE,
} from "./spells.js";
import { BOARD_WIDTH, BOARD_HEIGHT, inBounds, isAdjacent, samePos, spawnPositions } from "./board.js";
import { castChance, applyEnvironmentShift } from "./environment.js";
import { meleeAttackWins, spellAttackKills } from "./combat.js";

const DEFAULT_TURN_LIMIT = 30;

export class EngineError extends Error {}

export interface CastResult {
  seatId: number;
  spellId: string;
  success: boolean;
  target?: SpellTarget;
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

function wizardCombat(w: WizardState): number {
  return WIZARD_BASE_COMBAT + (w.buffs.sword ? 4 : 0) + (w.buffs.knife ? 2 : 0);
}
function wizardDefence(w: WizardState): number {
  return WIZARD_BASE_DEFENCE + (w.buffs.armour ? 4 : 0) + (w.buffs.shield ? 2 : 0) + (w.buffs.shadowForm ? 3 : 0);
}
function wizardMovement(w: WizardState): number {
  if (w.buffs.shadowForm) return 3;
  if (w.buffs.wings) return 6;
  return WIZARD_BASE_MOVEMENT;
}
function wizardHasMagicWeapon(w: WizardState): boolean {
  return w.buffs.sword || w.buffs.knife || w.buffs.bow;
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
      buffs: freshBuffs(),
    }));

    this.state = {
      board: { width: BOARD_WIDTH, height: BOARD_HEIGHT },
      alignment: { law: 0, chaos: 0 },
      wizards,
      creatures: [],
      objects: [],
      corpses: [],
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
    this.validatePrecondition(wizard, spellId);
    this.validateTarget(wizard, spell.targetKind, target);
    this.state.pendingSelections.set(seatId, { handIndex, spellId, asIllusion, target });
    this.maybeResolveCasting();
  }

  private validatePrecondition(wizard: WizardState, spellId: string): void {
    if (spellId === "turmoil") {
      const onWood = this.state.objects.some((o) => o.kind === "magicWood" && samePos(o.pos, wizard.pos));
      if (!onWood) throw new EngineError("Turmoil can only be cast while standing in a Magic Wood.");
    }
  }

  private validateTarget(wizard: WizardState, targetKind: TargetKind, target: SpellTarget | undefined): void {
    if (targetKind === "none") return;
    if (targetKind === "adjacentTile") {
      const pos = target as BoardPos | undefined;
      if (!pos || typeof pos.x !== "number" || typeof pos.y !== "number") {
        throw new EngineError("This spell needs a target tile.");
      }
      if (!isAdjacent(wizard.pos, pos) || !inBounds(pos)) {
        throw new EngineError("Target tile must be adjacent and in bounds.");
      }
      if (this.entityAt(pos, wizard.seatId)) throw new EngineError("Target tile is occupied.");
      return;
    }
    if (targetKind === "corpse") {
      if (!target || !("corpseId" in target)) throw new EngineError("This spell needs a target corpse.");
      if (!this.state.corpses.some((c) => c.id === target.corpseId)) throw new EngineError("No such corpse.");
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
        this.validatePrecondition(wizard, spell.id);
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

  private pickAiTarget(wizard: WizardState, targetKind: TargetKind): SpellTarget | undefined {
    if (targetKind === "none") return undefined;
    if (targetKind === "adjacentTile") {
      const deltas = [
        { x: 0, y: -1 }, { x: 0, y: 1 }, { x: -1, y: 0 }, { x: 1, y: 0 },
      ];
      for (const d of deltas) {
        const pos = { x: wizard.pos.x + d.x, y: wizard.pos.y + d.y };
        if (inBounds(pos) && !this.entityAt(pos, wizard.seatId)) return pos;
      }
      return undefined;
    }
    if (targetKind === "corpse") {
      const corpse = this.state.corpses[0];
      return corpse ? { corpseId: corpse.id } : undefined;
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
      const castAsIllusion = spell.category === "creature" && sel.asIllusion;

      let success: boolean;
      if (spell.id === "disbelieve") {
        success = this.checkDisbelieve(sel.target);
      } else if (spell.id === "subversion") {
        success = this.checkSubversion(sel.target);
      } else if (castAsIllusion) {
        success = true;
      } else {
        success = Math.random() < castChance(spell, this.state.alignment);
      }

      if (success) {
        if (!castAsIllusion && spell.id !== "disbelieve") applyEnvironmentShift(this.state.alignment, spell);
        this.applyEffect(wizard, spell, sel.asIllusion, sel.target);
      }
      results.push({ seatId, spellId: spell.id, success, target: sel.target });
    }

    this.lastCastResults = results;
    this.state.pendingSelections.clear();
    if (!this.checkWinCondition()) this.startMovementPhase();
  }

  private checkDisbelieve(target: SpellTarget | undefined): boolean {
    if (!target || !("creatureId" in target)) return false;
    const creature = this.state.creatures.find((c) => c.id === target.creatureId);
    return creature ? !creature.real : false;
  }

  private checkSubversion(target: SpellTarget | undefined): boolean {
    if (!target || !("creatureId" in target)) return false;
    const creature = this.state.creatures.find((c) => c.id === target.creatureId);
    if (!creature || !creature.real) return false; // can't subvert an illusion, per the manual
    const magicResistance = CREATURE_MAGIC_RESISTANCE[creature.spellId] ?? 2;
    return spellAttackKills(SPELLS.subversion.combatRating ?? 5, magicResistance);
  }

  private applyEffect(
    wizard: WizardState,
    spell: (typeof SPELLS)[string],
    asIllusion: boolean,
    target: SpellTarget | undefined,
  ): void {
    switch (spell.category) {
      case "creature": {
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
        return;
      }
      case "attack": {
        const entity = this.resolveTargetEntity(target);
        if (!entity) return;
        if (!isCreature(entity) && this.isSheltered(entity)) return; // sheltered wizards can't be targeted
        const magicResistance = isCreature(entity)
          ? CREATURE_MAGIC_RESISTANCE[entity.spellId] ?? 2
          : WIZARD_BASE_MAGIC_RESISTANCE;
        if (spellAttackKills(spell.combatRating ?? 0, magicResistance)) {
          this.destroyEntity(entity);
        }
        return;
      }
      case "wizardBuff": {
        const key = BUFF_KEY_BY_SPELL[spell.id];
        if (!key) return;
        wizard.buffs[key] = true;
        const excluded = BUFF_EXCLUSIONS[spell.id];
        if (excluded) {
          const excludedKey = BUFF_KEY_BY_SPELL[excluded];
          if (excludedKey) wizard.buffs[excludedKey] = false;
        }
        return;
      }
      case "object": {
        const pos = target as BoardPos;
        const obj: ObjectState = { id: randomUUID(), kind: spell.objectKind!, ownerSeat: wizard.seatId, pos };
        if (spell.objectKind === "magicCastle" || spell.objectKind === "darkCitadel") {
          obj.expiresRound = this.state.round + CASTLE_LIFESPAN_ROUNDS;
        } else if (spell.objectKind === "magicFire" || spell.objectKind === "gooeyBlob") {
          obj.expiresRound = this.state.round + HAZARD_LIFESPAN_ROUNDS;
        }
        this.state.objects.push(obj);
        return;
      }
      case "misc":
        if (spell.id === "disbelieve") {
          this.removeIllusionCreature(target);
        } else if (spell.id === "subversion") {
          this.transferOwnership(wizard.seatId, target);
        } else if (spell.id === "raise_dead") {
          this.reanimateCorpse(wizard.seatId, target);
        } else if (spell.id === "turmoil") {
          this.scrambleBoard();
        }
        // law_1 / law_2 / chaos_1 / chaos_2: nothing further -- the environment shift already applied above is the whole effect.
        return;
    }
  }

  private removeIllusionCreature(target: SpellTarget | undefined): void {
    if (!target || !("creatureId" in target)) return;
    this.state.creatures = this.state.creatures.filter((c) => c.id !== target.creatureId);
  }

  private transferOwnership(casterSeat: number, target: SpellTarget | undefined): void {
    if (!target || !("creatureId" in target)) return;
    const creature = this.state.creatures.find((c) => c.id === target.creatureId);
    if (creature) creature.ownerSeat = casterSeat;
  }

  private reanimateCorpse(casterSeat: number, target: SpellTarget | undefined): void {
    if (!target || !("corpseId" in target)) return;
    const corpse = this.state.corpses.find((c) => c.id === target.corpseId);
    if (!corpse) return;
    this.state.corpses = this.state.corpses.filter((c) => c.id !== corpse.id);
    const spell = SPELLS[corpse.spellId];
    this.state.creatures.push({
      id: randomUUID(),
      spellId: corpse.spellId,
      ownerSeat: casterSeat,
      pos: corpse.pos,
      real: true,
      movesLeft: spell?.movementAllowance ?? 0,
      forcedUndead: true,
    });
  }

  private scrambleBoard(): void {
    const emptyTiles: BoardPos[] = [];
    for (let x = 0; x < BOARD_WIDTH; x++) {
      for (let y = 0; y < BOARD_HEIGHT; y++) {
        const pos = { x, y };
        if (!this.entityAt(pos)) emptyTiles.push(pos);
      }
    }
    for (let i = emptyTiles.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [emptyTiles[i], emptyTiles[j]] = [emptyTiles[j], emptyTiles[i]];
    }
    // Wizards are deliberately left in place -- randomly teleporting players
    // is a much bigger swing than the "chaos" flavor of this spell warrants
    // for a first pass; creatures and objects still get fully scrambled.
    const movable: { pos: BoardPos }[] = [...this.state.creatures, ...this.state.objects];
    movable.forEach((entity, i) => {
      if (emptyTiles[i]) entity.pos = emptyTiles[i];
    });
  }

  private isSheltered(wizard: WizardState): boolean {
    return this.state.objects.some(
      (o) => (o.kind === "magicCastle" || o.kind === "darkCitadel") && o.ownerSeat === wizard.seatId && samePos(o.pos, wizard.pos),
    );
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
      this.state.corpses.push({ id: randomUUID(), spellId: entity.spellId, pos: entity.pos });
      this.state.creatures = this.state.creatures.filter((c) => c.id !== entity.id);
    } else {
      entity.alive = false;
      this.state.creatures = this.state.creatures.filter((c) => c.ownerSeat !== entity.seatId);
    }
  }

  // ---- movement / combat phase ----

  private startMovementPhase(): void {
    this.state.phase = "movement";
    for (const wizard of this.state.wizards) wizard.movesLeft = wizardMovement(wizard);
    for (const creature of this.state.creatures) {
      // "a covered unit can resume once uncovered" -- re-derived every phase
      // start rather than stored, so a creature automatically frees itself
      // the round after an enemy Gooey Blob tile expires or spreads away.
      const trapped = this.state.objects.some(
        (o) => o.kind === "gooeyBlob" && o.ownerSeat !== creature.ownerSeat && samePos(o.pos, creature.pos),
      );
      creature.movesLeft = trapped ? 0 : SPELLS[creature.spellId].movementAllowance ?? 0;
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
    if (this.entityAt(newPos, seatId)) throw new EngineError("Tile is occupied.");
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
    if (!isCreature(target) && this.isSheltered(target)) {
      throw new EngineError("That wizard is sheltered in a Castle/Citadel and cannot be attacked.");
    }

    const attackerIsMagicUndeadCapable = isCreature(attacker)
      ? isUndead(attacker.spellId)
      : wizardHasMagicWeapon(attacker);
    if (isCreature(target) && isUndead(target.spellId) && !attackerIsMagicUndeadCapable) {
      throw new EngineError("Undead creatures can only be harmed by other undead, magic weapons, or attack spells.");
    }

    const attackerCombat = isCreature(attacker) ? SPELLS[attacker.spellId].combatRating ?? 0 : wizardCombat(attacker);
    const defenderDefence = isCreature(target) ? SPELLS[target.spellId].defenceRating ?? 0 : wizardDefence(target);

    if (!isCreature(attacker)) attacker.buffs.shadowForm = false; // "if the wizard attacks anything, these effects disappear"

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
      if (this.applyHazardContactEffects()) return; // a hazard tile finished the game
      this.expireObjects();
      this.spreadHazards();
      this.grantMagicWoodSpells();
      this.state.activeSeat = null;
      this.state.phase = "selection";
      this.autoSubmitAiSelections();
      return;
    }

    this.state.activeSeat = nextSeatId;
    this.autoPlayWhileAi();
  }

  private expireObjects(): void {
    this.state.objects = this.state.objects.filter(
      (o) => o.expiresRound === undefined || o.expiresRound > this.state.round,
    );
  }

  // Magic Fire kills any enemy creature/wizard standing on it; Gooey Blob
  // kills enemy wizards outright but only traps enemy creatures (handled via
  // movesLeft in startMovementPhase, not destroyed here).
  private applyHazardContactEffects(): boolean {
    for (const obj of this.state.objects) {
      if (obj.kind === "magicFire") {
        for (const creature of [...this.state.creatures]) {
          if (creature.ownerSeat !== obj.ownerSeat && samePos(creature.pos, obj.pos)) this.destroyEntity(creature);
        }
        for (const wizard of this.state.wizards) {
          if (wizard.alive && wizard.seatId !== obj.ownerSeat && samePos(wizard.pos, obj.pos)) this.destroyEntity(wizard);
        }
      } else if (obj.kind === "gooeyBlob") {
        for (const wizard of this.state.wizards) {
          if (wizard.alive && wizard.seatId !== obj.ownerSeat && samePos(wizard.pos, obj.pos)) this.destroyEntity(wizard);
        }
      }
    }
    return this.checkWinCondition();
  }

  // "spreads randomly across the map each turn" -- each existing hazard tile
  // independently rolls to spawn a fresh tile of the same kind on one random
  // adjacent EMPTY tile (never directly onto an occupant; units are only ever
  // caught by walking onto an existing tile themselves, checked next tick by
  // applyHazardContactEffects).
  private spreadHazards(): void {
    const existing = this.state.objects.filter((o) => o.kind === "magicFire" || o.kind === "gooeyBlob");
    const spawned: ObjectState[] = [];
    for (const hazard of existing) {
      if (Math.random() >= HAZARD_SPREAD_CHANCE) continue;
      const deltas = [{ x: 0, y: -1 }, { x: 0, y: 1 }, { x: -1, y: 0 }, { x: 1, y: 0 }];
      for (let i = deltas.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [deltas[i], deltas[j]] = [deltas[j], deltas[i]];
      }
      for (const d of deltas) {
        const pos = { x: hazard.pos.x + d.x, y: hazard.pos.y + d.y };
        if (!inBounds(pos)) continue;
        if (this.entityAt(pos) || this.state.objects.some((o) => samePos(o.pos, pos))) continue;
        if (spawned.some((o) => samePos(o.pos, pos))) continue;
        spawned.push({
          id: randomUUID(),
          kind: hazard.kind,
          ownerSeat: hazard.ownerSeat,
          pos,
          expiresRound: this.state.round + HAZARD_LIFESPAN_ROUNDS,
        });
        break;
      }
    }
    this.state.objects.push(...spawned);
  }

  private grantMagicWoodSpells(): void {
    for (const wizard of this.state.wizards) {
      if (!wizard.alive) continue;
      const inWood = this.state.objects.some((o) => o.kind === "magicWood" && samePos(o.pos, wizard.pos));
      if (inWood && Math.random() < MAGIC_WOOD_SPELL_CHANCE) {
        wizard.hand.push(drawRandomSpell());
      }
    }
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

  // forSeatId lets a Castle/Citadel's owner enter their own shelter -- everyone
  // else (and Walls, for anyone) still finds the tile occupied.
  private isBlockingObjectAt(pos: BoardPos, forSeatId?: number): boolean {
    return this.state.objects.some((o) => {
      // Magic Wood and the two hazards are walkable -- a wizard/creature has
      // to be able to step onto Magic Fire/Gooey Blob (by choice or mistake)
      // for the round-boundary contact effect to ever have anything to catch.
      if (o.kind === "magicWood" || o.kind === "magicFire" || o.kind === "gooeyBlob") return false;
      if ((o.kind === "magicCastle" || o.kind === "darkCitadel") && o.ownerSeat === forSeatId) return false;
      return samePos(o.pos, pos);
    });
  }

  private entityAt(pos: BoardPos, forSeatId?: number): boolean {
    if (this.state.wizards.some((w) => w.alive && samePos(w.pos, pos))) return true;
    if (this.state.creatures.some((c) => samePos(c.pos, pos))) return true;
    return this.isBlockingObjectAt(pos, forSeatId);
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
        buffs: w.buffs,
      })),
      creatures: this.state.creatures.map((c) => ({
        id: c.id,
        spellId: c.spellId,
        ownerSeat: c.ownerSeat,
        pos: c.pos,
        real: c.ownerSeat === seatId ? c.real : true,
        movesLeft: c.movesLeft,
        undead: c.forcedUndead === true || isUndead(c.spellId),
      })),
      objects: this.state.objects.map((o) => ({ id: o.id, kind: o.kind, ownerSeat: o.ownerSeat, pos: o.pos })),
      corpses: this.state.corpses.map((c) => ({ id: c.id, spellId: c.spellId, pos: c.pos })),
      round: this.state.round,
      turnLimit: this.state.turnLimit,
      phase: this.state.phase as GamePhase,
      activeSeat: this.state.activeSeat,
      winnerSeat: this.state.winnerSeat,
      yourSeat: seatId,
    };
  }
}
