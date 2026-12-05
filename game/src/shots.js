// Semantic Gravity screenshot scenes: deterministic staged rounds for the
// hand-in screenshots (?shot=cover|play|unlock|finish). Each scene plays
// real guesses through the real engine against a fixed target (APPLE), so
// the tiles, pull numbers and clue states in the pictures are exactly what
// a player would see — staged, never faked.

import { newRound, submitGuess, recordResult, loadStreak } from './engine.js';

/** The fixed target every screenshot scene plays against. */
export const SHOT_TARGET = 'APPLE';

/** Build a round and play the given guesses through the engine. */
function stagedRound(guesses) {
  const round = newRound({ modeKey: 'classic', daily: true, target: SHOT_TARGET });
  for (const guess of guesses) submitGuess(round, guess);
  return round;
}

/**
 * The four scenes, in contact-sheet order: the cover (rules + demo), a
 * round warming up, the moment a clue unlocks, and the win with its share
 * card. Returns null for normal play.
 */
export function shotState(name) {
  const ledger = { streak: 4, bestStreak: 7, played: 23, won: 17, bestScore: 1480, lastDaily: '' };
  if (name === 'cover') {
    return { screen: 'cover', round: null, ledger, ui: { modeKey: 'classic', current: '', message: '', shake: false, revealLast: false } };
  }
  if (name === 'play') {
    // Exploration pays: HORSE (animal world, pull 9) → MANGO (fruit, 37)
    // → GRAPE (49) lights two stars, rings the fruit world and lands a
    // slingshot. The unlock banner is transient; this scene shows the
    // slingshot moment, mid-typing on the next guess.
    const round = stagedRound(['HORSE', 'MANGO', 'GRAPE']);
    round.lastUnlocked = [];
    return { screen: 'play', round, ledger, ui: { modeKey: 'classic', current: 'PEA', message: '', shake: false, revealLast: false } };
  }
  if (name === 'unlock') {
    // The spiral lands: 37 → 49 → 69 → 91 is three hotter in a row, so
    // PEARS locks the orbit (+150, letter beacon) and buys the ECHO clue.
    const round = stagedRound(['MANGO', 'GRAPE', 'PEACH', 'PEARS']);
    return { screen: 'play', round, ledger, ui: { modeKey: 'classic', current: '', message: '', shake: false, revealLast: false } };
  }
  if (name === 'finish') {
    // The full story: probe the animal world, spiral 37 → 49 → 69 to lock
    // the orbit, then pull APPLE in — two worlds charted, grade S.
    const round = stagedRound(['HORSE', 'MANGO', 'GRAPE', 'PEACH', 'APPLE']);
    recordResult(ledger, round, { getItem: () => null, setItem: () => {} });
    return { screen: 'end', round, ledger, ui: { modeKey: 'classic', current: '', message: '', shake: false, revealLast: false } };
  }
  return null;
}

/** Read the ?shot= scene name from the page URL, if any. */
export function requestedShot() {
  return new URLSearchParams(window.location.search).get('shot');
}

export { loadStreak };
