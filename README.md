# 🌇 Ronda Senja — Night Watch Tactics

[![make.fun bounty](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/c/best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/gevakenzie7/ronda-senja-tactics/rank.svg)](https://make.fun/c/best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/gevakenzie7/ronda-senja-tactics/reward.svg)](https://make.fun/c/best-turn-based-tactics-game-20261213-1600)

Entry for the make.fun **Best Turn-Based Tactics Game** bounty ($100 prize pool, 50 paid places):
https://make.fun/c/best-turn-based-tactics-game-20261213-1600

Senja turun, gerombolan Juragan Gelap menyusup ke desa. Pimpin regu ronda —
Bimo sang Penjaga, Sari sang Pemanah, Ningsih sang Penyembuh, Rizki sang
Pemburu Tombak — di grid sawah, pohon, dan rumah warga. Manfaatkan **cover**,
kepung musuh untuk **flank**, jaga penyembuhmu dari incaran AI yang fokus
menghabisi yang terlemah, dan usir keenam gerombolan sebelum malam pekat.

## Fitur

- Grid 10×8 dengan terrain: sawah becek (2 langkah), pohon & rumah (cover), batu penghalang
- 4 kelas hero dengan kemampuan unik: Hantam Perisai (stun), Hujan Panah (area silang),
  Ramuan Pulih (heal), Tusukan Menembus (abaikan cover) — semua dengan cooldown
- Preview serangan: akurasi %, damage, bonus flank, penalti cover, peluang kritis
- Serangan balasan, musuh pusing, AI fokus tembak + incar penyembuh + cari cover
- Urutan giliran, banner fase, catatan pertempuran, animasi gerak/proyektil/partikel, SFX WebAudio
- Mouse + keyboard (panah, Enter, Tab, E, Esc), layar menang/kalah + skor

## Main lokal

Buka `game/index.html` lewat server statis apa pun, misalnya:

```sh
cd game && python3 -m http.server 8080
```

Lalu buka http://localhost:8080 — tanpa network, tanpa build step.

## Struktur

- `game/src/config.js` — terrain, kelas unit, map desa
- `game/src/engine.js` — pathfinding, cover, flank, combat, AI musuh
- `game/src/render.js` — rendering canvas, unit, overlay jangkauan, juice
- `game/src/audio.js` — SFX WebAudio
- `game/src/main.js` — alur giliran, input, kemampuan, fase musuh
- `main.ts` — program penyerahan (salin game/ + screenshots/, tulis dossier.json)

MIT License.
