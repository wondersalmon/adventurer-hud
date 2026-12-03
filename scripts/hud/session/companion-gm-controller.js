// @ts-check
import { createGmSelection } from "../gm/gm-selection.js";
import { createHudRollRunner } from "../roll-runner.js";
import { createCompanionPanel } from "../companions/companion-panel.js";
import { focusHudToken } from "../token-focus.js";
import { getSetting, SETTINGS } from "../../settings-access.js";
import { reportFailure } from "../../diagnostics.js";

/** @typedef {any} SessionContext Shared mutable state of one actor HUD session. */

/** Companion panel of a character (or of one of its companions); null for GMs.
 * @param {SessionContext} ctx
 */
export async function createSessionCompanions(ctx) {
  const {
    actor,
    actorContext,
    adapter,
    gmActive,
    companion,
    companionOwner,
    hudState,
    DialogV2,
    t,
    tf,
    state
  } = ctx;
  ctx.companions =
    !gmActive && (actor.type === "character" || companion)
      ? await createCompanionPanel({
          owner: companionOwner ?? actor,
          companion,
          actorContext,
          hudState,
          adapter,
          DialogV2,
          t,
          tf,
          escapeHTML: value => foundry.utils.escapeHTML(String(value ?? "")),
          isCurrent: () => ctx.isSessionCurrent() && !ctx.isRecovering(),
          refreshHud: () => ctx.refreshHud(),
          navigate: navigation => ctx.openHud(null, navigation),
          ownerTokenUuid:
            state.companionNavigation?.ownerTokenUuid ??
            (!companion ? actorContext.ownerTokenUuid : null),
          savePanelState: ctx.savePanelState,
          currentMode: () => ctx.currentMode(),
          closeHud: () => ctx.app?.close()
        })
      : null;
}

/** GM selection, combat tracking and the serialized roll/scene runners.
 * @param {SessionContext} ctx
 */
export function createSessionScene(ctx) {
  const { actorContext, hudState, gmController, gmCombatant, t } = ctx;
  const gmSelection = createGmSelection({
    controller: gmController,
    combatant: gmCombatant,
    actorContext,
    getApp: () => ctx.app,
    isCurrent: ctx.isSessionCurrent,
    scheduler: ctx.refreshScheduler,
    openHud: () => ctx.openHud()
  });
  let playerWasCombatant = Boolean(ctx.getCombatState().combatant);
  const onPlayerCombatChange = () => {
    if (!ctx.isSessionCurrent()) return;
    const joined = Boolean(ctx.getCombatState().combatant);
    if (joined && !playerWasCombatant) {
      hudState.forcedMode = null;
      hudState.currentView = "main";
      void ctx.savePanelState().catch(() => {});
    }
    playerWasCombatant = joined;
  };
  const mutationRunner = createHudRollRunner({
    canStartMutation: ctx.canStartMutation,
    getApp: () => (ctx.isSessionCurrent() ? ctx.app : null),
    refreshHud: ctx.refreshHud,
    refreshScheduler: ctx.refreshScheduler,
    t
  });
  const sceneRunner = createHudRollRunner({
    disabledActions: [
      "gmremove",
      "gmremovedead",
      "gmcenter",
      "gmhidden",
      "gmdefeated"
    ],
    getApp: () => (ctx.isSessionCurrent() ? ctx.app : null),
    refreshHud: ctx.refreshHud,
    refreshScheduler: ctx.refreshScheduler,
    t
  });
  ctx.syncActionState = () => {
    mutationRunner.syncControls();
    sceneRunner.syncControls();
  };
  Object.assign(ctx, {
    gmSelection,
    onPlayerCombatChange,
    mutationRunner,
    sceneRunner,
    performRoll: mutationRunner.performRoll,
    performAndRefresh: mutationRunner.performAndRefresh,
    performSceneAction: (/** @type {() => any} */ callback) =>
      sceneRunner.performAndRefresh(() =>
        gmSelection.duringSceneAction(callback)
      )
  });
}

/** Start companion tracking and apply focus once the window is live.
 * Returns false when the session was closed or replaced meanwhile.
 * @param {SessionContext} ctx
 */
export async function startSessionCompanions(ctx) {
  const {
    app,
    companions,
    companion,
    companionOwner,
    actorContext,
    hudState,
    t
  } = ctx;
  if (!ctx.isSessionCurrent()) return false;
  companions?.start();
  app.stopFamiliarVision = (/** @type {any} */ options) =>
    companions?.stopVision(options);
  app.getFamiliarVisionOwnerTokenUuid = () =>
    companions?.visionOwnerTokenUuid ?? null;

  if (ctx.currentMode() === "regular") ctx.setView(hudState.currentView);
  if (companion)
    app.element.querySelector('[data-action="companionback"]')?.focus?.();
  else if (companionOwner)
    app.element.querySelector('[data-action="togglecompanions"]')?.focus?.();
  if (
    ctx.focusToken &&
    getSetting(SETTINGS.companionAutoFocus) &&
    ctx.isSessionCurrent() &&
    (await companions?.validateActorAction()) &&
    ctx.isSessionCurrent()
  ) {
    try {
      const warning = await focusHudToken(actorContext, {
        pan: getSetting(SETTINGS.companionCameraPan)
      });
      if (warning && warning !== "Actor.TokenNotOnScene")
        ui.notifications.warn(t(warning));
    } catch (error) {
      reportFailure("hud.token.focus", error, { t });
    }
  }
  return true;
}
