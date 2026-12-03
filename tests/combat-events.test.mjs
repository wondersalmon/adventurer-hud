import assert from "node:assert/strict";
import test from "node:test";
import { subscribeCombatEvents } from "../scripts/hud/combat-events.js";
import { subscribeHudDocuments } from "../scripts/hud/subscriptions.js";

function createHooks() {
  const registered = [];
  const removed = [];
  return {
    registered,
    removed,
    callbacks: new Map(),
    on(name, callback) {
      registered.push(name);
      this.callbacks.set(name, callback);
      return `${name}:${registered.length}`;
    },
    off(name, id) {
      removed.push([name, id]);
      this.callbacks.delete(name);
    }
  };
}

test("combat hooks register once and fan out to every subscriber", () => {
  const hooks = createHooks();
  const calls = [];
  const offA = subscribeCombatEvents(hooks, {
    updateCombat: (...args) => calls.push(["a", ...args])
  });
  const offB = subscribeCombatEvents(hooks, {
    updateCombat: (...args) => calls.push(["b", ...args]),
    updateCombatant: (...args) => calls.push(["b-combatant", ...args])
  });
  assert.deepEqual(hooks.registered, ["updateCombat", "updateCombatant"]);
  hooks.callbacks.get("updateCombat")("combat", { round: 2 });
  assert.deepEqual(calls, [
    ["a", "combat", { round: 2 }],
    ["b", "combat", { round: 2 }]
  ]);
  offA();
  offA();
  assert.deepEqual(hooks.removed, []);
  offB();
  assert.deepEqual(hooks.removed.map(([name]) => name).sort(), [
    "updateCombat",
    "updateCombatant"
  ]);
});

test("a failing subscriber does not block the others and its error surfaces", () => {
  const hooks = createHooks();
  const seen = [];
  subscribeCombatEvents(hooks, {
    updateCombat: () => {
      throw new Error("first");
    }
  });
  subscribeCombatEvents(hooks, { updateCombat: () => seen.push("second") });
  assert.throws(() => hooks.callbacks.get("updateCombat")(), /first/);
  assert.deepEqual(seen, ["second"]);
});

test("document subscriptions share the combat registration with other subscribers", () => {
  const hooks = createHooks();
  const refreshes = [];
  const unsubscribe = subscribeHudDocuments({
    actor: { uuid: "Actor.hero" },
    hooks,
    scheduleRefresh: () => refreshes.push("refresh")
  });
  const extra = [];
  const offExtra = subscribeCombatEvents(hooks, {
    updateCombat: () => extra.push("extra")
  });
  assert.equal(
    hooks.registered.filter(name => name === "updateCombat").length,
    1
  );
  hooks.callbacks.get("updateCombat")();
  assert.deepEqual([refreshes.length, extra.length], [1, 1]);
  unsubscribe();
  assert.deepEqual(
    hooks.removed.map(([name]) => name).includes("updateCombat"),
    false
  );
  hooks.callbacks.get("updateCombat")();
  assert.equal(refreshes.length, 1);
  assert.equal(extra.length, 2);
  offExtra();
  assert.equal(
    hooks.removed.map(([name]) => name).includes("updateCombat"),
    true
  );
});
