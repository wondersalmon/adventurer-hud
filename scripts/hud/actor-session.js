// @ts-check
import {
  createSessionLifecycle,
  rememberHudActor
} from "./session/lifecycle-controller.js";
import {
  createSessionModel,
  createSessionContent,
  syncRenderedPresentation
} from "./session/content-controller.js";
import {
  createSessionCompanions,
  createSessionScene,
  startSessionCompanions
} from "./session/companion-gm-controller.js";
import {
  createSessionWindow,
  activateSession
} from "./session/subscription-controller.js";

/**
 * Thin assembly of one actor HUD session. The work lives in controllers that
 * share a single mutable session context:
 * - lifecycle: session/actor staleness guards and actor recovery
 * - content: visibility, panel state, presentation, refresh and views
 * - companion-gm: companion panel, GM selection and the roll/scene runners
 * - subscription: the window, its actions and document/target subscriptions
 * @param {import('../../types/hud.js').ActorOpenContext} context
 * @param {import('../../types/hud.js').SessionCallbacks} callbacks
 * @returns {Promise<void>}
 */
export async function openActorHud(
  {
    state,
    reusedApp,
    gmActive,
    DialogV2,
    language,
    t,
    tf,
    adapter,
    actorContext,
    recoveryState,
    session,
    gmController,
    gmCombatant,
    companionOwner = null,
    focusToken = false,
    companion = null
  },
  { openHud }
) {
  /** @type {any} */
  const ctx = {
    state,
    reusedApp,
    gmActive,
    DialogV2,
    language,
    t,
    tf,
    adapter,
    actorContext,
    recoveryState,
    session,
    gmController,
    gmCombatant,
    companionOwner,
    focusToken,
    companion,
    openHud,
    actor: actorContext.actor,
    getCombatState: actorContext.getCombatState,
    /** @type {any} Foundry ApplicationV2 instance. */
    app: null,
    disposed: false
  };

  createSessionLifecycle(ctx);
  createSessionModel(ctx);
  await createSessionCompanions(ctx);
  await createSessionContent(ctx);
  createSessionScene(ctx);
  createSessionWindow(ctx);
  await activateSession(ctx);
  syncRenderedPresentation(ctx);
  await rememberHudActor(ctx);
  await startSessionCompanions(ctx);
}
