// @ts-check
import { createHudActions } from "../actions.js";
import { syncHudPreferences } from "../state.js";
import { createHudWindow } from "../window/window.js";
import { focusHudToken } from "../token-focus.js";
import { subscribeHudTarget, createTargetSelection } from "../target.js";
import { footerCenterMode } from "../footer-center.js";
import { getSetting, SETTINGS } from "../../settings-access.js";

/** @typedef {any} SessionContext Shared mutable state of one actor HUD session. */

/** The ApplicationV2 window and the action table bound to this session.
 * @param {SessionContext} ctx
 */
export function createSessionWindow(ctx) {
  const {
    state,
    reusedApp,
    gmActive,
    DialogV2,
    language,
    t,
    actor,
    adapter,
    actorContext,
    gmController,
    gmCombatant,
    companion,
    hudState,
    visibility,
    presentation
  } = ctx;
  const hudWindow = createHudWindow({
    state,
    reusedApp,
    gmActive,
    DialogV2,
    language,
    t,
    title: presentation.dialogTitle(),
    content: ctx.content,
    currentMode: ctx.currentMode
  });
  const targetSelection = createTargetSelection({
    isCurrent: ctx.isSessionCurrent
  });
  const companions = ctx.companions;
  const actions = createHudActions({
    isSessionCurrent: ctx.isSessionCurrent,
    actor,
    adapter,
    canStartMutation: ctx.canStartMutation,
    selectHudTarget: event => targetSelection.select(event),
    pingActorToken: async () => {
      if (!ctx.isSessionCurrent()) return;
      const warning = await focusHudToken(actorContext, {
        ping: true,
        pan: false
      });
      if (warning && ctx.isSessionCurrent()) ui.notifications.warn(t(warning));
    },
    focusActorToken: async () => {
      if (!ctx.isSessionCurrent()) return;
      await companions?.stopVision({ pan: false });
      if (!ctx.isSessionCurrent()) return;
      const warning = await focusHudToken(actorContext);
      if (warning) ui.notifications.warn(t(warning));
    },
    canRollActor: ctx.canRollActor,
    canRollDeathSave: presentation.canRollDeathSave,
    combatModeAvailable: presentation.combatModeAvailable,
    currentMode: ctx.currentMode,
    getCombatState: ctx.getCombatState,
    gmController,
    gmCombatantId: gmCombatant?.id,
    openGmSelection: ctx.gmSelection.reopen,
    onGmCombatChange: ctx.gmSelection.onCombatChange,
    onPlayerTurnEnded: companion
      ? () => companions?.actions.companionback?.(null, { dataset: {} })
      : undefined,
    hudState,
    openHpDialog: ctx.hpDialog.openHpDialog,
    performAndRefresh: ctx.performAndRefresh,
    performSceneAction: ctx.performSceneAction,
    refreshHud: ctx.refreshHud,
    savePanelState: ctx.savePanelState,
    resetWindow: hudWindow.resetWindow,
    performRoll: ctx.performRoll,
    setView: ctx.setView,
    t,
    toggleFavoriteEntry: ctx.toggleFavoriteEntry,
    removeFavoriteEntry: ctx.removeFavoriteEntry,
    updateSearch: ctx.updateSearch,
    visibility,
    togglePin: hudWindow.togglePin,
    companionActions: companions?.actions,
    validateActorAction: companion
      ? async () =>
          ctx.isActorCurrent() &&
          Boolean(await companions?.validateActorAction()) &&
          ctx.isActorCurrent()
      : ctx.isActorCurrent
  });
  ctx.hudWindow = hudWindow;
  ctx.targetSelection = targetSelection;
  ctx.app = hudWindow.create(actions);
}

/** Render the window, connect document/target/preference subscriptions and
 * register their teardown.
 * @param {SessionContext} ctx
 */
export async function activateSession(ctx) {
  const {
    actor,
    gmActive,
    gmController,
    adapter,
    hudState,
    visibility,
    app,
    companions
  } = ctx;
  const unsubscribePreferences = ctx.panelPreferences.subscribe(
    hudState,
    () => {
      ctx.importBlockVisibility();
      ctx.markItemLayoutsDirty();
      if (ctx.isSessionCurrent()) ctx.app.refreshFromSettings?.();
    }
  );
  let unsubscribeTargets = () => {};
  await ctx.hudWindow.activate({
    layoutState: hudState,
    adapter,
    onDispose: () => {
      unsubscribePreferences();
      unsubscribeTargets();
      ctx.targetSelection.dispose();
      ctx.disposed = true;
      ctx.mutationRunner.dispose();
      ctx.sceneRunner.dispose();
      ctx.hpDialog.dispose();
      companions?.dispose();
      app.stopFamiliarVision = null;
      app.getFamiliarVisionOwnerTokenUuid = null;
      app.updateHudEditControl = null;
      app.hudEditingState = null;
      app.element?.classList.remove("ws-hud-editing");
      app.element?.querySelector(".ws-hud-edit-badge")?.remove();
      app.element?.querySelector('[data-action="togglehudedit"]')?.remove();
    },
    actor,
    isActorCurrent: ctx.isActorCurrent,
    onActorReplacement: ctx.recoverActor,
    gmController,
    performSceneAction: ctx.performSceneAction,
    getCombat: () =>
      gmController ? gmController.getCombat() : ctx.getCombatState().combat,
    isCurrentCombatant: ctx.actorContext.isCurrentCombatant,
    isPlayersTurn: () => ctx.getCombatState().isTurn,
    getTurnKey: () => ctx.getCombatState().sc?.turnKey ?? null,
    readVisibility: ctx.readVisibility,
    syncPreferences: () => {
      syncHudPreferences(hudState, {
        modeNavigation: visibility.modeNavigation,
        proficientSkillsOnly: getSetting(SETTINGS.proficientSkillsOnly)
      });
      ctx.gmSelection.syncPreferences();
    },
    onSearchInput: (/** @type {string} */ query) => ctx.updateSearch(query),
    readHp: () => {
      const hp = adapter.combatStats(actor).hp;
      return {
        value: Number(hp.value ?? 0),
        temp: Number(hp.temp ?? 0),
        max: Number(hp.max ?? 0)
      };
    },
    refreshHud: ctx.refreshHud,
    refreshScheduler: ctx.refreshScheduler,
    onToolsChange: ctx.refreshTools,
    onItemLayoutChange: ctx.markItemLayoutsDirty,
    onStatusChange: () => ctx.refreshScheduler.schedule(),
    onCombatChange: gmActive
      ? ctx.gmSelection.scheduleCombatChange
      : ctx.onPlayerCombatChange,
    onCombatSelection: gmActive ? ctx.gmSelection.selectCombat : null,
    visibility
  });

  // Activation can close or replace the session while its window is rendering.
  if (!gmActive && ctx.isSessionCurrent() && app.rendered)
    unsubscribeTargets = subscribeHudTarget({
      hooks: Hooks,
      actorContext: ctx.actorContext,
      isActive: () =>
        ctx.isSessionCurrent() &&
        app.rendered &&
        footerCenterMode({ visibility, currentMode: ctx.currentMode }) ===
          "target" &&
        visibility.playerFooter,
      scheduleRefresh: () => ctx.refreshScheduler.schedule("target")
    });
}
