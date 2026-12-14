// Ronda Senja — tactics engine: pathfinding, cover, flanking, combat, AI.
import { COLS, ROWS, TERRAIN, MAP_ROWS, CLASSES, HERO_SPAWNS, ENEMY_SPAWNS } from './config.js';

let seed = 20261214;
export function setSeed(value) { seed = value >>> 0; }
export function rand() {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
}

export const key = (x, y) => x + ',' + y;
export const inBounds = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
export const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
export const tileAt = (x, y) => TERRAIN[MAP_ROWS[y][x]];

let nextId = 1;
function makeUnit(spawn, side) {
  const c = CLASSES[spawn.cls];
  return {
    id: nextId++, side, cls: spawn.cls, name: spawn.name, x: spawn.x, y: spawn.y,
    hp: c.hp, maxHp: c.hp, moved: false, acted: false, stunned: 0, cooldown: 0,
    px: spawn.x, py: spawn.y, shake: 0, flash: 0,
  };
}

export function newBattle() {
  nextId = 1;
  return {
    units: [
      ...HERO_SPAWNS.map((s) => makeUnit(s, 'hero')),
      ...ENEMY_SPAWNS.map((s) => makeUnit(s, 'enemy')),
    ],
    round: 1, phase: 'hero', over: null, log: [],
  };
}

export const alive = (u) => u.hp > 0;
export const unitAt = (state, x, y) =>
  state.units.find((u) => alive(u) && u.x === x && u.y === y) || null;
export const heroes = (state) => state.units.filter((u) => u.side === 'hero' && alive(u));
export const enemies = (state) => state.units.filter((u) => u.side === 'enemy' && alive(u));

// Dijkstra over terrain costs; occupied tiles block passage and landing.
export function reachableTiles(state, unit) {
  const budget = CLASSES[unit.cls].move;
  const best = new Map([[key(unit.x, unit.y), { x: unit.x, y: unit.y, cost: 0, from: null }]]);
  const queue = [best.get(key(unit.x, unit.y))];
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const cur = queue.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = cur.x + dx, y = cur.y + dy;
      if (!inBounds(x, y)) continue;
      const t = tileAt(x, y);
      if (t.block) continue;
      const occupant = unitAt(state, x, y);
      if (occupant && occupant.id !== unit.id) continue;
      const cost = cur.cost + t.cost;
      if (cost > budget) continue;
      const old = best.get(key(x, y));
      if (!old || cost < old.cost) {
        const node = { x, y, cost, from: cur };
        best.set(key(x, y), node);
        queue.push(node);
      }
    }
  }
  return best;
}

export function pathTo(reach, x, y) {
  const path = [];
  let node = reach.get(key(x, y));
  while (node) { path.unshift({ x: node.x, y: node.y }); node = node.from; }
  return path;
}

// Cover: standing in trees, or hugging a house/rock, blunts ranged fire.
export function coverOf(state, unit) {
  let cover = tileAt(unit.x, unit.y).cover;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const x = unit.x + dx, y = unit.y + dy;
    if (inBounds(x, y) && tileAt(x, y).block) cover = Math.max(cover, 2);
  }
  return cover;
}

// Flank: an ally of the attacker stands on the opposite side of the target.
export function isFlanking(state, attacker, target) {
  const dx = Math.sign(attacker.x - target.x);
  const dy = Math.sign(attacker.y - target.y);
  if (dx === 0 && dy === 0) return false;
  const other = unitAt(state, target.x - dx, target.y - dy);
  return Boolean(other && other.side === attacker.side && other.id !== attacker.id);
}

export function inRange(unit, target, rangeOverride) {
  const [lo, hi] = rangeOverride || CLASSES[unit.cls].range;
  const d = dist(unit, target);
  return d >= lo && d <= hi;
}

export function attackPreview(state, attacker, target, opts = {}) {
  const c = CLASSES[attacker.cls];
  const ranged = dist(attacker, target) > 1;
  const cover = opts.ignoreCover ? 0 : coverOf(state, target);
  const flank = isFlanking(state, attacker, target);
  let acc = c.acc + (flank ? 15 : 0) - (ranged ? cover * 11 : cover * 4);
  if (tileAt(attacker.x, attacker.y).cover > 0 && ranged) acc += 6; // high cover perch
  acc = Math.max(35, Math.min(98, acc));
  const dmg = Math.max(1, (opts.dmg ?? c.dmg) + (flank ? 2 : 0) - (ranged ? cover : 0));
  return { acc, dmg, cover, flank, ranged, critChance: 10 };
}

export function resolveAttack(state, attacker, target, opts = {}) {
  const p = attackPreview(state, attacker, target, opts);
  const roll = rand() * 100;
  if (roll > p.acc) {
    return { ...p, hit: false, crit: false, dealt: 0,
      why: p.cover > 0 && p.ranged ? 'cover pohon/rumah menghalangi' : 'target menghindar' };
  }
  const crit = rand() * 100 < p.critChance;
  const dealt = Math.round(p.dmg * (crit ? 1.5 : 1));
  target.hp = Math.max(0, target.hp - dealt);
  target.flash = 1; target.shake = 1;
  return { ...p, hit: true, crit, dealt, killed: target.hp <= 0, why: '' };
}

export function targetsInRange(state, unit, sideWanted, rangeOverride) {
  return state.units.filter(
    (u) => alive(u) && u.side === sideWanted && u.id !== unit.id && inRange(unit, u, rangeOverride),
  );
}

// Enemy AI: focus the weakest reachable hero, prefer the healer, use cover.
export function planEnemyTurn(state, unit) {
  if (unit.stunned > 0) return { kind: 'stunned' };
  const reach = reachableTiles(state, unit);
  let best = null;
  for (const tile of reach.values()) {
    const ghost = { ...unit, x: tile.x, y: tile.y };
    for (const hero of heroes(state)) {
      if (!inRange(ghost, hero)) continue;
      const p = attackPreview(state, ghost, hero);
      let score = p.dmg * (p.acc / 100) * 10;
      if (hero.hp <= p.dmg) score += 60;               // finish them
      if (hero.cls === 'healer') score += 18;           // kill the healer
      score += (1 - hero.hp / hero.maxHp) * 14;         // focus fire
      score += coverOf(state, ghost) * 4;               // end in cover
      score -= tile.cost;
      if (!best || score > best.score) best = { score, tile, target: hero };
    }
  }
  if (best) return { kind: 'attack', tile: best.tile, target: best.target };
  // No shot: advance toward the nearest hero, ending in cover if possible.
  let advance = null;
  for (const tile of reach.values()) {
    const nearest = Math.min(...heroes(state).map((h) => Math.abs(h.x - tile.x) + Math.abs(h.y - tile.y)));
    const score = -nearest * 10 + coverOf(state, { ...unit, x: tile.x, y: tile.y }) * 3 - tile.cost;
    if (!advance || score > advance.score) advance = { score, tile };
  }
  return { kind: 'advance', tile: advance ? advance.tile : { x: unit.x, y: unit.y } };
}

export function checkBattleEnd(state) {
  if (enemies(state).length === 0) return 'victory';
  if (heroes(state).length === 0) return 'defeat';
  return null;
}

export function initiativeOrder(state) {
  return state.units.filter(alive).slice().sort(
    (a, b) => CLASSES[b.cls].speed - CLASSES[a.cls].speed || a.id - b.id,
  );
}
