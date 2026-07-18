import type { LobbyStateMsg } from "../protocol.js";

export interface LobbyActions {
  onClaimSeat(seatId: number): void;
  onSetNumWizards(n: number): void;
  onSetSeatMode(seatId: number, mode: "ai" | "open"): void;
  onStartGame(): void;
}

export function renderLobby(container: HTMLElement, state: LobbyStateMsg, actions: LobbyActions): void {
  const isHost = state.yourConnectionId === state.hostConnectionId;
  container.innerHTML = "";

  const heading = document.createElement("h2");
  heading.textContent = "Lobby";
  container.appendChild(heading);

  if (isHost) {
    const label = document.createElement("label");
    label.textContent = "Number of wizards: ";
    const select = document.createElement("select");
    for (let n = 2; n <= 8; n++) {
      const opt = document.createElement("option");
      opt.value = String(n);
      opt.textContent = String(n);
      if (n === state.numWizards) opt.selected = true;
      select.appendChild(opt);
    }
    select.addEventListener("change", () => actions.onSetNumWizards(Number(select.value)));
    label.appendChild(select);
    container.appendChild(label);
  } else {
    const p = document.createElement("p");
    p.textContent = `Number of wizards: ${state.numWizards}`;
    container.appendChild(p);
  }

  const table = document.createElement("table");
  table.className = "seats";
  const thead = document.createElement("thead");
  thead.innerHTML = "<tr><th>Seat</th><th>Status</th><th>Name</th><th>Actions</th></tr>";
  table.appendChild(thead);
  const tbody = document.createElement("tbody");

  for (const seat of state.seats) {
    const tr = document.createElement("tr");

    const seatCell = document.createElement("td");
    seatCell.textContent = String(seat.seatId + 1);
    tr.appendChild(seatCell);

    const statusCell = document.createElement("td");
    statusCell.textContent = seat.mode;
    tr.appendChild(statusCell);

    const nameCell = document.createElement("td");
    if (seat.name) {
      nameCell.textContent = seat.name;
      nameCell.style.color = seat.color ?? "";
    }
    tr.appendChild(nameCell);

    const actionsCell = document.createElement("td");
    if (seat.mode === "open") {
      const claimBtn = document.createElement("button");
      claimBtn.textContent = "Claim";
      claimBtn.addEventListener("click", () => actions.onClaimSeat(seat.seatId));
      actionsCell.appendChild(claimBtn);
    }
    if (isHost && seat.mode !== "human") {
      const aiBtn = document.createElement("button");
      aiBtn.textContent = seat.mode === "ai" ? "Set open" : "Fill with AI";
      aiBtn.addEventListener("click", () =>
        actions.onSetSeatMode(seat.seatId, seat.mode === "ai" ? "open" : "ai"),
      );
      actionsCell.appendChild(aiBtn);
    }
    tr.appendChild(actionsCell);

    tbody.appendChild(tr);
  }
  table.appendChild(tbody);
  container.appendChild(table);

  if (isHost) {
    const startBtn = document.createElement("button");
    startBtn.textContent = "Start Game";
    startBtn.disabled = !state.canStart;
    startBtn.addEventListener("click", () => actions.onStartGame());
    container.appendChild(startBtn);
    if (!state.canStart) {
      const hint = document.createElement("p");
      hint.className = "hint";
      hint.textContent = "Every seat must be human or AI, with at least one human, before starting.";
      container.appendChild(hint);
    }
  } else {
    const p = document.createElement("p");
    p.textContent = "Waiting for the host to start the game...";
    container.appendChild(p);
  }
}
