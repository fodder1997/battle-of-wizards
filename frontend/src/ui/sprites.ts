// Procedural vector "sprites" -- small canvas path-drawing functions grouped
// into a handful of silhouette archetypes rather than one bespoke drawing per
// creature. There's no art pipeline in this project (vanilla TS + esbuild,
// zero binary assets), so this is the shape budget: enough to make a Dragon
// read differently from a Goblin at a glance, without maintaining 33
// individual drawings. The per-creature initial-letter label (drawn by the
// caller in game.ts, same as before) still disambiguates exact species within
// an archetype (e.g. Lion vs. Bear, both "quadruped").

export type ArchetypeFn = (
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  color: string,
  undead: boolean,
) => void;

// Undead creatures keep their archetype's silhouette (so a Skeleton still
// reads as "humanoid", a Wraith still reads as its own shape) but get a
// desaturated, more translucent fill instead of full color -- a "drained of
// life" look, replacing the old blanket square-for-all-undead.
function bodyFillColor(color: string, undead: boolean): string {
  if (!undead) return color;
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(color);
  if (!m) return color;
  const mix = (hex: string) => Math.round((parseInt(hex, 16) + 0x7a) / 2)
    .toString(16)
    .padStart(2, "0");
  return `#${mix(m[1])}${mix(m[2])}${mix(m[3])}`;
}

function beginBody(ctx: CanvasRenderingContext2D, color: string, undead: boolean): void {
  ctx.fillStyle = bodyFillColor(color, undead);
  ctx.globalAlpha = undead ? 0.7 : 0.85;
  ctx.strokeStyle = "#00000066";
  ctx.lineWidth = 1.5;
}

function endBody(ctx: CanvasRenderingContext2D): void {
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.stroke();
}

export const drawQuadruped: ArchetypeFn = (ctx, cx, cy, r, color, undead) => {
  beginBody(ctx, color, undead);
  ctx.beginPath();
  ctx.ellipse(cx, cy + r * 0.05, r * 0.85, r * 0.5, 0, 0, Math.PI * 2);
  endBody(ctx);

  beginBody(ctx, color, undead);
  ctx.beginPath();
  ctx.arc(cx + r * 0.75, cy - r * 0.15, r * 0.4, 0, Math.PI * 2);
  endBody(ctx);

  ctx.strokeStyle = "#00000066";
  ctx.lineWidth = 2;
  for (const dx of [-0.5, 0.4]) {
    ctx.beginPath();
    ctx.moveTo(cx + r * dx, cy + r * 0.4);
    ctx.lineTo(cx + r * dx, cy + r * 0.85);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.8, cy - r * 0.1);
  ctx.lineTo(cx - r * 1.1, cy - r * 0.4);
  ctx.stroke();
};

export const drawSerpent: ArchetypeFn = (ctx, cx, cy, r, color, undead) => {
  ctx.strokeStyle = bodyFillColor(color, undead);
  ctx.globalAlpha = undead ? 0.7 : 0.9;
  ctx.lineWidth = r * 0.45;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.9, cy + r * 0.6);
  ctx.bezierCurveTo(cx - r * 0.2, cy - r * 0.7, cx + r * 0.3, cy + r * 0.7, cx + r * 0.9, cy - r * 0.5);
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.lineWidth = 1.5;

  beginBody(ctx, color, undead);
  ctx.beginPath();
  ctx.moveTo(cx + r * 0.9, cy - r * 0.5);
  ctx.lineTo(cx + r * 1.25, cy - r * 0.3);
  ctx.lineTo(cx + r * 0.95, cy - r * 0.1);
  ctx.closePath();
  endBody(ctx);
};

export const drawHydraHeads: ArchetypeFn = (ctx, cx, cy, r, color, undead) => {
  drawSerpent(ctx, cx, cy, r, color, undead);
  beginBody(ctx, color, undead);
  for (const [dx, dy] of [[0.35, -0.55], [0.5, -0.15]] as const) {
    ctx.beginPath();
    ctx.arc(cx + r * dx, cy + r * dy, r * 0.22, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
};

export const drawHumanoid: ArchetypeFn = (ctx, cx, cy, r, color, undead) => {
  beginBody(ctx, color, undead);
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.4, cy + r * 0.75);
  ctx.lineTo(cx - r * 0.55, cy - r * 0.05);
  ctx.lineTo(cx + r * 0.55, cy - r * 0.05);
  ctx.lineTo(cx + r * 0.4, cy + r * 0.75);
  ctx.closePath();
  endBody(ctx);

  beginBody(ctx, color, undead);
  ctx.beginPath();
  ctx.arc(cx, cy - r * 0.45, r * 0.4, 0, Math.PI * 2);
  endBody(ctx);

  ctx.strokeStyle = "#00000066";
  ctx.lineWidth = 2;
  for (const dx of [-0.25, 0.25]) {
    ctx.beginPath();
    ctx.moveTo(cx + r * dx, cy + r * 0.7);
    ctx.lineTo(cx + r * dx, cy + r * 1.05);
    ctx.stroke();
  }
};

export const drawFlyer: ArchetypeFn = (ctx, cx, cy, r, color, undead) => {
  beginBody(ctx, color, undead);
  ctx.beginPath();
  ctx.ellipse(cx, cy, r * 0.5, r * 0.6, 0, 0, Math.PI * 2);
  endBody(ctx);

  beginBody(ctx, color, undead);
  ctx.beginPath();
  ctx.arc(cx, cy - r * 0.65, r * 0.32, 0, Math.PI * 2);
  endBody(ctx);

  for (const side of [-1, 1] as const) {
    beginBody(ctx, color, undead);
    ctx.beginPath();
    ctx.moveTo(cx, cy - r * 0.15);
    ctx.lineTo(cx + side * r * 1.15, cy - r * 0.5);
    ctx.lineTo(cx + side * r * 0.6, cy + r * 0.25);
    ctx.closePath();
    endBody(ctx);
  }
};

export const drawTree: ArchetypeFn = (ctx, cx, cy, r, color, undead) => {
  ctx.fillStyle = "#6b4a2f";
  ctx.globalAlpha = undead ? 0.7 : 0.85;
  ctx.fillRect(cx - r * 0.12, cy + r * 0.1, r * 0.24, r * 0.8);
  ctx.globalAlpha = 1;

  beginBody(ctx, color, undead);
  ctx.beginPath();
  ctx.moveTo(cx, cy - r * 0.95);
  ctx.lineTo(cx + r * 0.85, cy + r * 0.25);
  ctx.lineTo(cx - r * 0.85, cy + r * 0.25);
  ctx.closePath();
  endBody(ctx);
};

export function drawWizardIcon(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string, isYou: boolean): void {
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.strokeStyle = isYou ? "#ffffff" : "#00000066";
  ctx.lineWidth = 2;
  ctx.stroke();

  // small pointed hat so a wizard token reads differently from a plain creature circle
  ctx.fillStyle = "#00000055";
  ctx.beginPath();
  ctx.moveTo(cx, cy - r * 1.55);
  ctx.lineTo(cx + r * 0.5, cy - r * 0.75);
  ctx.lineTo(cx - r * 0.5, cy - r * 0.75);
  ctx.closePath();
  ctx.fill();
}

interface ArchetypeEntry {
  fn: ArchetypeFn;
  scale?: number;
}

const quadruped = (scale?: number): ArchetypeEntry => ({ fn: drawQuadruped, scale });
const humanoid = (scale?: number): ArchetypeEntry => ({ fn: drawHumanoid, scale });
const flyer = (scale?: number): ArchetypeEntry => ({ fn: drawFlyer, scale });

export const CREATURE_ARCHETYPE: Record<string, ArchetypeEntry> = {
  giant_rat: quadruped(0.7),
  dire_wolf: quadruped(),
  crocodile: quadruped(0.9),
  gorilla: quadruped(1.05),
  ogre: quadruped(1.15),
  horse: quadruped(),
  unicorn: quadruped(),
  lion: quadruped(),
  bear: quadruped(1.1),
  giant: quadruped(1.3),
  centaur: quadruped(1.05),

  king_cobra: { fn: drawSerpent },
  hydra: { fn: drawHydraHeads, scale: 1.1 },

  goblin: humanoid(0.85),
  elf: humanoid(0.9),
  orc: humanoid(),
  faun: humanoid(0.9),
  skeleton: humanoid(),
  zombie: humanoid(),
  vampire: humanoid(1.05),
  spectre: humanoid(),
  ghost: humanoid(),
  wraith: humanoid(1.05),

  harpy: flyer(0.95),
  eagle: flyer(0.9),
  manticore: flyer(1.15),
  pegasus: flyer(1.05),
  bat: flyer(0.7),
  gryphon: flyer(1.1),
  red_dragon: flyer(1.3),
  golden_dragon: flyer(1.3),
  green_dragon: flyer(1.25),

  shadow_wood_tree: { fn: drawTree },
};
