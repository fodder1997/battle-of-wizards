// Single opposed-check combat model: the original's per-creature "combat
// probability" charts (see research doc) show a one-shot % chance the
// attacker's creature kills the defender, not an HP-depletion system — so
// combat here is one probabilistic exchange with a winner and a loser,
// not damage accumulation.

const SWING_PER_POINT = 0.08;

export function meleeAttackWins(attackerCombat: number, defenderDefence: number): boolean {
  const chance = clamp(0.5 + (attackerCombat - defenderDefence) * SWING_PER_POINT);
  return Math.random() < chance;
}

// Attack spells (Magic Bolt, Lightning, Vengeance, Justice, Decree, Dark
// Power) check against the target's Magic Resistance rather than its Defence,
// per the manual: "it may die, depending on its Magic Resistance."
export function spellAttackKills(spellPower: number, targetMagicResistance: number): boolean {
  const chance = clamp(0.5 + (spellPower - targetMagicResistance) * SWING_PER_POINT);
  return Math.random() < chance;
}

function clamp(chance: number): number {
  return Math.min(0.95, Math.max(0.05, chance));
}
