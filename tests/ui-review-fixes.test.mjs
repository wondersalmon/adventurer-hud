import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import {
  installDom,
  installSettings,
  restoreGlobalsAfterEach
} from "./helpers/foundry.mjs";
import {
  getSetting,
  saveChangedSettings,
  setSetting,
  SettingsSaveError
} from "../scripts/settings-access.js";
import {
  closeEscapeLayer,
  handleEscapeLayer,
  isTopEscapeLayer,
  openEscapeLayer
} from "../scripts/hud/escape-layers.js";
import { setDividerValues } from "../scripts/hud/window/column-divider.js";
import {
  applyPlayerLayout,
  PLAYER_COLUMN_GAP,
  PLAYER_DEFAULT_RATIO,
  PLAYER_DIVIDER_WIDTH,
  PLAYER_MAX_INFO,
  PLAYER_MIN_RESIZED_INFO,
  PLAYER_VIEW_PADDING
} from "../scripts/hud/window/responsive-layout.js";
import { bindDiceTray } from "../scripts/hud/dice-tray.js";

restoreGlobalsAfterEach();

test("skipped writes are reported by setSetting and never reach hooks or rollback", async () => {
  const events = [];
  installSettings({
    isGM: true,
    onEvent: (name, payload) => events.push([name, payload])
  });
  // SC Initiative is not installed, so the write is skipped.
  assert.equal(await setSetting("scInitiative", true), false);
  assert.equal(await setSetting("showSearch", false), true);
  events.length = 0;
  await saveChangedSettings([["scInitiative", true]]);
  assert.deepEqual(
    events.filter(([name]) => name === "adventurerHudSettingsChanged"),
    []
  );
  const written = [];
  const write = game.settings.set;
  game.settings.set = async (module, key, value) => {
    written.push(key);
    if (key === "fontSize") throw new Error("boom");
    return write(module, key, value);
  };
  await assert.rejects(
    saveChangedSettings(
      [
        ["scInitiative", true],
        ["showSearch", true],
        ["fontSize", getSetting("fontSize") === "large" ? "small" : "large"]
      ],
      { rollbackOnError: true }
    ),
    error =>
      error instanceof SettingsSaveError &&
      error.rollbackFailedKeys.length === 0
  );
  assert.equal(written.includes("scInitiative"), false);
  assert.equal(getSetting("showSearch"), false);
});

test("players cannot write GM-only settings and the write reports false", async () => {
  const events = [];
  installSettings({
    isGM: false,
    onEvent: (name, payload) => events.push([name, payload])
  });
  assert.equal(await setSetting("gmEnabled", true), false);
  await saveChangedSettings([["gmWindowGeometry", { x: 1 }]]);
  assert.deepEqual(
    events.filter(([name]) => name === "adventurerHudSettingsChanged"),
    []
  );
});

test("Escape layers close only the topmost layer, once per key press", () => {
  const first = {};
  const second = {};
  const closed = [];
  const press = () => {
    const event = new Event("keydown", { cancelable: true, bubbles: true });
    event.key = "Escape";
    return event;
  };
  openEscapeLayer(first);
  openEscapeLayer(second);
  const event = press();
  assert.equal(
    handleEscapeLayer(event, first, () => closed.push("first")),
    false
  );
  assert.equal(
    handleEscapeLayer(event, second, () => {
      closed.push("second");
      closeEscapeLayer(second);
    }),
    true
  );
  // The same event cannot also close the next layer.
  assert.equal(
    handleEscapeLayer(event, first, () => closed.push("first")),
    false
  );
  assert.deepEqual(closed, ["second"]);
  assert.equal(isTopEscapeLayer(first), true);
  assert.equal(
    handleEscapeLayer(press(), first, () => closed.push("first")),
    true
  );
  closeEscapeLayer(first);
  assert.deepEqual(closed, ["second", "first"]);
});

test("column divider is a role=separator with consistent value range", () => {
  const { document } = installDom();
  const view = document.createElement("div");
  view.dataset.dividerLabel = "Resize columns";
  document.body.append(view);
  applyPlayerLayout(view, true);
  const divider = view.querySelector(".ws-column-divider");
  assert.equal(divider.tagName, "DIV");
  assert.equal(divider.getAttribute("role"), "separator");
  assert.equal(divider.getAttribute("aria-orientation"), "vertical");
  assert.equal(divider.getAttribute("aria-label"), "Resize columns");
  setDividerValues(divider, { now: 90, min: 30.4, max: 70 });
  assert.deepEqual(
    ["aria-valuemin", "aria-valuenow", "aria-valuemax"].map(name =>
      divider.getAttribute(name)
    ),
    ["30", "70", "70"]
  );
  setDividerValues(divider, { now: 5, min: 30, max: 20 });
  assert.deepEqual(
    ["aria-valuemin", "aria-valuenow", "aria-valuemax"].map(name =>
      divider.getAttribute(name)
    ),
    ["30", "30", "30"]
  );
});

test("column geometry constants match styles/responsive.css", async () => {
  const css = await readFile(
    new URL("../styles/responsive.css", import.meta.url),
    "utf8"
  );
  const block = css.slice(
    css.indexOf(".ws-player-layout.ws-player-columns {"),
    css.indexOf("}", css.indexOf(".ws-player-layout.ws-player-columns {"))
  );
  const normalized = block.replace(/\s+/g, " ");
  assert.ok(
    normalized.includes(
      `clamp(${PLAYER_MIN_RESIZED_INFO}px, ${PLAYER_DEFAULT_RATIO * 100}%, ${PLAYER_MAX_INFO}px)`
    )
  );
  assert.ok(normalized.includes(`${PLAYER_DIVIDER_WIDTH}px minmax(0, 1fr)`));
  const spacing = Number(/column-gap: (\d+)px/.exec(normalized)[1]);
  assert.equal(PLAYER_COLUMN_GAP, PLAYER_DIVIDER_WIDTH + 2 * spacing);
  const padding = /\.ws-player-layout \{[^}]*padding: \d+px (\d+)px/.exec(css);
  assert.equal(PLAYER_VIEW_PADDING, Number(padding[1]) * 2);
});

function trayFixture() {
  const { document } = installDom();
  globalThis.game = { user: { isGM: true }, settings: { get: () => "public" } };
  const root = document.createElement("div");
  root.innerHTML = '<button data-dice-tray="toggle">Dice</button>';
  document.body.append(root);
  const rect = {
    left: 0,
    top: 0,
    right: 650,
    bottom: 500,
    width: 650,
    height: 500
  };
  root.getBoundingClientRect = () => rect;
  const anchor = root.querySelector("button");
  anchor.getBoundingClientRect = () => ({
    left: 550,
    top: 460,
    right: 580,
    bottom: 490
  });
  const dispose = bindDiceTray({
    app: { element: root },
    actor: null,
    t: key => key,
    isActive: () => true
  });
  const dispatch = (node, type, values = {}) => {
    const event = new document.defaultView.Event(type, {
      bubbles: true,
      cancelable: true
    });
    Object.assign(event, values);
    node.dispatchEvent(event);
    return event;
  };
  return { document, root, anchor, dispose, dispatch };
}

test("dice tray ids are unique per instance and Escape yields to a newer layer", () => {
  const a = trayFixture();
  a.dispatch(a.anchor, "click");
  const first = a.root.querySelector("[data-dice-formula]");
  const label = a.root.querySelector(".ws-dice-formula label");
  assert.ok(first.id.startsWith("ws-dice-formula-"));
  assert.equal(label.getAttribute("for"), first.id);
  const b = trayFixture();
  b.dispatch(b.anchor, "click");
  const second = b.root.querySelector("[data-dice-formula]");
  assert.notEqual(first.id, second.id);
  // The second tray opened last, so Escape closes it first wherever the key
  // was aimed, and the first tray stays open until the next press.
  const first_escape = a.dispatch(a.root, "keydown", { key: "Escape" });
  assert.equal(first_escape.defaultPrevented, true);
  assert.ok(a.root.querySelector(".ws-dice-tray"));
  assert.equal(b.root.querySelector(".ws-dice-tray"), null);
  const escape = b.dispatch(b.root, "keydown", { key: "Escape" });
  assert.equal(escape.defaultPrevented, true);
  assert.equal(a.root.querySelector(".ws-dice-tray"), null);
  a.dispose();
  b.dispose();
});

test("dice tray mode buttons give touch users the Shift/Alt/Ctrl roll modes", () => {
  const f = trayFixture();
  f.dispatch(f.anchor, "click");
  const modes = [...f.root.querySelectorAll("[data-dice-mode]")];
  assert.deepEqual(
    modes.map(mode => mode.dataset.diceMode),
    ["add", "fast", "advantage", "disadvantage"]
  );
  assert.equal(modes[0].getAttribute("aria-pressed"), "true");
  f.dispatch(modes[2], "click");
  assert.equal(
    f.root
      .querySelector('[data-dice-mode="advantage"]')
      .getAttribute("aria-pressed"),
    "true"
  );
  assert.equal(
    f.root.querySelector('[data-dice-mode="add"]').getAttribute("aria-pressed"),
    "false"
  );
  f.dispose();
});

test("reset-all rolls settings back on failure and reports a stale window separately", async () => {
  const f = installSettings({ values: { showSearch: false } });
  foundry.applications.api.DialogV2 = { confirm: async () => true };
  const { createIntegrityApplication } =
    await import("../scripts/integrity-ui.js");
  let windowFails = false;
  const App = createIntegrityApplication({
    resetWindowPositions: async () => {
      if (windowFails) throw new Error("window");
    }
  });
  const app = new App();
  app.t = key => key;
  app.settingsChanged = async () => {};
  const warnings = () =>
    f.notifications
      .filter(([level]) => level === "warn")
      .map(([, text]) => text);
  // Window refresh failure: settings stay reset, user is told explicitly.
  windowFails = true;
  await App.DEFAULT_OPTIONS.actions.resetall.call(app);
  assert.equal(
    getSetting("showSearch"),
    f.registrations.get("showSearch").default
  );
  assert.deepEqual(warnings(), ["Troubleshooting.ResetAllWindows"]);
  // Storage failure: everything is restored.
  windowFails = false;
  f.notifications.length = 0;
  f.current.set("showSearch", false);
  const write = game.settings.set;
  game.settings.set = async (module, key, value) => {
    if (key === "fontSize") throw new Error("boom");
    return write(module, key, value);
  };
  f.current.set("fontSize", "small");
  await App.DEFAULT_OPTIONS.actions.resetall.call(app);
  assert.equal(getSetting("showSearch"), false);
  assert.deepEqual(warnings(), ["Troubleshooting.ResetAllRolledBack"]);
});
