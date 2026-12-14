// Ronda Senja — game flow: selection, movement, attacks, abilities, enemy phase.
import { COLS, ROWS, TILE, CLASSES, STORY } from './config.js';
import {
  newBattle, alive, heroes, enemies, unitAt, reachableTiles, pathTo, key,
  attackPreview, resolveAttack, targetsInRange, planEnemyTurn, checkBattleEnd,
  initiativeOrder, dist, setSeed,
} from './engine.js';
import { drawBoard, addFloater, burst } from './render.js';
import { sfx, setMuted, isMuted } from './audio.js';

const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
const el = (id) => document.getElementById(id);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let state = newBattle();
let selected = null;
let reach = null;
let hover = null;
let cursor = { x: 1, y: 6 };
let abilityMode = false;
let busy = false;
let projectile = null;

function log(text) {
  state.log.unshift(text);
  state.log = state.log.slice(0, 30);
  el('log').innerHTML = state.log.map((line) => `<li>${line}</li>`).join('');
}

function attackTiles() {
  if (!selected || selected.acted || abilityMode) return null;
  return targetsInRange(state, selected, 'enemy').map((u) => ({ x: u.x, y: u.y }));
}

function abilityTiles() {
  if (!selected || !abilityMode) return null;
  const tiles = [];
  if (selected.cls === 'archer') {
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      const d = Math.abs(x - selected.x) + Math.abs(y - selected.y);
      if (d >= 1 && d <= 3) tiles.push({ x, y });
    }
  } else if (selected.cls === 'healer') {
    for (const u of heroes(state)) if (dist(selected, u) <= 3) tiles.push({ x: u.x, y: u.y });
  } else {
    const range = selected.cls === 'spear' ? [1, 2] : [1, 1];
    for (const u of targetsInRange(state, selected, 'enemy', range)) tiles.push({ x: u.x, y: u.y });
  }
  return tiles;
}

function syncPanel() {
  el('roundBadge').textContent = `Ronde ${state.round}`;
  const phase = el('phaseCard');
  phase.className = state.phase === 'enemy' ? 'enemy' : '';
  el('phaseLabel').textContent =
    state.phase === 'enemy' ? '⚔️ Giliran Gerombolan' : '🌇 Giliran Regu Ronda';
  el('objective').textContent =
    `Kalahkan semua gerombolan (${enemies(state).length} musuh tersisa) • Regu: ${heroes(state).length}/4`;
  el('initiative').innerHTML = initiativeOrder(state).map((u) => {
    const cls = ['chip', u.side, selected && u.id === selected.id ? 'active' : '',
      u.side === 'hero' && u.acted ? 'done' : ''].join(' ');
    return `<span class="${cls}">${CLASSES[u.cls].icon} ${u.name.split(' ')[0]} ${u.hp}❤</span>`;
  }).join('');
  const card = el('unitCard');
  if (selected && alive(selected)) {
    const c = CLASSES[selected.cls];
    card.innerHTML =
      `<span class="big">${c.icon} ${selected.name}</span> — ${c.label}<br>` +
      `<div class="hpbar"><div style="width:${(selected.hp / selected.maxHp) * 100}%"></div></div>` +
      `❤ ${selected.hp}/${selected.maxHp} • 👣 gerak ${c.move} • 🎯 jarak ${c.range[0]}–${c.range[1]} • ⚔ dmg ${c.dmg}<br>` +
      (c.ability
        ? `✨ <b>${c.ability.name}</b>: ${c.ability.desc}` +
          (selected.cooldown > 0 ? ` (cooldown ${selected.cooldown})` : '')
        : 'Musuh — klik untuk menyerang bila berbingkai merah.');
  } else {
    card.textContent = 'Klik unit regu ronda untuk bergerak. Kotak biru = jangkauan gerak, bingkai merah = target serangan.';
  }
  const canAct = selected && selected.side === 'hero' && !selected.acted && state.phase === 'hero' && !busy;
  el('abilityBtn').disabled = !(canAct && CLASSES[selected.cls].ability && selected.cooldown === 0);
  el('abilityBtn').textContent = selected && CLASSES[selected.cls].ability
    ? `✨ ${CLASSES[selected.cls].ability.name}` : '✨ Kemampuan';
  el('waitBtn').disabled = !canAct;
  el('endTurnBtn').disabled = busy || state.phase !== 'hero' || Boolean(state.over);
}

function select(unit) {
  selected = unit;
  abilityMode = false;
  reach = unit && !unit.moved && !unit.acted ? reachableTiles(state, unit) : null;
  if (unit) { cursor = { x: unit.x, y: unit.y }; sfx.select(); }
  syncPanel();
}

async function animateMove(unit, path) {
  sfx.move();
  for (const step of path.slice(1)) {
    const fromX = unit.px, fromY = unit.py;
    for (let t = 0; t <= 1; t += 0.22) {
      unit.px = fromX + (step.x - fromX) * t;
      unit.py = fromY + (step.y - fromY) * t;
      await sleep(26);
    }
    unit.px = step.x; unit.py = step.y;
  }
  unit.x = path[path.length - 1].x;
  unit.y = path[path.length - 1].y;
}

async function animateShot(attacker, target) {
  if (dist(attacker, target) <= 1) { await sleep(160); return; }
  const x1 = attacker.px * TILE + 40, y1 = attacker.py * TILE + 34;
  const x2 = target.px * TILE + 40, y2 = target.py * TILE + 34;
  for (let t = 0; t <= 1; t += 0.18) {
    projectile = { x1, y1, x2: x1 + (x2 - x1) * t, y2: y1 + (y2 - y1) * t - Math.sin(t * Math.PI) * 26 };
    await sleep(30);
  }
  projectile = null;
}

function reportHit(attacker, target, result, verb = 'menyerang') {
  const tx = target.px * TILE + 40, ty = target.py * TILE + 8;
  if (!result.hit) {
    sfx.miss();
    addFloater(tx, ty, 'MELESET!', '#adb5bd');
    log(`💨 ${attacker.name} ${verb} ${target.name} — meleset (${result.acc}%): ${result.why}.`);
    return;
  }
  if (result.crit) sfx.crit(); else sfx.hit();
  burst(tx, ty + 26, result.crit ? '#ffd166' : '#ef476f', result.crit ? 22 : 13);
  addFloater(tx, ty, `${result.crit ? 'KRITIS ' : ''}-${result.dealt}`, result.crit ? '#ffd166' : '#ff5d73');
  log(`${result.crit ? '💥' : '⚔️'} ${attacker.name} ${verb} ${target.name}: ${result.dealt} dmg` +
    `${result.flank ? ' (flank!)' : ''}${result.cover && result.ranged ? ' (cover mengurangi)' : ''}.`);
  if (result.killed) {
    sfx.down();
    burst(tx, ty + 26, '#ffffff', 26);
    addFloater(tx, ty - 24, 'TUMBANG!', '#ffffff');
    log(`☠️ ${target.name} tumbang!`);
  }
}

async function doAttack(attacker, target, opts = {}) {
  await animateShot(attacker, target);
  const result = resolveAttack(state, attacker, target, opts);
  reportHit(attacker, target, result, opts.verb || 'menyerang');
  await sleep(420);
  // Counterattack: a survivor in range strikes back at half strength.
  if (!opts.noCounter && alive(target) && alive(attacker) &&
      dist(target, attacker) >= CLASSES[target.cls].range[0] &&
      dist(target, attacker) <= CLASSES[target.cls].range[1]) {
    await animateShot(target, attacker);
    const counter = resolveAttack(state, target, attacker,
      { dmg: Math.ceil(CLASSES[target.cls].dmg / 2) });
    reportHit(target, attacker, counter, 'membalas');
    await sleep(420);
  }
}

function finishUnit(unit) {
  unit.acted = true;
  if (selected && selected.id === unit.id) select(null);
  syncPanel();
}

async function afterHeroAction() {
  const end = checkBattleEnd(state);
  if (end) return endBattle(end);
  if (heroes(state).every((u) => u.acted)) await enemyPhase();
  syncPanel();
}

async function useAbility(targetTile) {
  const unit = selected;
  const c = CLASSES[unit.cls];
  busy = true; abilityMode = false; syncPanel();
  if (unit.cls === 'archer') {
    log(`🏹 ${unit.name} menghujani panah ke (${targetTile.x + 1},${targetTile.y + 1})!`);
    const victims = enemies(state).filter(
      (u) => Math.abs(u.x - targetTile.x) + Math.abs(u.y - targetTile.y) <= 1);
    if (!victims.length) log('💨 Panah menghujani tanah kosong.');
    for (const victim of victims) {
      await animateShot(unit, victim);
      reportHit(unit, victim, resolveAttack(state, unit, victim, { dmg: 4, noCounter: true }), 'menghujani');
      await sleep(260);
    }
  } else if (unit.cls === 'healer') {
    const ally = unitAt(state, targetTile.x, targetTile.y);
    if (!ally || ally.side !== 'hero') { busy = false; syncPanel(); return; }
    const healed = Math.min(9, ally.maxHp - ally.hp);
    ally.hp += healed;
    sfx.heal();
    burst(ally.px * TILE + 40, ally.py * TILE + 34, '#57cc99', 18);
    addFloater(ally.px * TILE + 40, ally.py * TILE + 8, `+${healed} ❤`, '#57cc99');
    log(`🌿 ${unit.name} memulihkan ${ally.name} +${healed} HP.`);
    await sleep(450);
  } else {
    const target = unitAt(state, targetTile.x, targetTile.y);
    if (!target || target.side !== 'enemy') { busy = false; syncPanel(); return; }
    if (unit.cls === 'guard') {
      await doAttack(unit, target, { dmg: 4, verb: 'menghantam perisai ke' });
      if (alive(target)) { target.stunned = 1; log(`💫 ${target.name} pusing — melewatkan giliran!`); }
    } else {
      await doAttack(unit, target, { dmg: 9, ignoreCover: true, verb: 'menusuk menembus' });
    }
  }
  unit.cooldown = c.ability.cooldown;
  finishUnit(unit);
  busy = false;
  await afterHeroAction();
}

async function showBanner(text, ms = 1050) {
  const banner = el('banner');
  banner.textContent = text;
  banner.hidden = false;
  sfx.turn();
  await sleep(ms);
  banner.hidden = true;
}

async function enemyPhase() {
  if (state.over) return;
  state.phase = 'enemy';
  select(null);
  busy = true;
  syncPanel();
  await showBanner('⚔️ Giliran Gerombolan');
  for (const unit of enemies(state)) {
    if (state.over || !alive(unit)) continue;
    selected = unit;
    syncPanel();
    const plan = planEnemyTurn(state, unit);
    if (plan.kind === 'stunned') {
      unit.stunned -= 1;
      addFloater(unit.px * TILE + 40, unit.py * TILE + 8, '💫 PUSING', '#ffd166');
      log(`💫 ${unit.name} masih pusing, gilirannya lewat.`);
      await sleep(650);
      continue;
    }
    const reachNow = reachableTiles(state, unit);
    const path = pathTo(reachNow, plan.tile.x, plan.tile.y);
    if (path.length > 1) await animateMove(unit, path);
    if (plan.kind === 'attack' && alive(plan.target)) {
      await doAttack(unit, plan.target);
    } else {
      log(`👣 ${unit.name} mendekat mengincar regu ronda.`);
      await sleep(300);
    }
    const end = checkBattleEnd(state);
    if (end) { busy = false; return endBattle(end); }
  }
  state.round += 1;
  state.phase = 'hero';
  for (const hero of heroes(state)) {
    hero.moved = false; hero.acted = false;
    hero.cooldown = Math.max(0, hero.cooldown - 1);
  }
  selected = null;
  busy = false;
  await showBanner(`🌇 Ronde ${state.round} — Regu Ronda`);
  log(`🌇 Ronde ${state.round}: regu ronda bergerak lagi.`);
  syncPanel();
}

function endBattle(result) {
  state.over = result;
  busy = false;
  selected = null;
  const overlay = el('overlay');
  overlay.hidden = false;
  if (result === 'victory') {
    sfx.win();
    const survivors = heroes(state).length;
    el('overlayTitle').textContent = '🏆 Desa Selamat!';
    el('overlayText').textContent =
      `Gerombolan Juragan Gelap terusir dalam ${state.round} ronde. ` +
      `${survivors}/4 anggota ronda masih berdiri. Skor: ${Math.max(100, 1200 - state.round * 90 + survivors * 120)}.`;
    log('🏆 Kemenangan! Desa kembali tenang.');
  } else {
    sfx.lose();
    el('overlayTitle').textContent = '🌑 Malam Pekat Menang';
    el('overlayText').textContent =
      'Regu ronda tumbang. Coba lagi: pakai cover pohon/rumah, kepung untuk flank, dan jaga Ningsih di belakang.';
    log('🌑 Regu ronda tumbang.');
  }
  syncPanel();
}

async function handleTile(x, y) {
  if (busy || state.over || state.phase !== 'hero') return;
  cursor = { x, y };
  const clicked = unitAt(state, x, y);
  if (selected && abilityMode) { await useAbility({ x, y }); return; }
  if (selected && clicked && clicked.side === 'enemy' && !selected.acted &&
      targetsInRange(state, selected, 'enemy').includes(clicked)) {
    busy = true; syncPanel();
    const attacker = selected;
    await doAttack(attacker, clicked);
    finishUnit(attacker);
    busy = false;
    await afterHeroAction();
    return;
  }
  if (clicked && clicked.side === 'hero' && !clicked.acted) { select(clicked); return; }
  if (selected && reach && reach.has(key(x, y)) && !clicked) {
    busy = true; syncPanel();
    const unit = selected;
    await animateMove(unit, pathTo(reach, x, y));
    unit.moved = true;
    reach = null;
    busy = false;
    select(unit);
    reach = null;
    log(`👣 ${unit.name} bergerak ke posisi baru.`);
    syncPanel();
    return;
  }
  if (clicked) select(clicked);
}

function tileFromEvent(event) {
  const rect = canvas.getBoundingClientRect();
  const x = Math.floor((event.clientX - rect.left) / rect.width * COLS);
  const y = Math.floor((event.clientY - rect.top) / rect.height * ROWS);
  return { x: Math.max(0, Math.min(COLS - 1, x)), y: Math.max(0, Math.min(ROWS - 1, y)) };
}

canvas.addEventListener('click', (event) => {
  const t = tileFromEvent(event);
  handleTile(t.x, t.y);
});
canvas.addEventListener('mousemove', (event) => {
  hover = tileFromEvent(event);
  const preview = el('preview');
  const target = unitAt(state, hover.x, hover.y);
  if (selected && target && target.side === 'enemy' && !selected.acted &&
      targetsInRange(state, selected, 'enemy').includes(target)) {
    const p = attackPreview(state, selected, target);
    preview.textContent =
      `🎯 ${selected.name} → ${target.name}: ${p.acc}% kena, ${p.dmg} dmg` +
      `${p.flank ? ' • FLANK +15%!' : ''}${p.cover && p.ranged ? ` • cover musuh -${p.cover * 11}%` : ''}` +
      ` • kritis ${p.critChance}%`;
    preview.className = 'show';
  } else if (selected && target && target.side === 'enemy') {
    preview.textContent = `👀 ${target.name} (${CLASSES[target.cls].label}) ❤${target.hp} — di luar jangkauan ${selected.name}.`;
    preview.className = 'show';
  } else {
    preview.className = '';
  }
});
canvas.addEventListener('mouseleave', () => { hover = null; el('preview').className = ''; });

el('abilityBtn').addEventListener('click', () => {
  if (!selected) return;
  abilityMode = !abilityMode;
  log(abilityMode
    ? `✨ Pilih target ${CLASSES[selected.cls].ability.name} (kotak kuning).`
    : '✨ Kemampuan dibatalkan.');
  syncPanel();
});
el('waitBtn').addEventListener('click', async () => {
  if (!selected || busy) return;
  log(`⏳ ${selected.name} menunggu di posisinya.`);
  finishUnit(selected);
  await afterHeroAction();
});
el('endTurnBtn').addEventListener('click', async () => {
  if (busy || state.phase !== 'hero') return;
  for (const hero of heroes(state)) hero.acted = true;
  await enemyPhase();
});
function restart() {
  state = newBattle();
  selected = null; reach = null; abilityMode = false; busy = false;
  el('overlay').hidden = true;
  el('log').innerHTML = '';
  log('🌇 ' + STORY);
  log('👉 Klik Bimo/Sari/Ningsih/Rizki untuk mulai.');
  syncPanel();
}
el('restartBtn').addEventListener('click', restart);
el('overlayBtn').addEventListener('click', restart);
el('muteBtn').addEventListener('click', () => {
  setMuted(!isMuted());
  el('muteBtn').textContent = isMuted() ? '🔇 Senyap' : '🔊 Suara';
});

document.addEventListener('keydown', async (event) => {
  if (event.key.startsWith('Arrow')) {
    event.preventDefault();
    cursor.x = Math.max(0, Math.min(COLS - 1, cursor.x + (event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0)));
    cursor.y = Math.max(0, Math.min(ROWS - 1, cursor.y + (event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0)));
    hover = { ...cursor };
  } else if (event.key === 'Enter') {
    await handleTile(cursor.x, cursor.y);
  } else if (event.key === 'Tab') {
    event.preventDefault();
    const ready = heroes(state).filter((u) => !u.acted);
    if (ready.length) {
      const idx = selected ? ready.findIndex((u) => u.id === selected.id) : -1;
      select(ready[(idx + 1) % ready.length]);
    }
  } else if (event.key.toLowerCase() === 'e') {
    el('endTurnBtn').click();
  } else if (event.key === 'Escape') {
    abilityMode = false;
    select(null);
  }
});

// Staged scenes for screenshots: real game state, posed mid-battle.
function stageShot(name) {
  setSeed(777);
  const put = (unit, x, y, hp) => {
    unit.x = x; unit.y = y; unit.px = x; unit.py = y;
    if (hp) unit.hp = hp;
  };
  const [bimo, sari, ningsih, rizki] = state.units.filter((u) => u.side === 'hero');
  const foes = state.units.filter((u) => u.side === 'enemy');
  put(bimo, 4, 4); put(sari, 3, 5); put(ningsih, 2, 6); put(rizki, 5, 5, 15);
  put(foes[0], 6, 4, 9); put(foes[1], 7, 2); put(foes[2], 6, 6, 11);
  put(foes[3], 7, 4, 22); put(foes[4], 8, 5); put(foes[5], 8, 1, 28);
  state.round = 3;
  el('log').innerHTML = '';
  log('🌇 Ronde 3: regu ronda bergerak lagi.');
  log('⚔️ Bimo menyerang Preman: 7 dmg (flank!).');
  log('🌿 Ningsih memulihkan Rizki +9 HP.');
  log('💨 Pelempar Batu menyerang Sari — meleset (61%): cover pohon/rumah menghalangi.');
  if (name === 'cover') {
    select(sari);
    const p = attackPreview(state, sari, foes[0]);
    const preview = el('preview');
    preview.textContent = `🎯 Sari → Pencuri A: ${p.acc}% kena, ${p.dmg} dmg • kritis 10%`;
    preview.className = 'show';
    hover = { x: foes[0].x, y: foes[0].y };
  } else if (name === 'ability') {
    select(sari);
    abilityMode = true;
    log('✨ Pilih target Hujan Panah (kotak kuning).');
    syncPanel();
  } else if (name === 'enemy') {
    state.phase = 'enemy';
    bimo.acted = sari.acted = ningsih.acted = rizki.acted = true;
    select(foes[3]);
    const banner = el('banner');
    banner.textContent = '⚔️ Giliran Gerombolan';
    banner.hidden = false;
    log('👑 Juragan Gelap: "Ambil lumbungnya malam ini!"');
    syncPanel();
  } else if (name === 'victory') {
    for (const foe of foes) foe.hp = 0;
    state.round = 6;
    endBattle('victory');
  }
}

const params = new URLSearchParams(location.search);
if (COLS !== 10 || ROWS !== 8) throw new Error('Ronda Senja board must stay 10x8');
restart();
if (params.get('shot')) stageShot(params.get('shot'));
syncPanel();

function frame(time) {
  for (const unit of state.units) {
    unit.shake = Math.max(0, unit.shake - 0.04);
    unit.flash = Math.max(0, unit.flash - 0.05);
  }
  drawBoard(ctx, {
    state, selected, reach: abilityMode ? null : reach,
    attackTiles: attackTiles(), abilityTiles: abilityTiles(),
    hover, cursor, projectile,
  }, time);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Hooks for automated playtesting (not used in normal play).
window.__ronda = {
  get state() { return state; },
  handleTile, select, restart,
  heroes: () => heroes(state), enemies: () => enemies(state),
};
