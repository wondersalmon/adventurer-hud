// @ts-check
/**
 * One shared stack of open HUD layers (item previews, dice tray, rat memory,
 * target mode). Escape closes only the layer opened last; handlers on any
 * element may run in any order because a consumed event is marked handled.
 * @typedef {object} EscapeLayer
 */
/** @type {EscapeLayer[]} */
const stack = [];

/** Mark a layer as open (moves it to the top if it already was open). */
export function openEscapeLayer(/** @type {EscapeLayer} */ layer) {
  const index = stack.indexOf(layer);
  if (index !== -1) stack.splice(index, 1);
  stack.push(layer);
}

export function closeEscapeLayer(/** @type {EscapeLayer} */ layer) {
  const index = stack.indexOf(layer);
  if (index !== -1) stack.splice(index, 1);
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
