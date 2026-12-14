// Emberfall Banner — pure turn engine: movement, combat, abilities, enemy AI.
// No DOM here, so the same rules can be unit-tested under Node.
import { COLS, ROWS, MAP, TERRAIN, CLASSES, HERO_SPAWNS, FOE_SPAWNS, REINFORCEMENTS, DIFFICULTY } from "./config.js";

let nextId = 1;
export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

export const key = (x, y) => x + "," + y;
export const inBounds = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
export const terrainAt = (x, y) => TERRAIN[MAP[y][x]];
export const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

function spawn(spec, side, diff) {
  const c = CLASSES[spec.cls];
  const foe = side === "foe";
  const hp = Math.round(c.hp * (foe ? diff.hpMul : 1));
  return {
    id: nextId++, cls: spec.cls, name: spec.name, side, x: spec.x, y: spec.y,
    hp, maxHp: hp, atk: c.atk + (foe ? diff.atkAdd : 0), def: c.def,
    move: c.move, minR: c.minR, maxR: c.maxR, hit: c.hit,
    moved: false, acted: false, cooldown: 0, alive: true,
  };
}

export function createGame(seed = 7, difficulty = "normal") {
  nextId = 1;
  const diff = DIFFICULTY[difficulty] || DIFFICULTY.normal;
  const units = [
    ...HERO_SPAWNS.map((s) => spawn(s, "hero", diff)),
    ...FOE_SPAWNS.map((s) => spawn(s, "foe", diff)),
  ];
  return {
    seed, difficulty, rng: makeRng(seed), units, turn: 1, phase: "player",
    log: ["Turn 1 — your move. Cross the bridge and break the Ash Warden's line."],
    reinforced: false, winner: null, kills: 0,
  };
}

export const unitAt = (g, x, y) => g.units.find((u) => u.alive && u.x === x && u.y === y) || null;
export const heroes = (g) => g.units.filter((u) => u.alive && u.side === "hero");
export const foes = (g) => g.units.filter((u) => u.alive && u.side === "foe");

// Dijkstra over terrain costs; occupied tiles block, allies may be passed through.
export function reachable(g, unit) {
  const best = new Map([[key(unit.x, unit.y), { x: unit.x, y: unit.y, cost: 0, from: null }]]);
  const queue = [{ x: unit.x, y: unit.y, cost: 0 }];
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const cur = queue.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = cur.x + dx, y = cur.y + dy;
      if (!inBounds(x, y)) continue;
      const t = terrainAt(x, y);
      if (!t.pass) continue;
      const occ = unitAt(g, x, y);
      if (occ && occ.side !== unit.side) continue;
      const cost = cur.cost + t.cost;
      if (cost > unit.move) continue;
      const k = key(x, y);
      if (!best.has(k) || cost < best.get(k).cost) {
        best.set(k, { x, y, cost, from: key(cur.x, cur.y) });
        queue.push({ x, y, cost });
      }
    }
  }
  for (const [k, v] of best) {
    const occ = unitAt(g, v.x, v.y);
    if (occ && occ.id !== unit.id) best.delete(k);
  }
  return best;
}

export function pathTo(reach, x, y) {
  const path = [];
  let k = key(x, y);
  while (k) { const n = reach.get(k); if (!n) return []; path.unshift({ x: n.x, y: n.y }); k = n.from; }
  return path;
}

export function inRange(unit, target, bonus = 0) {
  const d = dist(unit, target);
  return d >= unit.minR && d <= unit.maxR + bonus;
}

export function attackTargets(g, unit, from = unit) {
  return g.units.filter((u) => u.alive && u.side !== unit.side && inRange({ ...unit, x: from.x, y: from.y }, u));
}

// Damage preview: terrain defence, hill bonus, dodge, and the counterattack.
export function preview(g, attacker, defender, opts = {}) {
  const hill = MAP[attacker.y][attacker.x] === "H" ? 1 : 0;
  const cover = opts.ignoreCover ? 0 : terrainAt(defender.x, defender.y).def;
  const dmg = Math.max(1, attacker.atk + hill + (opts.bonus || 0) - defender.def - cover);
  const dodge = opts.ignoreCover ? 0 : terrainAt(defender.x, defender.y).dodge;
  const hit = Math.max(35, Math.min(100, attacker.hit - dodge));
  let counter = null;
  if (!opts.noCounter && defender.alive && inRange(defender, attacker)) {
    const cHill = MAP[defender.y][defender.x] === "H" ? 1 : 0;
    counter = {
      // Counterattacks land at half strength: striking first should matter.
      dmg: Math.max(1, Math.ceil((defender.atk + cHill - attacker.def - terrainAt(attacker.x, attacker.y).def) / 2)),
      hit: Math.max(35, Math.min(100, defender.hit - terrainAt(attacker.x, attacker.y).dodge)),
    };
  }
  return { dmg, hit, counter, lethal: dmg >= defender.hp };
}

function hurt(g, unit, dmg, source) {
  unit.hp -= dmg;
  if (unit.hp <= 0 && unit.alive) {
    unit.hp = 0; unit.alive = false;
    if (unit.side === "foe") g.kills++;
    g.log.push(`${unit.name} falls${source ? " to " + source : ""}.`);
  }
  checkEnd(g);
}

export function checkEnd(g) {
  if (g.winner) return g.winner;
  if (foes(g).length === 0) { g.winner = "hero"; g.phase = "over"; g.log.push("Victory — the banner still stands."); }
  else if (heroes(g).length === 0) { g.winner = "foe"; g.phase = "over"; g.log.push("Defeat — the ash takes the field."); }
  return g.winner;
}

export function doMove(g, unit, x, y) {
  const reach = reachable(g, unit);
  if (!reach.has(key(x, y))) return null;
  const path = pathTo(reach, x, y);
  unit.x = x; unit.y = y; unit.moved = true;
  if (unit.side === "hero" && MAP[y][x] === "S" && unit.hp < unit.maxHp) {
    const healed = Math.min(4, unit.maxHp - unit.hp);
    unit.hp += healed;
    g.log.push(`${unit.name} rests at the wayshrine (+${healed} HP).`);
  }
  return path;
}

export function doAttack(g, attacker, defender, opts = {}) {
  const p = preview(g, attacker, defender, opts);
  const events = [];
  attacker.acted = true;
  if (g.rng() * 100 < p.hit) {
    hurt(g, defender, p.dmg, attacker.name);
    events.push({ type: "hit", unit: defender, dmg: p.dmg, text: `${attacker.name} hits ${defender.name} for ${p.dmg}.` });
  } else {
    events.push({ type: "miss", unit: defender, dmg: 0, text: `${attacker.name} misses ${defender.name} — ${terrainAt(defender.x, defender.y).name.toLowerCase()} cover.` });
  }
  g.log.push(events[0].text);
  if (defender.alive && p.counter && !g.winner) {
    if (g.rng() * 100 < p.counter.hit) {
      hurt(g, attacker, p.counter.dmg, defender.name);
      events.push({ type: "hit", unit: attacker, dmg: p.counter.dmg, text: `${defender.name} counters for ${p.counter.dmg}.` });
    } else {
      events.push({ type: "miss", unit: attacker, dmg: 0, text: `${defender.name}'s counter misses.` });
    }
    g.log.push(events[events.length - 1].text);
  }
  return events;
}

// Abilities return events; targeting rules live here so the UI only asks.
export function abilityTargets(g, unit) {
  if (unit.cooldown > 0 || unit.acted) return [];
  if (unit.cls === "blade") return foes(g).filter((u) => dist(unit, u) === 1);
  if (unit.cls === "archer") return foes(g).filter((u) => inRange(unit, u, 1));
  if (unit.cls === "mage") return foes(g).filter((u) => dist(unit, u) <= 3);
  if (unit.cls === "cleric") return heroes(g).filter((u) => dist(unit, u) <= 2 && u.hp < u.maxHp);
  return [];
}

export function doAbility(g, unit, target) {
  const events = [];
  unit.acted = true; unit.cooldown = 3;
  if (unit.cls === "blade") {
    for (const foe of foes(g).filter((u) => dist(unit, u) === 1)) {
      hurt(g, foe, 6, unit.name);
      events.push({ type: "hit", unit: foe, dmg: 6, text: `Cleave catches ${foe.name} for 6.` });
    }
  } else if (unit.cls === "archer") {
    return doAttack(g, unit, target, { bonus: 4, ignoreCover: true });
  } else if (unit.cls === "mage") {
    for (const foe of foes(g).filter((u) => dist(target, u) <= 1)) {
      hurt(g, foe, 7, unit.name);
      events.push({ type: "hit", unit: foe, dmg: 7, text: `Fireball burns ${foe.name} for 7.` });
    }
  } else if (unit.cls === "cleric") {
    const healed = Math.min(10, target.maxHp - target.hp);
    target.hp += healed;
    events.push({ type: "heal", unit: target, dmg: -healed, text: `${unit.name} mends ${target.name} (+${healed} HP).` });
  }
  for (const e of events) g.log.push(e.text);
  checkEnd(g);
  return events;
}

export function endPlayerTurn(g) {
  if (g.winner) return;
  g.phase = "enemy";
  for (const u of foes(g)) { u.moved = false; u.acted = false; }
  g.log.push(`— Enemy turn ${g.turn} —`);
}

// One enemy acts: advance toward the best target it can reach, then strike.
// Scoring prefers a kill, then low-HP heroes, then good terrain to stand on.
export function stepEnemy(g) {
  const unit = foes(g).find((u) => !u.acted);
  if (!unit || g.winner) return null;
  const reach = reachable(g, unit);
  let best = null;
  for (const tile of reach.values()) {
    for (const hero of heroes(g)) {
      const probe = { ...unit, x: tile.x, y: tile.y };
      if (!inRange(probe, hero)) continue;
      const p = preview(g, probe, hero);
      const score = p.dmg * p.hit / 100 + (p.lethal ? 40 : 0) + (hero.maxHp - hero.hp) * 0.3
        + terrainAt(tile.x, tile.y).def * 1.5 - (p.counter ? p.counter.dmg * 0.4 : 0);
      if (!best || score > best.score) best = { score, tile, hero };
    }
  }
  let path = null;
  if (best) {
    path = doMove(g, unit, best.tile.x, best.tile.y);
    const events = doAttack(g, unit, best.hero);
    return { unit, path, events };
  }
  // No shot: close on the nearest hero, favouring cover.
  let bestTile = { x: unit.x, y: unit.y }, bestScore = -Infinity;
  for (const tile of reach.values()) {
    const near = Math.min(...heroes(g).map((h) => Math.abs(h.x - tile.x) + Math.abs(h.y - tile.y)));
    const score = -near * 3 + terrainAt(tile.x, tile.y).def * 2 + terrainAt(tile.x, tile.y).dodge * 0.05;
    if (score > bestScore) { bestScore = score; bestTile = tile; }
  }
  path = doMove(g, unit, bestTile.x, bestTile.y);
  unit.acted = true;
  return { unit, path, events: [] };
}

export function startPlayerTurn(g) {
  if (g.winner) return;
  g.turn++;
  g.phase = "player";
  for (const u of heroes(g)) {
    u.moved = false; u.acted = false;
    if (u.cooldown > 0) u.cooldown--;
  }
  if (g.turn === 3 && !g.reinforced) {
    g.reinforced = true;
    const diff = DIFFICULTY[g.difficulty];
    for (const spec of REINFORCEMENTS) if (!unitAt(g, spec.x, spec.y)) g.units.push(spawn(spec, "foe", diff));
    g.log.push("Horns on the east ridge — enemy reinforcements arrive!");
  }
  g.log.push(`— Turn ${g.turn}: your move —`);
}

export function rating(g) {
  if (g.winner !== "hero") return 0;
  const alive = heroes(g).length;
  if (g.turn <= 6 && alive === 4) return 3;
  if (g.turn <= 9 && alive >= 3) return 2;
  return 1;
}
