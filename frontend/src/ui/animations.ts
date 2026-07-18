// A tiny effect queue + requestAnimationFrame loop, overlaid on top of
// game.ts's static board draw. Deliberately pixel-space and unaware of board
// geometry/state -- callers convert tile coords to pixels before spawning, so
// this module only knows how to animate and fade shapes over time.

export type EffectKind = "castPulse" | "fizzle" | "projectile" | "impact";

export interface PixelPos {
  x: number;
  y: number;
}

export interface Effect {
  kind: EffectKind;
  start: number; // performance.now() at spawn
  duration: number; // ms
  from?: PixelPos; // projectile only
  to?: PixelPos; // projectile only
  at?: PixelPos; // castPulse / fizzle / impact
  color: string;
  onComplete?: () => void;
}

let effects: Effect[] = [];
let rafHandle: number | null = null;

export function spawnEffect(effect: Effect): void {
  effects.push(effect);
}

export function clearEffects(): void {
  effects = [];
  if (rafHandle !== null) {
    cancelAnimationFrame(rafHandle);
    rafHandle = null;
  }
}

export function hasActiveEffects(): boolean {
  return effects.length > 0;
}

// Idempotent: safe to call on every spawn. If a loop is already running
// (e.g. a second effect spawned mid-animation) this is a no-op -- the
// existing loop already redraws `drawStatic` + all active effects each frame.
export function startEffectLoop(ctx: CanvasRenderingContext2D, drawStatic: () => void): void {
  if (rafHandle !== null || effects.length === 0) return;
  const tick = () => {
    const now = performance.now();
    drawStatic();
    const stillActive: Effect[] = [];
    for (const effect of effects) {
      const elapsed = now - effect.start;
      if (elapsed >= effect.duration) {
        effect.onComplete?.();
        continue;
      }
      drawEffect(ctx, effect, elapsed / effect.duration);
      stillActive.push(effect);
    }
    effects = stillActive;
    rafHandle = effects.length > 0 ? requestAnimationFrame(tick) : null;
  };
  rafHandle = requestAnimationFrame(tick);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

// eases out -- fast start, settles in, reads better for short UI effects than linear
function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function drawEffect(ctx: CanvasRenderingContext2D, effect: Effect, progress: number): void {
  ctx.save();
  switch (effect.kind) {
    case "castPulse": {
      if (!effect.at) break;
      const t = easeOutCubic(progress);
      const radius = lerp(4, 22, t);
      ctx.globalAlpha = 1 - t;
      ctx.strokeStyle = effect.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(effect.at.x, effect.at.y, radius, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    case "fizzle": {
      if (!effect.at) break;
      const t = progress;
      const radius = lerp(14, 3, t);
      ctx.globalAlpha = (1 - t) * 0.8;
      ctx.fillStyle = effect.color;
      ctx.beginPath();
      ctx.arc(effect.at.x, effect.at.y, radius, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case "projectile": {
      if (!effect.from || !effect.to) break;
      const t = progress;
      const x = lerp(effect.from.x, effect.to.x, t);
      const y = lerp(effect.from.y, effect.to.y, t);
      ctx.globalAlpha = 0.9;
      ctx.fillStyle = effect.color;
      ctx.beginPath();
      ctx.arc(x, y, 4.5, 0, Math.PI * 2);
      ctx.fill();
      // short trailing streak back toward the origin
      ctx.globalAlpha = 0.35;
      ctx.strokeStyle = effect.color;
      ctx.lineWidth = 3;
      const trailT = Math.max(0, t - 0.15);
      ctx.beginPath();
      ctx.moveTo(lerp(effect.from.x, effect.to.x, trailT), lerp(effect.from.y, effect.to.y, trailT));
      ctx.lineTo(x, y);
      ctx.stroke();
      break;
    }
    case "impact": {
      if (!effect.at) break;
      const t = easeOutCubic(progress);
      const radius = lerp(3, 16, t);
      ctx.globalAlpha = 1 - t;
      ctx.strokeStyle = effect.color;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(effect.at.x, effect.at.y, radius, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
  }
  ctx.restore();
}
