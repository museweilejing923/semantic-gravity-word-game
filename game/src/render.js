// Semantic Gravity rendering: cover, play and end screens as HTML strings.
// The cover doubles as the how-to-play panel — title, the twist, three
// rules with a worked example, and the mode picker — so a single screenshot
// of it carries the whole game. Play screen: letter grid and keyboard on
// the left, gravity meter and clue ladder on the right.

import { MODES, guessesLeft, shareCard, pullBar } from './engine.js';
import { temperatureBand, clueUnlockLadder, letterStates, semanticPull } from './semantics.js';
import { WORD_INDEX } from './words.js';

const KEY_ROWS = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];

/** One letter tile. `reveal` adds the flip animation with a stagger. */
export function tileHtml(letter, state, revealIndex = -1) {
  const reveal = revealIndex >= 0 ? ` reveal" style="animation-delay:${revealIndex * 90}ms` : '';
  return `<div class="tile ${state}${reveal}">${letter || ''}</div>`;
}

/** A finished guess row: five tiles plus its pull chip. */
export function guessRowHtml(entry, reveal) {
  const tiles = entry.word
    .split('')
    .map((letter, i) => tileHtml(letter, entry.states[i], reveal ? i : -1))
    .join('');
  const band = temperatureBand(entry.pull);
  const trend = entry.trend === 'warmer' ? '▲' : entry.trend === 'colder' ? '▼' : '●';
  return `<div class="guess-row"><div class="tiles">${tiles}</div>
    <div class="pull-chip" style="--band:${band.color}"><b>${entry.pull}</b> ${band.name} ${trend}</div></div>`;
}

/** The row being typed: filled slots, one active slot, empty slots. */
export function inputRowHtml(current) {
  let tiles = '';
  for (let i = 0; i < 5; i += 1) {
    const letter = current[i] || '';
    const state = letter ? 'filled' : i === current.length ? 'active' : 'empty';
    tiles += tileHtml(letter, state);
  }
  return `<div class="guess-row"><div class="tiles">${tiles}</div>
    <div class="pull-chip hint-chip">type + ENTER</div></div>`;
}

/** Blank rows for guesses not yet spent. */
export function emptyRowHtml() {
  return `<div class="guess-row"><div class="tiles">${'<div class="tile empty"></div>'.repeat(5)}</div>
    <div class="pull-chip ghost-chip">·</div></div>`;
}

/** Best-known state per letter across all guesses, for keyboard colouring. */
export function keyboardStates(round) {
  const rank = { miss: 1, near: 2, hit: 3 };
  const best = {};
  for (const entry of round.guesses) {
    entry.word.split('').forEach((letter, i) => {
      const state = entry.states[i];
      if (!best[letter] || rank[state] > rank[best[letter]]) best[letter] = state;
    });
  }
  return best;
}

/** On-screen keyboard: letter keys coloured by what the player has learned. */
export function keyboardHtml(round) {
  const states = keyboardStates(round);
  const rows = KEY_ROWS.map((row, rowIndex) => {
    const keys = row
      .split('')
      .map((letter) => `<button class="key ${states[letter] || ''}" data-key="${letter}">${letter}</button>`)
      .join('');
    const extra =
      rowIndex === 2
        ? `<button class="key wide" data-key="ENTER">ENTER</button>${keys}<button class="key wide" data-key="BACK">⌫</button>`
        : keys;
    return `<div class="key-row">${extra}</div>`;
  }).join('');
  return `<div class="keyboard">${rows}</div>`;
}

/** The gravity meter: pull number, temperature band, trend and the bar. */
export function meterHtml(round) {
  const last = round.guesses[round.guesses.length - 1];
  const pull = last ? last.pull : 0;
  const band = temperatureBand(pull);
  const trend = !last
    ? 'make your first guess'
    : last.trend === 'warmer'
      ? '▲ warmer than last guess'
      : last.trend === 'colder'
        ? '▼ colder than last guess'
        : '● same pull as last guess';
  const path = round.guesses
    .map((entry) => {
      const b = temperatureBand(entry.pull);
      return `<div class="path-bar" title="${entry.word} · ${entry.pull}" style="height:${8 + entry.pull * 0.5}px;background:${b.color}"></div>`;
    })
    .join('');
  return `<section class="panel meter-panel">
    <div class="panel-title">GRAVITY METER</div>
    <div class="meter-readout"><span class="meter-number" style="color:${band.color}">${pull}</span>
      <span class="meter-band" style="color:${band.color}">${last ? band.name : 'NO SIGNAL'}</span></div>
    <div class="meter-track"><div class="meter-fill" style="width:${pull}%;background:${band.color}"></div></div>
    <div class="meter-scale"><span>FREEZING</span><span>COLD</span><span>WARM</span><span>HOT</span><span>BURNING</span></div>
    <div class="meter-trend">${trend}</div>
    <div class="path-chart">${path || '<div class="path-empty">your pull path will chart here</div>'}</div>
    <div class="meter-best">best pull <b>${round.bestPull}</b> · clues unlock as it climbs</div>
  </section>`;
}

/** The clue ladder: four rungs, unlocked ones lit, locked ones priced. */
export function ladderHtml(round, drift) {
  const target = WORD_INDEX.get(round.target.word);
  const rungs = clueUnlockLadder(round.bestPull, drift)
    .map((rung) => {
      const justUnlocked = round.lastUnlocked.some((r) => r.key === rung.key);
      if (rung.unlocked) {
        return `<div class="rung unlocked${justUnlocked ? ' just-unlocked' : ''}">
          <span class="rung-label">${rung.label}</span><span class="rung-text">${rung.text(target)}</span>
          ${justUnlocked ? '<span class="rung-new">NEW</span>' : ''}</div>`;
      }
      return `<div class="rung locked"><span class="rung-label">${rung.label}</span>
        <span class="rung-text">unlocks at pull ${rung.threshold}</span><span class="rung-lock">🔒</span></div>`;
    })
    .join('');
  return `<section class="panel ladder-panel"><div class="panel-title">CLUE LADDER</div>${rungs}
    <div class="ladder-note">hotter guesses buy information</div></section>`;
}

/** Top status strip: mode, guesses left as pips, streak flame, daily tag. */
export function statusHtml(round, ledger) {
  const left = guessesLeft(round);
  const pips = Array.from({ length: round.mode.guesses }, (_, i) =>
    `<span class="pip${i < round.guesses.length ? ' spent' : ''}"></span>`).join('');
  return `<div class="status-strip">
    <span class="status-mode">${round.mode.name}${round.daily ? ' · DAILY' : ' · PRACTICE'}</span>
    <span class="pips">${pips}</span><span class="status-left">${left} left</span>
    <span class="status-streak">🔥 streak ${ledger.streak}</span>
    <span class="status-best">best score ${ledger.bestScore}</span></div>`;
}

/** The worked example on the cover: PEACH read against a hidden APPLE. */
export function demoHtml() {
  const states = letterStates('PEACH', 'APPLE');
  const pull = semanticPull('PEACH', 'APPLE');
  const band = temperatureBand(pull);
  const tiles = 'PEACH'.split('').map((letter, i) => tileHtml(letter, states[i])).join('');
  return `<section class="panel demo-panel">
    <div class="panel-title">HOW A GUESS READS</div>
    <div class="demo-line">you guess</div>
    <div class="tiles demo-tiles">${tiles}</div>
    <div class="demo-reads">
      <div><b>LETTERS</b><span>green = right slot · amber = in the word</span></div>
      <div><b style="color:${band.color}">PULL ${pull} · ${band.name}</b><span>meaning is close: both are orchard fruit</span></div>
      <div><b>CLUE</b><span>pull 20+ unlocks: “It is a fruit word”</span></div>
    </div>
    <div class="demo-foot">the hidden word was APPLE — spelling said “far”, meaning said “close”</div>
  </section>`;
}

/** Cover screen: title, twist, rules, mode picker, demo panel. */
export function coverHtml(ui, ledger) {
  const modes = Object.values(MODES)
    .map(
      (mode) => `<button class="mode-card${ui.modeKey === mode.key ? ' selected' : ''}" data-mode="${mode.key}">
        <b>${mode.name}</b><span>${mode.blurb}</span></button>`,
    )
    .join('');
  return `<div class="cover">
    <div class="cover-left">
      <h1 class="game-title">SEMANTIC<br>GRAVITY</h1>
      <p class="tagline">Guess the word. <b>Feel the pull.</b></p>
      <div class="twist-box">Every guess is judged <b>twice</b> — by its <b>letters</b> and by its
        <b>meaning</b>. A word can spell cold and mean hot. Ride the gravity meter, unlock clues,
        and pull the hidden word in before your guesses run out.</div>
      <ol class="rules">
        <li><b>Type any 5-letter word</b> and press ENTER.</li>
        <li><b>Read both signals:</b> letter tiles + the gravity pull (0–100).</li>
        <li><b>Hotter guesses unlock clues</b> — category, scene, cousin, echo.</li>
      </ol>
      <div class="mode-row">${modes}</div>
      <div class="cover-actions">
        <button class="big-button" data-action="play-daily">▶ PLAY TODAY'S WORD</button>
        <button class="ghost-button" data-action="play-practice">practice word</button>
      </div>
      <div class="cover-stats">🔥 streak ${ledger.streak} · won ${ledger.won}/${ledger.played} · best score ${ledger.bestScore} · 240+ words offline</div>
    </div>
    <div class="cover-right">${demoHtml()}
      <section class="panel keys-panel"><div class="panel-title">CONTROLS</div>
        <div class="keys-line"><kbd>A</kbd>–<kbd>Z</kbd> type · <kbd>ENTER</kbd> guess · <kbd>⌫</kbd> erase · mouse works too</div>
      </section>
    </div>
  </div>`;
}

/** Play screen: grid + keyboard left, meter + ladder right. */
export function playHtml(round, ui, ledger, drift) {
  const rows = round.guesses
    .map((entry, i) => guessRowHtml(entry, i === round.guesses.length - 1 && ui.revealLast))
    .join('');
  const input = round.status === 'playing' ? inputRowHtml(ui.current) : '';
  const blanks = Array.from(
    { length: Math.max(0, guessesLeft(round) - (round.status === 'playing' ? 1 : 0)) },
    emptyRowHtml,
  ).join('');
  const unlockBanner = round.lastUnlocked.length
    ? `<div class="unlock-banner">✦ NEW CLUE UNLOCKED: ${round.lastUnlocked.map((r) => r.label).join(' + ')}</div>`
    : '';
  return `${statusHtml(round, ledger)}
    <div class="play-layout">
      <div class="play-left">
        ${unlockBanner}
        <div class="grid${ui.shake ? ' shake' : ''}">${rows}${input}${blanks}</div>
        <div class="message">${ui.message || ''}</div>
        ${keyboardHtml(round)}
      </div>
      <div class="play-right">${meterHtml(round)}${ladderHtml(round, drift)}</div>
    </div>`;
}

/** End screen: verdict, the word, score breakdown, pull path, share card. */
export function endHtml(round, ledger) {
  const won = round.status === 'won';
  const rows = round.guesses.map((entry) => guessRowHtml(entry, false)).join('');
  const path = round.guesses
    .map((entry) => `<div class="end-path-row"><span>${entry.word}</span><span class="end-bar">${pullBar(entry.pull)}</span><b>${entry.pull}</b></div>`)
    .join('');
  return `<div class="end-screen">
    <div class="end-verdict ${won ? 'won' : 'lost'}">${won ? '✦ PULLED IN!' : 'LOST IN DEEP SPACE'}</div>
    <div class="end-word">the word was <b>${round.target.word}</b> · ${round.target.category} · ${round.target.scene}</div>
    <div class="end-layout">
      <div class="end-left"><div class="grid">${rows}</div>
        <section class="panel share-panel"><div class="panel-title">SHARE CARD</div>
          <pre class="share-text">${shareCard(round, ledger)}</pre>
          <button class="ghost-button" data-action="copy-share">⧉ COPY SHARE CARD</button>
          <span class="copy-note"></span></section>
      </div>
      <div class="end-right">
        <section class="panel score-panel"><div class="panel-title">SCORE</div>
          <div class="score-number">${round.score}</div>
          <div class="score-lines">
            <span>${won ? `found in ${round.guesses.length} of ${round.mode.guesses} guesses` : `best pull ${round.bestPull} of 100`}</span>
            <span>🔥 streak ${ledger.streak} · best ${ledger.bestStreak}</span>
          </div></section>
        <section class="panel path-panel"><div class="panel-title">YOUR PULL PATH</div>${path}</section>
        <div class="cover-actions">
          <button class="big-button" data-action="play-again">↻ PLAY AGAIN</button>
          <button class="ghost-button" data-action="to-cover">change mode</button>
        </div>
      </div>
    </div>
  </div>`;
}

/** Whole-app render for the current screen. */
export function appHtml(state) {
  const { screen, round, ui, ledger, drift } = state;
  let body = '';
  if (screen === 'cover') body = coverHtml(ui, ledger);
  else if (screen === 'play') body = playHtml(round, ui, ledger, drift);
  else body = endHtml(round, ledger);
  return `<header class="app-header">
      <div class="logo">◉ SEMANTIC GRAVITY</div>
      <div class="header-note">a word game judged by letters <i>and</i> meaning</div>
      <button class="ghost-button small" data-action="to-cover">how to play</button>
    </header><main>${body}</main>`;
}
