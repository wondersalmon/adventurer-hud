// @ts-check
import { getSetting, SETTINGS } from "../../settings-access.js";
import { effectiveAnimationSettings } from "../animation-settings.js";

const FLASH_CLASSES = [
  "ws-heal-flash",
  "ws-damage-flash",
  "ws-initiative-flash"
];

/**
 * Visual feedback (flashes, HP delta, turn glow) for one HUD window session.
 * Owns every timer and animation frame so disposing it leaves nothing behind.
 * @param {{app: any, visualEffectsEnabled?: boolean, isDisposed: () => boolean}} options
 */
export function createHudEffects({
  app,
  visualEffectsEnabled = true,
  isDisposed
}) {
  let effectsMaster = Boolean(visualEffectsEnabled);
  let reducedMotion = false;
  /** @type {Record<string, any>} */
  const animationPreferences = {
    hpAnimation: getSetting(SETTINGS.hpAnimation),
    turnAnimation: getSetting(SETTINGS.turnAnimation)
  };
  let animations = effectiveAnimationSettings({
    ...animationPreferences,
    showVisualEffects: effectsMaster
  });
  let enabled = animations.enabled;
  let element = app.element;
  /** @type {any} */
  let hpFeedbackTimer = null;
  /** @type {any} */
  let flashTimer = null;
  /** @type {any} */
  let initiativeFeedbackTimer = null;
  /** @type {number | null} */
  let initiativeFrame = null;
  /** @type {any} */
  let turnGlowTimer = null;

  const restart = (/** @type {string} */ className) => {
    app.element.classList.remove(className);
    void app.element.offsetWidth;
    app.element.classList.add(className);
  };

  const clear = () => {
    clearTimeout(hpFeedbackTimer);
    clearTimeout(flashTimer);
    clearTimeout(initiativeFeedbackTimer);
    if (initiativeFrame != null) cancelAnimationFrame(initiativeFrame);
    initiativeFrame = null;
    clearTimeout(turnGlowTimer);
    hpFeedbackTimer = null;
    element?.removeAttribute("data-hp-feedback");
    flashTimer = null;
    initiativeFeedbackTimer = null;
    turnGlowTimer = null;
    element?.classList.remove(
      "ws-heal-flash",
      "ws-damage-flash",
      "ws-initiative-flash",
      "ws-initiative-rolled",
      "ws-turn-arrival",
      "ws-hp-feedback"
    );
  };

  const sync = () => {
    animations = effectiveAnimationSettings(
      { ...animationPreferences, showVisualEffects: effectsMaster },
      reducedMotion
    );
    enabled = animations.enabled;
    clear();
    app.clearDiceTrayEffect?.();
    app.element.dataset.hpAnimation = animations.hp;
    app.element.dataset.turnAnimation = animations.turn;
    if (enabled) {
      app.element.classList.remove("ws-effects-disabled");
    } else {
      app.element.classList.add("ws-effects-disabled");
      clear();
      app.clearDiceTrayEffect?.();
    }
  };

  const flash = (/** @type {string} */ className) => {
    if (
      !enabled ||
      isDisposed() ||
      (turnGlowTimer && className === "ws-initiative-flash")
    )
      return;
    clearTimeout(flashTimer);
    app.element.classList.remove(...FLASH_CLASSES);
    void app.element.offsetWidth;
    app.element.classList.add(className);
    flashTimer = setTimeout(() => {
      app.element?.classList.remove(className);
      flashTimer = null;
    }, 1450);
  };

  const showHpFeedback = (/** @type {any} */ change) => {
    if (animations.hp === "off" || isDisposed()) return;
    const style = app.element.style;
    style.setProperty(
      "--ws-hp-delta",
      `"${change.delta > 0 ? "+" : "−"}${Math.abs(change.delta)}"`
    );
    for (const [name, widths] of [
      ["old", change.previousWidths],
      ["new", change.nextWidths]
    ]) {
      style.setProperty(`--ws-hp-${name}-normal`, `${widths.normal}%`);
      style.setProperty(`--ws-hp-${name}-temp`, `${widths.temp}%`);
    }
    app.element.dataset.hpFeedback = change.kind;
    restart("ws-hp-feedback");
    clearTimeout(hpFeedbackTimer);
    hpFeedbackTimer = setTimeout(() => {
      app.element.classList.remove("ws-hp-feedback");
      app.element.removeAttribute("data-hp-feedback");
      hpFeedbackTimer = null;
    }, 1200);
  };

  return {
    get enabled() {
      return enabled;
    },
    clear,
    sync,
    flash,
    /** The window element can be replaced by a render. */
    setElement(/** @type {any} */ next) {
      element = next;
    },
    setMaster(/** @type {unknown} */ value) {
      effectsMaster = Boolean(value);
      sync();
    },
    setReducedMotion(/** @type {boolean} */ value) {
      reducedMotion = value;
      sync();
    },
    setPreference(/** @type {string} */ key, /** @type {unknown} */ value) {
      animationPreferences[key] = value;
      sync();
    },
    hpChange(/** @type {any} */ change) {
      if (animations.hp === "off") return;
      if (animations.hp === "full")
        flash(change.kind === "heal" ? "ws-heal-flash" : "ws-damage-flash");
      showHpFeedback(change);
    },
    turnGlow() {
      if (animations.turn === "off" || isDisposed() || !app.element) return;
      if (app.element.classList.contains("ws-initiative-flash")) {
        clearTimeout(flashTimer);
        flashTimer = null;
        app.element.classList.remove("ws-initiative-flash");
      }
      restart("ws-turn-arrival");
      clearTimeout(turnGlowTimer);
      turnGlowTimer = setTimeout(() => {
        app.element?.classList.remove("ws-turn-arrival");
        turnGlowTimer = null;
      }, 1500);
    },
    initiativeRolled() {
      if (!enabled) return;
      if (initiativeFrame != null) cancelAnimationFrame(initiativeFrame);
      initiativeFrame = requestAnimationFrame(() => {
        initiativeFrame = null;
        if (isDisposed() || !app.rendered || !enabled) return;
        restart("ws-initiative-rolled");
        clearTimeout(initiativeFeedbackTimer);
        initiativeFeedbackTimer = setTimeout(() => {
          app.element.classList.remove("ws-initiative-rolled");
          initiativeFeedbackTimer = null;
        }, 1500);
      });
    },
    /** Stop reacting to events; callers clear after detaching subscriptions. */
    disable() {
      enabled = false;
    }
  };
}
