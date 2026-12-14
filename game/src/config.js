// Ronda Senja — data: terrain, unit classes, and the village map.
// Survey notes (structure only): canonical tactics = grid + movement range,
// attack range, cover terrain, flanking, turn order, focus fire, healers
// who must stay close but safe, and a map objective that ends.
export const COLS = 10;
export const ROWS = 8;
export const TILE = 80;

export const TERRAIN = {
  '.': { name: 'Padang rumput', cost: 1, cover: 0, block: false },
  '=': { name: 'Jalan desa', cost: 1, cover: 0, block: false },
  '~': { name: 'Sawah becek', cost: 2, cover: 0, block: false },
  T: { name: 'Pohon rindang', cost: 2, cover: 2, block: false },
  R: { name: 'Batu besar', cost: 99, cover: 2, block: true },
  H: { name: 'Rumah warga', cost: 99, cover: 2, block: true },
};

export const MAP_ROWS = [
  '..........',
  '.TT....RR.',
  '..~~..~~..',
  '.H..==..H.',
  '....==....',
  '.~~.==.~~.',
  '..T....T..',
  '..........',
];

export const CLASSES = {
  guard: {
    label: 'Penjaga', icon: '🛡', hp: 32, move: 4, range: [1, 1], dmg: 9, acc: 92, speed: 5,
    ability: { name: 'Hantam Perisai', desc: '4 dmg + musuh pusing (lewat 1 giliran)', cooldown: 3 },
    color: '#3e7cb1', dark: '#274e73',
  },
  archer: {
    label: 'Pemanah', icon: '🏹', hp: 19, move: 4, range: [2, 3], dmg: 8, acc: 87, speed: 8,
    ability: { name: 'Hujan Panah', desc: '4 dmg ke area silang di titik target', cooldown: 3 },
    color: '#4c956c', dark: '#2f5d43',
  },
  healer: {
    label: 'Penyembuh', icon: '🌿', hp: 18, move: 4, range: [1, 1], dmg: 4, acc: 90, speed: 7,
    ability: { name: 'Ramuan Pulih', desc: 'Pulihkan 9 HP kawan dalam jarak 3', cooldown: 2 },
    color: '#e9c46a', dark: '#9a7b2d',
  },
  spear: {
    label: 'Pemburu Tombak', icon: '🔱', hp: 24, move: 5, range: [1, 2], dmg: 7, acc: 90, speed: 9,
    ability: { name: 'Tusukan Menembus', desc: '9 dmg jarak 2, abaikan cover', cooldown: 3 },
    color: '#9b5de5', dark: '#5f3796',
  },
  thief: {
    label: 'Pencuri', icon: '🗡', hp: 11, move: 5, range: [1, 1], dmg: 4, acc: 88, speed: 10,
    ability: null, color: '#6c757d', dark: '#343a40',
  },
  slinger: {
    label: 'Pelempar Batu', icon: '🪨', hp: 12, move: 4, range: [2, 3], dmg: 4, acc: 82, speed: 6,
    ability: null, color: '#8a6d4b', dark: '#54402a',
  },
  brute: {
    label: 'Preman Pasar', icon: '👊', hp: 25, move: 3, range: [1, 1], dmg: 7, acc: 84, speed: 3,
    ability: null, color: '#b23a48', dark: '#6e2230',
  },
  boss: {
    label: 'Kepala Gerombolan', icon: '👑', hp: 30, move: 3, range: [1, 1], dmg: 8, acc: 88, speed: 4,
    ability: null, color: '#7f1d3a', dark: '#4a1022',
  },
};

export const HERO_SPAWNS = [
  { cls: 'guard', name: 'Bimo', x: 1, y: 6 },
  { cls: 'archer', name: 'Sari', x: 0, y: 5 },
  { cls: 'healer', name: 'Ningsih', x: 1, y: 7 },
  { cls: 'spear', name: 'Rizki', x: 2, y: 6 },
];

export const ENEMY_SPAWNS = [
  { cls: 'thief', name: 'Pencuri A', x: 8, y: 1 },
  { cls: 'slinger', name: 'Pelempar A', x: 9, y: 2 },
  { cls: 'thief', name: 'Pencuri B', x: 7, y: 3 },
  { cls: 'brute', name: 'Preman', x: 8, y: 4 },
  { cls: 'slinger', name: 'Pelempar B', x: 9, y: 5 },
  { cls: 'boss', name: 'Juragan Gelap', x: 9, y: 0 },
];

export const STORY =
  'Senja turun, gerombolan Juragan Gelap menyusup ke desa. ' +
  'Regu ronda — Bimo, Sari, Ningsih, Rizki — harus mengusir mereka sebelum malam pekat. ' +
  'Manfaatkan pohon dan rumah sebagai cover, kepung dari dua sisi untuk flank, jaga penyembuhmu.';
