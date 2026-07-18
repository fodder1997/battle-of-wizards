import type { BoardPos } from "./types.js";

// 15x10 is a best-effort estimate from the research doc (unconfirmed against a
// primary source) — see DESIGN.md's board-size decision.
export const BOARD_WIDTH = 15;
export const BOARD_HEIGHT = 10;

export function inBounds(pos: BoardPos): boolean {
  return pos.x >= 0 && pos.x < BOARD_WIDTH && pos.y >= 0 && pos.y < BOARD_HEIGHT;
}

export function isAdjacent(a: BoardPos, b: BoardPos): boolean {
  const dx = Math.abs(a.x - b.x);
  const dy = Math.abs(a.y - b.y);
  return dx <= 1 && dy <= 1 && (dx > 0 || dy > 0);
}

export function samePos(a: BoardPos, b: BoardPos): boolean {
  return a.x === b.x && a.y === b.y;
}

// Spreads spawn points roughly around the board's perimeter for however many
// wizards are in the game.
export function spawnPositions(count: number): BoardPos[] {
  const positions: BoardPos[] = [];
  const cx = Math.floor(BOARD_WIDTH / 2);
  const cy = Math.floor(BOARD_HEIGHT / 2);
  const radiusX = cx - 1;
  const radiusY = cy - 1;
  for (let i = 0; i < count; i++) {
    const angle = (2 * Math.PI * i) / count - Math.PI / 2;
    const x = Math.round(cx + radiusX * Math.cos(angle));
    const y = Math.round(cy + radiusY * Math.sin(angle));
    positions.push({
      x: Math.min(Math.max(x, 0), BOARD_WIDTH - 1),
      y: Math.min(Math.max(y, 0), BOARD_HEIGHT - 1),
    });
  }
  return positions;
}
