import type { SpellDef } from "./types.js";

// Minimal subset for the turn-engine milestone (design doc step 3): a couple of
// creatures spanning weak/common, one attack spell, and Disbelieve. Real stats
// for Giant Rat and Goblin are pulled from the research doc's creature-stats
// chart; baseCastChance numbers beyond the two manual-confirmed anchors
// (Giant Rat 100%, Golden Dragon 10%) are estimated pending the full spell
// data-entry pass mentioned in DESIGN.md.

export const SPELLS: Record<string, SpellDef> = {
  giant_rat: {
    id: "giant_rat",
    name: "Giant Rat",
    alignment: "neutral",
    alignmentTier: 0,
    category: "creature",
    baseCastChance: 1.0,
    targetKind: "adjacentTile",
    combatRating: 1,
    defenceRating: 1,
    movementAllowance: 3,
  },
  goblin: {
    id: "goblin",
    name: "Goblin",
    alignment: "chaos",
    alignmentTier: 1,
    category: "creature",
    baseCastChance: 0.75,
    targetKind: "adjacentTile",
    combatRating: 2,
    defenceRating: 4,
    movementAllowance: 1,
  },
  magic_bolt: {
    id: "magic_bolt",
    name: "Magic Bolt",
    alignment: "neutral",
    alignmentTier: 0,
    category: "attack",
    baseCastChance: 0.6,
    targetKind: "creatureOrWizard",
    combatRating: 5, // this spell's own attack power, checked against the target's magic resistance
  },
  disbelieve: {
    id: "disbelieve",
    name: "Disbelieve",
    alignment: "neutral",
    alignmentTier: 0,
    category: "misc",
    baseCastChance: 1.0,
    targetKind: "creatureOrWizard",
  },
};

export const STARTING_HAND = ["giant_rat", "giant_rat", "goblin", "magic_bolt", "disbelieve"];

// Baseline stats for an unbuffed wizard (no source gives an exact number for
// this; a reasonable middling default pending confirmation).
export const WIZARD_BASE_COMBAT = 2;
export const WIZARD_BASE_DEFENCE = 2;
export const WIZARD_BASE_MAGIC_RESISTANCE = 3;
export const WIZARD_BASE_MOVEMENT = 2;

// Creature magic-resistance stats, used when a spell (not melee) attacks them.
export const CREATURE_MAGIC_RESISTANCE: Record<string, number> = {
  giant_rat: 2,
  goblin: 4,
};
