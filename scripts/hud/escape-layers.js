// @ts-check
/**
 * One shared stack of open HUD layers (item previews, dice tray, rat memory,
 * target mode). Escape closes only one layer: the one holding the focus,
 * otherwise the last opened layer that applies to the event target. Handlers on
 * any element may run in any order because a consumed event is marked handled.
 * @typedef {object} EscapeLayer
 */
/**
 * @typedef {object} EscapeScope
 * @property {(target: any) => boolean} [owns] whether Escape from this target
 *   may close the layer; layers without it apply to every target
 * @property {(target: any) => boolean} [holds] whether the target is inside the
 *   layer itself, which gives it priority over newer layers
 */
/** @type {EscapeLayer[]} */
const stack = [];

/** @type {WeakMap<EscapeLayer, () => void>} */
const closers = new WeakMap();
/** @type {WeakMap<EscapeLayer, EscapeScope>} */
const scopes = new WeakMap();
/** @type {WeakSet<object>} */
const watched = new WeakSet();

/**
 * The layer a key press from `target` is meant for.
 * @param {any} target
 */
function layerFor(target) {
  return (
    stack.findLast(layer => scopes.get(layer)?.holds?.(target)) ??
    stack.findLast(layer => scopes.get(layer)?.owns?.(target) ?? true)
  );
}

/**
 * Whether the key came from the HUD or from nowhere in particular (the page or
 * the canvas), as opposed to a chat input, a dialog or another window.
 * @param {any} target
 * @param {Element} root the HUD element
 */
export function isHudKeyTarget(target, root) {
  const doc = root.ownerDocument;
  return (
    target === doc ||
    target === doc.body ||
    target === doc.documentElement ||
    target?.tagName === "CANVAS" ||
    root.contains(target)
  );
}

/**
 * Document-level capture fallback: Escape closes a layer even when focus is on
 * the canvas or the page itself. Layers without a registered close callback are
 * left to their own handlers.
 * @param {KeyboardEvent} event
 */
function onDocumentEscape(event) {
  if (event.key !== "Escape" || event.defaultPrevented) return;
  const top = layerFor(event.target);
  const close = top && closers.get(top);
  if (!close) return;
  event.preventDefault();
  event.stopPropagation();
  event.stopImmediatePropagation?.();
  close();
}

/**
 * Mark a layer as open (moves it to the top if it already was open).
 * `close` lets the shared document handler close it from outside the layer.
 * @param {EscapeLayer} layer
 * @param {() => void} [close]
 * @param {Document | undefined} [doc]
 * @param {EscapeScope} [scope]
 */
export function openEscapeLayer(
  layer,
  close,
  doc = globalThis.document,
  scope
) {
  const index = stack.indexOf(layer);
  if (index !== -1) stack.splice(index, 1);
  stack.push(layer);
  if (close) closers.set(layer, close);
  if (scope) scopes.set(layer, scope);
  if (doc?.addEventListener && !watched.has(doc)) {
    watched.add(doc);
    doc.addEventListener("keydown", onDocumentEscape, true);
  }
}

export function closeEscapeLayer(/** @type {EscapeLayer} */ layer) {
  const index = stack.indexOf(layer);
  if (index !== -1) stack.splice(index, 1);
  closers.delete(layer);
  scopes.delete(layer);
}

export const isTopEscapeLayer = (/** @type {EscapeLayer} */ layer) =>
  stack.at(-1) === layer;

/**
 * Runs `close` only for an unhandled Escape meant for this layer and
 * consumes the event so no other layer closes from the same key press.
 * @param {KeyboardEvent} event
 * @param {EscapeLayer} layer
 * @param {() => void} close
 * @returns {boolean} whether this layer handled the event
 */
export function handleEscapeLayer(event, layer, close) {
  if (event.key !== "Escape" || event.defaultPrevented) return false;
  if (layerFor(event.target) !== layer) return false;
  event.preventDefault();
  event.stopPropagation();
  event.stopImmediatePropagation?.();
  close();
  return true;
}
