import assert from "node:assert/strict";
import test from "node:test";
import {
  actorChangesAffectDisplay,
  subscribeHudDocuments,
  tokenChangesAffectCombat
} from "../scripts/hud/subscriptions.js";
import { refreshHudView } from "../scripts/hud/refresh.js";
import {
  createPanelPreferences,
  panelStateTargetExists,
  prunePanelStates
} from "../scripts/hud/panel-preferences.js";
import { createActorRecovery } from "../scripts/hud/session/lifecycle-controller.js";
import { createViewSwitcher } from "../scripts/hud/session/content-controller.js";
import { resolveSessionActor } from "../scripts/hud/session-guard.js";
import {
  applyHudSettingChanges,
  createReopenScheduler
} from "../scripts/hud/settings-refresh.js";
import { bindGmActorDrop } from "../scripts/hud/gm/gm-actor-drop.js";
import { createFamiliarVision } from "../scripts/hud/companions/familiar-vision.js";
import { createHudEffects } from "../scripts/hud/window/hud-effects.js";
import { installDom, restoreGlobalsAfterEach } from "./helpers/foundry.mjs";
import { fragment } from "./helpers/rendering.mjs";

restoreGlobalsAfterEach();

function hooksStub() {
  const callbacks = new Map();
  return {
    callbacks,
    on: (name, callback) => callbacks.set(name, callback),
    off() {}
  };
}

test("Actor update paths: unknown or empty changes refresh, bookkeeping-only ones do not", () => {
  assert.equal(actorChangesAffectDisplay(undefined), true);
  assert.equal(actorChangesAffectDisplay({}), true);
  assert.equal(actorChangesAffectDisplay({ system: { attributes: {} } }), true);
  assert.equal(actorChangesAffectDisplay({ "flags.some-module.x": 1 }), true);
  assert.equal(actorChangesAffectDisplay({ flags: { other: {} } }), true);
  assert.equal(
    actorChangesAffectDisplay({ _id: "a", _stats: {}, sort: 5 }),
    false
  );
  assert.equal(
    actorChangesAffectDisplay({ flags: { core: {} }, folder: "f" }),
    false
  );
  assert.equal(
    actorChangesAffectDisplay({ "flags.core.sheetClass": "x" }),
    false
  );
  assert.equal(
    tokenChangesAffectCombat({ x: 1, y: 2, _movementHistory: [] }),
    false
  );
  assert.equal(tokenChangesAffectCombat({ x: 1, hidden: true }), true);
  assert.equal(tokenChangesAffectCombat(undefined), true);
});

test("updateActor filters by Actor first and only scans combatants for relevant paths", () => {
  const hooks = hooksStub();
  let scans = 0;
  const combatants = {
    values() {
      scans++;
      return [];
    }
  };
  const refreshes = [];
  subscribeHudDocuments({
    actor: { uuid: "Actor.hero" },
    hooks,
    getCombat: () => ({ combatants }),
    onCombatChange() {},
    scheduleRefresh: () => refreshes.push("refresh")
  });
  const update = hooks.callbacks.get("updateActor");
  update({ uuid: "Actor.other" }, { system: { details: {} } });
  update({ uuid: "Actor.other" }, { flags: { x: {} } });
  assert.equal(scans, 0);
  assert.equal(refreshes.length, 0);
  update({ uuid: "Actor.hero" }, { _stats: {}, sort: 3 });
  assert.equal(refreshes.length, 0);
  update({ uuid: "Actor.hero" }, { system: { details: {} } });
  assert.equal(refreshes.length, 1);
  update({ uuid: "Actor.other" }, { name: "Renamed" });
  assert.equal(scans, 1);
});

test("updateToken ignores pure movement before any combat lookup", () => {
  const hooks = hooksStub();
  let lookups = 0;
  const changes = [];
  globalThis.canvas = { scene: { id: "scene" } };
  subscribeHudDocuments({
    actor: { uuid: "Actor.hero" },
    hooks,
    getCombat: () => {
      lookups++;
      return null;
    },
    onCombatChange: value => changes.push(value),
    scheduleRefresh() {}
  });
  const token = { parent: { id: "scene" }, actor: { uuid: "Actor.hero" } };
  const baseline = lookups;
  hooks.callbacks.get("updateToken")(token, { x: 100, y: 200, rotation: 90 });
  assert.equal(lookups, baseline);
  assert.equal(changes.length, 0);
  hooks.callbacks.get("updateToken")(token, { x: 100, name: "Rook" });
  assert.equal(changes.length, 1);
  delete globalThis.canvas;
});

test("search refresh skips rendering for an unchanged query and uses the shell document", () => {
  const { document } = installDom();
  const element = document.createElement("main");
  element.innerHTML = '<div class="ws-shell"></div>';
  const app = { rendered: true, element };
  const hudState = { currentView: "main", searchQuery: "", renderedMode: null };
  let searches = 0;
  const query = () => hudState.searchQuery;
  const panel = () =>
    `<div class="ws-global-search"><input data-action="searchitems"><button data-action="clearsearch" hidden></button><div class="ws-search-results">Results for ${query()}</div></div>`;
  const options = {
    app,
    availableViews: () => ({}),
    hudState,
    mode: "regular",
    renderers: {
      regular: () => panel(),
      search: () => {
        searches++;
        return panel();
      }
    },
    setView() {}
  };
  refreshHudView(options);
  const results = () => element.querySelector(".ws-search-results");
  hudState.searchQuery = "fire";
  refreshHudView({ ...options, region: "search" });
  assert.equal(searches, 1);
  assert.match(results().textContent, /fire/);
  const node = results();
  refreshHudView({ ...options, region: "search" });
  assert.equal(searches, 1, "same query is not rendered again");
  assert.equal(results(), node);
  hudState.searchQuery = "fireball";
  refreshHudView({ ...options, region: "search" });
  assert.equal(searches, 2);
  assert.match(results().textContent, /fireball/);
});

test("panel state pruning drops deleted actors and tokens but keeps shared and unknown keys", () => {
  const actors = new Map([["alive", {}]]);
  const scenes = new Map([["s1", { tokens: new Map([["t1", {}]]) }]]);
  globalThis.game = { actors, scenes };
  assert.equal(panelStateTargetExists("Actor.alive"), true);
  assert.equal(panelStateTargetExists("Actor.gone"), false);
  assert.equal(panelStateTargetExists("Scene.s1.Token.t1.Actor.a"), true);
  assert.equal(panelStateTargetExists("Scene.s1.Token.t2"), false);
  assert.equal(panelStateTargetExists("gm:Scene.s9.Token.t1"), false);
  assert.equal(panelStateTargetExists("gm:preparation"), true);
  assert.equal(panelStateTargetExists("player:layout"), true);
  assert.equal(panelStateTargetExists("Compendium.pack.Actor.x"), true);
  assert.equal(panelStateTargetExists("companion:Actor.a:Actor.b:x"), true);
  // Documents that failed validation are not deleted documents.
  actors.invalidDocumentIds = new Set(["broken"]);
  scenes.invalidDocumentIds = new Set(["s2"]);
  scenes.get("s1").tokens.invalidDocumentIds = new Set(["t3"]);
  assert.equal(panelStateTargetExists("Actor.broken"), true);
  assert.equal(panelStateTargetExists("Scene.s2.Token.t1"), true);
  assert.equal(panelStateTargetExists("Scene.s1.Token.t3"), true);
  assert.deepEqual(
    Object.keys(
      prunePanelStates({ "Actor.alive": 1, "Actor.gone": 2, "Actor.keep": 3 }, [
        "Actor.keep"
      ])
    ),
    ["Actor.alive", "Actor.keep"]
  );
});

test("saving panel state prunes inside the queued write without losing concurrent saves", async () => {
  let stored = {
    "Actor.gone": { currentView: "main" },
    "player:layout": { hudLayouts: {} }
  };
  const writes = [];
  const read = key => (key === "panelStates" ? stored : false);
  const write = async (_key, value) => {
    await Promise.resolve();
    stored = value;
    writes.push(value);
  };
  const exists = key => key !== "Actor.gone";
  const make = uuid =>
    createPanelPreferences({
      actorUuid: uuid,
      tokenUuid: null,
      gmActive: false,
      readSetting: read,
      writeSetting: write,
      targetExists: exists
    });
  const one = make("Actor.one");
  const two = make("Actor.two");
  const state = { searchQuery: "", hudLayouts: {}, itemLayouts: {} };
  await Promise.all([
    one.save({ ...state, currentView: "a" }),
    two.save({ ...state, currentView: "b" })
  ]);
  assert.equal("Actor.gone" in stored, false);
  assert.ok(stored["Actor.one"] && stored["Actor.two"], "queued saves merge");
  assert.ok(stored["player:layout"]);
});

test("a deleted token never triggers recovery and leaves the session stale", () => {
  const actor = { id: "a", uuid: "Scene.s.Token.t.Actor.a" };
  const token = {
    id: "t",
    uuid: "Scene.s.Token.t",
    parent: { id: "s" },
    actor
  };
  const scene = { id: "s", tokens: new Map() };
  globalThis.game = { scenes: new Map([["s", scene]]), actors: new Map() };
  const actorContext = { actor, token };
  // Token removed from its scene: nothing to resolve.
  assert.equal(resolveSessionActor(actorContext), null);
  let opened = 0;
  const recovery = createActorRecovery({
    actor,
    actorContext,
    state: {},
    isActorCurrent: () => false,
    isSessionCurrent: () => true,
    getHudState: () => ({}),
    getApp: () => ({ element: fragment("") }),
    openHud: async () => {
      opened++;
    }
  });
  assert.equal(recovery.recoverActor(), false);
  assert.equal(opened, 0);
  assert.equal(recovery.isRecovering(), false);
  // The token reappears with a replacement Actor instance: reopen once.
  const replacement = { id: "a", uuid: actor.uuid };
  const replaced = { ...token, actor: replacement };
  scene.tokens.set("t", replaced);
  const state = { actor: null, app: null };
  const replacing = createActorRecovery({
    actor,
    actorContext,
    state,
    isActorCurrent: () => false,
    isSessionCurrent: () => true,
    getHudState: () => ({}),
    getApp: () => ({ element: fragment("") }),
    openHud: async () => {
      opened++;
    }
  });
  assert.equal(replacing.recoverActor(), true);
  assert.equal(replacing.recoverActor(), true);
  assert.equal(opened, 1);
});

test("setView tolerates a missing window", () => {
  const hudState = { currentView: "main" };
  let app = null;
  const refreshes = [];
  const setView = createViewSwitcher({
    hudState,
    getApp: () => app,
    refreshHud: () => refreshes.push("refresh")
  });
  assert.doesNotThrow(() => setView("inventory"));
  app = { rendered: false, element: null };
  assert.doesNotThrow(() => setView("main"));
  app = { rendered: true, element: fragment("") };
  setView("inventory");
  assert.deepEqual(refreshes, ["refresh"]);
});

test("batched settings pass their reopen keys and redundant reopens are skipped", () => {
  const reopened = [];
  applyHudSettingChanges({
    app: { rendered: true },
    changes: new Map([
      ["gmEnabled", true],
      ["showSearch", false]
    ]),
    refreshControls() {},
    reopen: keys => reopened.push(keys),
    strategyFor: key => (key === "gmEnabled" ? "reopen" : "controls")
  });
  assert.deepEqual(reopened, [["gmEnabled"]]);

  const timers = [];
  let runs = 0;
  const request = createReopenScheduler({
    run: () => runs++,
    isRedundant: key => key === "gmEnabled",
    setTimer: callback => timers.push(callback) && timers.length,
    clearTimer() {}
  });
  const flush = () => timers.splice(0).at(-1)?.();
  request(["gmEnabled"]);
  flush();
  assert.equal(runs, 0, "a matching GM toggle needs no reopen");
  request(["otherSetting"]);
  request(["gmEnabled"]);
  flush();
  assert.equal(runs, 1, "a redundant key never cancels a real one");
  request();
  flush();
  assert.equal(runs, 2, "an unkeyed request always reopens");
});

test("GM drop watches dragstart in both phases and removes both on dispose", () => {
  const { document } = installDom();
  const calls = [];
  const wrap = (target, name) => {
    const add = target.addEventListener.bind(target);
    const remove = target.removeEventListener.bind(target);
    target.addEventListener = (type, listener, options) => {
      calls.push([name, "add", type, options ?? false]);
      add(type, listener, options);
    };
    target.removeEventListener = (type, listener, options) => {
      calls.push([name, "remove", type, options ?? false]);
      remove(type, listener, options);
    };
  };
  wrap(document, "document");
  const root = document.createElement("div");
  document.body.append(root);
  const binding = bindGmActorDrop({
    root,
    controller: { isGM: () => true },
    isCurrent: () => true,
    performSceneAction: async () => {},
    t: key => key
  });
  const dragstart = kind =>
    calls.filter(
      ([target, action, type]) =>
        target === "document" && action === kind && type === "dragstart"
    );
  assert.deepEqual(
    dragstart("add").map(call => Boolean(call[3])),
    [true, false]
  );
  binding.dispose();
  assert.deepEqual(
    dragstart("remove").map(call => Boolean(call[3])),
    [true, false]
  );
});

test("familiar vision clears its hooks on dispose so a second dispose is inert", () => {
  const registered = [];
  const removed = [];
  globalThis.Hooks = {
    on: (name, callback) =>
      registered.push([name, callback]) && registered.length,
    off: (name, id) => removed.push([name, id])
  };
  globalThis.canvas = {};
  globalThis.game = {};
  const vision = createFamiliarVision({
    actorContext: { actor: {} },
    adapter: {},
    isCurrent: () => true,
    refreshHud() {},
    t: key => key
  });
  vision.start();
  const names = registered.map(([name]) => name);
  assert.ok(
    names.includes("updateCombat") && names.includes("updateCombatant")
  );
  assert.equal(names.filter(name => name === "updateCombat").length, 1);
  vision.dispose();
  const afterFirst = removed.length;
  assert.equal(afterFirst, registered.length);
  vision.dispose();
  assert.equal(removed.length, afterFirst);
});

test("HUD effects stop reacting and clear timers once disposed", () => {
  globalThis.game = { settings: { get: () => "full" } };
  const { document } = installDom();
  const element = document.createElement("div");
  const app = { element, rendered: true };
  let disposed = false;
  const effects = createHudEffects({
    app,
    visualEffectsEnabled: true,
    isDisposed: () => disposed
  });
  effects.sync();
  assert.equal(effects.enabled, true);
  effects.flash("ws-heal-flash");
  assert.ok(element.classList.contains("ws-heal-flash"));
  effects.setMaster(false);
  assert.equal(effects.enabled, false);
  assert.ok(element.classList.contains("ws-effects-disabled"));
  assert.equal(element.classList.contains("ws-heal-flash"), false);
  effects.setMaster(true);
  disposed = true;
  effects.flash("ws-damage-flash");
  assert.equal(element.classList.contains("ws-damage-flash"), false);
});

test("companion roster clears its hooks on dispose and shares the combat registration", async () => {
  const registered = [];
  const removed = [];
  globalThis.Hooks = {
    on: (name, callback) =>
      registered.push([name, callback]) && registered.length,
    off: (name, id) => removed.push([name, id])
  };
  globalThis.canvas = { scene: { id: "scene" } };
  globalThis.game = { user: { id: "user" } };
  const owner = {
    uuid: "Actor.owner",
    type: "character",
    system: {},
    flags: {}
  };
  const { createCompanionRosterSession } =
    await import("../scripts/hud/companions/companion-roster-session.js");
  const roster = await createCompanionRosterSession(
    {
      owner,
      companion: null,
      actorContext: { actor: owner, actorUuid: owner.uuid },
      hudState: {},
      isCurrent: () => true,
      refreshHud() {},
      closeHud() {},
      t: key => key
    },
    { resolved: async () => null, navigateTo: async () => {}, vision: null }
  );
  roster.start();
  const names = registered.map(([name]) => name);
  assert.equal(names.filter(name => name === "updateCombat").length, 1);
  roster.dispose();
  assert.equal(removed.length, registered.length);
  roster.dispose();
  assert.equal(removed.length, registered.length, "hooks array was emptied");
});
