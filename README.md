# Ember Rush GP

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/anggianugrah214-eng/best-racing-game-20261202-2000/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/anggianugrah214-eng/best-racing-game-20261202-2000/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

A top-down 2D circuit racing game that plays offline in a desktop browser
from its own static files — no network requests, no libraries, just canvas,
ES modules and synthesized WebAudio.

Pick a track, pick a car, and race seven rivals over three laps. Brake early
for the corners, drift through them, grab nitro pads, and mind the grass:
off the asphalt you are slow, and the pack will not wait.

## The race

- **3 tracks that play differently** — Sunset Loop, Neon Harbor and Pine
  Ridge, each with its own shape, surface and decorations.
- **3 cars with different handling** — Comet GT (balanced all-rounder),
  Falcon S (top speed, loose tail), Terra X (grippy, launches hard).
- **7 AI rivals** with rubber-banding, so the field stays a race to the
  line instead of a procession.
- **3-lap races** with a countdown start, positions, lap times, a results
  screen and a saved best lap.
- **Feel** — the camera pulls back as speed rises, with speed lines, drift
  smoke, skid marks, wall-scrape sparks, and synthesized engine, skid and
  countdown sounds.

## Controls

| Key | Action |
| --- | --- |
| Up / W | Accelerate |
| Down / S | Brake / reverse |
| Left / Right, A / D | Steer |
| Space | Drift (handbrake) |
| P or Esc | Pause |
| Enter | Confirm / start |
| Mouse | Menu buttons |

## Play it

Serve `game/` with any static server and open `game/index.html`, for
example:

```sh
cd game && python3 -m http.server 8080
# open http://localhost:8080
```

Screenshot scenes (used for the entry's screenshots) are staged with a
query string — the same seed always gives the same frame:

```
game/index.html?shot=menu&seed=7
game/index.html?shot=race&seed=7
game/index.html?shot=finish&seed=7
```

## Handing it in

`main.ts` (Node 22, standard library only) copies `game/` and
`screenshots/` to the output directory and writes `dossier.json` with
`buildDossier` from `vendor/makefun-game.ts`:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Credits

An original game: original tracks, cars, names, art and sounds. Built for
the make.fun bounty `best-racing-game-20261202-2000` under
[@anggianugrah214-eng](https://make.fun/u/anggianugrah214-eng). MIT licensed.
