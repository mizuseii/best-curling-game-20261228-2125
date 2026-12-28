# LANTERN HOUSE CURLING CLUB — 4 ends, 8 stones a side, 3 shot calls, 1 hammer

[![License: MIT](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)
[![make.fun curling game](https://img.shields.io/badge/make.fun-curling%20game-orange.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)
[![JavaScript ES modules](https://img.shields.io/badge/javascript-ES%20modules-yellow.svg)](game/src/main.js)
[![make.fun badge](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)
[![make.fun rank](https://make.fun/badge/best-curling-game-20261228-2125/mizuseii/best-curling-game-20261228-2125/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)
[![make.fun reward](https://make.fun/badge/best-curling-game-20261228-2125/mizuseii/best-curling-game-20261228-2125/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)

Bounty: https://make.fun/bounty/best-curling-game-20261228-2125

A lantern-lit club rink at night: wooden walls, hanging lanterns, a
painted club crest at centre ice, pebbled sheet. You skip the teal-and-amber Lantern stones against
the Crimson AI skip over a full club match — **4 ends, 8 stones a side
every end, 3 shot calls (Draw, Guard, Takeout) and 1 hammer** that changes
hands as ends are won and lost. Everything is drawn and synthesised by the
game's own code: no libraries, no assets, no network requests.

![Cover](screenshots/1-cover.jpg)

## How to play

| Input | Action |
| --- | --- |
| Mouse | aim (the dotted line is the predicted curl curve) |
| 1 / 2 / 3 or buttons | shot call: Draw / Guard / Takeout |
| A / D or Q / E, or buttons | curl direction (in-turn / out-turn) |
| Hold mouse or Space, release | charge the weight meter, throw |
| Hold Space / mouse / S while sliding | sweep: farther and straighter |
| Arrow keys | nudge the aim point |
| H / P / R / M | help / pause / restart / mute |

The weight meter carries guard / draw / takeout reference ticks and an
amber marker for the called shot's suggested weight. The preview curve is
simulated with the real physics, collisions included, so a takeout line
shows exactly which stone you will move — the skill is landing the weight
and knowing when to sweep.

## Rules as enforced

- **Ends and stones:** 4 ends, 8 stones per team per end, alternating
  throws. Tied after 4 ends, one extra end decides it.
- **Scoring:** only stones touching the 12-foot house count. The team with
  the stone closest to the button scores one point per stone closer than
  the opponent's best. Counting stones are ringed in amber.
- **Hammer:** the team that loses an end throws last (the hammer) in the
  next end. A blank end (nobody scores) keeps the hammer where it is.
  You hold the hammer in end 1, by club courtesy.
- **Hog rule:** a thrown stone that stops short of the far hog line
  without touching another stone is removed.
- **Free guard zone:** before the fifth stone of an end, an opponent
  guard sitting between the far hog line and the tee, outside the house,
  cannot be removed from play. If your shot removes one, the shot is
  undone: every stone is restored and the thrown stone is taken away.
- **Out of play:** stones crossing a side line or passing the back line
  are removed.
- **Curl and sweeping:** curl grows as the stone slows, so draws bend
  most near the house. Sweeping cuts friction and mostly straightens the
  line — sweep to carry a draw in, or to hold a takeout on line.
- **The Crimson skip** reads the house, calls draw / guard / takeout /
  freeze, searches deliveries through the same physics, sweeps her own
  stones, and throws with a human wobble so she can be beaten.

The HUD always shows the end, who holds the hammer, the per-end and total
score, and both teams' remaining stones as pips.

## Run it

```sh
node serve.ts            # serves game/ — open the printed localhost URL
node serve.ts --port 8123
```

Hand-in (copies `game/` and `screenshots/` to the output directory and
writes `dossier.json` under the scorer's caps):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Screenshot poses are deterministic: `?shot=cover|aim|sweep|score&seed=7`
(see `shots.json`).

## Structure

- `game/index.html` — the page (1280×720 canvas, no external requests)
- `game/src/config.js` — sheet geometry, rings, physics tuning, rules text
- `game/src/physics-stones.js` — friction, curl, collisions, hog rule,
  free guard zone, scoring, throw simulation for preview and AI
- `game/src/ai-skip.js` — the Crimson skip's shot calling and search
- `game/src/render-sheet.js` — clubhouse, lanterns, ice, house, stones,
  brush trails and sweepers
- `game/src/hud-scoreboard.js` — scoreboard, pips, shot calls, weight meter
- `game/src/input-throw.js` — mouse / keyboard / touch intent
- `game/src/audio-synth.js` — WebAudio granite clicks, rumble, brush hiss
- `game/src/shots-poses.js` — deterministic screenshot poses
- `game/src/main.js` — match state machine and rendering loop
- `main.ts` / `serve.ts` — hand-in program and local static server
- `vendor/makefun-game.ts` — vendored make.fun dossier library (unchanged)
- `screenshots/` — 1-cover, 2-aim, 3-sweep, 4-score (1280×720 JPEG)

MIT licensed; see `LICENSE`.
