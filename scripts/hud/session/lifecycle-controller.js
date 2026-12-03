// @ts-check
import { actorActionCooldown } from "../action-cooldown.js";
import { reportFailure } from "../../diagnostics.js";
import { getSetting, setSetting, SETTINGS } from "../../settings-access.js";
import {
  createActorSessionGuard,
  resolveSessionActor
} from "../session-guard.js";
import { captureHudDomState, restoreHudDomState } from "../window/dom-state.js";

/** @typedef {any} SessionContext Shared mutable state of one actor HUD session. */

/**
 * Reopen the HUD for a replacement of the session's Actor instance (for
 * example a synthetic token Actor rebuilt after an update).
 *
 * A deleted token or deleted world Actor resolves to nothing. That is not a
 * replacement: nothing is reopened, the session simply stops being "current"
 * for delayed work (`isActorCurrent()` turns false) and recovery reports
 * `false` so callers keep their normal handling instead of rendering stale data.
 * @param {{
 *   actor: any,
 *   actorContext: any,
 *   state: any,
 *   isActorCurrent: () => boolean,
 *   isSessionCurrent: () => boolean,
 *   getHudState: () => any,
 *   getApp: () => any,
 *   openHud: Function,
 *   resolve?: typeof resolveSessionActor
 * }} options
 */
export function createActorRecovery({
  actor,
  actorContext,
  state,
  isActorCurrent,
  isSessionCurrent,
  getHudState,
  getApp,
  openHud,
  resolve = resolveSessionActor
}) {
  let recovering = false;
  const recoverActor = () => {
    if (isActorCurrent()) return false;
    const resolved = resolve(actorContext);
    if (!resolved || resolved.actor === actor) return false;
    if (!recovering && isSessionCurrent()) {
      recovering = true;
      const domState = captureHudDomState(getApp().element);
      // Reuse the sole opening queue and preserve exact token selection.
      void openHud(resolved.actor, state.companionNavigation ?? null, {
        token: resolved.token,
        hudState: getHudState(),
        isCurrent: isSessionCurrent
      }).then(() => {
        if (state.actor === resolved.actor && state.app?.rendered)
          restoreHudDomState(state.app.element, domState);
      });
    }
    return true;
  };
  return { recoverActor, isRecovering: () => recovering };
}

/**
 * Session identity, staleness guards and actor recovery.
 * @param {SessionContext} ctx
 */
export function createSessionLifecycle(ctx) {
  const { state, session, actor, actorContext } = ctx;
  const isSessionCurrent = () => !ctx.disposed && state.session === session;
  const isActorCurrent = createActorSessionGuard({
    actorContext,
    isCurrent: isSessionCurrent
  });
  const recovery = createActorRecovery({
    actor,
    actorContext,
    state,
    isActorCurrent,
    isSessionCurrent,
    getHudState: () => ctx.hudState,
    getApp: () => ctx.app,
    openHud: ctx.openHud
  });
  Object.assign(ctx, {
    isSessionCurrent,
    isActorCurrent,
    isRecovering: recovery.isRecovering,
    recoverActor: recovery.recoverActor,
    canRollActor: actor.isOwner,
    canStartMutation: actorActionCooldown(actor)
  });
}

/** Remember the world character the HUD last showed for the next login.
 * @param {SessionContext} ctx
 */
export async function rememberHudActor(ctx) {
  const { actor, gmActive, companion } = ctx;
  if (gmActive || companion || !ctx.isSessionCurrent()) return;
  const worldActor = game.actors?.get(actor.id);
  if (
    worldActor?.isOwner &&
    worldActor.type === "character" &&
    getSetting(SETTINGS.lastHudActor) !== worldActor.uuid
  ) {
    try {
      await setSetting(SETTINGS.lastHudActor, worldActor.uuid);
    } catch (error) {
      reportFailure("hud.actor.remember", error, { notify: false });
    }
  }
}
