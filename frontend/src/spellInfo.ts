// Client-side display info mirroring backend/src/game/spells.ts. Only what
// the UI needs to label spells and know how to interpret a click (target a
// tile vs. target a creature/wizard) -- not full game data.

export interface SpellInfo {
  name: string;
  targetKind: "adjacentTile" | "creatureOrWizard" | "none";
  category: "creature" | "attack" | "misc";
}

function creature(id: string, name: string): [string, SpellInfo] {
  return [id, { name, targetKind: "adjacentTile", category: "creature" }];
}

function attack(id: string, name: string): [string, SpellInfo] {
  return [id, { name, targetKind: "creatureOrWizard", category: "attack" }];
}

export const SPELL_INFO: Record<string, SpellInfo> = Object.fromEntries([
  creature("giant_rat", "Giant Rat"),
  creature("dire_wolf", "Dire Wolf"),
  creature("goblin", "Goblin"),
  creature("harpy", "Harpy"),
  creature("centaur", "Centaur"),
  creature("eagle", "Eagle"),
  creature("manticore", "Manticore"),
  creature("red_dragon", "Red Dragon"),
  creature("golden_dragon", "Golden Dragon"),
  creature("king_cobra", "King Cobra"),
  creature("crocodile", "Crocodile"),
  creature("elf", "Elf"),
  creature("gorilla", "Gorilla"),
  creature("faun", "Faun"),
  creature("orc", "Orc"),
  creature("ogre", "Ogre"),
  creature("horse", "Horse"),
  creature("pegasus", "Pegasus"),
  creature("bat", "Bat"),
  creature("unicorn", "Unicorn"),
  creature("gryphon", "Gryphon"),
  creature("green_dragon", "Green Dragon"),
  creature("vampire", "Vampire"),
  creature("spectre", "Spectre"),
  creature("skeleton", "Skeleton"),
  creature("ghost", "Ghost"),
  creature("wraith", "Wraith"),
  creature("zombie", "Zombie"),
  creature("lion", "Lion"),
  creature("bear", "Bear"),
  creature("hydra", "Hydra"),
  creature("giant", "Giant"),
  attack("magic_bolt", "Magic Bolt"),
  attack("lightning", "Lightning"),
  attack("vengeance", "Vengeance"),
  attack("justice", "Justice"),
  attack("decree", "Decree"),
  attack("dark_power", "Dark Power"),
  ["law_1", { name: "Law-1", targetKind: "none", category: "misc" }],
  ["law_2", { name: "Law-2", targetKind: "none", category: "misc" }],
  ["chaos_1", { name: "Chaos-1", targetKind: "none", category: "misc" }],
  ["chaos_2", { name: "Chaos-2", targetKind: "none", category: "misc" }],
  ["disbelieve", { name: "Disbelieve", targetKind: "creatureOrWizard", category: "misc" }],
]);
