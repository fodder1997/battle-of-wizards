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

export type ServerMsg = LobbyStateMsg | ErrorMsg | GameStartingMsg;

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

export type ClientMsg =
  | JoinMsg
  | ClaimSeatMsg
  | SetNumWizardsMsg
  | SetSeatModeMsg
  | StartGameMsg;
