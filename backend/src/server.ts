import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";
import { WebSocketServer, type WebSocket } from "ws";
import { GameSession, SessionError } from "./game/session.js";
import { GameEngine, EngineError } from "./game/engine.js";
import type { ClientMsg, ServerMsg } from "./protocol.js";

const PORT = Number(process.env.PORT ?? 3300);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.resolve(__dirname, "../../frontend/dist");

const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
};

const httpServer = createServer((req, res) => {
  void (async () => {
    const url = req.url === "/" ? "/index.html" : req.url ?? "/index.html";
    const filePath = path.join(PUBLIC_DIR, url);
    if (!filePath.startsWith(PUBLIC_DIR)) {
      res.writeHead(403);
      res.end("Forbidden");
      return;
    }
    try {
      const data = await readFile(filePath);
      const ext = path.extname(filePath);
      res.writeHead(200, { "Content-Type": MIME[ext] ?? "application/octet-stream" });
      res.end(data);
    } catch {
      if (!existsSync(PUBLIC_DIR)) {
        res.writeHead(200, { "Content-Type": "text/plain" });
        res.end(
          "Chaos backend is running, but frontend/dist doesn't exist yet.\nWebSocket lobby is live at /ws.",
        );
        return;
      }
      res.writeHead(404);
      res.end("Not found");
    }
  })();
});

const wss = new WebSocketServer({ server: httpServer, path: "/ws" });
const session = new GameSession();
const sockets = new Map<string, WebSocket>();
let engine: GameEngine | null = null;

function send(ws: WebSocket, msg: ServerMsg): void {
  if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(msg));
}

function broadcastLobbyState(): void {
  for (const [connectionId, ws] of sockets) {
    send(ws, { type: "lobbyState", ...session.snapshot(connectionId) });
  }
}

function broadcastGameState(): void {
  if (!engine) return;
  for (const [connectionId, ws] of sockets) {
    send(ws, { type: "gameState", ...engine.snapshotFor(session.getSeatId(connectionId)) });
  }
}

function broadcastCastResultsIfAny(): void {
  if (!engine) return;
  const results = engine.consumeCastResults();
  if (results.length === 0) return;
  for (const [, ws] of sockets) {
    send(ws, { type: "castResult", results });
  }
}

function sendError(ws: WebSocket, message: string): void {
  send(ws, { type: "error", message });
}

wss.on("connection", (ws) => {
  const connectionId = randomUUID();
  sockets.set(connectionId, ws);

  ws.on("message", (raw) => {
    let msg: ClientMsg;
    try {
      msg = JSON.parse(raw.toString());
    } catch {
      sendError(ws, "Malformed message.");
      return;
    }

    const gameMessageTypes = ["selectSpell", "move", "attack", "endTurn"];

    try {
      switch (msg.type) {
        case "join":
          session.join(connectionId, msg.name, msg.color);
          break;
        case "claimSeat":
          session.claimSeat(connectionId, msg.seatId);
          break;
        case "setNumWizards":
          session.setNumWizards(connectionId, msg.numWizards);
          break;
        case "setSeatMode":
          session.setSeatMode(connectionId, msg.seatId, msg.mode);
          break;
        case "startGame": {
          const seats = session.startGame(connectionId);
          engine = new GameEngine(
            seats.map((s) => ({ seatId: s.seatId, name: s.name ?? "", color: s.color ?? "#888888", isAi: s.mode === "ai" })),
          );
          for (const [, socket] of sockets) {
            send(socket, { type: "gameStarting", seats });
          }
          broadcastCastResultsIfAny();
          broadcastGameState();
          return;
        }
        case "selectSpell":
        case "move":
        case "attack":
        case "endTurn": {
          if (!engine) throw new EngineError("Game hasn't started.");
          const seatId = session.getSeatId(connectionId);
          if (seatId === null) throw new EngineError("You don't have a seat in this game.");
          if (msg.type === "selectSpell") engine.submitSelection(seatId, msg.handIndex, msg.asIllusion, msg.target);
          else if (msg.type === "move") engine.moveEntity(seatId, msg.entityKind, msg.entityId, msg.dx, msg.dy);
          else if (msg.type === "attack") engine.attackEntity(seatId, msg.entityKind, msg.entityId, msg.targetId);
          else engine.endTurn(seatId);
          break;
        }
        default:
          sendError(ws, `Unknown message type: ${(msg as { type: string }).type}`);
          return;
      }
    } catch (err) {
      sendError(ws, err instanceof SessionError || err instanceof EngineError ? err.message : "Internal error.");
      return;
    }

    if (gameMessageTypes.includes(msg.type)) {
      broadcastCastResultsIfAny();
      broadcastGameState();
    } else {
      broadcastLobbyState();
    }
  });

  ws.on("close", () => {
    sockets.delete(connectionId);
    session.disconnect(connectionId);
    broadcastLobbyState();
  });
});

httpServer.listen(PORT, () => {
  console.log(`Chaos backend listening on http://0.0.0.0:${PORT} (WebSocket at /ws)`);
});
