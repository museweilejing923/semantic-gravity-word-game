// Semantic Gravity core: how strongly a guess is pulled toward the target.
// The pull mixes meaning (shared category, shared scene, cousin links) with
// spelling (letters in place, letters shared), so a guess can be hot in
// meaning while cold in spelling — that tension is the game.

import { WORD_INDEX } from './words.js';

/** Pull points for sharing the target's category (both are animals, say). */
export const CATEGORY_PULL = 34;
/** Pull points for sharing the target's scene (both live in a garden). */
export const SCENE_PULL = 26;
/** Pull points when either word names the other as its close cousin. */
export const COUSIN_PULL = 22;
/** Pull points when either word is the other's echo (sounds like it). */
export const ECHO_PULL = 10;
/** Pull points per letter sitting in the exact right slot. */
export const SLOT_PULL = 6;
/** Pull points per distinct letter the two words share anywhere. */
export const SHARED_PULL = 3;
/** A wrong guess can never read hotter than this; 100 means exact. */
export const MAX_WRONG_PULL = 97;

/** Count letters of `guess` sitting in the same slot as `target`. */
export function slotMatches(guess, target) {
  let hits = 0;
  for (let i = 0; i < target.length; i += 1) {
    if (guess[i] === target[i]) hits += 1;
  }
  return hits;
}

/** Count distinct letters the two words have in common, slots ignored. */
export function sharedLetters(guess, target) {
  const targetSet = new Set(target);
  return [...new Set(guess)].filter((letter) => targetSet.has(letter)).length;
}

/**
 * Semantic pull of a guess toward the target, 0 (deep space) to 100 (exact).
 * Meaning dominates: category + scene + cousin can reach the HOT band with
 * no letter help at all, which is what makes this more than a spelling game.
 */
export function semanticPull(guessWord, targetWord) {
  if (guessWord === targetWord) return 100;
  const guess = WORD_INDEX.get(guessWord);
  const target = WORD_INDEX.get(targetWord);
  let pull = 0;
  if (guess && target) {
    if (guess.category === target.category) pull += CATEGORY_PULL;
    if (guess.scene === target.scene) pull += SCENE_PULL;
    if (guess.cousin === targetWord || target.cousin === guessWord) pull += COUSIN_PULL;
    if (guess.echo === targetWord || target.echo === guessWord) pull += ECHO_PULL;
  }
  pull += Math.min(slotMatches(guessWord, targetWord) * SLOT_PULL, 18);
  pull += Math.min(sharedLetters(guessWord, targetWord) * SHARED_PULL, 12);
  return Math.min(pull, MAX_WRONG_PULL);
}

/** Temperature bands for the pull meter, coldest first. */
export const TEMPERATURE_BANDS = [
  { min: 0, name: 'FREEZING', color: '#4da3ff' },
  { min: 20, name: 'COLD', color: '#57c7e8' },
  { min: 40, name: 'WARM', color: '#ffd257' },
  { min: 60, name: 'HOT', color: '#ff9a3d' },
  { min: 80, name: 'BURNING', color: '#ff5a47' },
  { min: 100, name: 'EXACT', color: '#7dff8a' },
];

/** The temperature band a pull value falls in, with its meter colour. */
export function temperatureBand(pull) {
  let band = TEMPERATURE_BANDS[0];
  for (const candidate of TEMPERATURE_BANDS) {
    if (pull >= candidate.min) band = candidate;
  }
  return band;
}

/**
 * The clue ladder: four rungs that unlock as the player's best pull climbs.
 * Each rung reads one tag off the target, so hotter guesses literally buy
 * information — category first, then scene, then the close cousin, then the
 * echo. Locked rungs show their threshold so the goal is always visible.
 */
export const CLUE_LADDER = [
  { threshold: 20, key: 'category', label: 'CATEGORY', text: (t) => `It is a ${t.category} word` },
  { threshold: 45, key: 'scene', label: 'SCENE', text: (t) => `You would find it: ${t.scene}` },
  { threshold: 65, key: 'cousin', label: 'CLOSE COUSIN', text: (t) => `Think of: ${t.cousin}` },
  { threshold: 82, key: 'echo', label: 'ECHO', text: (t) => `It sounds like: ${t.echo}` },
];

/** Ladder state for a best pull: each rung unlocked or still locked. */
export function clueUnlockLadder(bestPull, drift) {
  return CLUE_LADDER.map((rung) => ({
    ...rung,
    threshold: rung.threshold + drift,
    unlocked: bestPull >= rung.threshold + drift,
  }));
}

/**
 * Wordle-style letter states for one guess: 'hit' (right letter, right
 * slot), 'near' (letter is in the word, wrong slot), 'miss' (not in word).
 * Duplicate letters are rationed: exact hits claim their letter first.
 */
export function letterStates(guess, target) {
  const states = new Array(guess.length).fill('miss');
  const pool = {};
  for (let i = 0; i < target.length; i += 1) {
    if (guess[i] === target[i]) states[i] = 'hit';
    else pool[target[i]] = (pool[target[i]] || 0) + 1;
  }
  for (let i = 0; i < guess.length; i += 1) {
    if (states[i] === 'hit') continue;
    if (pool[guess[i]] > 0) {
      states[i] = 'near';
      pool[guess[i]] -= 1;
    }
  }
  return states;
}

/** Trend of a new pull against the previous guess: warmer, colder, level. */
export function pullTrend(pull, previousPull) {
  if (previousPull === null || pull === previousPull) return 'level';
  return pull > previousPull ? 'warmer' : 'colder';
}
