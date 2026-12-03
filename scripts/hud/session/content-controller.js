// @ts-check
import { cardDetailFields } from "../../settings-schema.js";
import { createHudState, setRegularView } from "../state.js";
import { createHpDialogController } from "../hp-dialog.js";
import { syncHealthAppearance as syncHealthAppearanceClass } from "../health-feedback.js";
import {
  createRefreshScheduler,
  refreshHudTarget,
  refreshHudView
} from "../refresh.js";
import { createHudToolState } from "../tool-state.js";
import { createArmorClassRefresh } from "../stat-details.js";
import {
  favoriteEntries,
  addFavorite,
  removeFavorite,
  queueFavoriteChange
} from "../../dnd5e/favorites.js";
import { createHudPresentation } from "../presentation.js";
import { createPanelPreferences } from "../panel-preferences.js";
import { pruneItemLayouts } from "../items/item-layout.js";
import { syncHeaderEditControl } from "../window/window-controls.js";
import { readHudVisibility } from "../visibility.js";
import { importLegacyBlockVisibility } from "../window/hud-layout-model.js";
import { getSetting, SETTINGS } from "../../settings-access.js";

/** @typedef {any} SessionContext Shared mutable state of one actor HUD session. */

/**
 * Visibility options, persisted panel state and per-item layout bookkeeping.
 * @param {SessionContext} ctx
 */
export function createSessionModel(ctx) {
  const { actor, adapter, actorContext, gmActive, companion, companionOwner } =
    ctx;
  let favoritesEnabled = !gmActive && !companion;

  const readVisibility = () => ({
    ...readHudVisibility(),
    shortcuts: true,
    search: true,
    inventorySummary: true,
    favorites: true,
    favoriteControls: () => favoritesEnabled,
    ...(companion ? { favorites: false } : {}),
    ...(gmActive
      ? {
          modeNavigation: false,
          favorites: false,
          combatSkills: false,
          gm: true,
          search: !getSetting(SETTINGS.gmHideSearch),
          filterActions: getSetting(SETTINGS.gmFilterActions),
          actionTypesOnly: getSetting(SETTINGS.gmActionTypesOnly),
          showActionTypes: true,
          cardDetailFields: cardDetailFields(
            getSetting(SETTINGS.gmCardDetails),
            getSetting(SETTINGS.gmCardDetailFields)
          ),
          itemDetails: getSetting(SETTINGS.gmShowItemDetails),
          hideItemOpenButton: getSetting(SETTINGS.gmHideItemOpenButton),
          attackDetails: getSetting(SETTINGS.gmShowAttackDetails)
        }
      : {})
  });
  const visibility = readVisibility();

  const panelPreferences = createPanelPreferences({
    actorUuid: companion
      ? `companion:${companionOwner.uuid}:${companion.uuid}:${actorContext.tokenUuid ?? actor.uuid}`
      : actor.uuid,
    tokenUuid: actorContext.tokenUuid,
    gmActive
  });
  const hudState = createHudState({
    ...panelPreferences.initialState,
    ...ctx.recoveryState,
    favoriteEntries: favoriteEntries(actor)
  });
  const importBlockVisibility = () => {
    const legacy = readHudVisibility();
    importLegacyBlockVisibility(hudState, {
      ...(!gmActive && { search: legacy.search }),
      ...(!gmActive && !companion && { favorites: legacy.favorites }),
      weight: legacy.inventorySummary,
      hints: legacy.shortcuts
    });
  };
  importBlockVisibility();
  if (companionOwner && !companion) hudState.companionsExpanded = true;
  const savePanelState = () => panelPreferences.save(hudState);

  let itemLayoutsDirty = true;
  const cleanItemLayouts = () => {
    if (!itemLayoutsDirty) return;
    itemLayoutsDirty = false;
    if (!Object.keys(hudState.itemLayouts).length) return;
    const items = [...actor.items.values()].map(item => ({
      id: item.id,
      activityIds: adapter.itemActivities(item).map(activity => activity.id)
    }));
    if (pruneItemLayouts(hudState, items))
      void savePanelState().catch(() => {});
  };
  cleanItemLayouts();

  const syncFavoriteVisibility = () => {
    const scopePrefix = `${ctx.presentation.currentMode()}:`;
    favoritesEnabled =
      !gmActive &&
      !companion &&
      !Object.entries(hudState.hudLayouts).some(
        ([scope, preference]) =>
          scope.startsWith(scopePrefix) &&
          preference.hidden.includes("favorites")
      );
  };

  Object.assign(ctx, {
    readVisibility,
    visibility,
    panelPreferences,
    hudState,
    importBlockVisibility,
    savePanelState,
    cleanItemLayouts,
    markItemLayoutsDirty: () => {
      itemLayoutsDirty = true;
    },
    syncFavoriteVisibility,
    // Late-bound: companions are created before the content controller exists.
    refreshHud: (/** @type {any} */ region) => ctx.refreshHudImpl?.(region),
    currentMode: () => ctx.presentation.currentMode()
  });
}

/**
 * Switch the regular view. Either re-render (view changed while rendered) or
 * toggle the already rendered views. The window may be closed, or not created
 * yet, while a view is set, so every DOM access goes through a null check.
 * @param {{hudState: any, getApp: () => any, refreshHud: () => void}} options
 */
export function createViewSwitcher({ hudState, getApp, refreshHud }) {
  return (/** @type {string} */ view) => {
    const previousView = hudState.currentView;
    if (!setRegularView(hudState, view)) return;
    const app = getApp();
    if (previousView !== hudState.currentView && app?.rendered) {
      refreshHud();
      return;
    }
    const root = app?.element;
    if (!root) return;
    root
      .querySelectorAll(".ws-view")
      .forEach((/** @type {Element} */ element) =>
        element.classList.add("ws-hidden")
      );
    const visible =
      root.querySelector(".ws-player-layout") ??
      root.querySelector(`#ws-${view}`);
    visible?.classList.remove("ws-hidden");
  };
}

/**
 * Presentation, rendering, refresh scheduling and view switching.
 * @param {SessionContext} ctx
 */
export async function createSessionContent(ctx) {
  const {
    actor,
    adapter,
    actorContext,
    gmActive,
    gmCombatant,
    gmController,
    companion,
    DialogV2,
    language,
    t,
    tf,
    hudState,
    visibility
  } = ctx;

  const { toolState, refreshTools } = await createHudToolState({
    actor,
    adapter,
    isRendered: () => ctx.app?.rendered && ctx.isSessionCurrent(),
    scheduleRefresh: () => ctx.refreshScheduler.schedule()
  });

  const hpDialog = createHpDialogController({
    actor,
    adapter,
    canStartMutation: ctx.canStartMutation,
    DialogV2,
    canEditActor: async () =>
      ctx.isActorCurrent() &&
      (!ctx.companions || (await ctx.companions.validateActorAction())) &&
      ctx.isActorCurrent(),
    t
  });

  const presentation = createHudPresentation({
    actorContext,
    companions: ctx.companions,
    companion: Boolean(companion),
    adapter,
    gmActive,
    gmCombatant,
    gmController,
    hudState,
    visibility,
    toolState,
    language,
    t,
    tf
  });
  ctx.presentation = presentation;
  const {
    combatModeAvailable,
    currentMode,
    combatHTML,
    targetHTML,
    globalSearchPanel,
    combatActions,
    availableViews,
    normalHTML,
    dialogTitle,
    createContent
  } = presentation;

  ctx.syncFavoriteVisibility();
  const content = await createContent();

  const setView = createViewSwitcher({
    hudState,
    getApp: () => ctx.app,
    refreshHud: () => refreshHud()
  });

  const syncHealthAppearance = () => {
    const element = ctx.app?.element;
    syncHealthAppearanceClass(element, adapter.combatStats(actor).hp, true);
    element?.classList.toggle(
      "ws-actor-turn",
      currentMode() === "combat" && ctx.getCombatState().isTurn
    );
  };

  /** @param {import('../../../types/hud.js').RefreshRegion | null} region */
  const refreshHud = (region = null) => {
    if (!ctx.isSessionCurrent()) return;
    if (ctx.recoverActor()) return;
    const app = ctx.app;
    if (region === "target" && !hudState.hudEditing) {
      refreshHudTarget(app, targetHTML);
      return;
    }
    if (region !== "search" && hudState.hudEditing) region = null;
    ctx.cleanItemLayouts();
    hudState.favoriteEntries = favoriteEntries(actor);
    app?.updateHudEditControl?.();
    if (
      (!visibility.modeNavigation && !hudState.hudEditing) ||
      !combatModeAvailable()
    ) {
      hudState.forcedMode = null;
    }
    syncHealthAppearance();
    ctx.syncFavoriteVisibility();
    ctx.hudWindow.syncMode(currentMode());
    refreshHudView({
      app,
      availableViews,
      hudState,
      mode: currentMode(),
      region,
      renderers: {
        actions: combatActions,
        combat: combatHTML,
        regular: normalHTML,
        search: globalSearchPanel
      },
      setView,
      title: dialogTitle(),
      syncLayout: () => app?.syncHudLayout?.(),
      beforeReplace: () => app?.closeDiceTray?.()
    });
    ctx.syncActionState?.();
    if (
      hudState.armorClassExpanded &&
      region !== "search" &&
      region !== "actions"
    )
      void refreshArmorClass();
  };

  const refreshArmorClass = createArmorClassRefresh({
    actor,
    adapter,
    getRoot: () => ctx.app?.element ?? null,
    isCurrent: () =>
      Boolean(
        ctx.app?.rendered && ctx.isSessionCurrent() && ctx.isActorCurrent()
      )
  });
  const refreshScheduler = createRefreshScheduler(refreshHud);

  const updateSearch = (/** @type {string} */ query) => {
    hudState.searchQuery = query;
    refreshHud("search");
  };
  const toggleFavoriteEntry = (
    /** @type {any} */ itemId,
    /** @type {any} */ activityId
  ) =>
    queueFavoriteChange(actor, async () => {
      await addFavorite(actor, itemId, activityId);
      refreshHud();
    });
  const removeFavoriteEntry = (
    /** @type {any} */ itemId,
    /** @type {any} */ activityId
  ) =>
    queueFavoriteChange(actor, async () => {
      await removeFavorite(actor, itemId, activityId);
      refreshHud();
    });

  Object.assign(ctx, {
    toolState,
    refreshTools,
    hpDialog,
    content,
    setView,
    syncHealthAppearance,
    refreshHudImpl: refreshHud,
    refreshArmorClass,
    refreshScheduler,
    updateSearch,
    toggleFavoriteEntry,
    removeFavoriteEntry
  });
}

/** Header edit control and initial health state once the window is rendered.
 * @param {SessionContext} ctx
 */
export function syncRenderedPresentation(ctx) {
  const { app, actor, hudState, t } = ctx;
  ctx.syncHealthAppearance();
  if (hudState.armorClassExpanded) void ctx.refreshArmorClass();
  app.hudEditingState = () => hudState.hudEditing;
  app.updateHudEditControl = () =>
    syncHeaderEditControl({
      document,
      header: app.element?.querySelector(".window-header"),
      enabled: actor.isOwner,
      editing: hudState.hudEditing,
      label: t(hudState.hudEditing ? "HudLayout.Done" : "HudLayout.Edit"),
      action: "togglehudedit",
      icon: "fa-pen-to-square",
      besidePin: true
    });
  app.updateHudEditControl();
}
