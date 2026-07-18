import type { ClientMsg, ServerMsg } from "../protocol.js";

// Hardcoded to the backend's default port. Works both in dev (frontend served
// separately by esbuild on :5173, backend on :3300) and in production (backend
// serves the built frontend AND the WebSocket from the same :3300) since in
// both cases the backend itself is reachable at <hostname>:3300.
const BACKEND_PORT = 3300;

export class LobbyClient {
  private ws: WebSocket;

  constructor(onOpen: () => void, onMessage: (msg: ServerMsg) => void, onClose: () => void) {
    const url = `ws://${location.hostname}:${BACKEND_PORT}/ws`;
    this.ws = new WebSocket(url);
    this.ws.addEventListener("open", onOpen);
    this.ws.addEventListener("message", (event) => {
      onMessage(JSON.parse(event.data as string) as ServerMsg);
    });
    this.ws.addEventListener("close", onClose);
  }

  send(msg: ClientMsg): void {
    this.ws.send(JSON.stringify(msg));
  }

  close(): void {
    this.ws.close();
  }
}
