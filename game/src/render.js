// Ronda Senja — canvas rendering: dusk village board, units, overlays, juice.
import { COLS, ROWS, TILE, MAP_ROWS, CLASSES } from './config.js';
import { alive, key } from './engine.js';

export const floaters = [];
export const particles = [];
export function addFloater(x, y, text, color) {
  floaters.push({ x, y, text, color, life: 1 });
}
export function burst(x, y, color, n = 14) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = 0.6 + Math.random() * 2.2;
    particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1, life: 1, color });
  }
}

function tileBase(ctx, ch, x, y) {
  const px = x * TILE, py = y * TILE;
  const checker = (x + y) % 2 === 0;
  if (ch === '~') {
    ctx.fillStyle = checker ? '#7d9b76' : '#74916c';
    ctx.fillRect(px, py, TILE, TILE);
    ctx.fillStyle = 'rgba(120,180,200,0.55)';
    ctx.fillRect(px + 4, py + 10, TILE - 8, 14);
    ctx.fillRect(px + 4, py + 40, TILE - 8, 14);
    ctx.strokeStyle = 'rgba(90,140,90,0.8)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
      const gx = px + 12 + i * 14;
      ctx.beginPath(); ctx.moveTo(gx, py + 66); ctx.lineTo(gx + 3, py + 50); ctx.stroke();
    }
  } else if (ch === '=') {
    ctx.fillStyle = checker ? '#c9a876' : '#c09e6c';
    ctx.fillRect(px, py, TILE, TILE);
    ctx.fillStyle = 'rgba(120,90,50,0.35)';
    ctx.beginPath(); ctx.arc(px + 22, py + 30, 5, 0, 7); ctx.arc(px + 56, py + 54, 6, 0, 7); ctx.fill();
  } else {
    ctx.fillStyle = checker ? '#8fbf6f' : '#84b465';
    ctx.fillRect(px, py, TILE, TILE);
    ctx.fillStyle = 'rgba(255,255,255,0.13)';
    ctx.beginPath(); ctx.arc(px + 18 + ((x * 37 + y * 17) % 44), py + 20 + ((x * 13 + y * 29) % 40), 3, 0, 7); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(46,74,38,0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
}

function drawTree(ctx, x, y) {
  const px = x * TILE, py = y * TILE;
  ctx.fillStyle = '#6b4a2f';
  ctx.fillRect(px + 36, py + 48, 9, 22);
  for (const [ox, oy, r, c] of [[40, 30, 26, '#2f6b3a'], [24, 42, 18, '#3a7d46'], [56, 42, 18, '#357544']]) {
    ctx.fillStyle = c;
    ctx.beginPath(); ctx.arc(px + ox, py + oy, r, 0, 7); ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,220,130,0.85)';
  ctx.beginPath(); ctx.arc(px + 30, py + 26, 3, 0, 7); ctx.arc(px + 52, py + 38, 3, 0, 7); ctx.fill();
}

function drawHouse(ctx, x, y) {
  const px = x * TILE, py = y * TILE;
  ctx.fillStyle = '#a9744f';
  ctx.fillRect(px + 10, py + 34, 60, 38);
  ctx.fillStyle = '#8c3b2e';
  ctx.beginPath();
  ctx.moveTo(px + 4, py + 38); ctx.lineTo(px + 40, py + 8); ctx.lineTo(px + 76, py + 38);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffd97a';
  ctx.fillRect(px + 20, py + 46, 13, 13);
  ctx.fillRect(px + 48, py + 46, 13, 13);
  ctx.fillStyle = '#5d3a22';
  ctx.fillRect(px + 35, py + 50, 11, 22);
}

function drawRock(ctx, x, y) {
  const px = x * TILE, py = y * TILE;
  ctx.fillStyle = '#8d99ae';
  ctx.beginPath();
  ctx.moveTo(px + 12, py + 66); ctx.lineTo(px + 24, py + 30); ctx.lineTo(px + 48, py + 18);
  ctx.lineTo(px + 68, py + 40); ctx.lineTo(px + 70, py + 66);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath();
  ctx.moveTo(px + 24, py + 30); ctx.lineTo(px + 48, py + 18); ctx.lineTo(px + 52, py + 44); ctx.lineTo(px + 34, py + 48);
  ctx.closePath(); ctx.fill();
}

// Distinct silhouettes per class: shield, bow, leaf staff, spear, hood, sling, fists, crown.
function drawUnit(ctx, unit, time) {
  const c = CLASSES[unit.cls];
  const bob = Math.sin(time / 420 + unit.id * 1.7) * 2;
  const shakeX = unit.shake > 0 ? Math.sin(time / 24) * 4 * unit.shake : 0;
  const cx = unit.px * TILE + TILE / 2 + shakeX;
  const cy = unit.py * TILE + TILE / 2 + bob;
  const done = unit.side === 'hero' && unit.acted;
  ctx.save();
  if (done) ctx.globalAlpha = 0.55;
  // shadow + team ring
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath(); ctx.ellipse(cx, cy + 27, 22, 7, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = unit.side === 'hero' ? '#ffd166' : '#ef476f';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(cx, cy + 27, 23, 8, 0, 0, 7); ctx.stroke();
  // body cloak
  ctx.fillStyle = unit.flash > 0.4 ? '#ffffff' : c.color;
  ctx.beginPath();
  ctx.moveTo(cx - 17, cy + 27); ctx.quadraticCurveTo(cx - 15, cy - 6, cx, cy - 12);
  ctx.quadraticCurveTo(cx + 15, cy - 6, cx + 17, cy + 27);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = c.dark;
  ctx.fillRect(cx - 17, cy + 18, 34, 9);
  // head
  ctx.fillStyle = '#f2c79b';
  ctx.beginPath(); ctx.arc(cx, cy - 18, 12, 0, 7); ctx.fill();
  ctx.fillStyle = '#2b2118';
  ctx.beginPath(); ctx.arc(cx - 4, cy - 19, 1.8, 0, 7); ctx.arc(cx + 4, cy - 19, 1.8, 0, 7); ctx.fill();
  ctx.strokeStyle = '#2b2118'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(cx, cy - 13, 4, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
  // class gear
  ctx.lineWidth = 4; ctx.lineCap = 'round';
  if (unit.cls === 'guard') {
    ctx.fillStyle = '#d9e2ec';
    ctx.beginPath();
    ctx.moveTo(cx + 14, cy - 8); ctx.lineTo(cx + 30, cy - 4); ctx.lineTo(cx + 28, cy + 18);
    ctx.lineTo(cx + 20, cy + 26); ctx.lineTo(cx + 13, cy + 16);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#3e7cb1'; ctx.fillRect(cx + 18, cy + 2, 7, 12);
  } else if (unit.cls === 'archer') {
    ctx.strokeStyle = '#7a4a21';
    ctx.beginPath(); ctx.arc(cx + 18, cy + 2, 17, -1.25, 1.25); ctx.stroke();
    ctx.strokeStyle = '#f1fa8c'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(cx + 23, cy - 14); ctx.lineTo(cx + 23, cy + 18); ctx.stroke();
  } else if (unit.cls === 'healer') {
    ctx.strokeStyle = '#7a4a21';
    ctx.beginPath(); ctx.moveTo(cx + 20, cy + 24); ctx.lineTo(cx + 24, cy - 22); ctx.stroke();
    ctx.fillStyle = '#57cc99';
    ctx.beginPath(); ctx.ellipse(cx + 25, cy - 26, 7, 11, 0.5, 0, 7); ctx.fill();
  } else if (unit.cls === 'spear') {
    ctx.strokeStyle = '#7a4a21';
    ctx.beginPath(); ctx.moveTo(cx + 16, cy + 26); ctx.lineTo(cx + 28, cy - 26); ctx.stroke();
    ctx.fillStyle = '#e9ecef';
    ctx.beginPath();
    ctx.moveTo(cx + 28, cy - 36); ctx.lineTo(cx + 33, cy - 24); ctx.lineTo(cx + 24, cy - 23);
    ctx.closePath(); ctx.fill();
  } else if (unit.cls === 'boss') {
    ctx.fillStyle = '#ffd700';
    ctx.beginPath();
    ctx.moveTo(cx - 12, cy - 26); ctx.lineTo(cx - 8, cy - 38); ctx.lineTo(cx - 2, cy - 28);
    ctx.lineTo(cx + 3, cy - 40); ctx.lineTo(cx + 8, cy - 28); ctx.lineTo(cx + 13, cy - 37);
    ctx.lineTo(cx + 13, cy - 24); ctx.lineTo(cx - 12, cy - 24);
    ctx.closePath(); ctx.fill();
  } else if (unit.cls === 'thief') {
    ctx.fillStyle = '#343a40';
    ctx.beginPath(); ctx.arc(cx, cy - 20, 13, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = '#e9ecef';
    ctx.beginPath(); ctx.moveTo(cx + 16, cy + 12); ctx.lineTo(cx + 27, cy - 2); ctx.stroke();
  } else if (unit.cls === 'brute') {
    ctx.fillStyle = '#f2c79b';
    ctx.beginPath(); ctx.arc(cx - 20, cy + 4, 9, 0, 7); ctx.arc(cx + 20, cy + 4, 9, 0, 7); ctx.fill();
  } else if (unit.cls === 'slinger') {
    ctx.strokeStyle = '#5d3a22';
    ctx.beginPath(); ctx.arc(cx + 20, cy - 4, 12, -0.6, 2.4); ctx.stroke();
    ctx.fillStyle = '#adb5bd';
    ctx.beginPath(); ctx.arc(cx + 28, cy - 14, 5, 0, 7); ctx.fill();
  }
  ctx.restore();
  // HP bar + name
  const w = 46;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(cx - w / 2, cy - 46, w, 7);
  ctx.fillStyle = unit.hp / unit.maxHp > 0.35 ? '#57cc99' : '#ef476f';
  ctx.fillRect(cx - w / 2 + 1, cy - 45, (w - 2) * Math.max(0, unit.hp / unit.maxHp), 5);
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  const label = `${c.icon} ${unit.name.split(' ')[0]} ${unit.hp}`;
  const tw = ctx.measureText(label).width + 8;
  ctx.fillRect(cx - tw / 2, cy + 30, tw, 15);
  ctx.fillStyle = '#fff';
  ctx.fillText(label, cx, cy + 41);
  if (unit.stunned > 0) {
    ctx.font = '16px system-ui';
    ctx.fillText('💫', cx + 18, cy - 34);
  }
}

export function drawBoard(ctx, view, time) {
  const { state, selected, reach, attackTiles, abilityTiles, hover, cursor, projectile } = view;
  ctx.clearRect(0, 0, COLS * TILE, ROWS * TILE);
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) tileBase(ctx, MAP_ROWS[y][x], x, y);
  }
  // movement overlay (translucent, never hides the board)
  if (reach) {
    for (const node of reach.values()) {
      if (node.cost === 0) continue;
      ctx.fillStyle = 'rgba(80,180,255,0.34)';
      ctx.fillRect(node.x * TILE + 3, node.y * TILE + 3, TILE - 6, TILE - 6);
      ctx.strokeStyle = 'rgba(160,220,255,0.85)';
      ctx.lineWidth = 2;
      ctx.strokeRect(node.x * TILE + 4, node.y * TILE + 4, TILE - 8, TILE - 8);
    }
  }
  if (abilityTiles) {
    for (const t of abilityTiles) {
      ctx.fillStyle = 'rgba(255,190,60,0.42)';
      ctx.fillRect(t.x * TILE + 3, t.y * TILE + 3, TILE - 6, TILE - 6);
    }
  }
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const ch = MAP_ROWS[y][x];
      if (ch === 'T') drawTree(ctx, x, y);
      if (ch === 'H') drawHouse(ctx, x, y);
      if (ch === 'R') drawRock(ctx, x, y);
    }
  }
  if (attackTiles) {
    for (const t of attackTiles) {
      ctx.strokeStyle = '#ef476f';
      ctx.lineWidth = 4;
      ctx.strokeRect(t.x * TILE + 5, t.y * TILE + 5, TILE - 10, TILE - 10);
      ctx.fillStyle = 'rgba(239,71,111,0.18)';
      ctx.fillRect(t.x * TILE + 3, t.y * TILE + 3, TILE - 6, TILE - 6);
    }
  }
  const sorted = state.units.filter(alive).slice().sort((a, b) => a.py - b.py);
  for (const unit of sorted) drawUnit(ctx, unit, time);
  if (selected && alive(selected)) {
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 4;
    const pulse = 3 + Math.sin(time / 180) * 2;
    ctx.strokeRect(selected.x * TILE + pulse, selected.y * TILE + pulse, TILE - pulse * 2, TILE - pulse * 2);
  }
  if (hover) {
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 2;
    ctx.strokeRect(hover.x * TILE + 2, hover.y * TILE + 2, TILE - 4, TILE - 4);
  }
  if (cursor) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 6]);
    ctx.strokeRect(cursor.x * TILE + 6, cursor.y * TILE + 6, TILE - 12, TILE - 12);
    ctx.setLineDash([]);
  }
  if (projectile) {
    ctx.strokeStyle = '#ffe66d';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(projectile.x1, projectile.y1);
    ctx.lineTo(projectile.x2, projectile.y2);
    ctx.stroke();
    ctx.fillStyle = '#fff3b0';
    ctx.beginPath(); ctx.arc(projectile.x2, projectile.y2, 6, 0, 7); ctx.fill();
  }
  // dusk vignette
  const grad = ctx.createRadialGradient(400, 300, 260, 400, 320, 620);
  grad.addColorStop(0, 'rgba(255,140,60,0)');
  grad.addColorStop(1, 'rgba(40,16,60,0.34)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, COLS * TILE, ROWS * TILE);
  // particles + floaters
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx; p.y += p.vy; p.vy += 0.08; p.life -= 0.03;
    if (p.life <= 0) { particles.splice(i, 1); continue; }
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, 4, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'center';
  for (let i = floaters.length - 1; i >= 0; i--) {
    const f = floaters[i];
    f.y -= 0.55; f.life -= 0.016;
    if (f.life <= 0) { floaters.splice(i, 1); continue; }
    ctx.globalAlpha = Math.min(1, f.life * 1.6);
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.strokeStyle = 'rgba(0,0,0,0.7)'; ctx.lineWidth = 5;
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
  void key;
}
