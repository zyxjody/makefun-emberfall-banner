// Emberfall Banner — canvas rendering: terrain, overlays and unit silhouettes.
import { COLS, ROWS, TILE, MAP, CLASSES } from "./config.js";
import { key } from "./engine.js";

const TILE_COLORS = {
  ".": ["#3d3a33", "#454138"], F: ["#274435", "#2d4d3c"], H: ["#5a4632", "#64503a"],
  W: ["#1d3a4a", "#22465a"], R: ["#2b2b30", "#33333a"], S: ["#4a4030", "#554a38"], B: ["#6b5233", "#755a39"],
};

function speck(ctx, x, y, n, color) {
  ctx.fillStyle = color;
  let s = (x * 31 + y * 57 + 7) >>> 0;
  for (let i = 0; i < n; i++) {
    s = (s * 1664525 + 1013904223) >>> 0;
    const px = x * TILE + 6 + (s % (TILE - 12));
    s = (s * 1664525 + 1013904223) >>> 0;
    const py = y * TILE + 6 + (s % (TILE - 12));
    ctx.fillRect(px, py, 3, 2);
  }
}

function drawTerrain(ctx, x, y) {
  const t = MAP[y][x];
  const [a, b] = TILE_COLORS[t];
  ctx.fillStyle = (x + y) % 2 ? a : b;
  ctx.fillRect(x * TILE, y * TILE, TILE, TILE);
  const cx = x * TILE + TILE / 2, cy = y * TILE + TILE / 2;
  if (t === "F") {
    for (const [ox, oy, s] of [[-14, 8, 1], [10, 12, 0.8], [0, -6, 1.1]]) {
      ctx.fillStyle = "#17301f";
      ctx.beginPath();
      ctx.moveTo(cx + ox, cy + oy - 22 * s);
      ctx.lineTo(cx + ox - 13 * s, cy + oy + 10 * s);
      ctx.lineTo(cx + ox + 13 * s, cy + oy + 10 * s);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#e07840";
      ctx.fillRect(cx + ox - 1, cy + oy - 24 * s, 3, 4);
    }
  } else if (t === "H") {
    ctx.strokeStyle = "rgba(240,200,140,.55)"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(cx - 20, cy + 12); ctx.lineTo(cx, cy - 14); ctx.lineTo(cx + 20, cy + 12); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx - 12, cy + 16); ctx.lineTo(cx + 12, cy + 16); ctx.stroke();
  } else if (t === "W") {
    ctx.strokeStyle = "rgba(150,210,235,.5)"; ctx.lineWidth = 2;
    for (const oy of [-12, 2, 16]) {
      ctx.beginPath();
      ctx.moveTo(x * TILE + 8, cy + oy);
      ctx.quadraticCurveTo(cx, cy + oy - 7, x * TILE + TILE - 8, cy + oy);
      ctx.stroke();
    }
  } else if (t === "R") {
    ctx.fillStyle = "#45454e";
    ctx.beginPath();
    ctx.moveTo(cx - 22, cy + 18); ctx.lineTo(cx - 12, cy - 16); ctx.lineTo(cx + 6, cy - 22);
    ctx.lineTo(cx + 22, cy + 6); ctx.lineTo(cx + 16, cy + 18); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#5a5a66";
    ctx.beginPath(); ctx.moveTo(cx - 12, cy - 16); ctx.lineTo(cx + 6, cy - 22); ctx.lineTo(cx + 2, cy + 2); ctx.closePath(); ctx.fill();
  } else if (t === "S") {
    ctx.strokeStyle = "#e8c87a"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(cx, cy, 17, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = "#e8c87a";
    ctx.fillRect(cx - 2, cy - 12, 4, 24); ctx.fillRect(cx - 9, cy - 4, 18, 4);
  } else if (t === "B") {
    ctx.fillStyle = "rgba(40,26,14,.65)";
    for (let i = 0; i < 4; i++) ctx.fillRect(x * TILE + 4, y * TILE + 8 + i * 16, TILE - 8, 3);
  } else {
    speck(ctx, x, y, 5, "rgba(230,210,170,.16)");
  }
  ctx.strokeStyle = "rgba(0,0,0,.35)"; ctx.lineWidth = 1;
  ctx.strokeRect(x * TILE + 0.5, y * TILE + 0.5, TILE - 1, TILE - 1);
}

// Distinct silhouettes per class: sword, bow, staff-orb, spear-cross, claws, wings, hood, bulk, crown.
function drawFigure(ctx, unit, cx, cy) {
  const hero = unit.side === "hero";
  const body = hero ? "#e8e2d4" : "#3a2f33";
  const accent = { blade: "#d9a441", archer: "#7fb069", mage: "#e07840", cleric: "#e8c87a",
    husk: "#8a7f72", stinger: "#b04a5a", hexer: "#8a5aa8", brute: "#a85a3a", boss: "#e0483a" }[unit.cls];
  ctx.fillStyle = "rgba(0,0,0,.4)";
  ctx.beginPath(); ctx.ellipse(cx, cy + 22, 17, 6, 0, 0, Math.PI * 2); ctx.fill();
  const bulk = unit.cls === "brute" || unit.cls === "boss" ? 1.25 : 1;
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(cx - 11 * bulk, cy + 20);
  ctx.quadraticCurveTo(cx - 13 * bulk, cy - 4, cx - 6, cy - 12);
  ctx.lineTo(cx + 6, cy - 12);
  ctx.quadraticCurveTo(cx + 13 * bulk, cy - 4, cx + 11 * bulk, cy + 20);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = hero ? "#c9a86a" : "#241d20";
  ctx.beginPath(); ctx.arc(cx, cy - 17, 8, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = accent; ctx.fillStyle = accent; ctx.lineWidth = 3; ctx.lineCap = "round";
  const dir = hero ? 1 : -1;
  if (unit.cls === "blade") {
    ctx.beginPath(); ctx.moveTo(cx + 10, cy + 4); ctx.lineTo(cx + 24, cy - 18); ctx.stroke();
    ctx.fillRect(cx - 20, cy - 6, 9, 16);
  } else if (unit.cls === "archer") {
    ctx.beginPath(); ctx.arc(cx + 14, cy - 2, 16, -1.2, 1.2); ctx.stroke();
    ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(cx + 20, cy - 17); ctx.lineTo(cx + 20, cy + 13); ctx.stroke();
  } else if (unit.cls === "mage" || unit.cls === "hexer") {
    ctx.beginPath(); ctx.moveTo(cx + 14 * dir, cy + 18); ctx.lineTo(cx + 18 * dir, cy - 22); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx + 18 * dir, cy - 25, 6, 0, Math.PI * 2); ctx.fill();
  } else if (unit.cls === "cleric") {
    ctx.beginPath(); ctx.moveTo(cx + 14, cy + 20); ctx.lineTo(cx + 14, cy - 26); ctx.stroke();
    ctx.fillRect(cx + 8, cy - 22, 12, 3);
  } else if (unit.cls === "stinger") {
    ctx.beginPath(); ctx.moveTo(cx - 8, cy - 8); ctx.lineTo(cx - 26, cy - 24); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + 8, cy - 8); ctx.lineTo(cx + 24, cy - 24); ctx.stroke();
  } else if (unit.cls === "boss") {
    for (const ox of [-8, 0, 8]) { ctx.beginPath(); ctx.moveTo(cx + ox, cy - 24); ctx.lineTo(cx + ox * 1.4, cy - 36); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(cx - 16, cy + 6); ctx.lineTo(cx - 28, cy - 12); ctx.stroke();
  } else {
    ctx.beginPath(); ctx.moveTo(cx - 12 * bulk, cy + 2); ctx.lineTo(cx - 22 * bulk, cy + 14); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + 12 * bulk, cy + 2); ctx.lineTo(cx + 22 * bulk, cy + 14); ctx.stroke();
  }
  ctx.fillStyle = accent;
  ctx.fillRect(cx - 11 * bulk, cy + 8, 22 * bulk, 4);
}

export function drawBoard(ctx, view) {
  const { game, selected, reach, targets, abilityTiles, hover, cursor, floaters, anim } = view;
  ctx.clearRect(0, 0, COLS * TILE, ROWS * TILE);
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) drawTerrain(ctx, x, y);

  if (reach) for (const t of reach.values()) {
    if (selected && t.x === selected.x && t.y === selected.y) continue;
    ctx.fillStyle = "rgba(110,190,255,.34)";
    ctx.fillRect(t.x * TILE + 3, t.y * TILE + 3, TILE - 6, TILE - 6);
    ctx.fillStyle = "rgba(220,245,255,.9)";
    ctx.beginPath(); ctx.arc(t.x * TILE + TILE / 2, t.y * TILE + TILE / 2, 4, 0, Math.PI * 2); ctx.fill();
  }
  const mark = (u, color) => {
    ctx.strokeStyle = color; ctx.lineWidth = 3;
    ctx.strokeRect(u.x * TILE + 4, u.y * TILE + 4, TILE - 8, TILE - 8);
    ctx.fillStyle = color;
    for (const [ox, oy] of [[4, 4], [TILE - 4, 4], [4, TILE - 4], [TILE - 4, TILE - 4]])
      ctx.fillRect(u.x * TILE + ox - 3, u.y * TILE + oy - 3, 6, 6);
  };
  for (const u of targets || []) mark(u, "#ff5a4a");
  for (const u of abilityTiles || []) mark(u, "#ffb84a");

  if (hover && reach && reach.has(key(hover.x, hover.y)) && view.hoverPath) {
    ctx.strokeStyle = "rgba(255,255,255,.85)"; ctx.lineWidth = 3; ctx.setLineDash([6, 5]);
    ctx.beginPath();
    view.hoverPath.forEach((p, i) => {
      const px = p.x * TILE + TILE / 2, py = p.y * TILE + TILE / 2;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    ctx.stroke(); ctx.setLineDash([]);
  }

  const units = [...game.units].filter((u) => u.alive).sort((a, b) => a.y - b.y);
  for (const u of units) {
    let px = u.x * TILE + TILE / 2, py = u.y * TILE + TILE / 2 + 4;
    if (anim && anim.unit === u) { px = anim.x; py = anim.y; }
    const spent = u.side === "hero" && game.phase === "player" && u.acted;
    ctx.globalAlpha = spent ? 0.45 : 1;
    // team ring
    ctx.strokeStyle = u.side === "hero" ? "#6ec1ff" : "#ff6a5a"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(px, py + 20, 19, 8, 0, 0, Math.PI * 2); ctx.stroke();
    drawFigure(ctx, u, px, py);
    ctx.globalAlpha = 1;
    // HP bar + class initial
    const w = 40, frac = Math.max(0, u.hp / u.maxHp);
    ctx.fillStyle = "rgba(0,0,0,.65)"; ctx.fillRect(px - w / 2, py - 44, w, 7);
    ctx.fillStyle = frac > 0.5 ? "#7fd069" : frac > 0.25 ? "#ffb84a" : "#ff5a4a";
    ctx.fillRect(px - w / 2 + 1, py - 43, (w - 2) * frac, 5);
    ctx.fillStyle = "#fff"; ctx.font = "bold 10px system-ui"; ctx.textAlign = "center";
    ctx.fillText(`${u.hp}`, px, py - 47);
    if (selected === u) {
      ctx.strokeStyle = "#ffe28a"; ctx.lineWidth = 3;
      ctx.strokeRect(u.x * TILE + 2, u.y * TILE + 2, TILE - 4, TILE - 4);
    }
    if (u.side === "hero" && game.phase === "player" && !u.acted && selected !== u) {
      ctx.fillStyle = "#ffe28a";
      ctx.beginPath(); ctx.arc(px + 22, py - 34, 5, 0, Math.PI * 2); ctx.fill();
    }
  }

  if (cursor) {
    ctx.strokeStyle = "rgba(255,255,255,.9)"; ctx.lineWidth = 2;
    ctx.strokeRect(cursor.x * TILE + 6, cursor.y * TILE + 6, TILE - 12, TILE - 12);
  }
  for (const f of floaters || []) {
    ctx.font = "bold 22px system-ui"; ctx.textAlign = "center";
    ctx.fillStyle = "rgba(0,0,0,.7)"; ctx.fillText(f.text, f.x + 2, f.y - f.t * 34 + 2);
    ctx.fillStyle = f.color; ctx.fillText(f.text, f.x, f.y - f.t * 34);
  }
  if (game.phase === "enemy") {
    ctx.fillStyle = "rgba(60,10,10,.18)"; ctx.fillRect(0, 0, COLS * TILE, ROWS * TILE);
  }
}

export { CLASSES };
