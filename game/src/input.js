// Semantic Gravity input: physical keyboard and mouse both drive the same
// three intents — type a letter, erase, submit — plus cover/end buttons.
// Handlers are attached once and read the live state through callbacks, so
// re-rendering never loses a listener.

/** Wire keyboard and click handling to the game's intent callbacks. */
export function attachInput({ onLetter, onErase, onSubmit, onAction, onMode }) {
  document.addEventListener('keydown', (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (/^[a-zA-Z]$/.test(event.key)) onLetter(event.key.toUpperCase());
    else if (event.key === 'Backspace') onErase();
    else if (event.key === 'Enter') onSubmit();
  });

  document.addEventListener('click', (event) => {
    const keyButton = event.target.closest('[data-key]');
    if (keyButton) {
      const key = keyButton.dataset.key;
      if (key === 'ENTER') onSubmit();
      else if (key === 'BACK') onErase();
      else onLetter(key);
      return;
    }
    const modeButton = event.target.closest('[data-mode]');
    if (modeButton) {
      onMode(modeButton.dataset.mode);
      return;
    }
    const actionButton = event.target.closest('[data-action]');
    if (actionButton) onAction(actionButton.dataset.action);
  });
}
