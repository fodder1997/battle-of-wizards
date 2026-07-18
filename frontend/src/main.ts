import { LobbyClient } from "./net/client.js";
import { renderLobby } from "./ui/lobby.js";
import type { ServerMsg } from "./protocol.js";

const joinScreen = document.getElementById("join-screen") as HTMLDivElement;
const joinForm = document.getElementById("join-form") as HTMLFormElement;
const nameInput = document.getElementById("name-input") as HTMLInputElement;
const colorInput = document.getElementById("color-input") as HTMLInputElement;
const lobbyScreen = document.getElementById("lobby-screen") as HTMLDivElement;
const gameScreen = document.getElementById("game-screen") as HTMLDivElement;
const statusEl = document.getElementById("status") as HTMLDivElement;

let client: LobbyClient | null = null;

function showStatus(message: string): void {
  statusEl.textContent = message;
  statusEl.style.display = message ? "block" : "none";
}

function handleMessage(msg: ServerMsg): void {
  switch (msg.type) {
    case "lobbyState":
      showStatus("");
      renderLobby(lobbyScreen, msg, {
        onClaimSeat: (seatId) => client?.send({ type: "claimSeat", seatId }),
        onSetNumWizards: (numWizards) => client?.send({ type: "setNumWizards", numWizards }),
        onSetSeatMode: (seatId, mode) => client?.send({ type: "setSeatMode", seatId, mode }),
        onStartGame: () => client?.send({ type: "startGame" }),
      });
      break;
    case "error":
      showStatus(`Error: ${msg.message}`);
      break;
    case "gameStarting":
      lobbyScreen.style.display = "none";
      gameScreen.style.display = "block";
      gameScreen.innerHTML = `<h2>Game starting!</h2><p>${msg.seats
        .map((s) => `Seat ${s.seatId + 1}: ${s.name ?? "AI"} (${s.mode})`)
        .join("<br>")}</p><p><em>The actual game board isn't built yet &mdash; next up.</em></p>`;
      break;
  }
}

joinForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const name = nameInput.value.trim();
  const color = colorInput.value;
  if (!name) return;

  showStatus("Connecting...");
  client = new LobbyClient(
    () => {
      client?.send({ type: "join", name, color });
      joinScreen.style.display = "none";
      lobbyScreen.style.display = "block";
    },
    handleMessage,
    () => {
      showStatus("Disconnected from server.");
      lobbyScreen.style.display = "none";
      gameScreen.style.display = "none";
      joinScreen.style.display = "block";
    },
  );
});
