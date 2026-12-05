// Semantic Gravity engine: modes, the daily seed, round state, scoring,
// the streak ledger and the share card. Pure logic — rendering lives in
// render.js, so every rule here can be read (and tested) on its own.

import { WORD_BANK, isBankWord } from './words.js';
import { semanticPull, letterStates, pullTrend, clueUnlockLadder } from './semantics.js';

/** The three gravity fields a player can pick on the cover screen. */
export const MODES = {
  chill: { key: 'chill', name: 'CHILL', guesses: 10, driftPerGuess: 0, blurb: '10 guesses · steady field' },
  classic: { key: 'classic', name: 'CLASSIC', guesses: 8, driftPerGuess: 0, blurb: '8 guesses · the daily field' },
  gravity: { key: 'gravity', name: 'GRAVITY', guesses: 6, driftPerGuess: 3, blurb: '6 guesses · clues drift away' },
};

/** Deterministic daily seed: the same word for everyone on a given date. */
export function dailySeed(date = new Date()) {
  const stamp = date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate();
  return stamp;
}

/** The bank index a seed lands on (a small LCG so neighbours differ). */
export function seededIndex(seed, length) {
  let x = seed >>> 0;
  x = (x * 1103515245 + 12345) >>> 0;
  x = (x * 1103515245 + 12345) >>> 0;
  return x % length;
}

/** Today's daily word record. */
export function dailyWord(date = new Date()) {
  return WORD_BANK[seededIndex(dailySeed(date), WORD_BANK.length)];
}

/** Score for one SLINGSHOT: two hotter guesses in a row. */
export const SLINGSHOT_BONUS = 50;
/** Score for one ORBIT LOCK: three hotter guesses in a row. */
export const ORBIT_BONUS = 150;
/** Hotter guesses in a row that trigger an ORBIT LOCK. */
export const ORBIT_STREAK = 3;

/** Score for each distinct word-world (category) a round charts. */
export const STAR_BONUS = 10;

/** The twelve word-worlds of the bank, in bank order, for the star map. */
export const CATEGORIES = [...new Set(WORD_BANK.map((entry) => entry.category))];

/** Pull at which the target's world lights up on the star map. */
export const TARGET_LIT_PULL = 45;

/** Pull at which a round crosses the event horizon: one step from exact. */
export const EVENT_HORIZON_PULL = 82;

/** Distinct word-worlds charted so far this round. */
export function chartedWorlds(round) {
  return round.visited.length;
}

/** Constellation points: exploration pays, so probing new worlds is a tactic. */
export function constellationBonus(round) {
  return chartedWorlds(round) * STAR_BONUS;
}

/** True once the target's world is lit: best pull reached the scene rung. */
export function targetWorldLit(round) {
  return round.bestPull >= TARGET_LIT_PULL || round.status === 'won';
}

/** True when the latest pull sits at or past the event horizon (82+). */
export function atEventHorizon(round) {
  const last = round.guesses[round.guesses.length - 1];
  return Boolean(last) && round.status === 'playing' && last.pull >= EVENT_HORIZON_PULL;
}

/** A fresh round: target, mode, empty guess path, locked clue ladder. */
export function newRound({ modeKey = 'classic', daily = true, target = null } = {}) {
  const mode = MODES[modeKey] || MODES.classic;
  const targetEntry = target
    ? WORD_BANK.find((entry) => entry.word === target)
    : daily
      ? dailyWord()
      : WORD_BANK[Math.floor(Math.random() * WORD_BANK.length)];
  return {
    mode,
    daily,
    target: targetEntry,
    guesses: [],
    bestPull: 0,
    status: 'playing',
    score: 0,
    lastUnlocked: [],
    hotterStreak: 0,
    slingshots: 0,
    orbitLocks: 0,
    beacons: [],
    lastCombo: null,
    visited: [],
    lastWorld: null,
  };
}

/**
 * The letter beacon an ORBIT LOCK lights: the first target slot the player
 * has not already hit exactly, so the reward always teaches something new.
 * Returns the slot index, or -1 when every slot is already known.
 */
export function nextBeaconSlot(round) {
  const known = new Set(round.beacons);
  for (let i = 0; i < round.target.word.length; i += 1) {
    if (known.has(i)) continue;
    const hitAlready = round.guesses.some((entry) => entry.states[i] === 'hit');
    if (!hitAlready) return i;
  }
  return -1;
}

/** How far the clue thresholds have drifted in this round (Gravity mode). */
export function currentDrift(round) {
  return round.mode.driftPerGuess * round.guesses.length;
}

/**
 * Score one guess and fold it into the round. Returns a verdict the UI can
 * narrate: rejected (not a bank word), or accepted with its letter states,
 * pull, trend, freshly unlocked clues and the round's new status.
 */
export function submitGuess(round, rawGuess) {
  const guess = (rawGuess || '').toUpperCase().trim();
  if (round.status !== 'playing') return { accepted: false, reason: 'round-over' };
  if (guess.length !== 5) return { accepted: false, reason: 'length' };
  if (!isBankWord(guess)) return { accepted: false, reason: 'not-a-word' };
  if (round.guesses.some((entry) => entry.word === guess)) {
    return { accepted: false, reason: 'repeat' };
  }

  const targetWord = round.target.word;
  const pull = semanticPull(guess, targetWord);
  const previous = round.guesses.length ? round.guesses[round.guesses.length - 1].pull : null;
  const before = clueUnlockLadder(round.bestPull, currentDrift(round)).filter((r) => r.unlocked).length;

  const guessEntry = WORD_BANK.find((item) => item.word === guess);
  const entry = {
    word: guess,
    states: letterStates(guess, targetWord),
    pull,
    trend: pullTrend(pull, previous),
    category: guessEntry ? guessEntry.category : '',
  };
  round.guesses.push(entry);
  round.bestPull = Math.max(round.bestPull, pull);

  // Star map: every guess charts the world its word lives in. Charting a
  // new world pays STAR_BONUS, so a cold probe into a fresh category is
  // never wasted — it lights a star and narrows the sky.
  round.lastWorld = null;
  if (entry.category && !round.visited.includes(entry.category)) {
    round.visited.push(entry.category);
    round.lastWorld = entry.category;
  }

  // Orbit combo: every hotter guess in a row builds the streak. Two in a
  // row is a SLINGSHOT (+50); three locks the orbit (+150 and a letter
  // beacon). A colder or level guess lets the streak fall back to zero.
  round.hotterStreak = entry.trend === 'warmer' ? round.hotterStreak + 1 : 0;
  round.lastCombo = null;
  if (round.hotterStreak === 2) {
    round.slingshots += 1;
    round.lastCombo = { kind: 'slingshot', bonus: SLINGSHOT_BONUS, streak: round.hotterStreak };
  } else if (round.hotterStreak >= ORBIT_STREAK) {
    round.orbitLocks += 1;
    const slot = nextBeaconSlot(round);
    if (slot >= 0) round.beacons.push(slot);
    round.lastCombo = {
      kind: 'orbit',
      bonus: ORBIT_BONUS,
      streak: round.hotterStreak,
      beacon: slot >= 0 ? { slot, letter: targetWord[slot] } : null,
    };
    round.hotterStreak = 0;
  }

  const ladder = clueUnlockLadder(round.bestPull, currentDrift(round));
  const after = ladder.filter((r) => r.unlocked).length;
  round.lastUnlocked = ladder.slice(before, after);

  if (guess === targetWord) {
    round.status = 'won';
    round.score = scoreRound(round);
  } else if (round.guesses.length >= round.mode.guesses) {
    round.status = 'lost';
    round.score = Math.round(round.bestPull * 1.5) + comboBonus(round) + constellationBonus(round);
  }
  return { accepted: true, entry, unlocked: round.lastUnlocked, combo: round.lastCombo, world: round.lastWorld, status: round.status };
}

/** Total combo points earned this round: slingshots plus orbit locks. */
export function comboBonus(round) {
  return round.slingshots * SLINGSHOT_BONUS + round.orbitLocks * ORBIT_BONUS;
}

/**
 * Win score, itemised for the end screen: leftover guesses are worth the
 * most, then how hot the path ran, then a bonus for every clue earned and
 * every orbit combo landed along the way.
 */
export function scoreBreakdown(round) {
  const guessesLeft = round.mode.guesses - round.guesses.length;
  const heatBonus = round.guesses.reduce((sum, entry) => sum + entry.pull, 0);
  return {
    base: 400,
    leftover: guessesLeft * 120,
    heat: Math.round(heatBonus * 0.6),
    clues: clueUnlockLadder(round.bestPull, 0).filter((r) => r.unlocked).length * 40,
    combo: comboBonus(round),
    stars: constellationBonus(round),
  };
}

export function scoreRound(round) {
  const parts = scoreBreakdown(round);
  return parts.base + parts.leftover + parts.heat + parts.clues + parts.combo + parts.stars;
}

/**
 * End-of-round grade. S is a fast win that also locked an orbit; a win
 * without the combo still earns A or B by speed; a loss that got hot
 * keeps a C so a near miss still reads as progress.
 */
export function roundGrade(round) {
  if (round.status !== 'won') return round.bestPull >= 65 ? 'C' : 'D';
  if (round.guesses.length <= 4 || (round.guesses.length <= 5 && round.orbitLocks >= 1)) return 'S';
  if (round.guesses.length <= 6) return 'A';
  return 'B';
}

/** Guesses still available in this round. */
export function guessesLeft(round) {
  return round.mode.guesses - round.guesses.length;
}

/** The streak ledger persisted between visits: wins in a row, best score. */
export const STREAK_KEY = 'semantic-gravity-streak-v1';

export function loadStreak(storage) {
  try {
    const raw = storage.getItem(STREAK_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // storage unavailable (private mode): play without a ledger
  }
  return { streak: 0, bestStreak: 0, played: 0, won: 0, bestScore: 0, lastDaily: '' };
}

/** Fold a finished round into the streak ledger and persist it. */
export function recordResult(ledger, round, storage) {
  ledger.played += 1;
  if (round.status === 'won') {
    ledger.won += 1;
    ledger.streak += 1;
    ledger.bestStreak = Math.max(ledger.bestStreak, ledger.streak);
    ledger.bestScore = Math.max(ledger.bestScore, round.score);
  } else {
    ledger.streak = 0;
  }
  if (round.daily) ledger.lastDaily = String(dailySeed());
  try {
    storage.setItem(STREAK_KEY, JSON.stringify(ledger));
  } catch {
    // persistence is a bonus, never a blocker
  }
  return ledger;
}

/** Emoji tile for one letter state, for the share card. */
const STATE_EMOJI = { hit: '🟩', near: '🟨', miss: '⬛' };

/** Pull bar for the share card: ten blocks, filled to the pull. */
export function pullBar(pull) {
  const filled = Math.round(pull / 10);
  return '█'.repeat(filled) + '░'.repeat(10 - filled);
}

/**
 * The share card: a copy-paste trophy showing the letter path and the pull
 * path side by side, so a friend sees both games at once — the spelling
 * game and the meaning game.
 */
export function shareCard(round, ledger) {
  const lines = [
    `SEMANTIC GRAVITY · ${round.mode.name}${round.daily ? ' · DAILY' : ''}`,
    round.status === 'won'
      ? `Pulled it in ${round.guesses.length}/${round.mode.guesses} · score ${round.score}`
      : `Lost in deep space · best pull ${round.bestPull}`,
  ];
  for (const entry of round.guesses) {
    lines.push(`${entry.states.map((s) => STATE_EMOJI[s]).join('')} ${pullBar(entry.pull)} ${entry.pull}`);
  }
  if (round.orbitLocks || round.slingshots) {
    lines.push(`Orbit locks ${round.orbitLocks} · slingshots ${round.slingshots} · grade ${roundGrade(round)}`);
  }
  lines.push(`Worlds charted ${chartedWorlds(round)}/${CATEGORIES.length} · ${round.visited.join(' · ') || 'none yet'}`);
  lines.push(`Streak ${ledger.streak} · best ${ledger.bestStreak}`);
  return lines.join('\n');
}
