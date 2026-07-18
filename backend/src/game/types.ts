export type SpellCategory = "creature" | "attack" | "misc" | "wizardBuff" | "object";
export type Alignment = "law" | "chaos" | "neutral";
export type TargetKind = "adjacentTile" | "creatureOrWizard" | "corpse" | "none";

export interface SpellDef {
  id: string;
  name: string;
  alignment: Alignment;
  alignmentTier: 0 | 1 | 2; // magnitude of environment shift on a successful REAL cast; 0 for neutral
  category: SpellCategory;
  baseCastChance: number; // 0-1
  targetKind: TargetKind;
  combatRating?: number;
  defenceRating?: number;
  movementAllowance?: number;
  undead?: boolean; // only undead creatures, magic weapons, or attack spells can harm undead
  objectKind?: ObjectKind; // for category "object"
}

export interface BoardPos {
  x: number;
  y: number;
}

export interface CreatureState {
  id: string;
  spellId: string;
  ownerSeat: number;
  pos: BoardPos;
  real: boolean;
  movesLeft: number;
  forcedUndead?: boolean; // Raise Dead reanimates ANY creature type as undead
}

export type ObjectKind = "wall" | "magicWood" | "magicCastle" | "darkCitadel" | "magicFire" | "gooeyBlob";

export interface ObjectState {
  id: string;
  kind: ObjectKind;
  ownerSeat: number;
  pos: BoardPos;
  // magicCastle / darkCitadel ("they don't last forever") and magicFire /
  // gooeyBlob (each spread tile is itself transient) only.
  expiresRound?: number;
}

export interface CorpseState {
  id: string;
  spellId: string;
  pos: BoardPos;
}

export interface WizardBuffs {
  armour: boolean;
  shield: boolean;
  sword: boolean;
  knife: boolean;
  bow: boolean;
  wings: boolean;
  shadowForm: boolean;
}

export function freshBuffs(): WizardBuffs {
  return { armour: false, shield: false, sword: false, knife: false, bow: false, wings: false, shadowForm: false };
}

export interface WizardState {
  seatId: number;
  name: string;
  color: string;
  alive: boolean;
  pos: BoardPos;
  movesLeft: number;
  hand: string[];
  buffs: WizardBuffs;
}

export interface AlignmentState {
  law: number;
  chaos: number;
}

export type GamePhase = "selection" | "casting" | "movement" | "gameOver";

export type SpellTarget = BoardPos | { creatureId: string } | { wizardSeat: number } | { corpseId: string };

export interface PendingSelection {
  handIndex: number;
  spellId: string;
  asIllusion: boolean;
  target?: SpellTarget;
}

export interface GameState {
  board: { width: number; height: number };
  alignment: AlignmentState;
  wizards: WizardState[];
  creatures: CreatureState[];
  objects: ObjectState[];
  corpses: CorpseState[];
  round: number;
  turnLimit: number;
  phase: GamePhase;
  activeSeat: number | null;
  pendingSelections: Map<number, PendingSelection>;
  winnerSeat: number | null; // set once phase === "gameOver"; null winner with phase gameOver means a draw
}
