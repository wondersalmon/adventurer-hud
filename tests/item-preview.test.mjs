import assert from "node:assert/strict";
import test from "node:test";
import { installDom, restoreGlobalsAfterEach } from "./helpers/foundry.mjs";
import { createItemPreview } from "../scripts/hud/items/item-preview.js";

restoreGlobalsAfterEach();
const settle = async () => {
  await Promise.resolve();
  await Promise.resolve();
};

test("unprepared status remains visible when hover descriptions are disabled", async t => {
  const f = fixture(t, { enabled: () => false });
  f.element.querySelector('[data-description-item-id="a"]').dataset.unprepared =
    "true";
  f.event("a", "mouseover");
  t.mock.timers.tick(400);
  await settle();
  assert.equal(
    f.element.querySelector(".ws-item-preview-status").textContent,
    "Combat.UnpreparedSpell"
  );
  assert.equal(f.element.querySelector(".ws-item-preview-body"), null);
  assert.equal(f.calls.length, 0);
});
function fixture(t, options = {}) {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const { document, window: view } = installDom();
  view.innerWidth = 900;
  view.innerHeight = 600;
  globalThis.foundry = {
    ...globalThis.foundry,
    utils: {
      ...globalThis.foundry?.utils,
      cleanHTML: html =>
        String(html).replace(/<script[\s\S]*?<\/script>|\son\w+="[^"]*"/gi, "")
    }
  };
  const create = document.createElement.bind(document);
  t.mock.method(document, "createElement", tag => {
    const node = create(tag);
    node.getBoundingClientRect = () => ({
      left: 20,
      right: 60,
      top: 30,
      bottom: 130,
      height: 100
    });
    return node;
  });
  const element = document.createElement("main");
  element.innerHTML =
    '<div data-description-item-id="a"><button>A</button></div><div data-description-item-id="b"><button>B</button></div>';
  document.body.append(element);
  for (const card of element.children)
    card.getBoundingClientRect = () => ({
      left: 20,
      right: 60,
      top: 30,
      bottom: 70
    });
  const items = new Map([
    ["a", { name: "A <img src=x>", id: "a" }],
    ["b", { name: "B", id: "b" }]
  ]);
  const calls = [],
    errors = [];
  const preview = createItemPreview({
    element,
    getItem: id => items.get(id),
    enrich: async item => {
      calls.push(item.id);
      return '<p>Readable <a class="content-link" data-uuid="Actor.test">link</a></p>';
    },
    enabled: () => true,
    isActive: () => true,
    t: key => key,
    onError: error => errors.push(error),
    ...options
  });
  t.after(() => preview.dispose());
  const event = (id, type, properties = {}) => {
    const target = element.querySelector(
      `[data-description-item-id="${id}"] button`
    );
    const event = new view.Event(type, { bubbles: true, cancelable: true });
    Object.assign(event, properties);
    target.dispatchEvent(event);
    return event;
  };
  return { document, element, items, calls, errors, preview, event };
}

test("pinned previews allow other descriptions, keyboard movement and complete disposal", async t => {
  const f = fixture(t);
  f.event("a", "mouseover");
  t.mock.timers.tick(400);
  await settle();
  const pinned = f.element.querySelector(".ws-item-preview");
  pinned.querySelector("header button").click();
  f.event("b", "mouseover");
  t.mock.timers.tick(400);
  await settle();
  assert.equal(f.element.querySelectorAll(".ws-item-preview").length, 2);
  const header = pinned.querySelector("header");
  const left = parseFloat(pinned.style.left);
  const key = new f.document.defaultView.Event("keydown", {
    bubbles: true,
    cancelable: true
  });
  Object.assign(key, { key: "ArrowRight" });
  header.dispatchEvent(key);
  assert.equal(parseFloat(pinned.style.left), left + 10);
  f.preview.dispose();
  assert.equal(f.element.querySelectorAll(".ws-item-preview").length, 0);
  assert.equal(
    f.element
      .querySelector('[data-description-item-id="a"]')
      .getAttribute("aria-describedby"),
    null
  );
});

test("preview enriches only after hover delay, escapes names and preserves enriched links", async t => {
  const f = fixture(t);
  f.event("a", "mouseover");
  t.mock.timers.tick(399);
  await settle();
  assert.equal(f.calls.length, 0);
  t.mock.timers.tick(1);
  await settle();
  const popup = f.element.querySelector(".ws-item-preview");
  assert.ok(popup);
  assert.equal(
    popup.querySelector("header strong").textContent,
    "A <img src=x>"
  );
  assert.equal(popup.querySelector("img"), null);
  assert.equal(popup.querySelector(".content-link").dataset.uuid, "Actor.test");
  assert.equal(
    f.element
      .querySelector('[data-description-item-id="a"]')
      .getAttribute("aria-describedby"),
    popup.id
  );
  assert.deepEqual(f.errors, []);
});

test("enriched description HTML is sanitized before it reaches the DOM", async t => {
  const f = fixture(t, {
    enrich: async () => '<p onclick="steal()">Text<script>steal()</script></p>'
  });
  f.event("a", "mouseover");
  t.mock.timers.tick(400);
  await settle();
  const body = f.element.querySelector(".ws-item-preview-body");
  assert.equal(body.querySelector("script"), null);
  assert.equal(body.querySelector("p").getAttribute("onclick"), null);
});

test("Escape closes only the topmost open layer", async t => {
  const f = fixture(t);
  const { openEscapeLayer, closeEscapeLayer } =
    await import("../scripts/hud/escape-layers.js");
  f.event("a", "mouseover");
  t.mock.timers.tick(400);
  await settle();
  assert.ok(f.element.querySelector(".ws-item-preview"));
  const other = {};
  openEscapeLayer(other);
  const press = () => f.event("a", "keydown", { key: "Escape" });
  assert.equal(press().defaultPrevented, false);
  assert.ok(f.element.querySelector(".ws-item-preview"));
  closeEscapeLayer(other);
  assert.equal(press().defaultPrevented, true);
  assert.equal(f.element.querySelector(".ws-item-preview"), null);
});

test("leaving before delay avoids enrichment and hover cannot use the item", async t => {
  const f = fixture(t);
  f.event("a", "mouseover");
  f.event("a", "mouseout");
  t.mock.timers.tick(1000);
  await settle();
  assert.deepEqual(f.calls, []);
  assert.equal(f.element.querySelector(".ws-item-preview"), null);
});

test("hovering or focusing side controls never enriches the spell description", async t => {
  const f = fixture(t);
  const card = f.element.querySelector('[data-description-item-id="a"]');
  const side = f.document.createElement("div");
  side.className = "ws-item-side-actions";
  side.innerHTML = '<button data-action="openitem">Open</button>';
  card.append(side);
  for (const type of ["mouseover", "focusin"]) {
    side.firstElementChild.dispatchEvent(
      new f.document.defaultView.Event(type, { bubbles: true })
    );
    t.mock.timers.tick(500);
    await settle();
  }
  assert.deepEqual(f.calls, []);
  f.event("a", "mouseover");
  t.mock.timers.tick(400);
  await settle();
  assert.ok(f.element.querySelector(".ws-item-preview"));
  side.firstElementChild.dispatchEvent(
    new f.document.defaultView.Event("mouseover", { bubbles: true })
  );
  assert.ok(f.element.querySelector(".ws-item-preview"));
  t.mock.timers.tick(500);
  assert.equal(f.element.querySelector(".ws-item-preview"), null);
});

test("the preview stays reachable across side controls and can be pinned", async t => {
  const f = fixture(t);
  f.event("a", "mouseover");
  t.mock.timers.tick(400);
  await settle();
  const popup = f.element.querySelector(".ws-item-preview");
  const side = f.document.createElement("div");
  side.className = "ws-item-side-actions";
  f.element.append(side);
  f.event("a", "mouseout", { relatedTarget: side });
  side.dispatchEvent(
    new f.document.defaultView.Event("mouseover", { bubbles: true })
  );
  t.mock.timers.tick(300);
  const pin = popup.querySelector("header button");
  pin.dispatchEvent(
    new f.document.defaultView.Event("mouseover", { bubbles: true })
  );
  t.mock.timers.tick(600);
  assert.equal(f.element.querySelector(".ws-item-preview"), popup);
  pin.click();
  pin.dispatchEvent(
    new f.document.defaultView.Event("mouseout", { bubbles: true })
  );
  t.mock.timers.tick(600);
  assert.equal(pin.getAttribute("aria-pressed"), "true");
  assert.equal(popup.getAttribute("role"), "dialog");
  assert.equal(f.element.querySelector(".ws-item-preview"), popup);
});

test("disabled descriptions still show distinct keyboard hints without enrichment", async t => {
  const f = fixture(t, { enabled: () => false });
  f.event("a", "focusin");
  t.mock.timers.tick(500);
  await settle();
  assert.equal(f.calls.length, 0);
  const popup = f.element.querySelector(".ws-item-preview");
  assert.ok(popup);
  assert.equal(popup.querySelector(".ws-item-preview-body"), null);
  assert.deepEqual(
    [...popup.querySelectorAll("footer kbd")].map(k => k.textContent),
    ["Shift", "Combat.RightClick", "Combat.RightClick"]
  );
  assert.match(
    popup.querySelector("footer").textContent,
    /Combat.ShortcutChat/
  );
});

for (const change of ["dispose", "replace", "remove", "ownership"]) {
  test(`late description cannot show after ${change}`, async t => {
    let resolve;
    const f = fixture(t, {
      enrich: () =>
        new Promise(done => {
          resolve = done;
        })
    });
    if (change === "ownership") f.items.get("a").isOwner = true;
    f.event("a", "mouseover");
    t.mock.timers.tick(400);
    if (change === "dispose") f.preview.dispose();
    if (change === "replace") f.items.set("a", { name: "Replacement" });
    if (change === "ownership") f.items.get("a").isOwner = false;
    if (change === "remove")
      f.element.querySelector('[data-description-item-id="a"]').remove();
    resolve("<p>Late</p>");
    await settle();
    assert.equal(f.element.querySelector(".ws-item-preview"), null);
    assert.deepEqual(f.errors, []);
  });
}

test("a slower first description cannot overwrite a newer card", async t => {
  const pending = new Map();
  const f = fixture(t, {
    enrich: item => new Promise(resolve => pending.set(item.id, resolve))
  });
  f.event("a", "mouseover");
  t.mock.timers.tick(400);
  f.event("b", "mouseover");
  t.mock.timers.tick(400);
  pending.get("b")("<p>B</p>");
  await settle();
  pending.get("a")("<p>A</p>");
  await settle();
  assert.equal(
    f.element.querySelector(".ws-item-preview header strong").textContent,
    "B"
  );
});

test("enrichment failure is reported and dispose removes all event routes and timers", async t => {
  const failure = new Error("Enrichment failed");
  const f = fixture(t, {
    enrich: async () => {
      throw failure;
    }
  });
  f.event("a", "mouseover");
  t.mock.timers.tick(400);
  await settle();
  assert.deepEqual(f.errors, [failure]);
  assert.equal(f.element.querySelector(".ws-item-preview"), null);
  f.preview.dispose();
  f.event("a", "mouseover");
  f.event("a", "mouseover");
  t.mock.timers.tick(400);
  t.mock.timers.tick(1000);
  await settle();
  assert.equal(f.errors.length, 1);
});

test("Escape closes preview layers from the document when focus is outside the HUD", async t => {
  const f = fixture(t);
  const { openEscapeLayer, closeEscapeLayer } =
    await import("../scripts/hud/escape-layers.js");
  f.event("a", "mouseover");
  t.mock.timers.tick(400);
  await settle();
  f.element.querySelector(".ws-item-preview header button").click();
  f.event("b", "mouseover");
  t.mock.timers.tick(400);
  await settle();
  assert.equal(f.element.querySelectorAll(".ws-item-preview").length, 2);
  const outside = f.document.createElement("canvas");
  f.document.body.append(outside);
  const press = () => {
    const event = new f.document.defaultView.Event("keydown", {
      bubbles: true,
      cancelable: true
    });
    Object.assign(event, { key: "Escape" });
    outside.dispatchEvent(event);
    return event;
  };
  // A layer above the previews (without its own close callback) keeps priority.
  const above = {};
  openEscapeLayer(above);
  assert.equal(press().defaultPrevented, false);
  assert.equal(f.element.querySelectorAll(".ws-item-preview").length, 2);
  closeEscapeLayer(above);
  assert.equal(press().defaultPrevented, true);
  assert.equal(f.element.querySelectorAll(".ws-item-preview").length, 1);
  assert.equal(press().defaultPrevented, true);
  assert.equal(f.element.querySelectorAll(".ws-item-preview").length, 0);
  assert.equal(press().defaultPrevented, false);
});

const pinTwo = async (t, f) => {
  for (const id of ["a", "b"]) {
    f.event(id, "mouseover");
    t.mock.timers.tick(400);
    await settle();
    [...f.element.querySelectorAll(".ws-item-preview")]
      .at(-1)
      .querySelector("header button")
      .click();
  }
  return [...f.element.querySelectorAll(".ws-item-preview")];
};
const escapeFrom = (f, target) => {
  const event = new f.document.defaultView.Event("keydown", {
    bubbles: true,
    cancelable: true
  });
  Object.assign(event, { key: "Escape" });
  target.dispatchEvent(event);
  return event;
};

test("Escape keeps opening order between previews and other layers", async t => {
  const f = fixture(t);
  const { openEscapeLayer, closeEscapeLayer } =
    await import("../scripts/hud/escape-layers.js");
  f.event("a", "mouseover");
  t.mock.timers.tick(400);
  await settle();
  f.element.querySelector(".ws-item-preview header button").click();
  const closed = [];
  const tray = {};
  openEscapeLayer(
    tray,
    () => {
      closed.push("tray");
      closeEscapeLayer(tray);
    },
    f.document
  );
  f.event("b", "mouseover");
  t.mock.timers.tick(400);
  await settle();
  const press = () => escapeFrom(f, f.document.body);
  const count = () => f.element.querySelectorAll(".ws-item-preview").length;
  press();
  assert.deepEqual([count(), closed], [1, []]);
  press();
  assert.deepEqual([count(), closed], [1, ["tray"]]);
  press();
  assert.equal(count(), 0);
});

test("Escape closes the preview holding the focus, not the newest one", async t => {
  const f = fixture(t);
  const [first, second] = await pinTwo(t, f);
  escapeFrom(f, first.querySelector("header button"));
  assert.equal(first.isConnected, false);
  assert.equal(second.isConnected, true);
});

test("Escape from an input or window outside the HUD is left alone", async t => {
  const f = fixture(t);
  await pinTwo(t, f);
  const chat = f.document.createElement("textarea");
  const dialog = f.document.createElement("dialog");
  dialog.innerHTML = '<input type="text">';
  f.document.body.append(chat, dialog);
  for (const target of [chat, dialog.querySelector("input")])
    assert.equal(escapeFrom(f, target).defaultPrevented, false);
  assert.equal(f.element.querySelectorAll(".ws-item-preview").length, 2);
});
