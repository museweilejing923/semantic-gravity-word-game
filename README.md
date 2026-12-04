# semantic-gravity-word-game

[![make.fun · u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/museweilejing923/semantic-gravity-word-game/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/museweilejing923/semantic-gravity-word-game/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

**Semantic Gravity** is a word game judged twice: by its letters and by its
meaning. Guess a hidden five-letter word. Letter tiles tell you about the
spelling — green for the right slot, amber for a letter that belongs
elsewhere. The gravity meter tells you about the meaning: every guess gets a
pull score from 0 (deep space) to 100 (exact), computed from shared category,
shared scene and cousin links in an offline bank of 320 tagged words across
12 categories. A guess can spell cold and mean hot — PEACH against a hidden
APPLE reads pull 69, HOT, because both are orchard fruit. Hotter guesses
unlock a clue ladder (category → scene → close cousin → echo), so playing
well literally buys information. And the orbit combo rewards a hot streak:
two hotter guesses in a row is a SLINGSHOT (+50), three locks the orbit
(+150 and a letter beacon reveals a slot), with every guess plotted as a
dot spiralling into the gravity well.

Bounty: https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01

## How to play

- **Guess**: type any five-letter word from the bank and press ENTER (the
  on-screen keyboard works with the mouse too).
- **Read both signals**: letter tiles for spelling, the gravity meter for
  meaning — pull number, temperature band (FREEZING to BURNING), trend arrow,
  and a chart of your pull path.
- **Unlock clues**: your best pull opens the ladder — category at 20, scene
  at 45, a close cousin word at 65, an echo (sounds-like) at 82.
- **Orbit combo**: hotter guesses in a row build the streak — 2 is a
  SLINGSHOT (+50), 3 is an ORBIT LOCK (+150 and a letter beacon reveals a
  slot you have not hit yet). A colder guess resets the streak.
- **Modes**: CHILL (10 guesses), CLASSIC (8, the daily field), GRAVITY (6
  guesses, and clue thresholds drift +3 per guess — dawdle and the field
  slips away).
- **Daily word**: everyone gets the same word each date; practice words are
  random. Wins build a streak; the end screen scores the round with an
  itemised breakdown (base, leftover guesses, heat, clues, orbit combo),
  grades it S/A/B/C/D, and deals a share card showing your letter path and
  pull path side by side.

## Run it

Serve `game/` with any static file server and open `index.html` in desktop
Chrome; the game runs fully offline. To produce the make.fun hand-in output:

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Screenshots are staged by the game itself: open
`game/index.html?shot=cover&seed=1` (also `play`, `unlock`, `finish`) and
capture the frozen frame. `shots.json` lists the four scenes.

## Layout

- `game/src/words.js` — the 320-word bank, each word tagged with category,
  scene, close cousin and echo
- `game/src/semantics.js` — semantic pull, temperature bands, clue ladder,
  letter states
- `game/src/engine.js` — modes, daily seed, round state, orbit combo
  (slingshot/orbit lock/letter beacons), itemised scoring, grades, streak
  ledger, share card
- `game/src/render.js` — cover, play and end screens (grid, gravity meter
  with the orbit well, clue ladder, combo pips, keyboard)
- `game/src/input.js`, `game/src/audio.js` — keyboard/mouse intents,
  synthesized pull tones
- `game/src/shots.js` — deterministic screenshot scenes
- `main.ts` — copies `game/` and `screenshots/` to the output and writes
  `dossier.json` with the vendored `vendor/makefun-game.ts`
