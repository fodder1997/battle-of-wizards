import type { SeatInfo, SeatMode } from "../protocol.js";

export const MIN_WIZARDS = 2;
export const MAX_WIZARDS = 8;
export const DEFAULT_WIZARDS = 4;

interface Connection {
  connectionId: string;
  name: string;
  color: string;
  seatId: number | null;
}

export class SessionError extends Error {}

export class GameSession {
  private numWizards = DEFAULT_WIZARDS;
  private seats: SeatInfo[] = GameSession.freshSeats(DEFAULT_WIZARDS);
  private connections = new Map<string, Connection>();
  private connectionOrder: string[] = [];
  private hostConnectionId: string | null = null;
  private started = false;

  private static freshSeats(numWizards: number): SeatInfo[] {
    return Array.from({ length: numWizards }, (_, i) => ({
      seatId: i,
      mode: "open" as SeatMode,
      name: null,
      color: null,
    }));
  }

  join(connectionId: string, name: string, color: string): void {
    if (this.started) throw new SessionError("Game has already started.");
    this.connections.set(connectionId, { connectionId, name, color, seatId: null });
    this.connectionOrder.push(connectionId);
    if (this.hostConnectionId === null) {
      this.hostConnectionId = connectionId;
    }
  }

  disconnect(connectionId: string): void {
    const conn = this.connections.get(connectionId);
    if (!conn) return;
    if (conn.seatId !== null && !this.started) {
      const seat = this.seats[conn.seatId];
      if (seat) {
        seat.mode = "open";
        seat.name = null;
        seat.color = null;
      }
    }
    this.connections.delete(connectionId);
    this.connectionOrder = this.connectionOrder.filter((id) => id !== connectionId);
    if (this.hostConnectionId === connectionId) {
      this.hostConnectionId = this.connectionOrder[0] ?? null;
    }
  }

  claimSeat(connectionId: string, seatId: number): void {
    const conn = this.requireConnection(connectionId);
    const seat = this.seats[seatId];
    if (!seat) throw new SessionError(`No such seat: ${seatId}`);
    if (seat.mode === "human" && seat.name !== conn.name) {
      throw new SessionError("Seat already taken.");
    }
    // free any seat this connection previously held
    if (conn.seatId !== null && conn.seatId !== seatId) {
      const prev = this.seats[conn.seatId];
      if (prev) {
        prev.mode = "open";
        prev.name = null;
        prev.color = null;
      }
    }
    seat.mode = "human";
    seat.name = conn.name;
    seat.color = conn.color;
    conn.seatId = seatId;
  }

  setNumWizards(connectionId: string, numWizards: number): void {
    this.requireHost(connectionId);
    if (numWizards < MIN_WIZARDS || numWizards > MAX_WIZARDS) {
      throw new SessionError(`numWizards must be between ${MIN_WIZARDS} and ${MAX_WIZARDS}.`);
    }
    const oldSeats = this.seats;
    const newSeats = GameSession.freshSeats(numWizards);
    for (let i = 0; i < Math.min(oldSeats.length, newSeats.length); i++) {
      newSeats[i] = oldSeats[i];
    }
    // unseat any connections whose seat no longer exists
    for (const conn of this.connections.values()) {
      if (conn.seatId !== null && conn.seatId >= numWizards) {
        conn.seatId = null;
      }
    }
    this.seats = newSeats;
    this.numWizards = numWizards;
  }

  setSeatMode(connectionId: string, seatId: number, mode: "ai" | "open"): void {
    this.requireHost(connectionId);
    const seat = this.seats[seatId];
    if (!seat) throw new SessionError(`No such seat: ${seatId}`);
    if (seat.mode === "human") {
      throw new SessionError("Cannot override a human-claimed seat.");
    }
    seat.mode = mode;
    seat.name = null;
    seat.color = null;
  }

  canStart(): boolean {
    if (this.seats.length < MIN_WIZARDS) return false;
    if (this.seats.some((s) => s.mode === "open")) return false;
    if (!this.seats.some((s) => s.mode === "human")) return false;
    return true;
  }

  startGame(connectionId: string): SeatInfo[] {
    this.requireHost(connectionId);
    if (!this.canStart()) {
      throw new SessionError("Not all seats are filled, or no human players are seated.");
    }
    this.started = true;
    return this.seats.map((s) => ({ ...s }));
  }

  isHost(connectionId: string): boolean {
    return this.hostConnectionId === connectionId;
  }

  getSeatId(connectionId: string): number | null {
    return this.connections.get(connectionId)?.seatId ?? null;
  }

  snapshot(forConnectionId: string) {
    return {
      hostConnectionId: this.hostConnectionId ?? "",
      yourConnectionId: forConnectionId,
      numWizards: this.numWizards,
      seats: this.seats.map((s) => ({ ...s })),
      canStart: this.canStart(),
    };
  }

  allConnectionIds(): string[] {
    return [...this.connectionOrder];
  }

  private requireConnection(connectionId: string): Connection {
    const conn = this.connections.get(connectionId);
    if (!conn) throw new SessionError("Not joined yet.");
    return conn;
  }

  private requireHost(connectionId: string): void {
    if (this.hostConnectionId !== connectionId) {
      throw new SessionError("Only the host can do that.");
    }
  }
}
