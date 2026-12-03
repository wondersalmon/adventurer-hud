import assert from "node:assert/strict";
import test from "node:test";
import { bindHudAxisResize } from "../scripts/hud/window/axis-resize.js";
import {
  bindPlayerDivider,
  setDividerValues
} from "../scripts/hud/window/column-divider.js";
import {
  applyPlayerLayout,
  synchronizePlayerLayout
} from "../scripts/hud/window/responsive-layout.js";
import { restoreGlobalsAfterEach } from "./helpers/foundry.mjs";
import { fragment } from "./helpers/rendering.mjs";

restoreGlobalsAfterEach();

const fire = (target, type, data = {}) =>
  target.dispatchEvent(
    Object.assign(
      new (target.ownerDocument ?? target).defaultView.Event(type, {
        bubbles: true,
        cancelable: true
      }),
      data
    )
  );

function axisApp() {
  const root = fragment("<header></header>");
  root.ownerDocument.body.append(root);
  const app = {
    element: root,
    rendered: true,
    position: { left: 100, top: 80, width: 600, height: 400 },
    hudPinState: () => false,
    hudMinimumHeight: () => 300,
    setPosition(value) {
      Object.assign(this.position, value);
    }
  };
  return { root, app };
}

test("axis resize anchors the opposite edge for west and north handles", () => {
  const { root, app } = axisApp();
  const dispose = bindHudAxisResize(app, key => key);
  const west = root.querySelector(".ws-axis-west");
  fire(west, "pointerdown", {
    button: 0,
    clientX: 100,
    clientY: 0,
    pointerId: 1
  });
  fire(root.ownerDocument, "pointermove", {
    clientX: 140,
    clientY: 0,
    pointerId: 1
  });
  assert.equal(app.position.width, 560);
  assert.equal(app.position.left, 140, "right edge stays at 700");
  fire(root.ownerDocument, "pointerup");
  fire(root.querySelector(".ws-axis-north"), "keydown", {
    key: "ArrowDown",
    shiftKey: true
  });
  assert.equal(app.position.height, 380);
  assert.equal(app.position.top, 100, "bottom edge stays at 480");
  dispose();
});

test("axis resize enforces minimum sizes and ignores other mouse buttons and stowed windows", () => {
  const { root, app } = axisApp();
  const dispose = bindHudAxisResize(app, key => key);
  const south = root.querySelector(".ws-axis-south");
  fire(south, "keydown", { key: "ArrowUp", shiftKey: true });
  fire(south, "keydown", { key: "ArrowUp", shiftKey: true });
  for (let step = 0; step < 20; step++)
    fire(south, "keydown", { key: "ArrowUp", shiftKey: true });
  assert.equal(app.position.height, 300);
  const east = root.querySelector(".ws-axis-east");
  fire(east, "pointerdown", {
    button: 2,
    clientX: 0,
    clientY: 0,
    pointerId: 3
  });
  fire(root.ownerDocument, "pointermove", {
    clientX: 90,
    clientY: 0,
    pointerId: 3
  });
  assert.equal(app.position.width, 600);
  fire(east, "keydown", { key: "ArrowLeft", shiftKey: true });
  fire(east, "keydown", { key: "ArrowUp" });
  assert.equal(app.position.width, 580, "only the matching arrow keys resize");
  app.hudStowed = true;
  fire(east, "keydown", { key: "ArrowRight" });
  assert.equal(app.position.width, 580);
  dispose();
});

test("divider values are rounded, ordered and clamped to 0-100", () => {
  const { root } = axisApp();
  const handle = root.ownerDocument.createElement("div");
  setDividerValues(handle, { now: 130.4, min: 20.6, max: 10 });
  assert.deepEqual(
    ["aria-valuemin", "aria-valuemax", "aria-valuenow"].map(name =>
      handle.getAttribute(name)
    ),
    ["21", "21", "21"]
  );
  setDividerValues(handle, { now: -5, min: -10, max: 140 });
  assert.deepEqual(
    ["aria-valuemin", "aria-valuemax", "aria-valuenow"].map(name =>
      handle.getAttribute(name)
    ),
    ["0", "100", "0"]
  );
  assert.doesNotThrow(() => setDividerValues(null, { now: 1, min: 0, max: 2 }));
});

test("the player divider moves by keyboard, saves the ratio and respects pinning and disposal", () => {
  const root = fragment(
    '<div class="ws-player-layout"><div class="ws-player-info"></div><div class="ws-column-divider" tabindex="0"></div></div>'
  );
  root.ownerDocument.body.append(root);
  const view = root.querySelector(".ws-player-layout");
  const window = root.ownerDocument.defaultView;
  window.getComputedStyle = () => ({ paddingLeft: "0", paddingRight: "0" });
  Object.defineProperty(view, "clientWidth", { value: 1000 });
  root.querySelector(".ws-player-info").getBoundingClientRect = () => ({
    width: 480
  });
  const saved = [];
  let pinned = false;
  const dispose = bindPlayerDivider(root, {
    readRatio: () => 0.48,
    saveRatio: ratio => saved.push(ratio),
    isPinned: () => pinned
  });
  const divider = root.querySelector(".ws-column-divider");
  fire(divider, "keydown", { key: "ArrowRight" });
  assert.equal(saved.length, 1);
  assert.ok(Math.abs(saved[0] - 0.5) < 1e-9);
  assert.equal(view.style.getPropertyValue("--ws-player-left-width"), "500px");
  fire(divider, "keydown", { key: "Home" });
  assert.equal(saved.length, 1, "other keys are ignored");
  pinned = true;
  fire(divider, "keydown", { key: "ArrowLeft" });
  assert.equal(saved.length, 1, "pinned windows keep their split");
  pinned = false;
  divider.setAttribute("aria-disabled", "true");
  fire(divider, "keydown", { key: "ArrowLeft" });
  assert.equal(saved.length, 1, "a disabled divider is inert");
  divider.removeAttribute("aria-disabled");
  dispose();
  fire(divider, "keydown", { key: "ArrowLeft" });
  assert.equal(saved.length, 1, "disposed bindings no longer listen");
});

test("responsive layout moves favorites and the divider state with the column mode", () => {
  const frame = fragment(
    '<div class="ws-rolls-dialog"><div class="ws-shell"><section class="ws-player-frame"><div class="ws-player-layout"><div class="ws-player-info"><div class="ws-regular-health"></div></div><div class="ws-player-actions"><div class="ws-player-favorites"></div></div></div></section></div></div>'
  );
  frame.ownerDocument.body.append(frame);
  const view = frame.querySelector(".ws-player-layout");
  synchronizePlayerLayout(frame, 450, 300);
  assert.equal(view.classList.contains("ws-player-columns"), false);
  assert.equal(
    view.querySelector(".ws-player-info .ws-player-favorites") !== null,
    true,
    "favorites follow the single column"
  );
  const divider = () => view.querySelector(".ws-column-divider");
  assert.equal(divider().getAttribute("aria-disabled"), "true");
  synchronizePlayerLayout(frame, 450, 900);
  assert.equal(view.classList.contains("ws-player-columns"), true);
  assert.ok(view.querySelector(".ws-player-actions .ws-player-favorites"));
  assert.equal(divider().getAttribute("aria-disabled"), "false");
  assert.equal(view.dataset.columnSwitchWidth, "450");
  frame.querySelector(".ws-rolls-dialog").classList.add("ws-pinned");
  synchronizePlayerLayout(frame, 450, 900);
  assert.equal(divider().getAttribute("aria-disabled"), "true");
  applyPlayerLayout(view, false);
  applyPlayerLayout(view, false);
  assert.equal(view.querySelectorAll(".ws-column-divider").length, 1);
});
