// @ts-check
/** Hooks that every HUD subsystem observes for combat state changes. */
export const COMBAT_EVENT_HOOKS = Object.freeze([
  "updateCombat",
  "updateCombatant"
]);

/** @typedef {{on: Function, off: Function}} HooksLike */
/** @typedef {Record<string, (...args: any[]) => unknown>} CombatHandlers */

/** @type {WeakMap<object, Map<string, {id: unknown, handlers: Set<CombatHandlers>}>>} */
const registries = new WeakMap();

/**
 * One native registration per combat hook and Hooks object; every subscriber
 * (document subscriptions, companion roster, familiar vision) shares it.
 * A failing subscriber never prevents the rest from running; the first error
 * is rethrown afterwards so Foundry still reports it.
 * @param {HooksLike} hooks
 * @param {CombatHandlers} handlers keyed by hook name
 * @returns {() => void}
 */
export function subscribeCombatEvents(hooks, handlers) {
  let registry = registries.get(hooks);
  if (!registry) {
    registry = new Map();
    registries.set(hooks, registry);
  }
  const names = Object.keys(handlers).filter(name =>
    COMBAT_EVENT_HOOKS.includes(name)
  );
  for (const name of names) {
    let channel = registry.get(name);
    if (!channel) {
      /** @type {{id: any, handlers: Set<CombatHandlers>}} */
      const created = { id: null, handlers: new Set() };
      created.id = hooks.on(name, (/** @type {any[]} */ ...args) => {
        /** @type {unknown} */
        let failure = null;
        let failed = false;
        for (const entry of [...created.handlers]) {
          try {
            entry[name]?.(...args);
          } catch (error) {
            if (!failed) failure = error;
            failed = true;
          }
        }
        if (failed) throw failure;
      });
      registry.set(name, created);
      channel = created;
    }
    channel.handlers.add(handlers);
  }
  let active = true;
  return () => {
    if (!active) return;
    active = false;
    for (const name of names) {
      const channel = registry.get(name);
      if (!channel) continue;
      channel.handlers.delete(handlers);
      if (!channel.handlers.size) {
        registry.delete(name);
        hooks.off(name, channel.id);
      }
    }
  };
}
