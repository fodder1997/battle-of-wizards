export type SpellCategory = "creature" | "attack" | "misc";
export type Alignment = "law" | "chaos" | "neutral";

export interface SpellDef {
  id: string;
  name: string;
  alignment: Alignment;
  alignmentTier: 0 | 1 | 2; // magnitude of environment shift on a successful REAL cast; 0 for neutral
  category: SpellCategory;
  baseCastChance: number; // 0-1
  targetKind: "adjacentTile" | "creatureOrWizard" | "none";
  combatRating?: number;
  defenceRating?: number;
  movementAllowance?: number;
  undead?: boolean; // only undead creatures, magic weapons, or attack spells can harm undead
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
}

export interface WizardState {
  seatId: number;
  name: string;
  color: string;
  alive: boolean;
  pos: BoardPos;
  movesLeft: number;
  hand: string[];
}

export interface AlignmentState {
  law: number;
  chaos: number;
}

export type GamePhase = "selection" | "casting" | "movement" | "gameOver";

export type SpellTarget = BoardPos | { creatureId: string } | { wizardSeat: number };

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
  round: number;
  turnLimit: number;
  phase: GamePhase;
  activeSeat: number | null;
  pendingSelections: Map<number, PendingSelection>;
  winnerSeat: number | null; // set once phase === "gameOver"; null winner with phase gameOver means a draw
}
