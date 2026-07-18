import type { AlignmentState, SpellDef } from "./types.js";

const SHIFT_PER_TIER = 0.03;

// Per the manual's own errata (see research doc): casting Chaos only ever
// makes future Chaos casts easier, never makes Law harder, and vice versa —
// Law and Chaos are independent, one-directional counters.
export function castChance(spell: SpellDef, alignment: AlignmentState): number {
  const counter = spell.alignment === "law" ? alignment.law : spell.alignment === "chaos" ? alignment.chaos : 0;
  const chance = spell.baseCastChance + counter * SHIFT_PER_TIER;
  return Math.min(0.95, Math.max(0.05, chance));
}

// Only real (non-illusion) successful casts shift the environment — illusions
// are tricks, not real magic, so they don't feed the feedback loop. This is an
// assumption pending clearer sourcing; flagged in DESIGN.md.
export function applyEnvironmentShift(alignment: AlignmentState, spell: SpellDef): void {
  if (spell.alignment === "law") alignment.law += spell.alignmentTier;
  else if (spell.alignment === "chaos") alignment.chaos += spell.alignmentTier;
}
