// Client-side display info mirroring backend/src/game/spells.ts's minimal set.
// Only what the UI needs to label spells and know how to interpret a click
// (target a tile vs. target a creature/wizard) — not full game data.

export interface SpellInfo {
  name: string;
  targetKind: "adjacentTile" | "creatureOrWizard" | "none";
}

export const SPELL_INFO: Record<string, SpellInfo> = {
  giant_rat: { name: "Giant Rat", targetKind: "adjacentTile" },
  goblin: { name: "Goblin", targetKind: "adjacentTile" },
  magic_bolt: { name: "Magic Bolt", targetKind: "creatureOrWizard" },
  disbelieve: { name: "Disbelieve", targetKind: "creatureOrWizard" },
};
