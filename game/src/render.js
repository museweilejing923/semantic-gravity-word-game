// Semantic Gravity rendering: cover, play and end screens as HTML strings.
// The cover doubles as the how-to-play panel — title, the twist, three
// rules with a worked example, and the mode picker — so a single screenshot
// of it carries the whole game. Play screen: letter grid and keyboard on
// the left, gravity meter and clue ladder on the right.

import { MODES, guessesLeft, shareCard, pullBar, scoreBreakdown, roundGrade, ORBIT_STREAK, CATEGORIES, chartedWorlds, constellationBonus, targetWorldLit, atEventHorizon } from './engine.js';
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

/**
 * The gravity well: clue-threshold rings (20/45/65/82) around the hidden
 * word at the centre. Every guess is a dot on its ring — hotter guesses
 * spiral closer in, so the pull path reads as an orbit, not a bar chart.
 */
export function orbitWellHtml(round) {
  const cx = 90;
  const cy = 90;
  const radiusFor = (pull) => 80 - (pull / 100) * 68;
  const pointFor = (entry, i) => {
    const angle = (-90 + i * 52) * (Math.PI / 180);
    const r = radiusFor(entry.pull);
    return { x: cx + r * Math.cos(angle), y: cy + r * Math.sin(angle) };
  };
  const labelAt = (t, angleDeg) => {
    const a = angleDeg * (Math.PI / 180);
    const r = radiusFor(t);
    return `<text x="${(cx + r * Math.cos(a)).toFixed(1)}" y="${(cy + r * Math.sin(a) + 4).toFixed(1)}" class="orbit-ring-label" text-anchor="middle">${t}</text>`;
  };
  const rings = [20, 45, 65, 82]
    .map((t) => `<circle cx="${cx}" cy="${cy}" r="${radiusFor(t).toFixed(1)}" class="orbit-ring${t === 82 ? ' horizon-ring' : ''}"/>`)
    .join('') + labelAt(20, -90) + labelAt(45, 0) + labelAt(65, 90) + labelAt(82, 180);
  const trail = round.guesses.length > 1
    ? `<polyline points="${round.guesses.map((entry, i) => { const p = pointFor(entry, i); return `${p.x.toFixed(1)},${p.y.toFixed(1)}`; }).join(' ')}" class="orbit-trail"/>`
    : '';
  const dots = round.guesses
    .map((entry, i) => {
      const p = pointFor(entry, i);
      const b = temperatureBand(entry.pull);
      const last = i === round.guesses.length - 1;
      const angle = (-90 + i * 52) * (Math.PI / 180);
      const lx = cx + (radiusFor(entry.pull) + 17) * Math.cos(angle);
      const ly = cy + (radiusFor(entry.pull) + 17) * Math.sin(angle);
      return `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${last ? 8 : 6}" fill="${b.color}" class="orbit-dot"/>
        <text x="${lx.toFixed(1)}" y="${(ly + 3).toFixed(1)}" class="orbit-dot-label" text-anchor="middle">${entry.word} ${entry.pull}</text>`;
    })
    .join('');
  const core = round.status === 'won' ? round.target.word : '?';
  return `<svg class="orbit-well" viewBox="-12 -12 204 204" role="img" aria-label="gravity well">
    ${rings}${trail}<circle cx="${cx}" cy="${cy}" r="11" class="orbit-core"/>${dots}
    <text x="${cx}" y="${cy + 4}" class="orbit-core-label">${core}</text></svg>`;
}

/**
 * The star map: twelve word-worlds as stars. A guess lights the world its
 * word lives in (+10 each); once the best pull reaches 45 the hidden
 * word's own world gains a ring, so exploration and homing read at a glance.
 */
export function constellationHtml(round) {
  const targetCategory = round ? round.target.category : '';
  const lit = round ? targetWorldLit(round) : false;
  const stars = CATEGORIES.map((category) => {
    const visited = round ? round.visited.includes(category) : category === 'fruit';
    const isTarget = round ? category === targetCategory && lit : category === 'fruit';
    return `<span class="star${visited ? ' lit' : ''}${isTarget ? ' target' : ''}" title="${category}"><i>✦</i><b>${category}</b></span>`;
  }).join('');
  const note = round
    ? `${chartedWorlds(round)}/${CATEGORIES.length} worlds charted · +${constellationBonus(round)}${lit ? ` · target world: ${targetCategory}` : ' · reach pull 45 to ring the target world'}`
    : 'guess in a new world to light its star · +10 each';
  return `<div class="constellation"><div class="stars-row">${stars}</div><div class="constellation-note">${note}</div></div>`;
}

/** Cover hero: the spiral itself, staged with the demo path into APPLE. */
export function heroHtml() {
  const path = [
    { word: 'MANGO', pull: 37 },
    { word: 'GRAPE', pull: 49 },
    { word: 'PEACH', pull: 69 },
    { word: 'PEARS', pull: 91 },
  ];
  const cx = 110;
  const cy = 86;
  const radiusFor = (pull) => 76 - (pull / 100) * 62;
  const pointFor = (entry, i) => {
    const angle = (-90 + i * 52) * (Math.PI / 180);
    const r = radiusFor(entry.pull);
    return { x: cx + r * Math.cos(angle), y: cy + r * Math.sin(angle) };
  };
  const rings = [20, 45, 65, 82]
    .map((t) => `<circle cx="${cx}" cy="${cy}" r="${radiusFor(t).toFixed(1)}" class="orbit-ring${t === 82 ? ' horizon-ring' : ''}"/>`)
    .join('');
  const trail = `<polyline points="${path.map((entry, i) => { const p = pointFor(entry, i); return `${p.x.toFixed(1)},${p.y.toFixed(1)}`; }).join(' ')}" class="orbit-trail hero-trail"/>`;
  const dots = path.map((entry, i) => {
    const p = pointFor(entry, i);
    const b = temperatureBand(entry.pull);
    const angle = (-90 + i * 52) * (Math.PI / 180);
    const lx = cx + (radiusFor(entry.pull) + 20) * Math.cos(angle);
    const ly = cy + (radiusFor(entry.pull) + 20) * Math.sin(angle);
    return `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="7" fill="${b.color}" class="orbit-dot"/>
      <text x="${lx.toFixed(1)}" y="${(ly + 4).toFixed(1)}" class="orbit-dot-label hero-label" text-anchor="middle">${entry.word} ${entry.pull}</text>`;
  }).join('');
  return `<section class="panel hero-panel"><div class="panel-title">SPELL COLD · MEAN HOT — SPIRAL IN</div>
    <svg class="hero-well" viewBox="-14 -14 248 200" role="img" aria-label="guesses spiralling into the hidden word">
      ${rings}${trail}<circle cx="${cx}" cy="${cy}" r="13" class="orbit-core"/>${dots}
      <text x="${cx}" y="${cy + 4}" class="orbit-core-label">APPLE</text></svg>
    <div class="hero-caption">four guesses, one spiral: <b>37 → 49 → 69 → 91</b> locks the orbit — spelling alone never tells you that</div>
    <div class="orbit-bonus-line"><span class="combo-pip lit">▲</span><span class="combo-pip lit">▲</span><span class="combo-pip">▲</span>
      <b>2 hotter = SLINGSHOT +50</b><span class="orbit-bonus-note">3 hotter = ORBIT LOCK +150 &amp; a letter beacon</span></div>
    ${constellationHtml(null)}
  </section>`;
}

/** Orbit combo pips: hotter-in-a-row progress toward the next lock. */
export function comboHtml(round) {
  const pips = Array.from({ length: ORBIT_STREAK }, (_, i) =>
    `<span class="combo-pip${i < round.hotterStreak ? ' lit' : ''}">▲</span>`).join('');
  const label = round.orbitLocks
    ? `ORBIT LOCKED ×${round.orbitLocks} · +150 each · letter beacon lit`
    : round.hotterStreak >= 2
      ? 'SLINGSHOT! one more hotter guess locks the orbit'
      : round.hotterStreak === 1
        ? 'hotter — keep climbing for a slingshot'
        : '3 hotter in a row = ORBIT LOCK +150 & a letter beacon';
  return `<div class="combo-row"><span class="combo-pips">${pips}</span><span class="combo-label">${label}</span></div>`;
}

/** The gravity meter: pull number, temperature band, trend, well and combo. */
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
  return `<section class="panel meter-panel">
    <div class="panel-title">GRAVITY METER</div>
    <div class="meter-top">
      <div class="meter-main">
        <div class="meter-readout"><span class="meter-number" style="color:${band.color}">${pull}</span>
          <span class="meter-band" style="color:${band.color}">${last ? band.name : 'NO SIGNAL'}</span></div>
        <div class="meter-track"><div class="meter-fill" style="width:${pull}%;background:${band.color}"></div>
          <div class="meter-best-tick" style="left:${round.bestPull}%"></div></div>
        <div class="meter-scale"><span>FREEZING</span><span>COLD</span><span>WARM</span><span>HOT</span><span>BURNING</span></div>
        <div class="meter-trend">${trend}</div>
        <div class="meter-best">best pull <b>${round.bestPull}</b> · clue rings 20·45·65·82</div>
      </div>
      <div class="meter-well">${orbitWellHtml(round)}<div class="well-caption">${atEventHorizon(round) ? '◉ EVENT HORIZON — one step from exact' : 'hotter spirals in · red ring = 82'}</div></div>
    </div>
    ${comboHtml(round)}
    ${constellationHtml(round)}
  </section>`;
}

/** Letter beacons lit by orbit locks: known slots shown above the grid. */
export function beaconHtml(round) {
  if (!round.beacons.length) return '';
  const slots = round.target.word
    .split('')
    .map((letter, i) => `<span class="beacon-slot${round.beacons.includes(i) ? ' lit' : ''}">${round.beacons.includes(i) ? letter : '·'}</span>`)
    .join('');
  return `<div class="beacon-row"><span class="beacon-label">✦ LETTER BEACON</span>${slots}<span class="beacon-note">lit by your orbit lock</span></div>`;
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
    <div class="panel-title">HOW A GUESS READS — PEACH vs APPLE</div>
    <div class="demo-compact"><div class="tiles demo-tiles">${tiles}</div>
    <div class="demo-reads">
      <div><b>LETTERS</b><span>green = right slot · amber = in the word</span></div>
      <div><b style="color:${band.color}">PULL ${pull} · ${band.name}</b><span>meaning close: both orchard fruit</span></div>
      <div><b>CLUE</b><span>pull 20+ unlocks: “It is a fruit word”</span></div>
    </div></div>
    <div class="demo-foot">spelling said “far”, meaning said “close” — that tension is the game</div>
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
        <li><b>3 hotter in a row = ORBIT LOCK</b> — +150 and a letter beacon lights up.</li>
        <li><b>Chart the 12 word-worlds</b> — every new world you guess in lights a star (+10).</li>
      </ol>
      <div class="mode-row">${modes}</div>
      <div class="cover-actions">
        <button class="big-button" data-action="play-daily">▶ PLAY TODAY'S WORD</button>
        <button class="ghost-button" data-action="play-practice">practice word</button>
      </div>
      <div class="cover-stats">🔥 streak ${ledger.streak} · won ${ledger.won}/${ledger.played} · best score ${ledger.bestScore} · 320 words offline · <kbd>A</kbd>–<kbd>Z</kbd> + <kbd>ENTER</kbd></div>
    </div>
    <div class="cover-right">${heroHtml()}${demoHtml()}</div>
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
  const unlockText = round.lastUnlocked.length
    ? `✦ NEW CLUE: ${round.lastUnlocked.map((r) => r.label).join(' + ')}`
    : '';
  const comboBanner = round.lastCombo
    ? round.lastCombo.kind === 'orbit'
      ? `<div class="orbit-banner">◉ ORBIT LOCK! +${round.lastCombo.bonus}${round.lastCombo.beacon ? ` · beacon: slot ${round.lastCombo.beacon.slot + 1} is ${round.lastCombo.beacon.letter}` : ''}${unlockText ? ` · ${unlockText}` : ''}</div>`
      : `<div class="orbit-banner sling">↗ SLINGSHOT! +${round.lastCombo.bonus} · one more hotter guess locks the orbit${unlockText ? ` · ${unlockText}` : ''}</div>`
    : atEventHorizon(round)
      ? `<div class="orbit-banner horizon">◉ EVENT HORIZON — pull ${round.guesses[round.guesses.length - 1].pull}: the word is one step away${unlockText ? ` · ${unlockText}` : ''}</div>`
      : unlockText
        ? `<div class="unlock-banner">${unlockText}</div>`
        : '';
  return `${statusHtml(round, ledger)}
    <div class="play-layout">
      <div class="play-left">
        ${comboBanner}
        ${beaconHtml(round)}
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
          <div class="score-top"><div class="score-number">${round.score}</div>
            <div class="grade-badge grade-${roundGrade(round).toLowerCase()}"><span>GRADE</span><b>${roundGrade(round)}</b></div></div>
          <div class="score-lines">
            <span>${won ? `found in ${round.guesses.length} of ${round.mode.guesses} guesses` : `best pull ${round.bestPull} of 100`}</span>
            <span>🔥 streak ${ledger.streak} · best ${ledger.bestStreak}</span>
          </div>
          ${won ? `<div class="score-breakdown">
            <span>base <b>${scoreBreakdown(round).base}</b></span>
            <span>leftover guesses <b>+${scoreBreakdown(round).leftover}</b></span>
            <span>heat <b>+${scoreBreakdown(round).heat}</b></span>
            <span>clues <b>+${scoreBreakdown(round).clues}</b></span>
            <span>orbit combo <b>+${scoreBreakdown(round).combo}</b></span>
            <span>worlds charted <b>+${scoreBreakdown(round).stars}</b></span>
          </div>` : ''}</section>
        <section class="panel path-panel"><div class="panel-title">YOUR SPIRAL &amp; STAR MAP</div>
          <div class="end-map-row"><div class="end-spiral">${orbitWellHtml(round)}</div><div class="end-map-stars">${constellationHtml(round)}</div></div>
          <div class="end-path-grid">${path}</div></section>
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
