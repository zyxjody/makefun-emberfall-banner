// Emberfall Banner — input, turn flow, animation and staged screenshot scenes.
import { COLS, ROWS, TILE, MAP, TERRAIN, CLASSES } from "./config.js";
import {
  createGame, unitAt, heroes, foes, reachable, pathTo, attackTargets, preview,
  doMove, doAttack, abilityTargets, doAbility, endPlayerTurn, stepEnemy,
  startPlayerTurn, rating, key,
} from "./engine.js";
import { drawBoard } from "./render.js";
import { sfx, setMuted, isMuted } from "./audio.js";

const $ = (id) => document.getElementById(id);
const canvas = $("board");
const ctx = canvas.getContext("2d");
const params = new URLSearchParams(location.search);
const seed = Number(params.get("seed") || 7);

let game = createGame(seed, "normal");
let selected = null;
let reach = null;
let mode = "move"; // move | ability
let hover = null;
let cursor = { x: 1, y: 3 };
let floaters = [];
let anim = null;
let busy = false;

const readyHeroes = () => heroes(game).filter((u) => !u.acted);
const targets = () => (selected && !selected.acted && mode === "move" ? attackTargets(game, selected) : []);
const abilityTiles = () => (selected && mode === "ability" ? abilityTargets(game, selected) : []);

function select(unit) {
  selected = unit;
  mode = "move";
  reach = unit && !unit.moved && !unit.acted ? reachable(game, unit) : null;
  if (unit) { cursor = { x: unit.x, y: unit.y }; sfx.select(); }
  refresh();
}

function addFloaters(events) {
  for (const e of events) {
    const text = e.type === "miss" ? "MISS" : e.type === "heal" ? `+${-e.dmg}` : `-${e.dmg}`;
    const color = e.type === "miss" ? "#cfd8dc" : e.type === "heal" ? "#8fe388" : "#ffb84a";
    floaters.push({ text, color, x: e.unit.x * TILE + TILE / 2, y: e.unit.y * TILE + 18, t: 0 });
    if (e.type === "hit") sfx.hit(); else if (e.type === "miss") sfx.miss(); else sfx.heal();
    if (!e.unit.alive) sfx.death();
  }
}

function animatePath(unit, path, done) {
  if (!path || path.length < 2) { done && done(); return; }
  busy = true;
  const points = path.map((p) => ({ x: p.x * TILE + TILE / 2, y: p.y * TILE + TILE / 2 + 4 }));
  let seg = 0, t = 0;
  anim = { unit, x: points[0].x, y: points[0].y };
  const step = () => {
    t += 0.16;
    if (t >= 1) { seg++; t = 0; }
    if (seg >= points.length - 1) {
      anim = null; busy = false; refresh(); done && done(); return;
    }
    const a = points[seg], b = points[seg + 1];
    anim.x = a.x + (b.x - a.x) * t;
    anim.y = a.y + (b.y - a.y) * t - Math.sin(t * Math.PI) * 7;
    draw();
    requestAnimationFrame(step);
  };
  sfx.move();
  requestAnimationFrame(step);
}

function afterAction(unit) {
  refresh();
  if (game.winner) return showEnd();
  if (unit && unit.alive && !unit.acted) { select(unit); return; }
  const next = readyHeroes()[0];
  if (next) select(next);
  else { selected = null; reach = null; refresh(); }
}

function clickTile(x, y) {
  if (busy || game.phase !== "player" || game.winner) return;
  cursor = { x, y };
  const unit = unitAt(game, x, y);

  if (mode === "ability" && selected) {
    const t = abilityTiles().find((u) => u.x === x && u.y === y);
    if (t || selected.cls === "blade") {
      const hero = selected;
      if (hero.cls === "mage") sfx.fire();
      addFloaters(doAbility(game, hero, t || hero));
      mode = "move";
      return afterAction(hero);
    }
    mode = "move"; refresh(); return;
  }

  if (unit && unit.side === "hero" && !unit.acted) return select(unit);

  if (selected && unit && unit.side === "foe" && targets().includes(unit)) {
    const hero = selected;
    addFloaters(doAttack(game, hero, unit));
    return afterAction(hero);
  }

  if (selected && reach && reach.has(key(x, y)) && !(x === selected.x && y === selected.y)) {
    const hero = selected;
    const path = doMove(game, hero, x, y);
    reach = null;
    refresh();
    animatePath(hero, path, () => afterAction(hero));
    return;
  }
  if (unit) { selected = unit; reach = null; mode = "move"; refresh(); }
}

function runEnemyPhase() {
  if (game.winner) return showEnd();
  const step = () => {
    if (game.winner) { refresh(); return showEnd(); }
    const result = stepEnemy(game);
    if (!result) {
      startPlayerTurn(game);
      sfx.turn();
      const next = readyHeroes()[0];
      if (next) select(next); else refresh();
      return;
    }
    selected = result.unit; reach = null;
    refresh();
    animatePath(result.unit, result.path, () => {
      addFloaters(result.events);
      refresh();
      setTimeout(step, result.events.length ? 520 : 300);
    });
  };
  setTimeout(step, 420);
}

function endTurn() {
  if (busy || game.phase !== "player" || game.winner) return;
  selected = null; reach = null; mode = "move";
  endPlayerTurn(game);
  refresh();
  runEnemyPhase();
}

function showEnd() {
  const won = game.winner === "hero";
  $("overlay-title").textContent = won ? "Victory" : "Defeat";
  const stars = rating(game);
  $("overlay-stars").textContent = won ? "★★★".slice(0, stars) + "☆☆☆".slice(0, 3 - stars) : "☆☆☆";
  $("overlay-text").textContent = won
    ? `The Ash Warden falls on turn ${game.turn}. ${heroes(game).length} of 4 heroes still stand · ${game.kills} foes defeated.`
    : `The banner falls on turn ${game.turn}. Hold the bridge, use the pines, and mend early.`;
  $("overlay").hidden = false;
  if (won) sfx.win(); else sfx.lose();
  refresh();
}

function restart() {
  game = createGame(seed + Math.floor(Math.random() * 1000), $("difficulty").value);
  selected = null; reach = null; mode = "move"; floaters = []; busy = false; anim = null;
  $("overlay").hidden = true;
  select(readyHeroes()[0]);
}

function draw() {
  const hoverPath = hover && reach && reach.has(key(hover.x, hover.y)) ? pathTo(reach, hover.x, hover.y) : null;
  drawBoard(ctx, {
    game, selected, reach, targets: targets(), abilityTiles: abilityTiles(),
    hover, hoverPath, cursor, floaters, anim,
  });
}

function refresh() {
  draw();
  const banner = $("turn-banner");
  banner.textContent = game.winner
    ? (game.winner === "hero" ? "Victory" : "Defeat")
    : game.phase === "player" ? `Turn ${game.turn} · Your move` : `Turn ${game.turn} · Enemy move`;
  banner.className = game.phase === "enemy" ? "enemy" : "";
  $("end-turn-btn").disabled = game.phase !== "player" || !!game.winner;
  $("end-turn-btn").textContent = readyHeroes().length
    ? `End turn (${readyHeroes().length} hero${readyHeroes().length > 1 ? "es" : ""} ready) ⏎` : "End turn ⏎";

  const order = [...heroes(game), ...foes(game)];
  $("turn-order").innerHTML = order.map((u) =>
    `<span class="chip ${u.side} ${u.acted && game.phase === (u.side === "hero" ? "player" : "enemy") ? "spent" : ""} ${selected === u ? "active" : ""}">${u.side === "hero" ? "◆" : "▲"} ${u.name} ${u.hp}♥</span>`).join("");

  if (selected) {
    const c = CLASSES[selected.cls];
    $("unit-name").textContent = `${selected.name} — ${c.label}${selected.side === "foe" ? " (enemy)" : ""}`;
    $("unit-blurb").textContent = c.blurb + (c.ability ? ` Ability: ${c.ability} — ${c.abilityText}` : "");
    $("unit-stats").innerHTML = [
      ["HP", `${selected.hp}/${selected.maxHp}`], ["ATK", selected.atk], ["DEF", selected.def],
      ["Move", selected.move], ["Range", selected.minR === selected.maxR ? selected.minR : `${selected.minR}-${selected.maxR}`],
      ["Hit", selected.hit + "%"],
      ["Ground", TERRAIN[MAP[selected.y][selected.x]].name],
    ].map(([k, v]) => `<span class="stat">${k} <b>${v}</b></span>`).join("");
    const canAbility = selected.side === "hero" && game.phase === "player" && !selected.acted && selected.cooldown === 0;
    $("ability-btn").disabled = !canAbility;
    $("ability-btn").textContent = selected.cooldown > 0
      ? `${c.ability} (ready in ${selected.cooldown})` : `✦ ${c.ability}`;
    $("ability-btn").className = mode === "ability" ? "armed" : "";
    $("wait-btn").disabled = !(selected.side === "hero" && game.phase === "player" && !selected.acted);
  } else {
    $("unit-name").textContent = game.phase === "enemy" ? "Enemy turn" : "Choose a hero";
    $("unit-blurb").textContent = game.phase === "enemy"
      ? "The ash host advances. Watch who they hunt — they favour the wounded."
      : "Click a blue-ringed hero (or press Tab). Blue tiles are movement, red frames are foes in range.";
    $("unit-stats").innerHTML = "";
    $("ability-btn").disabled = true;
    $("wait-btn").disabled = true;
  }

  const log = $("log");
  log.innerHTML = game.log.slice(-6).map((line) => `<li>${line}</li>`).join("");
  updatePreview();
}

function updatePreview() {
  const el = $("preview-text");
  if (!selected || selected.side !== "hero" || !hover) return;
  const unit = unitAt(game, hover.x, hover.y);
  const t = TERRAIN[MAP[hover.y][hover.x]];
  $("terrain-text").textContent = `${t.name}: ${t.hint}`;
  if (unit && unit.side === "foe" && targets().includes(unit)) {
    const p = preview(game, selected, unit);
    el.innerHTML = `${selected.name} → ${unit.name}: <b>${p.dmg} damage</b> at <b>${p.hit}%</b> hit` +
      (p.lethal ? ` <span class="lethal">— lethal!</span>` : ` (${unit.hp} HP left if it lands)`) +
      (p.counter ? `<br>Counter: ${p.counter.dmg} damage at ${p.counter.hit}% if ${unit.name} survives.` : "<br>No counterattack — out of their range.");
  } else if (unit && unit.side === "foe") {
    el.textContent = `${unit.name} (${CLASSES[unit.cls].label}) — ${unit.hp}/${unit.maxHp} HP, ATK ${unit.atk}, range ${unit.minR}-${unit.maxR}. Move into range to preview the strike.`;
  } else if (mode === "ability") {
    el.textContent = `${CLASSES[selected.cls].ability}: ${CLASSES[selected.cls].abilityText} Click a gold-framed target.`;
  }
}

function tileFromEvent(e) {
  const r = canvas.getBoundingClientRect();
  const x = Math.floor((e.clientX - r.left) * COLS / r.width);
  const y = Math.floor((e.clientY - r.top) * ROWS / r.height);
  return x >= 0 && y >= 0 && x < COLS && y < ROWS ? { x, y } : null;
}

canvas.addEventListener("click", (e) => { const t = tileFromEvent(e); if (t) clickTile(t.x, t.y); });
canvas.addEventListener("mousemove", (e) => {
  hover = tileFromEvent(e);
  if (hover) cursor = hover;
  draw(); updatePreview();
});
$("end-turn-btn").addEventListener("click", endTurn);
$("restart-btn").addEventListener("click", restart);
$("again-btn").addEventListener("click", restart);
$("difficulty").addEventListener("change", restart);
$("sound-btn").addEventListener("click", () => {
  setMuted(!isMuted());
  $("sound-btn").textContent = isMuted() ? "Sound off" : "Sound on";
});
$("ability-btn").addEventListener("click", () => {
  if (!selected) return;
  if (selected.cls === "blade" && abilityTargets(game, selected).length === 0) {
    $("preview-text").textContent = "Cleave needs a foe beside Kael. Move adjacent first.";
    return;
  }
  mode = mode === "ability" ? "move" : "ability";
  reach = mode === "ability" ? null : (selected.moved ? null : reachable(game, selected));
  refresh();
});
$("wait-btn").addEventListener("click", () => {
  if (!selected) return;
  selected.acted = true; selected.moved = true;
  game.log.push(`${selected.name} holds position.`);
  afterAction(selected);
});

document.addEventListener("keydown", (e) => {
  const k = e.key.toLowerCase();
  if (k === "tab") {
    e.preventDefault();
    const ready = readyHeroes();
    if (ready.length) select(ready[(ready.indexOf(selected) + 1) % ready.length]);
  } else if (k.startsWith("arrow")) {
    e.preventDefault();
    cursor = {
      x: Math.max(0, Math.min(COLS - 1, cursor.x + (k === "arrowright" ? 1 : k === "arrowleft" ? -1 : 0))),
      y: Math.max(0, Math.min(ROWS - 1, cursor.y + (k === "arrowdown" ? 1 : k === "arrowup" ? -1 : 0))),
    };
    hover = cursor; draw(); updatePreview();
  } else if (k === "enter") clickTile(cursor.x, cursor.y);
  else if (k === "e") endTurn();
  else if (k === "escape") { mode = "move"; if (selected) select(selected); }
  else if (k === "r") restart();
});

// Floaters rise and fade on a light loop; the board itself is event-drawn.
setInterval(() => {
  if (!floaters.length) return;
  for (const f of floaters) f.t += 0.045;
  floaters = floaters.filter((f) => f.t < 1.4);
  draw();
}, 40);

// Staged scenes for screenshots: real game states, arranged deterministically.
function stageShot(name) {
  const byCls = (cls) => game.units.find((u) => u.cls === cls);
  if (name === "cover" || name === "ability" || name === "enemy") {
    game.turn = 3;
    const moves = { blade: [5, 3], archer: [3, 2], mage: [4, 5], cleric: [5, 4],
      husk: [7, 3], stinger: [6, 2], hexer: [8, 4], brute: [7, 6], boss: [9, 3] };
    for (const u of game.units) {
      const m = moves[u.cls] && u.name !== "Husk" ? moves[u.cls] : null;
      if (m) { u.x = m[0]; u.y = m[1]; }
    }
    const husks = game.units.filter((u) => u.cls === "husk");
    husks[0].x = 6; husks[0].y = 3; husks[0].hp = 9;
    husks[1].x = 6; husks[1].y = 4; husks[1].hp = 12;
    byCls("blade").hp = 19; byCls("boss").hp = 31; byCls("stinger").hp = 8;
    game.log.push("Turn 3 — the line meets at the bridge. Sera has the Stinger in range.");
  }
  if (name === "cover") {
    select(byCls("archer"));
    hover = { x: 6, y: 2 }; cursor = hover;
    refresh();
  } else if (name === "ability") {
    select(byCls("mage"));
    mode = "ability"; reach = null;
    hover = { x: 6, y: 4 }; cursor = hover;
    game.log.push("Ilya gathers fire — Fireball will catch both husks.");
    refresh();
  } else if (name === "enemy") {
    game.phase = "enemy";
    selected = byCls("boss"); reach = null;
    game.log.push("— Enemy turn 3 —", "Ash Warden advances on the bridge.");
    refresh();
  } else if (name === "victory") {
    game.turn = 6;
    for (const u of foes(game)) { u.alive = false; u.hp = 0; }
    game.kills = 8; game.winner = "hero"; game.phase = "over";
    game.log.push("Victory — the banner still stands.");
    select(byCls("blade"));
    showEnd();
  }
}

const shot = params.get("shot");
if (shot) stageShot(shot);
else select(readyHeroes()[0]);

// Exposed for automated playtests; harmless in normal play.
window.__emberfall = { get game() { return game; }, clickTile, endTurn, select, readyHeroes };
