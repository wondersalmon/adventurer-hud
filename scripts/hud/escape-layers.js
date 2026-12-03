// @ts-check
/**
 * One shared stack of open HUD layers (item previews, dice tray, rat memory,
 * target mode). Escape closes only the layer opened last; handlers on any
 * element may run in any order because a consumed event is marked handled.
 * @typedef {object} EscapeLayer
 */
/** @type {EscapeLayer[]} */
const stack = [];

/** @type {WeakMap<EscapeLayer, () => void>} */
const closers = new WeakMap();
/** @type {WeakSet<object>} */
const watched = new WeakSet();

/**
 * Document-level capture fallback: Escape closes the topmost layer even when
 * focus is on the canvas or elsewhere outside the HUD. Layers without a
 * registered close callback are left to their own handlers.
 * @param {KeyboardEvent} event
 */
function onDocumentEscape(event) {
  if (event.key !== "Escape" || event.defaultPrevented) return;
  const top = stack.at(-1);
  const close = top && closers.get(top);
  if (!close) return;
  event.preventDefault();
  event.stopPropagation();
  event.stopImmediatePropagation?.();
  close();
}

/**
 * Mark a layer as open (moves it to the top if it already was open).
 * `close` lets the shared document handler close it regardless of focus.
 * @param {EscapeLayer} layer
 * @param {() => void} [close]
 * @param {Document | undefined} [doc]
 */
export function openEscapeLayer(layer, close, doc = globalThis.document) {
  const index = stack.indexOf(layer);
  if (index !== -1) stack.splice(index, 1);
  stack.push(layer);
  if (close) closers.set(layer, close);
  if (doc?.addEventListener && !watched.has(doc)) {
    watched.add(doc);
    doc.addEventListener("keydown", onDocumentEscape, true);
  }
}

export function closeEscapeLayer(/** @type {EscapeLayer} */ layer) {
  const index = stack.indexOf(layer);
  if (index !== -1) stack.splice(index, 1);
  closers.delete(layer);
}

export const isTopEscapeLayer = (/** @type {EscapeLayer} */ layer) =>
  stack.at(-1) === layer;

/**
 * Runs `close` only for an unhandled Escape aimed at the topmost layer and
 * consumes the event so no other layer closes from the same key press.
 * @param {KeyboardEvent} event
 * @param {EscapeLayer} layer
 * @param {() => void} close
 * @returns {boolean} whether this layer handled the event
 */
export function handleEscapeLayer(event, layer, close) {
  if (event.key !== "Escape" || event.defaultPrevented) return false;
  if (!isTopEscapeLayer(layer)) return false;
  event.preventDefault();
  event.stopPropagation();
  event.stopImmediatePropagation?.();
  close();
  return true;
}
