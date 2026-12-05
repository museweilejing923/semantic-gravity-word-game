// Semantic Gravity boot: holds the live state, routes input intents into
// the engine, narrates verdicts (messages, tones, the unlock banner) and
// re-renders. Screenshot scenes short-circuit straight to a staged state.

import { newRound, submitGuess, recordResult, loadStreak, currentDrift, shareCard } from './engine.js';
import { appHtml } from './render.js';
import { attachInput } from './input.js';
import { playPullTone, playUnlockTone, playRejectTone, playWinTone, playLossTone, playSlingshotTone, playOrbitTone } from './audio.js';
import { shotState, requestedShot } from './shots.js';

const REJECT_MESSAGES = {
  length: 'Guesses are 5 letters — keep typing.',
  'not-a-word': 'Not in the word bank — try another word.',
  repeat: 'Already guessed — the field remembers.',
  'round-over': 'This round is over.',
};

const state = {
  screen: 'cover',
  round: null,
  ledger: loadStreak(window.localStorage),
  ui: { modeKey: 'classic', current: '', message: '', shake: false, revealLast: false },
};

function render() {
  document.getElementById('app').innerHTML = appHtml({
    ...state,
    drift: state.round ? currentDrift(state.round) : 0,
  });
}

function startRound(daily) {
  state.round = newRound({ modeKey: state.ui.modeKey, daily });
  state.screen = 'play';
  state.ui.current = '';
  state.ui.message = daily ? "Today's word is hidden. Feel for its pull." : 'A practice word is hidden. Feel for its pull.';
  state.ui.revealLast = false;
  render();
}

function finishRound() {
  recordResult(state.ledger, state.round, window.localStorage);
  state.screen = 'end';
  if (state.round.status === 'won') playWinTone();
  else playLossTone();
  render();
}

function onLetter(letter) {
  if (state.screen !== 'play' || state.ui.current.length >= 5) return;
  state.ui.current += letter;
  state.ui.message = '';
  render();
}

function onErase() {
  if (state.screen !== 'play') return;
  state.ui.current = state.ui.current.slice(0, -1);
  render();
}

function onSubmit() {
  if (state.screen !== 'play') return;
  const verdict = submitGuess(state.round, state.ui.current);
  if (!verdict.accepted) {
    state.ui.message = REJECT_MESSAGES[verdict.reason] || 'That guess does not count.';
    state.ui.shake = true;
    playRejectTone();
    render();
    state.ui.shake = false;
    return;
  }
  state.ui.current = '';
  state.ui.revealLast = true;
  playPullTone(verdict.entry.pull);
  if (verdict.combo?.kind === 'orbit') playOrbitTone();
  else if (verdict.combo?.kind === 'slingshot') playSlingshotTone();
  else if (verdict.unlocked.length) playUnlockTone();
  state.ui.message =
    verdict.status === 'won'
      ? 'Exact pull — the word is yours.'
      : verdict.combo?.kind === 'orbit'
        ? `ORBIT LOCK! +${verdict.combo.bonus}${verdict.combo.beacon ? ` — beacon: slot ${verdict.combo.beacon.slot + 1} is ${verdict.combo.beacon.letter}` : ''}.`
        : verdict.combo?.kind === 'slingshot'
          ? `SLINGSHOT +${verdict.combo.bonus} — one more hotter guess locks the orbit.`
          : verdict.unlocked.length
            ? `Pull ${verdict.entry.pull} bought a new clue.${verdict.world ? ` New world charted: ${verdict.world} (+10).` : ''}`
            : `Pull ${verdict.entry.pull} — ${verdict.entry.trend === 'warmer' ? 'warmer, keep going.' : verdict.entry.trend === 'colder' ? 'colder, change course.' : 'level pull.'}${verdict.world ? ` New world charted: ${verdict.world} (+10).` : ''}`;
  render();
  state.ui.revealLast = false;
  if (verdict.status !== 'playing') {
    window.setTimeout(finishRound, 900);
  }
}

function onAction(action) {
  if (action === 'play-daily') startRound(true);
  else if (action === 'play-practice') startRound(false);
  else if (action === 'play-again') startRound(state.round ? state.round.daily : true);
  else if (action === 'to-cover') {
    state.screen = 'cover';
    render();
  } else if (action === 'copy-share') {
    const note = document.querySelector('.copy-note');
    navigator.clipboard
      .writeText(shareCard(state.round, state.ledger))
      .then(() => {
        if (note) note.textContent = 'copied ✓';
      })
      .catch(() => {
        if (note) note.textContent = 'select the card text to copy';
      });
  }
}

function onMode(modeKey) {
  state.ui.modeKey = modeKey;
  render();
}

const shot = requestedShot();
if (shot) {
  const staged = shotState(shot);
  if (staged) Object.assign(state, staged);
}
attachInput({ onLetter, onErase, onSubmit, onAction, onMode });
render();
