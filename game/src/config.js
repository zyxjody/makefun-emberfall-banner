// Emberfall Banner — static configuration: map, terrain and unit classes.
export const COLS = 11;
export const ROWS = 8;
export const TILE = 68;

// . plain   F forest   H hill   W water   R rock   S shrine
export const MAP = [
  "..F...R..F.",
  ".H..WW...H.",
  "..F.WW.F...",
  ".S...B...R.",
  "...F.B.F...",
  ".R...WW..H.",
  "..H..WW.F..",
  ".F...R...S.",
];

export const TERRAIN = {
  ".": { name: "Ashen plain", cost: 1, def: 0, dodge: 0, pass: true, hint: "Open ground." },
  F: { name: "Ember pine", cost: 2, def: 2, dodge: 15, pass: true, hint: "+2 DEF, +15 dodge. Costs 2 to enter." },
  H: { name: "Cinder hill", cost: 2, def: 1, dodge: 5, pass: true, hint: "+1 DEF, +1 damage from above. Costs 2." },
  W: { name: "Blackwater", cost: 99, def: 0, dodge: 0, pass: false, hint: "Impassable. The bridge crosses it." },
  R: { name: "Basalt rock", cost: 99, def: 0, dodge: 0, pass: false, hint: "Impassable, blocks the line of advance." },
  S: { name: "Wayshrine", cost: 1, def: 1, dodge: 0, pass: true, hint: "+1 DEF. A hero ending here heals 4 HP." },
  B: { name: "Old bridge", cost: 1, def: 0, dodge: 0, pass: true, hint: "The only crossing. Hold it, or rush it." },
};

export const CLASSES = {
  blade:  { label: "Blade",  glyph: "B", hp: 30, atk: 10,  def: 4, move: 4, minR: 1, maxR: 1, hit: 90,
            ability: "Cleave", abilityText: "Hit every adjacent foe for 6 damage.",
            blurb: "Front-line sword. Cleave punishes a crowd." },
  archer: { label: "Archer", glyph: "A", hp: 20, atk: 9,  def: 2, move: 4, minR: 2, maxR: 3, hit: 88,
            ability: "Piercing shot", abilityText: "One shot: +4 damage, ignores forest cover.",
            blurb: "Range 2-3. Deadly from a hill, fragile up close." },
  mage:   { label: "Pyre mage", glyph: "M", hp: 18, atk: 11, def: 1, move: 3, minR: 1, maxR: 2, hit: 84,
            ability: "Fireball", abilityText: "Blast a tile: 7 damage to foes on and beside it.",
            blurb: "Range 1-2 fire. Fireball breaks packed ranks." },
  cleric: { label: "Warden", glyph: "W", hp: 22, atk: 7,  def: 3, move: 4, minR: 1, maxR: 1, hit: 88,
            ability: "Mend", abilityText: "Heal an ally within 2 tiles for 10 HP.",
            blurb: "Spear and prayer. Mend keeps the banner standing." },
  husk:   { label: "Ash husk", glyph: "h", hp: 14, atk: 6, def: 2, move: 4, minR: 1, maxR: 1, hit: 84,
            ability: "", abilityText: "", blurb: "It remembers being a soldier." },
  stinger:{ label: "Stinger", glyph: "s", hp: 12, atk: 7, def: 1, move: 5, minR: 1, maxR: 1, hit: 90,
            ability: "", abilityText: "", blurb: "Fast, and it goes for the wounded." },
  hexer:  { label: "Hexer", glyph: "x", hp: 13, atk: 7, def: 1, move: 3, minR: 1, maxR: 2, hit: 84,
            ability: "", abilityText: "", blurb: "Curses from behind the line." },
  brute:  { label: "Cinder brute", glyph: "u", hp: 26, atk: 10, def: 4, move: 3, minR: 1, maxR: 1, hit: 80,
            ability: "", abilityText: "", blurb: "Slow. Do not trade blows with it." },
  boss:   { label: "Ash Warden", glyph: "★", hp: 34, atk: 11, def: 5, move: 3, minR: 1, maxR: 2, hit: 86,
            ability: "", abilityText: "", blurb: "It holds the far shrine. Bring it down." },
};

export const HERO_SPAWNS = [
  { cls: "blade", name: "Kael", x: 1, y: 3 },
  { cls: "archer", name: "Sera", x: 0, y: 2 },
  { cls: "mage", name: "Ilya", x: 0, y: 5 },
  { cls: "cleric", name: "Maren", x: 1, y: 4 },
];

export const FOE_SPAWNS = [
  { cls: "husk", name: "Husk", x: 7, y: 3 },
  { cls: "husk", name: "Husk", x: 7, y: 4 },
  { cls: "stinger", name: "Stinger", x: 8, y: 1 },
  { cls: "hexer", name: "Hexer", x: 9, y: 4 },
  { cls: "brute", name: "Brute", x: 8, y: 6 },
  { cls: "boss", name: "Ash Warden", x: 9, y: 3 },
];

export const REINFORCEMENTS = [
  { cls: "stinger", name: "Stinger", x: 10, y: 0 },
  { cls: "husk", name: "Husk", x: 10, y: 7 },
];

export const DIFFICULTY = {
  story:  { label: "Story", hpMul: 0.75, atkAdd: -2 },
  normal: { label: "Normal", hpMul: 0.9, atkAdd: -1 },
  hard:   { label: "Hard", hpMul: 1.05, atkAdd: 0 },
};
