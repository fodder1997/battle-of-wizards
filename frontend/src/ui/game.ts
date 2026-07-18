import type { GameStateMsg, SpellTarget } from "../protocol.js";
import { SPELL_INFO } from "../spellInfo.js";

export interface GameActions {
  onSelectSpell(handIndex: number, asIllusion: boolean, target?: SpellTarget): void;
  onMove(entityKind: "wizard" | "creature", entityId: string, dx: -1 | 0 | 1, dy: -1 | 0 | 1): void;
  onAttack(entityKind: "wizard" | "creature", entityId: string, targetId: string): void;
  onEndTurn(): void;
}

interface SelectedEntity {
  kind: "wizard" | "creature";
  id: string;
  pos: { x: number; y: number };
}

const OBJECT_LABEL: Record<string, string> = {
  wall: "▦",
  magicWood: "♣",
  magicCastle: "▲",
  darkCitadel: "▲",
};

const BUFF_LABEL: Record<string, string> = {
  armour: "Armour",
  shield: "Shield",
  sword: "Sword",
  knife: "Knife",
  bow: "Bow",
  wings: "Wings",
  shadowForm: "Shadow Form",
};

// Persists across re-renders within one game (a fresh gameState triggers a
// full re-render, but the user's in-progress click sequence shouldn't reset).
let pendingSpell: { handIndex: number; asIllusion: boolean } | null = null;
let selectedEntity: SelectedEntity | null = null;

export function resetGameUiState(): void {
  pendingSpell = null;
  selectedEntity = null;
}

export function renderGame(container: HTMLElement, state: GameStateMsg, actions: GameActions): void {
  container.innerHTML = "";
  const you = state.wizards.find((w) => w.seatId === state.yourSeat);

  container.appendChild(renderHud(state));

  if (state.phase === "gameOver") {
    const p = document.createElement("p");
    p.innerHTML =
      state.winnerSeat === null
        ? "<strong>Draw</strong> &mdash; turn limit reached."
        : `<strong>${state.wizards.find((w) => w.seatId === state.winnerSeat)?.name ?? "Someone"} wins!</strong>`;
    container.appendChild(p);
    return;
  }

  container.appendChild(renderBoard(state, actions));
  container.appendChild(renderBuffsSummary(state));

  if (state.phase === "selection" && you?.alive) {
    container.appendChild(renderHand(you, state, actions));
  }

  if (state.phase === "movement" && state.activeSeat === state.yourSeat) {
    const endBtn = document.createElement("button");
    endBtn.textContent = "End Turn";
    endBtn.addEventListener("click", () => {
      selectedEntity = null;
      actions.onEndTurn();
    });
    container.appendChild(endBtn);
  }
}

function renderHud(state: GameStateMsg): HTMLElement {
  const hud = document.createElement("div");
  const activeName = state.wizards.find((w) => w.seatId === state.activeSeat)?.name;
  hud.innerHTML = `
    <p>Round ${state.round} / ${state.turnLimit} &mdash; Phase: <strong>${state.phase}</strong>
    ${state.phase === "movement" ? ` &mdash; ${activeName ?? "?"}'s turn` : ""}</p>
    <p>Alignment &mdash; Law: ${state.alignment.law} | Chaos: ${state.alignment.chaos}</p>
  `;
  return hud;
}

function renderBuffsSummary(state: GameStateMsg): HTMLElement {
  const wrap = document.createElement("div");
  for (const w of state.wizards) {
    const active = (Object.entries(w.buffs) as [string, boolean][]).filter(([, on]) => on).map(([k]) => BUFF_LABEL[k]);
    if (active.length === 0) continue;
    const p = document.createElement("p");
    p.className = "hint";
    p.textContent = `${w.name}: ${active.join(", ")}`;
    wrap.appendChild(p);
  }
  return wrap;
}

function renderHand(you: NonNullable<GameStateMsg["wizards"][number]>, state: GameStateMsg, actions: GameActions): HTMLElement {
  const wrap = document.createElement("div");
  const title = document.createElement("h3");
  title.textContent = "Your spells";
  wrap.appendChild(title);

  (you.hand ?? []).forEach((spellId, handIndex) => {
    const info = SPELL_INFO[spellId];
    const row = document.createElement("div");
    row.className = "spell-row";

    const btn = document.createElement("button");
    btn.textContent = info?.name ?? spellId;
    const isPending = pendingSpell?.handIndex === handIndex;
    if (isPending) btn.style.outline = "2px solid yellow";
    btn.addEventListener("click", () => {
      if (isPending) {
        pendingSpell = null;
        rerenderHint();
        return;
      }
      if (info?.targetKind === "none") {
        actions.onSelectSpell(handIndex, illusionCheckbox.checked, undefined);
        pendingSpell = null;
      } else {
        pendingSpell = { handIndex, asIllusion: illusionCheckbox.checked };
      }
      rerenderHint();
    });
    row.appendChild(btn);

    const illusionLabel = document.createElement("label");
    const illusionCheckbox = document.createElement("input");
    illusionCheckbox.type = "checkbox";
    illusionCheckbox.disabled = info?.category !== "creature"; // only creature spells can be cast as illusions
    illusionLabel.appendChild(illusionCheckbox);
    illusionLabel.append(" illusion");
    row.appendChild(illusionLabel);

    wrap.appendChild(row);
  });

  const hint = document.createElement("p");
  hint.className = "hint";
  hint.id = "spell-hint";
  wrap.appendChild(hint);
  rerenderHint();

  function rerenderHint(): void {
    if (!pendingSpell) {
      hint.textContent = "Pick a spell to target or cast it.";
      return;
    }
    const spellId = you.hand![pendingSpell.handIndex];
    const info = SPELL_INFO[spellId];
    if (info?.targetKind === "adjacentTile") {
      hint.textContent = `Click an empty tile next to your wizard to place ${info.name}.`;
    } else if (info?.targetKind === "corpse") {
      hint.textContent = `Click a corpse on the board to target with ${info.name}.`;
    } else {
      hint.textContent = `Click a creature or wizard to target with ${info?.name ?? spellId}.`;
    }
  }

  return wrap;
}

function renderBoard(state: GameStateMsg, actions: GameActions): HTMLElement {
  const grid = document.createElement("div");
  grid.style.display = "grid";
  grid.style.gridTemplateColumns = `repeat(${state.board.width}, 28px)`;
  grid.style.gridTemplateRows = `repeat(${state.board.height}, 28px)`;
  grid.style.gap = "1px";
  grid.style.margin = "0.5rem 0";

  const you = state.wizards.find((w) => w.seatId === state.yourSeat);

  for (let y = 0; y < state.board.height; y++) {
    for (let x = 0; x < state.board.width; x++) {
      const cell = document.createElement("div");
      cell.style.width = "28px";
      cell.style.height = "28px";
      cell.style.background = "#222";
      cell.style.display = "flex";
      cell.style.alignItems = "center";
      cell.style.justifyContent = "center";
      cell.style.fontSize = "12px";
      cell.style.cursor = "pointer";
      cell.style.boxSizing = "border-box";

      const wizard = state.wizards.find((w) => w.alive && w.pos.x === x && w.pos.y === y);
      const creature = state.creatures.find((c) => c.pos.x === x && c.pos.y === y);
      const object = state.objects.find((o) => o.pos.x === x && o.pos.y === y);
      const corpse = state.corpses.find((c) => c.pos.x === x && c.pos.y === y);

      if (object) {
        cell.textContent = OBJECT_LABEL[object.kind] ?? "?";
        cell.style.color = "#888";
      }
      if (!wizard && !creature && corpse) {
        cell.textContent = "†";
        cell.style.color = "#888";
      }
      if (wizard) {
        cell.textContent = wizard.name[0]?.toUpperCase() ?? "W";
        cell.style.background = wizard.color;
        cell.style.color = "#000";
        cell.style.borderRadius = "50%";
      } else if (creature) {
        const owner = state.wizards.find((w) => w.seatId === creature.ownerSeat);
        cell.textContent = (SPELL_INFO[creature.spellId]?.name ?? creature.spellId)[0]?.toUpperCase() ?? "?";
        cell.style.background = owner?.color ?? "#666";
        cell.style.color = "#000";
        cell.style.opacity = "0.75";
      }

      if (selectedEntity && selectedEntity.pos.x === x && selectedEntity.pos.y === y) {
        cell.style.outline = "2px solid yellow";
      }

      cell.addEventListener("click", () => handleCellClick(x, y, wizard, creature, corpse, state, you, actions));
      grid.appendChild(cell);
    }
  }

  return grid;
}

function handleCellClick(
  x: number,
  y: number,
  wizard: GameStateMsg["wizards"][number] | undefined,
  creature: GameStateMsg["creatures"][number] | undefined,
  corpse: GameStateMsg["corpses"][number] | undefined,
  state: GameStateMsg,
  you: GameStateMsg["wizards"][number] | undefined,
  actions: GameActions,
): void {
  if (state.phase === "selection" && pendingSpell && you) {
    const spellId = you.hand?.[pendingSpell.handIndex];
    const info = spellId ? SPELL_INFO[spellId] : undefined;
    if (!info) return;
    let target: SpellTarget | undefined;
    if (info.targetKind === "adjacentTile") {
      target = { x, y };
    } else if (info.targetKind === "corpse") {
      if (!corpse) return;
      target = { corpseId: corpse.id };
    } else if (info.targetKind === "creatureOrWizard") {
      if (creature) target = { creatureId: creature.id };
      else if (wizard) target = { wizardSeat: wizard.seatId };
      else return;
    }
    actions.onSelectSpell(pendingSpell.handIndex, pendingSpell.asIllusion, target);
    pendingSpell = null;
    return;
  }

  if (state.phase === "movement" && state.activeSeat === state.yourSeat) {
    const clickedIsMine =
      (wizard && wizard.seatId === state.yourSeat) || (creature && creature.ownerSeat === state.yourSeat);

    if (clickedIsMine) {
      if (wizard) selectedEntity = { kind: "wizard", id: `wizard:${wizard.seatId}`, pos: { x, y } };
      else if (creature) selectedEntity = { kind: "creature", id: creature.id, pos: { x, y } };
      return;
    }

    if (!selectedEntity) return;
    const dx = Math.sign(x - selectedEntity.pos.x) as -1 | 0 | 1;
    const dy = Math.sign(y - selectedEntity.pos.y) as -1 | 0 | 1;
    const dist = Math.max(Math.abs(x - selectedEntity.pos.x), Math.abs(y - selectedEntity.pos.y));
    if (dist !== 1) return; // only adjacent actions supported by this minimal UI

    if (wizard || creature) {
      const targetId = wizard ? `wizard:${wizard.seatId}` : creature!.id;
      actions.onAttack(selectedEntity.kind, selectedEntity.id, targetId);
    } else {
      actions.onMove(selectedEntity.kind, selectedEntity.id, dx, dy);
      selectedEntity = { ...selectedEntity, pos: { x, y } };
    }
  }
}
