import type { CastResultMsg, GameStateMsg, SpellTarget } from "../protocol.js";
import { SPELL_INFO } from "../spellInfo.js";
import { CREATURE_ARCHETYPE, drawWizardIcon } from "./sprites.js";
import { clearEffects, spawnEffect, startEffectLoop } from "./animations.js";
import { isMuted, playCastFailure, playCastSuccess, playImpact, playProjectile, setMuted } from "../audio/sfx.js";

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

const CELL_SIZE = 32;

// Dark-mode diverging pair (blue/red) + chart chrome, from the dataviz skill's
// reference palette -- validated for CVD/contrast via validate_palette.js.
const COLOR = {
  surface: "#1a1a19",
  tile: "#232322",
  tileAlt: "#1f1f1e",
  grid: "#2c2c2a",
  ink: "#ffffff",
  muted: "#c3c2b7",
  law: "#3987e5",
  chaos: "#e66767",
  midpoint: "#383835",
  wall: "#898781",
  wood: "#1baf7a",
  selected: "#eda100",
  fire: "#e2984a",
  blob: "#9b6bd0",
  success: "#3ecf6b",
  miss: "#8a8a85",
};

const OBJECT_GLYPH: Record<string, string> = {
  wall: "▦",
  magicWood: "♣",
  magicCastle: "▲",
  darkCitadel: "▲",
  magicFire: "✱",
  gooeyBlob: "◉",
};

const OBJECT_TINT: Record<string, string> = {
  wall: COLOR.wall,
  magicWood: COLOR.wood,
  magicCastle: COLOR.law,
  darkCitadel: COLOR.chaos,
  magicFire: COLOR.fire,
  gooeyBlob: COLOR.blob,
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

// The board canvas is deliberately kept alive across renderGame() calls
// (rather than recreated each time, like the rest of this file's DOM) so an
// in-flight cast animation isn't torn down the instant the next gameState
// message arrives -- castResult and the gameState that resolves it arrive
// back-to-back with no gap, so a fresh-canvas-per-render approach would cut
// every animation short before it finished.
let boardCanvas: HTMLCanvasElement | null = null;
let boardCtx: CanvasRenderingContext2D | null = null;
let latestState: GameStateMsg | null = null;
let latestActions: GameActions | null = null;

export function resetGameUiState(): void {
  pendingSpell = null;
  selectedEntity = null;
  boardCanvas = null;
  boardCtx = null;
  latestState = null;
  latestActions = null;
  clearEffects();
}

export function renderGame(container: HTMLElement, state: GameStateMsg, actions: GameActions): void {
  container.innerHTML = "";
  const you = state.wizards.find((w) => w.seatId === state.yourSeat);

  container.appendChild(renderPhaseBanner(state));
  container.appendChild(renderMuteToggle());
  container.appendChild(renderAlignmentMeter(state));

  if (state.phase === "gameOver") {
    const p = document.createElement("p");
    p.className = "game-over";
    p.innerHTML =
      state.winnerSeat === null
        ? "<strong>Draw</strong> &mdash; turn limit reached."
        : `<strong>${state.wizards.find((w) => w.seatId === state.winnerSeat)?.name ?? "Someone"} wins!</strong>`;
    container.appendChild(p);
    return;
  }

  container.appendChild(renderBoard(state, actions));
  container.appendChild(renderLegend());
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

function renderPhaseBanner(state: GameStateMsg): HTMLElement {
  const banner = document.createElement("div");
  banner.className = "phase-banner";
  const activeName = state.wizards.find((w) => w.seatId === state.activeSeat)?.name;
  banner.innerHTML = `
    <span>Round ${state.round} / ${state.turnLimit}</span>
    <span class="phase-pill">${state.phase}</span>
    ${state.phase === "movement" ? `<span>${activeName ?? "?"}&rsquo;s turn</span>` : ""}
  `;
  return banner;
}

// A diverging bar (blue=Law / red=Chaos, neutral gray midpoint) rather than
// plain numbers -- the two counters are independent per the manual's errata
// (see DESIGN.md), but visualizing them as opposite ends of one scale reads
// faster than two separate stats.
function renderAlignmentMeter(state: GameStateMsg): HTMLElement {
  const wrap = document.createElement("div");
  wrap.className = "alignment-meter";

  const SOFT_CAP = 10; // counters are unbounded; this just sets how "full" the bar reads
  const lawFrac = Math.min(state.alignment.law, SOFT_CAP) / SOFT_CAP;
  const chaosFrac = Math.min(state.alignment.chaos, SOFT_CAP) / SOFT_CAP;

  const lawLabel = document.createElement("span");
  lawLabel.className = "alignment-label";
  lawLabel.style.color = COLOR.law;
  lawLabel.textContent = `Law ${state.alignment.law}`;

  const track = document.createElement("div");
  track.className = "alignment-track";
  track.style.background = COLOR.midpoint;

  const lawHalf = document.createElement("div");
  lawHalf.className = "alignment-half alignment-half-law";
  const lawFill = document.createElement("div");
  lawFill.className = "alignment-fill";
  lawFill.style.background = COLOR.law;
  lawFill.style.width = `${lawFrac * 100}%`;
  lawHalf.appendChild(lawFill);

  const chaosHalf = document.createElement("div");
  chaosHalf.className = "alignment-half alignment-half-chaos";
  const chaosFill = document.createElement("div");
  chaosFill.className = "alignment-fill";
  chaosFill.style.background = COLOR.chaos;
  chaosFill.style.width = `${chaosFrac * 100}%`;
  chaosHalf.appendChild(chaosFill);

  track.appendChild(lawHalf);
  track.appendChild(chaosHalf);

  const chaosLabel = document.createElement("span");
  chaosLabel.className = "alignment-label";
  chaosLabel.style.color = COLOR.chaos;
  chaosLabel.textContent = `Chaos ${state.alignment.chaos}`;

  wrap.appendChild(lawLabel);
  wrap.appendChild(track);
  wrap.appendChild(chaosLabel);
  return wrap;
}

function renderMuteToggle(): HTMLElement {
  const btn = document.createElement("button");
  btn.textContent = isMuted() ? "🔇 Sound off" : "🔊 Sound on";
  btn.style.fontSize = "0.8rem";
  btn.addEventListener("click", () => {
    setMuted(!isMuted());
    btn.textContent = isMuted() ? "🔇 Sound off" : "🔊 Sound on";
  });
  return btn;
}

function renderLegend(): HTMLElement {
  const wrap = document.createElement("p");
  wrap.className = "hint";
  wrap.textContent = "▦ Wall   ♣ Magic Wood   ▲ Castle/Citadel   ✱ Magic Fire   ◉ Gooey Blob   † Corpse   faded = undead";
  return wrap;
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
    if (isPending) btn.style.outline = `2px solid ${COLOR.selected}`;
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

function findEntitiesAt(state: GameStateMsg, x: number, y: number) {
  const wizard = state.wizards.find((w) => w.alive && w.pos.x === x && w.pos.y === y);
  const creature = state.creatures.find((c) => c.pos.x === x && c.pos.y === y);
  const object = state.objects.find((o) => o.pos.x === x && o.pos.y === y);
  const corpse = state.corpses.find((c) => c.pos.x === x && c.pos.y === y);
  return { wizard, creature, object, corpse };
}

function renderBoard(state: GameStateMsg, actions: GameActions): HTMLElement {
  latestState = state;
  latestActions = actions;

  const wrap = document.createElement("div");
  wrap.style.margin = "0.5rem 0";
  wrap.style.lineHeight = "0"; // avoid extra inline-canvas whitespace gap

  if (!boardCanvas) {
    boardCanvas = document.createElement("canvas");
    boardCanvas.width = state.board.width * CELL_SIZE;
    boardCanvas.height = state.board.height * CELL_SIZE;
    boardCanvas.style.imageRendering = "pixelated";
    boardCanvas.style.cursor = "pointer";
    boardCanvas.style.border = `1px solid ${COLOR.grid}`;
    boardCtx = boardCanvas.getContext("2d")!;

    boardCanvas.addEventListener("click", (e) => {
      if (!latestState || !latestActions || !boardCanvas || !boardCtx) return;
      const rect = boardCanvas.getBoundingClientRect();
      const scaleX = boardCanvas.width / rect.width;
      const scaleY = boardCanvas.height / rect.height;
      const x = Math.floor(((e.clientX - rect.left) * scaleX) / CELL_SIZE);
      const y = Math.floor(((e.clientY - rect.top) * scaleY) / CELL_SIZE);
      if (x < 0 || y < 0 || x >= latestState.board.width || y >= latestState.board.height) return;
      const { wizard, creature, corpse } = findEntitiesAt(latestState, x, y);
      const you = latestState.wizards.find((w) => w.seatId === latestState!.yourSeat);
      handleCellClick(x, y, wizard, creature, corpse, latestState, you, latestActions);
      drawBoard(boardCtx, latestState); // reflect selection highlight immediately, without waiting for a server round-trip
    });
  }

  wrap.appendChild(boardCanvas);
  drawBoard(boardCtx!, state);
  // resume any in-flight cast animation on top of the freshly drawn static frame
  startEffectLoop(boardCtx!, () => drawBoard(boardCtx!, latestState!));

  return wrap;
}

function boardPx(pos: { x: number; y: number }): { x: number; y: number } {
  return { x: pos.x * CELL_SIZE + CELL_SIZE / 2, y: pos.y * CELL_SIZE + CELL_SIZE / 2 };
}

// Turns a castResult (seatId/spellId/success/target) into a visual + sound
// effect: a projectile+impact for attack-category spells with a resolvable
// target, or a cast pulse/fizzle at the caster's tile for everything else.
// `beforeState` must be the gameState from *before* this cast resolved (the
// server broadcasts castResult ahead of the following gameState), since an
// attack's target creature may no longer exist once the new state arrives.
export function triggerCastResults(results: CastResultMsg["results"], beforeState: GameStateMsg): void {
  if (!boardCtx) return; // no board mounted yet -- nothing to animate onto
  for (const result of results) {
    const caster = beforeState.wizards.find((w) => w.seatId === result.seatId);
    if (!caster) continue;
    const casterPx = boardPx(caster.pos);
    const info = SPELL_INFO[result.spellId];

    let targetPx: { x: number; y: number } | undefined;
    if (info?.category === "attack" && result.target) {
      if ("creatureId" in result.target) {
        const creature = beforeState.creatures.find((c) => c.id === (result.target as { creatureId: string }).creatureId);
        if (creature) targetPx = boardPx(creature.pos);
      } else if ("wizardSeat" in result.target) {
        const wizard = beforeState.wizards.find((w) => w.seatId === (result.target as { wizardSeat: number }).wizardSeat);
        if (wizard) targetPx = boardPx(wizard.pos);
      }
    }

    if (targetPx) {
      playProjectile();
      spawnEffect({
        kind: "projectile",
        start: performance.now(),
        duration: 300,
        from: casterPx,
        to: targetPx,
        color: result.success ? COLOR.success : COLOR.miss,
        onComplete: () => {
          playImpact(result.success);
          spawnEffect({
            kind: "impact",
            start: performance.now(),
            duration: 300,
            at: targetPx,
            color: result.success ? COLOR.success : COLOR.miss,
          });
        },
      });
    } else {
      if (result.success) playCastSuccess();
      else playCastFailure();
      spawnEffect({
        kind: result.success ? "castPulse" : "fizzle",
        start: performance.now(),
        duration: result.success ? 450 : 350,
        at: casterPx,
        color: result.success ? COLOR.selected : COLOR.miss,
      });
    }
  }
  startEffectLoop(boardCtx, () => drawBoard(boardCtx!, latestState ?? beforeState));
}

function drawBoard(ctx: CanvasRenderingContext2D, state: GameStateMsg): void {
  const { width, height } = state.board;
  ctx.clearRect(0, 0, width * CELL_SIZE, height * CELL_SIZE);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      ctx.fillStyle = (x + y) % 2 === 0 ? COLOR.tile : COLOR.tileAlt;
      ctx.fillRect(x * CELL_SIZE, y * CELL_SIZE, CELL_SIZE, CELL_SIZE);
    }
  }
  ctx.strokeStyle = COLOR.grid;
  ctx.lineWidth = 1;
  for (let x = 0; x <= width; x++) {
    ctx.beginPath();
    ctx.moveTo(x * CELL_SIZE + 0.5, 0);
    ctx.lineTo(x * CELL_SIZE + 0.5, height * CELL_SIZE);
    ctx.stroke();
  }
  for (let y = 0; y <= height; y++) {
    ctx.beginPath();
    ctx.moveTo(0, y * CELL_SIZE + 0.5);
    ctx.lineTo(width * CELL_SIZE, y * CELL_SIZE + 0.5);
    ctx.stroke();
  }

  const cx = (x: number) => x * CELL_SIZE + CELL_SIZE / 2;
  const cy = (y: number) => y * CELL_SIZE + CELL_SIZE / 2;

  ctx.font = "14px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  for (const corpse of state.corpses) {
    ctx.fillStyle = COLOR.muted;
    ctx.fillText("†", cx(corpse.pos.x), cy(corpse.pos.y));
  }

  for (const obj of state.objects) {
    const tint = OBJECT_TINT[obj.kind] ?? COLOR.wall;
    ctx.fillStyle = tint + "33"; // translucent tint fill
    ctx.fillRect(obj.pos.x * CELL_SIZE + 2, obj.pos.y * CELL_SIZE + 2, CELL_SIZE - 4, CELL_SIZE - 4);
    ctx.strokeStyle = tint;
    ctx.strokeRect(obj.pos.x * CELL_SIZE + 2, obj.pos.y * CELL_SIZE + 2, CELL_SIZE - 4, CELL_SIZE - 4);
    ctx.fillStyle = tint;
    ctx.fillText(OBJECT_GLYPH[obj.kind] ?? "?", cx(obj.pos.x), cy(obj.pos.y));
  }

  for (const creature of state.creatures) {
    const owner = state.wizards.find((w) => w.seatId === creature.ownerSeat);
    const color = owner?.color ?? COLOR.wall;
    const isMine = creature.ownerSeat === state.yourSeat;
    const px = creature.pos.x * CELL_SIZE + CELL_SIZE / 2;
    const py = creature.pos.y * CELL_SIZE + CELL_SIZE / 2;
    const r = CELL_SIZE * 0.36;
    const archetype = CREATURE_ARCHETYPE[creature.spellId];

    ctx.save();
    if (isMine && !creature.real) ctx.setLineDash([3, 2]); // your own illusions look "sketchy" to you only
    if (archetype) {
      archetype.fn(ctx, px, py, r * (archetype.scale ?? 1), color, creature.undead);
    } else {
      // fallback for any creature id not yet in the archetype table
      ctx.fillStyle = color;
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = "#00000066";
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    ctx.restore();

    ctx.fillStyle = "#0b0b0b";
    ctx.fillText((SPELL_INFO[creature.spellId]?.name ?? creature.spellId)[0]?.toUpperCase() ?? "?", px, py);
  }

  for (const wizard of state.wizards) {
    if (!wizard.alive) continue;
    const px = cx(wizard.pos.x);
    const py = cy(wizard.pos.y);
    const r = CELL_SIZE * 0.42;
    drawWizardIcon(ctx, px, py, r, wizard.color, wizard.seatId === state.yourSeat);
    ctx.fillStyle = "#0b0b0b";
    ctx.font = "bold 14px system-ui, sans-serif";
    ctx.fillText(wizard.name[0]?.toUpperCase() ?? "W", px, py);
    ctx.font = "14px system-ui, sans-serif";
  }

  if (selectedEntity) {
    ctx.strokeStyle = COLOR.selected;
    ctx.lineWidth = 3;
    ctx.strokeRect(selectedEntity.pos.x * CELL_SIZE + 1.5, selectedEntity.pos.y * CELL_SIZE + 1.5, CELL_SIZE - 3, CELL_SIZE - 3);
  }
  if (state.activeSeat !== null) {
    const active = state.wizards.find((w) => w.seatId === state.activeSeat);
    if (active && state.phase === "movement") {
      ctx.strokeStyle = COLOR.ink + "55";
      ctx.lineWidth = 2;
      ctx.strokeRect(active.pos.x * CELL_SIZE + 1, active.pos.y * CELL_SIZE + 1, CELL_SIZE - 2, CELL_SIZE - 2);
    }
  }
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
