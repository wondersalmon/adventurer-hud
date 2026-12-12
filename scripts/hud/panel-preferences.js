import { panelStateForActor, panelStateSnapshot } from "./panel-state.js";
import { getSetting, setSetting, SETTINGS } from "../settings-access.js";
import { reportFailure, beginDiagnostic } from "../diagnostics.js";
import { createHudState } from "./state.js";

// Sessions sharing one store must merge against its latest completed write.
let writeQueue = Promise.resolve();
let replacing = false;
let generation = 0;
const readers = new Set();

// Drain in-flight writes, reject snapshots made during replacement, then reload
// every live session from the completed store (including a rolled-back store).
export async function replacePanelPreferences(operation) {
  if (replacing) throw new Error("panel-replacement-busy");
  replacing = true;
  generation++;
  try {
    await writeQueue;
    return await operation();
  } finally {
    replacing = false;
    for (const reload of readers) {
      try {
        reload();
      } catch (error) {
        reportFailure("hud.preferences.reload", error);
      }
    }
  }
}

export async function flushPanelPreferences() {
  let pending;
  do {
    pending = writeQueue;
    await pending;
  } while (pending !== writeQueue);
}

const WORLD_ACTOR_KEY = /^Actor\.([^.]+)$/;
const SCENE_TOKEN_KEY = /^Scene\.([^.]+)\.Token\.([^.]+)(?:\.Actor\.[^.]+)?$/;

/**
 * Whether the document behind a panel-state key still exists in this world.
 * Documents that failed validation are not returned by `get` but do exist.
 * Only keys that are plainly resolvable (world Actors and scene Tokens) can be
 * reported missing; shared layouts, companion keys, compendium documents and
 * anything else are kept, as is everything while the world collections are
 * unavailable.
 * @param {string} key
 */
export function panelStateTargetExists(key) {
  const game = /** @type {any} */ (globalThis).game;
  const found = (collection, id) =>
    Boolean(collection.get(id)) ||
    Boolean(collection.invalidDocumentIds?.has(id));
  const actor = WORLD_ACTOR_KEY.exec(key);
  if (actor) return !game?.actors?.get || found(game.actors, actor[1]);
  const token = SCENE_TOKEN_KEY.exec(
    key.startsWith("gm:") ? key.slice(3) : key
  );
  if (token) {
    if (!game?.scenes?.get) return true;
    const scene = game.scenes.get(token[1]);
    if (!scene) return Boolean(game.scenes.invalidDocumentIds?.has(token[1]));
    return !scene.tokens?.get || found(scene.tokens, token[2]);
  }
  return true;
}

/**
 * Drop stored panel states of deleted actors/tokens. Runs inside the queued
 * write against the freshly merged store, so a concurrent save is never lost.
 * @param {Record<string, any>} states
 * @param {Iterable<string>} keep keys that must survive
 * @param {(key: string) => boolean} exists
 */
export function prunePanelStates(
  states,
  keep,
  exists = panelStateTargetExists
) {
  const protectedKeys = new Set(keep);
  /** @type {Record<string, any>} */
  const next = {};
  for (const [key, value] of Object.entries(states ?? {}))
    if (protectedKeys.has(key) || exists(key)) next[key] = value;
  return next;
}

export function createPanelPreferences({
  actorUuid,
  tokenUuid,
  gmActive,
  readSetting = getSetting,
  writeSetting = setSetting,
  targetExists = panelStateTargetExists
}) {
  const key = gmActive ? `gm:${tokenUuid ?? "preparation"}` : actorUuid;
  const sharedKey = gmActive
    ? "gm:layout"
    : readSetting(SETTINGS.perCharacterLayout) === true
      ? null
      : "player:layout";
  const readState = () => {
    const stored = readSetting(SETTINGS.panelStates);
    const initial = panelStateForActor(stored, key);
    return sharedKey && stored?.[sharedKey]
      ? {
          ...initial,
          hudLayouts: panelStateForActor(stored, sharedKey).hudLayouts ?? {}
        }
      : initial;
  };
  let savedLayout = JSON.stringify(readState().hudLayouts ?? {});
  const preferences = {
    subscribe(hudState, refresh) {
      const reload = () => {
        const initial = createHudState(readState());
        for (const field of Object.keys(panelStateSnapshot(initial)))
          hudState[field] = initial[field];
        hudState.itemLayouts = initial.itemLayouts;
        hudState.hudLayouts = initial.hudLayouts;
        savedLayout = JSON.stringify(initial.hudLayouts);
        hudState.hudLayoutUndo = null;
        refresh();
      };
      readers.add(reload);
      return () => readers.delete(reload);
    },
    initialState: {
      ...readState(),
      proficientSkillsOnly: readSetting(SETTINGS.proficientSkillsOnly)
    },
    save(hudState) {
      if (replacing) return Promise.resolve();
      const revision = generation;
      const snapshot = panelStateSnapshot(hudState);
      const layoutSnapshot = JSON.stringify(snapshot.hudLayouts ?? {});
      const previousLayout = savedLayout;
      const layoutChanged = layoutSnapshot !== previousLayout;
      savedLayout = layoutSnapshot;
      const personalSnapshot = { ...snapshot };
      delete personalSnapshot.hudLayouts;
      const trace = beginDiagnostic(
        "hud.preferences.save",
        { category: snapshot.combatCategory },
        { detailed: true }
      );
      const pending = writeQueue
        .catch(() => {})
        .then(() =>
          revision !== generation
            ? undefined
            : (() => {
                const latest = readSetting(SETTINGS.panelStates) ?? {};
                const merged = {
                  ...latest,
                  [key]: gmActive
                    ? { ...snapshot, hudLayouts: latest[key]?.hudLayouts ?? {} }
                    : sharedKey
                      ? {
                          ...personalSnapshot,
                          ...(latest[key]?.hudLayouts
                            ? { hudLayouts: latest[key].hudLayouts }
                            : {})
                        }
                      : snapshot,
                  ...(sharedKey && (layoutChanged || !latest[sharedKey])
                    ? {
                        [sharedKey]: {
                          ...latest[sharedKey],
                          hudLayouts: snapshot.hudLayouts ?? {}
                        }
                      }
                    : {})
                };
                return writeSetting(
                  SETTINGS.panelStates,
                  prunePanelStates(
                    merged,
                    [key, ...(sharedKey ? [sharedKey] : [])],
                    targetExists
                  )
                );
              })()
        );
      writeQueue = pending.then(
        () => {
          trace.finish("completed", "saved");
        },
        error => {
          if (revision === generation && savedLayout === layoutSnapshot)
            savedLayout = previousLayout;
          trace.finish("error", "save-failed");
          reportFailure("hud.panels.save", error, { level: "warn" });
        }
      );
      return pending;
    }
  };
  if (
    sharedKey &&
    !readSetting(SETTINGS.panelStates)?.[sharedKey] &&
    (gmActive || Object.keys(preferences.initialState.hudLayouts ?? {}).length)
  )
    void preferences
      .save(createHudState(preferences.initialState))
      .catch(() => {});
  return preferences;
}
