import type { SpellDef } from "./types.js";

// Real stats transcribed from the research doc's creature-stats chart
// (spectrumcomputing.co.uk fan reference, ~31 of 32 creatures; "Giant" wasn't
// in that chart and its stats below are an estimate, flagged inline). Ranged
// combat, flying, mount, and armed-weapon traits are documented in the
// research doc but not modeled here yet -- no mechanic reads them until
// ranged/flying movement is implemented, so they're deliberately omitted
// rather than carried as dead fields.
//
// baseCastChance is derived from the two manual-confirmed anchors (Giant Rat
// 100%, Golden Dragon 10%) via a linear combat-rating formula:
//   chance = clamp(1 - (combat - 1) * 0.1125, 0.1, 1.0), rounded to the
// nearest 0.05 -- the manual only states "the more powerful the spell, the
// lower the chance," not exact numbers, so this is an interpolation, not a
// transcription.

function creature(
  id: string,
  name: string,
  alignment: "law" | "chaos" | "neutral",
  alignmentTier: 0 | 1 | 2,
  combat: number,
  defence: number,
  move: number,
  castChance: number,
  undead = false,
): SpellDef {
  return {
    id,
    name,
    alignment,
    alignmentTier,
    category: "creature",
    baseCastChance: castChance,
    targetKind: "adjacentTile",
    combatRating: combat,
    defenceRating: defence,
    movementAllowance: move,
    undead,
  };
}

export const CREATURES: Record<string, SpellDef> = {
  giant_rat: creature("giant_rat", "Giant Rat", "neutral", 0, 1, 1, 3, 1.0),
  dire_wolf: creature("dire_wolf", "Dire Wolf", "chaos", 1, 3, 2, 3, 0.75),
  goblin: creature("goblin", "Goblin", "chaos", 1, 2, 4, 1, 0.9),
  harpy: creature("harpy", "Harpy", "chaos", 1, 4, 2, 5, 0.65),
  centaur: creature("centaur", "Centaur", "law", 1, 1, 4, 4, 1.0),
  eagle: creature("eagle", "Eagle", "law", 1, 3, 3, 6, 0.75),
  manticore: creature("manticore", "Manticore", "chaos", 1, 3, 4, 5, 0.75),
  red_dragon: creature("red_dragon", "Red Dragon", "chaos", 2, 7, 9, 3, 0.3),
  golden_dragon: creature("golden_dragon", "Golden Dragon", "law", 2, 9, 9, 3, 0.1),
  king_cobra: creature("king_cobra", "King Cobra", "law", 1, 4, 1, 1, 0.65),
  crocodile: creature("crocodile", "Crocodile", "neutral", 0, 5, 6, 1, 0.55),
  elf: creature("elf", "Elf", "law", 2, 1, 2, 1, 1.0),
  gorilla: creature("gorilla", "Gorilla", "neutral", 0, 6, 5, 1, 0.45),
  faun: creature("faun", "Faun", "chaos", 1, 3, 2, 1, 0.75),
  orc: creature("orc", "Orc", "chaos", 1, 2, 1, 1, 0.9),
  ogre: creature("ogre", "Ogre", "chaos", 1, 4, 7, 1, 0.65),
  horse: creature("horse", "Horse", "law", 1, 1, 3, 4, 1.0),
  pegasus: creature("pegasus", "Pegasus", "law", 2, 2, 4, 5, 0.9),
  bat: creature("bat", "Bat", "chaos", 1, 1, 1, 5, 1.0),
  unicorn: creature("unicorn", "Unicorn", "law", 2, 5, 4, 4, 0.55),
  gryphon: creature("gryphon", "Gryphon", "law", 1, 3, 5, 5, 0.75),
  green_dragon: creature("green_dragon", "Green Dragon", "chaos", 1, 5, 8, 3, 0.55),
  vampire: creature("vampire", "Vampire", "chaos", 2, 6, 8, 4, 0.45, true),
  spectre: creature("spectre", "Spectre", "chaos", 1, 4, 2, 1, 0.65, true),
  skeleton: creature("skeleton", "Skeleton", "chaos", 1, 3, 2, 1, 0.75, true),
  ghost: creature("ghost", "Ghost", "chaos", 1, 1, 3, 2, 1.0, true),
  wraith: creature("wraith", "Wraith", "chaos", 1, 5, 5, 2, 0.55, true),
  zombie: creature("zombie", "Zombie", "chaos", 1, 1, 1, 1, 1.0, true),
  lion: creature("lion", "Lion", "law", 1, 6, 4, 4, 0.45),
  bear: creature("bear", "Bear", "law", 1, 6, 7, 2, 0.45),
  hydra: creature("hydra", "Hydra", "chaos", 1, 7, 8, 1, 0.3),
  // Not present in the source chart -- estimated in line with similarly
  // unspectacular, non-flying/mount/undead "big brute" creatures (Ogre/Bear).
  giant: creature("giant", "Giant", "law", 1, 6, 6, 1, 0.45),
};

export const ATTACK_SPELLS: Record<string, SpellDef> = {
  magic_bolt: { id: "magic_bolt", name: "Magic Bolt", alignment: "neutral", alignmentTier: 0, category: "attack", baseCastChance: 0.6, targetKind: "creatureOrWizard", combatRating: 5 },
  lightning: { id: "lightning", name: "Lightning", alignment: "neutral", alignmentTier: 0, category: "attack", baseCastChance: 0.45, targetKind: "creatureOrWizard", combatRating: 7 },
  vengeance: { id: "vengeance", name: "Vengeance", alignment: "chaos", alignmentTier: 1, category: "attack", baseCastChance: 0.5, targetKind: "creatureOrWizard", combatRating: 6 },
  justice: { id: "justice", name: "Justice", alignment: "law", alignmentTier: 1, category: "attack", baseCastChance: 0.5, targetKind: "creatureOrWizard", combatRating: 6 },
  decree: { id: "decree", name: "Decree", alignment: "law", alignmentTier: 1, category: "attack", baseCastChance: 0.35, targetKind: "creatureOrWizard", combatRating: 5 },
  dark_power: { id: "dark_power", name: "Dark Power", alignment: "chaos", alignmentTier: 1, category: "attack", baseCastChance: 0.35, targetKind: "creatureOrWizard", combatRating: 5 },
};

// Decree / Dark Power allow 3 attacks per cast; Vengeance / Justice allow 1.
// Not wired into the engine yet (attack spells currently resolve as a single
// hit) -- multi-attack spells will need the engine to track uses remaining.
export const ATTACK_SPELL_USES: Record<string, number> = {
  magic_bolt: 1,
  lightning: 1,
  vengeance: 1,
  justice: 1,
  decree: 3,
  dark_power: 3,
};

export const MISC_SPELLS: Record<string, SpellDef> = {
  law_1: { id: "law_1", name: "Law-1", alignment: "law", alignmentTier: 1, category: "misc", baseCastChance: 0.8, targetKind: "none" },
  law_2: { id: "law_2", name: "Law-2", alignment: "law", alignmentTier: 2, category: "misc", baseCastChance: 0.5, targetKind: "none" },
  chaos_1: { id: "chaos_1", name: "Chaos-1", alignment: "chaos", alignmentTier: 1, category: "misc", baseCastChance: 0.8, targetKind: "none" },
  chaos_2: { id: "chaos_2", name: "Chaos-2", alignment: "chaos", alignmentTier: 2, category: "misc", baseCastChance: 0.5, targetKind: "none" },
  disbelieve: { id: "disbelieve", name: "Disbelieve", alignment: "neutral", alignmentTier: 0, category: "misc", baseCastChance: 1.0, targetKind: "creatureOrWizard" },
};

export const SPELLS: Record<string, SpellDef> = { ...CREATURES, ...ATTACK_SPELLS, ...MISC_SPELLS };

// Spells dealt at random into a wizard's starting hand -- everything except
// Disbelieve, which is appended separately and never consumed (see engine.ts).
const DEALABLE_SPELL_IDS = Object.keys(SPELLS).filter((id) => id !== "disbelieve");
const HAND_SIZE = 9;

export function dealHand(): string[] {
  const hand: string[] = [];
  for (let i = 0; i < HAND_SIZE; i++) {
    hand.push(DEALABLE_SPELL_IDS[Math.floor(Math.random() * DEALABLE_SPELL_IDS.length)]);
  }
  hand.push("disbelieve");
  return hand;
}

// Baseline stats for an unbuffed wizard (no source gives an exact number for
// this; a reasonable middling default pending confirmation).
export const WIZARD_BASE_COMBAT = 2;
export const WIZARD_BASE_DEFENCE = 2;
export const WIZARD_BASE_MAGIC_RESISTANCE = 3;
export const WIZARD_BASE_MOVEMENT = 2;

export const CREATURE_MAGIC_RESISTANCE: Record<string, number> = {
  giant_rat: 2, dire_wolf: 2, goblin: 4, harpy: 5, centaur: 5, eagle: 2, manticore: 8,
  red_dragon: 5, golden_dragon: 5, king_cobra: 1, crocodile: 2, elf: 7, gorilla: 2,
  faun: 8, orc: 4, ogre: 6, horse: 1, pegasus: 7, bat: 4, unicorn: 7, gryphon: 6,
  green_dragon: 4, vampire: 5, spectre: 4, skeleton: 4, ghost: 6, wraith: 5, zombie: 3,
  lion: 3, bear: 2, hydra: 6, giant: 3,
};

export function isUndead(spellId: string): boolean {
  return CREATURES[spellId]?.undead === true;
}
