// Client-side display info mirroring backend/src/game/spells.ts. Only what
// the UI needs to label spells and know how to interpret a click (target a
// tile vs. a creature/wizard vs. a corpse vs. nothing) -- not full game data.

export type SpellCategory = "creature" | "attack" | "misc" | "wizardBuff" | "object";
export type TargetKind = "adjacentTile" | "creatureOrWizard" | "corpse" | "none";

export interface SpellInfo {
  name: string;
  targetKind: TargetKind;
  category: SpellCategory;
}

function entry(id: string, name: string, category: SpellCategory, targetKind: TargetKind): [string, SpellInfo] {
  return [id, { name, targetKind, category }];
}
const creature = (id: string, name: string) => entry(id, name, "creature", "adjacentTile");
const attack = (id: string, name: string) => entry(id, name, "attack", "creatureOrWizard");
const buff = (id: string, name: string) => entry(id, name, "wizardBuff", "none");
const object = (id: string, name: string) => entry(id, name, "object", "adjacentTile");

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
  creature("shadow_wood_tree", "Shadow Wood"),
  attack("magic_bolt", "Magic Bolt"),
  attack("lightning", "Lightning"),
  attack("vengeance", "Vengeance"),
  attack("justice", "Justice"),
  attack("decree", "Decree"),
  attack("dark_power", "Dark Power"),
  entry("law_1", "Law-1", "misc", "none"),
  entry("law_2", "Law-2", "misc", "none"),
  entry("chaos_1", "Chaos-1", "misc", "none"),
  entry("chaos_2", "Chaos-2", "misc", "none"),
  entry("disbelieve", "Disbelieve", "misc", "creatureOrWizard"),
  entry("raise_dead", "Raise Dead", "misc", "corpse"),
  entry("subversion", "Subversion", "misc", "creatureOrWizard"),
  entry("turmoil", "Turmoil", "misc", "none"),
  buff("magic_armour", "Magic Armour"),
  buff("magic_shield", "Magic Shield"),
  buff("magic_sword", "Magic Sword"),
  buff("magic_knife", "Magic Knife"),
  buff("magic_bow", "Magic Bow"),
  buff("magic_wings", "Magic Wings"),
  buff("shadow_form", "Shadow Form"),
  object("wall", "Wall"),
  object("magic_wood", "Magic Wood"),
  object("magic_castle", "Magic Castle"),
  object("dark_citadel", "Dark Citadel"),
  object("magic_fire", "Magic Fire"),
  object("gooey_blob", "Gooey Blob"),
]);
