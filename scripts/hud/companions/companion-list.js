import { healthFillColor } from "../health-feedback.js";
import { recordAvailability, diagnosticRef } from "../../diagnostics.js";
import { companionOnScene, companionIsFamiliar } from "./companions.js";
import { getSetting, SETTINGS } from "../../settings-access.js";
import { companionEffects, companionInitiative } from "./companion-details.js";
import { companionPlacementReason } from "./companion-placement.js";
import { activeEffectSummaries } from "../effect-summaries.js";
import { scTurnActionLabel } from "../../compatibility/sc-venaerys-initiative.js";

/** @param {{entries: import('../../../types/hud.js').CompanionEntry[], owner: any, adapter: import('../../../types/hud.js').HudAdapter, t: import('../../../types/hud.js').Translate, escapeHTML: (value: unknown) => string, combatMode?: boolean, filter?: string, rolling?: boolean, showEffects?: boolean, visionUuid?: string | null, visionWarning?: (entry: import('../../../types/hud.js').CompanionEntry) => string | null | undefined, placing?: boolean}} options */
export function renderCompanionList({
  entries,
  owner,
  adapter,
  t,
  escapeHTML,
  combatMode = true,
  filter = "scene",
  rolling = false,
  showEffects = true,
  visionUuid = null,
  visionWarning = () => null,
  placing = false
}) {
  const onScene = entries.filter(companionOnScene);
  const familiars = getSetting(SETTINGS.familiarVision2024)
    ? entries.filter(entry => companionIsFamiliar(owner, entry))
    : [];
  const effectiveFilter =
    filter === "familiars" && !familiars.length ? "scene" : filter;
  const visible =
    effectiveFilter === "all"
      ? entries
      : effectiveFilter === "familiars"
        ? familiars
        : onScene;
  const participants = entry =>
    (combatMode ? (entry.token ? [entry.token] : entry.tokenOptions) : [])
      .map(token => companionInitiative({ actor: token.actor, token }))
      .filter(state => state.combatant);
  const groupInitiative = onScene.flatMap(participants);
  const rows = visible
    .map(entry => {
      const tokenInitiatives = participants(entry);
      return {
        entry,
        tokenInitiatives,
        order: Math.min(
          Infinity,
          ...tokenInitiatives
            .filter(state => state.sc)
            .map(state =>
              (
                state.combat.turns ?? [...state.combat.combatants.values()]
              ).indexOf(state.combatant)
            )
        ),
        isTurn: tokenInitiatives.some(state => state.isTurn),
        value: Math.max(
          -Infinity,
          ...tokenInitiatives.map(state => state.value).filter(Number.isFinite)
        )
      };
    })
    .sort(
      (a, b) =>
        Number(b.isTurn) - Number(a.isTurn) ||
        Number(companionOnScene(b.entry) && b.tokenInitiatives.length > 0) -
          Number(companionOnScene(a.entry) && a.tokenInitiatives.length > 0) ||
        (Number.isFinite(a.order) && Number.isFinite(b.order)
          ? a.order - b.order
          : b.value - a.value) ||
        0
    )
    .map(({ entry, tokenInitiatives }) => {
      const actor = entry.actor;
      const ambiguous = entry.tokenOptions.length > 1 && !entry.token;
      const stats = actor && !ambiguous ? adapter.combatStats(actor) : null;
      const hp = stats?.hp;
      const total = hp ? Math.max(0, hp.max) : 0;
      const width = total
        ? Math.max(0, Math.min(100, (hp.value / total) * 100))
        : 0;
      const name =
        entry.token?.name ?? actor?.name ?? t("Companions.Unavailable");
      const scene = companionOnScene(entry);
      const placeReason = owner.isOwner
        ? companionPlacementReason(entry, { sceneTokens: entry.sceneTokens })
        : "no-permission";
      const canPlace = !scene && !placeReason;
      recordAvailability(
        "hud.companion.place.available",
        entry.token ?? actor,
        placeReason,
        {
          actor: diagnosticRef(actor, "actor"),
          onScene: scene,
          paused: Boolean(game.paused)
        }
      );
      const status = t(
        ambiguous
          ? "Companions.ChooseToken"
          : scene
            ? "Companions.OnScene"
            : "Companions.OffScene"
      );
      const address = `data-companion-uuid="${escapeHTML(entry.uuid)}"`;
      const initiative = combatMode ? companionInitiative(entry) : {};
      const rollState =
        tokenInitiatives.length === 1 ? tokenInitiatives[0] : initiative;
      const initiativeLabel = t(
        tokenInitiatives.length > 1
          ? "Companions.ChooseToken"
          : !tokenInitiatives.length
            ? "Initiative.NotCombatant"
            : rollState.sc && !rollState.sc.usesInitiative
              ? "SC.NoRoll"
              : rollState.sc
                ? "SC.RollInTracker"
                : rollState.value != null
                  ? "Initiative.Rolled"
                  : "Initiative.Roll"
      );
      const scControls = [true, false]
        .map(completed => {
          const state = tokenInitiatives.find(
            state => state.sc?.canToggle && state.sc.marked !== completed
          );
          if (!state) return "";
          const label = scTurnActionLabel(state.sc, t);
          return `<button type="button" class="ws-button ws-companion-sc-turn" data-action="companionscturn" ${address} data-sc-complete="${completed}" data-sc-round="${state.combat.round}" data-sc-phase="${escapeHTML(state.sc.currentPhaseId)}" data-sc-half="${state.sc.half ?? ""}" aria-label="${escapeHTML(label + ": " + name)}" title="${escapeHTML(label)}" aria-pressed="${!completed}" ${rolling ? "disabled" : ""}><i class="fa-solid ${completed ? "fa-check" : "fa-rotate-left"}" aria-hidden="true"></i><span>${escapeHTML(label)}</span></button>`;
        })
        .join("");
      const active = visionUuid === entry.uuid;
      const reason = active ? null : visionWarning(entry);
      const eyeLabel = t(
        active ? "Companions.VisionStop" : "Companions.VisionStart"
      );
      const effects =
        showEffects && !ambiguous ? companionEffects(actor, adapter) : [];
      const hoverEffects = ambiguous
        ? []
        : activeEffectSummaries(actor, adapter.statusDefinitions?.() ?? []);
      const tooltip = ambiguous
        ? ""
        : `<strong>${escapeHTML(name)}</strong>${hoverEffects.length ? `<div class="ws-gm-hover-effects">${hoverEffects.map(effect => `<span><img src="${escapeHTML(effect.img ?? effect.icon ?? "icons/svg/aura.svg")}" alt=""><span>${escapeHTML(game.i18n.localize(effect.name ?? effect.label ?? effect.id))}</span></span>`).join("")}</div>` : `<div>${t("GM.NoEffects")}</div>`}`;
      // Focusable, so names reach keyboard and screen-reader users; the extra
      // list also prints them for touch, where title and hover do not exist.
      const effectMarkup = (effect, showName = false) => {
        const label = game.i18n.localize(effect.name ?? effect.label ?? "");
        return `<span class="ws-companion-effect" role="img" tabindex="0" title="${escapeHTML(label)}" aria-label="${escapeHTML(label)}"><img src="${escapeHTML(effect.img ?? effect.icon ?? "icons/svg/aura.svg")}" alt="">${showName ? `<span class="ws-companion-effect-name" aria-hidden="true">${escapeHTML(label)}</span>` : ""}</span>`;
      };
      return `<article class="ws-companion-card"><div class="ws-companion-row">
      <button type="button" class="ws-companion-open ws-button ${initiative.isTurn ? "ws-companion-turn" : ""} ${tokenInitiatives.some(state => (state.sc ? state.sc.canRoll : state.value == null)) ? "ws-companion-unrolled" : ""}" data-action="opencompanion" ${address} ${actor ? "" : "disabled"} ${tooltip ? `data-tooltip="${escapeHTML(tooltip)}" data-tooltip-class="ws-gm-effects-tooltip"` : ""} title="${escapeHTML(name)} · ${status}${initiative.isTurn ? ` · ${t("Companions.Turn")}` : ""}" aria-description="${t("Companions.HealHint")}" aria-label="${escapeHTML(name)}${initiative.isTurn ? ` · ${t("Companions.Turn")}` : ""}">
        <img src="${escapeHTML(entry.token?.texture?.src ?? actor?.img ?? "icons/svg/mystery-man.svg")}" alt="">
        <span class="ws-companion-copy"><strong>${escapeHTML(name)}</strong>${rollState.sc?.extraTurn ? `<small class="ws-sc-extra">${escapeHTML(t("SC.ExtraTurn"))}</small>` : ""}${hp ? `<small>${hp.value}/${hp.max} ${t("Combat.HP")} · ${t("Combat.AC")} ${escapeHTML(stats.ac)}</small><span class="ws-companion-hp" role="meter" aria-label="${t("Combat.HP")}" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${Math.max(0, Math.min(total, hp.value))}"><span style="width:${width}%;background:${healthFillColor(width)}"></span></span>` : ""}${!scene || ambiguous ? `<small>${status}</small>` : ""}${initiative.sc?.phaseName ? `<small>${escapeHTML(initiative.sc.phaseName)}${initiative.sc.done ? ` · ${t("SC.Done")}` : initiative.sc.isTurn && initiative.sc.moved && initiative.sc.half === "move" ? ` · ${t("SC.Moved")}` : ""}</small>` : ""}</span>
      </button>
      <div class="ws-companion-controls">
        ${scControls}
        ${
          effects.length
            ? `<div class="ws-companion-effects" role="group" aria-label="${t("Companions.Effects")}: ${escapeHTML(name)}">${effects
                .slice(0, 3)
                .map(effect => effectMarkup(effect))
                .join(
                  ""
                )}<details class="ws-companion-effects-more" ${effects.length <= 3 ? "hidden" : ""} data-companion-effects="${escapeHTML(entry.uuid)}"><summary class="ws-button" data-companion-effects-toggle="${escapeHTML(entry.uuid)}" aria-label="${t("Companions.Effects")}: ${escapeHTML(name)}"><b class="ws-companion-effects-count">+${Math.max(0, effects.length - 3)}</b><b class="ws-companion-effects-collapse" aria-hidden="true">−</b></summary><div class="ws-companion-effects-extra">${effects
                .slice(3)
                .map(effect => effectMarkup(effect, true))
                .join("")}</div></details></div>`
            : ""
        }
        ${combatMode ? `<button type="button" class="ws-button ws-companion-initiative" data-action="companioninitiative" ${address} title="${t("Labels.Initiative")}: ${initiativeLabel}" aria-label="${t("Labels.Initiative")}: ${escapeHTML(name)}. ${tokenInitiatives.length && rollState.value != null ? `${escapeHTML(rollState.value)}. ` : ""}${initiativeLabel}" ${!rolling && tokenInitiatives.some(state => state.canRoll) ? "" : "disabled"}>${rollState.sc && !rollState.sc.usesInitiative ? `<strong>—</strong>` : tokenInitiatives.length && rollState.value != null ? `<strong>${escapeHTML(rollState.value)}</strong>` : '<i class="fa-solid fa-dice-d20" aria-hidden="true"></i>'}</button>` : ""}
        ${
          scene
            ? `<button type="button" class="ws-button ws-companion-vision" data-action="companionvision" ${address} aria-pressed="${active}" title="${reason ? t(reason) : eyeLabel}" aria-label="${eyeLabel}: ${escapeHTML(name)}" ${actor && scene && !reason ? "" : "disabled"}><i class="fa-solid fa-eye" aria-hidden="true"></i></button>
<button type="button" class="ws-button" data-action="companionping" ${address} title="${t("Ping.Hint")}" aria-label="${t("Companions.Ping")}: ${escapeHTML(name)}" ${actor && (entry.token || entry.tokenOptions.length) ? "" : "disabled"}><i class="fa-solid fa-tower-broadcast" aria-hidden="true"></i></button>`
            : `<button type="button" class="ws-companion-place ws-button" data-action="companionplace" ${address} title="${t(canPlace ? "Companions.Place" : "Companions.PlacePermission")}" aria-label="${t("Companions.Place")}: ${escapeHTML(name)}" ${!placing && canPlace ? "" : "disabled"}><i class="fa-solid fa-plus" aria-hidden="true"></i></button>`
        }
        <button type="button" class="ws-button" data-action="companionsheet" ${address} title="${t("GM.Sheet")}" aria-label="${t("GM.Sheet")}: ${escapeHTML(name)}" ${actor ? "" : "disabled"}><i class="fa-solid fa-book-open" aria-hidden="true"></i></button>
      </div>
    </div>

    </article>`;
    })
    .join("");
  return `<section class="ws-companions-list" aria-label="${t("Companions.Title")}"><div class="ws-companion-toolbar"><div class="ws-companion-filters" role="group" aria-label="${t("Companions.Filter")}">${["scene", "all", ...(familiars.length ? ["familiars"] : [])].map(value => `<button type="button" class="ws-button" data-action="companionfilter" data-companion-filter="${value}" aria-pressed="${effectiveFilter === value}">${t(value === "scene" ? "Companions.Scene" : value === "familiars" ? "Companions.Familiars" : "Companions.All")} · ${value === "scene" ? onScene.length : value === "familiars" ? familiars.length : entries.length}</button>`).join("")}</div>${groupInitiative.length > 0 && groupInitiative.some(state => state.canRoll) ? `<button type="button" class="ws-button ws-companion-roll-all" data-action="companionsinitiative" title="${t("Companions.RollAllHint")}" ${!rolling && groupInitiative.some(state => state.canRoll) ? "" : "disabled"}><i class="fa-solid fa-dice-d20" aria-hidden="true"></i>${t("Companions.RollAll")}</button>` : ""}</div>${rows || `<div class="ws-empty">${t(filter === "scene" ? "Companions.EmptyScene" : "Companions.Empty")}</div>`}</section>`;
}
