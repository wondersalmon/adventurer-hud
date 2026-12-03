export function applyHudSettingChange({
  app,
  key,
  refreshControls,
  reopen,
  strategy,
  value
}) {
  if (strategy === "controls") {
    refreshControls();
    return;
  }

  if (!app?.rendered || app.hudStowed) return;

  if (strategy === "runtime") {
    app.applySetting?.(key, value);
    return;
  }

  if (strategy === "content") {
    app.refreshFromSettings?.();
    return;
  }

  if (strategy === "reopen") reopen();
}

export function applyHudSettingChanges({
  app,
  changes,
  refreshControls,
  reopen,
  strategyFor
}) {
  const strategies = new Set();
  /** Keys that ask for a reopen, so the handler can skip redundant ones. */
  const reopenKeys = [];
  for (const [key, value] of changes) {
    const strategy = strategyFor(key);
    strategies.add(strategy);
    if (strategy === "reopen") reopenKeys.push(key);
    if (strategy === "runtime" && app?.rendered && !app.hudStowed) {
      app.applySetting?.(key, value);
    }
  }

  if (strategies.has("controls")) refreshControls();
  if (!app?.rendered || app.hudStowed) return;
  if (strategies.has("reopen")) reopen(reopenKeys);
  else if (strategies.has("content")) app.refreshFromSettings?.();
}

/**
 * Coalesce reopen requests into one delayed run. Every pending key is kept, so
 * a redundant request can never cancel one that really needs a reopen; a
 * request without keys is always honored.
 * @param {{run: () => void, isRedundant: (key: string) => boolean, delay?: number, setTimer?: Function, clearTimer?: Function}} options
 */
export function createReopenScheduler({
  run,
  isRedundant,
  delay = 50,
  setTimer = setTimeout,
  clearTimer = clearTimeout
}) {
  let timer = null;
  /** @type {Set<string>} */
  let keys = new Set();
  let unconditional = false;
  return keyOrKeys => {
    const list = [keyOrKeys ?? []].flat();
    if (list.length) for (const key of list) keys.add(key);
    else unconditional = true;
    clearTimer(timer);
    timer = setTimer(() => {
      timer = null;
      const pending = keys;
      const force = unconditional;
      keys = new Set();
      unconditional = false;
      if (force || [...pending].some(key => !isRedundant(key))) run();
    }, delay);
  };
}
