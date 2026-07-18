// Mirrors backend/src/protocol.ts. Kept as a manual copy for now rather than a
// shared workspace package — small enough that duplication is cheaper than the
// tooling, revisit if the two start drifting or the message set grows a lot.

export type SeatMode = "open" | "ai" | "human";

export interface SeatInfo {
  seatId: number;
  mode: SeatMode;
  name: string | null;
  color: string | null;
}

export interface LobbyStateMsg {
  type: "lobbyState";
  hostConnectionId: string;
  yourConnectionId: string;
  numWizards: number;
  seats: SeatInfo[];
  canStart: boolean;
}

export interface ErrorMsg {
  type: "error";
  message: string;
}

export interface GameStartingMsg {
  type: "gameStarting";
  seats: SeatInfo[];
}

export interface BoardPos {
  x: number;
  y: number;
}

export type SpellTarget = BoardPos | { creatureId: string } | { wizardSeat: number } | { corpseId: string };

export interface WizardBuffs {
  armour: boolean;
  shield: boolean;
  sword: boolean;
  knife: boolean;
  bow: boolean;
  wings: boolean;
  shadowForm: boolean;
}

export interface WizardView {
  seatId: number;
  name: string;
  color: string;
  alive: boolean;
  pos: BoardPos;
  movesLeft: number;
  handCount: number;
  hand?: string[]; // present only for the recipient's own wizard
  buffs: WizardBuffs;
}

export interface CreatureView {
  id: string;
  spellId: string;
  ownerSeat: number;
  pos: BoardPos;
  real: boolean; // illusions appear as real (true) to everyone but their owner
  movesLeft: number;
  undead: boolean;
}

export type ObjectKind = "wall" | "magicWood" | "magicCastle" | "darkCitadel" | "magicFire" | "gooeyBlob";

export interface ObjectView {
  id: string;
  kind: ObjectKind;
  ownerSeat: number;
  pos: BoardPos;
}

export interface CorpseView {
  id: string;
  spellId: string;
  pos: BoardPos;
}

export type GamePhase = "selection" | "casting" | "movement" | "gameOver";

export interface GameStateMsg {
  type: "gameState";
  board: { width: number; height: number };
  alignment: { law: number; chaos: number };
  wizards: WizardView[];
  creatures: CreatureView[];
  objects: ObjectView[];
  corpses: CorpseView[];
  round: number;
  turnLimit: number;
  phase: GamePhase;
  activeSeat: number | null;
  winnerSeat: number | null;
  yourSeat: number | null;
}

export interface CastResultMsg {
  type: "castResult";
  results: { seatId: number; spellId: string; success: boolean; target?: SpellTarget }[];
}

export type ServerMsg = LobbyStateMsg | ErrorMsg | GameStartingMsg | GameStateMsg | CastResultMsg;

export interface JoinMsg {
  type: "join";
  name: string;
  color: string;
}

export interface ClaimSeatMsg {
  type: "claimSeat";
  seatId: number;
}

export interface SetNumWizardsMsg {
  type: "setNumWizards";
  numWizards: number;
}

export interface SetSeatModeMsg {
  type: "setSeatMode";
  seatId: number;
  mode: "ai" | "open";
}

export interface StartGameMsg {
  type: "startGame";
}

export interface SelectSpellMsg {
  type: "selectSpell";
  handIndex: number;
  asIllusion: boolean;
  target?: SpellTarget;
}

export interface MoveMsg {
  type: "move";
  entityKind: "wizard" | "creature";
  entityId: string;
  dx: -1 | 0 | 1;
  dy: -1 | 0 | 1;
}

export interface AttackMsg {
  type: "attack";
  entityKind: "wizard" | "creature";
  entityId: string;
  targetId: string;
}

export interface EndTurnMsg {
  type: "endTurn";
}

export type ClientMsg =
  | JoinMsg
  | ClaimSeatMsg
  | SetNumWizardsMsg
  | SetSeatModeMsg
  | StartGameMsg
  | SelectSpellMsg
  | MoveMsg
  | AttackMsg
  | EndTurnMsg;
