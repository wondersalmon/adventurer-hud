# Changelog

## 2.5.0

### New

- **Quick presets:** Switch all section toggles to Minimal or Full in the settings, then adjust individual ones. Nothing is saved until you apply.
- **Dice tray on touch screens:** Buttons under the dice set what a tap does: add, quick roll, advantage or disadvantage.

### Changes and improvements

- **Escape:** Closes one HUD layer at a time, newest first, or the pinned description that has keyboard focus. Descriptions and the Rat memory panel also close when focus is on the canvas, and ignore Escape from chat, dialogs and other windows. The dice tray and target selection still respond from anywhere.
- **Readability:** Higher minimum text size and contrast, larger touch targets, and the custom text size applies to the player footer and dice tray.
- **Release notes:** Languages without translated notes show the English text with an explanation.

### Fixes

- **GM drag and drop:** Journal entries and other unsupported objects no longer highlight the creature drop area.
- **Saved layouts:** Cleaning up layouts of deleted actors and tokens keeps those of documents that merely failed to load.

Documentation: [Player guide](docs/player-guide.md) · [GM guide](docs/gm-guide.md) · [Layout editor](docs/layout-guide.md).

## 2.4.0

### New

- **Portuguese:** Added Brazilian and European Portuguese to the HUD language menu.
- **Spell slots:** Optionally dim spells when no eligible slot remains. Lower-level slots do not count, and ritual casts or casts from another source stay available when they can be used without a slot. Dimmed spell cards explain which slot level is needed.

### Changes and improvements

- **Layout editor:** Show or hide search, favorites, the inventory summary and shortcut hints in the editor. Blocks turned off in earlier versions start hidden and can be restored there.
- **Player columns:** Automatic switching accounts for the selected font and text size in exploration and combat. Saved manual thresholds and column proportions are retained, and the divider still supports a compact left column.
- **Settings:** Automatic opening options are grouped together. Toolbar modes and the Rat integration are grouped under panel controls. Fine appearance controls are collapsible, and integration settings appear while the corresponding modules are active.
- **Card details:** Players and GMs keep separate presets. Individual fields appear in Custom mode, and each custom selection is remembered when switching presets.
- **GM encounter setup:** Review creature counts before placing a folder or Encounter. Only actors needed for the confirmed placement are imported.
- **Performance:** Target changes update only the target display and keep the dice tray open. Combat action lists do less rendering work, and routine updates avoid unnecessary inventory scans and companion roster refreshes.

### Fixes

- **Panel opening:** Saved widths and column proportions are applied before the panel starts sliding into view.
- **GM layouts:** Saving a creature's individual HUD preferences no longer overwrites the shared layout.
- **Keyboard focus:** Refreshing the HUD keeps focus on the same spell-slot pool when it remains visible.

Documentation: [Layout editor](docs/layout-guide.md) · [Player guide](docs/player-guide.md) · [GM guide](docs/gm-guide.md).

## 2.3.1

### New

- **SC Initiative:** Optional integration with SC - Venaerys’s Initiative shows the current phase, movement/actions halves and a shortcut to its tracker. Enable it in GM world settings after installing the module.
- **SC turn controls:** Undo a Done or Moved mark while its phase and half remain current.
- **Companions:** Mark or undo a companion's turn directly from its card, choosing the exact token when needed.
- **Extra turns:** A label identifies additional critical turns in the HUD and participant list.
- **Phase progress:** See how many of your visible participants have finished the current phase or half.
- **Diagnostics:** View integration status, module versions and SC command availability in Troubleshooting and downloaded reports.

### Changes and improvements

- **Turns and companions:** Done and Moved complete only the displayed participant; phase highlights, additional critical turns and shared senses follow phased combat. Initiative rolls remain in the SC tracker.

### Fixes

- **Combat progression:** Keeping the HUD open no longer makes SC wait for a pending dialog before advancing a completed phase.

Documentation: [SC Initiative integration](docs/sc-venaerys-initiative.md) · [Player guide](docs/player-guide.md) · [GM guide](docs/gm-guide.md).

## 2.2.1

### New

- **Toolbar center:** With the toolbar enabled, choose recent actions, target or disabled independently for exploration and combat.
- **Targets:** View selected targets and distances, clear individual targets or the whole selection, and return to the previous canvas tool after choosing a target or pressing Escape.
- **Ping hints:** Added Alt/Shift hints to ping buttons and the companion token picker.

### Changes and improvements

- **Recent actions:** Unavailable repeats explain why they cannot be used.
- **Cards:** Item and action cards update with less processing.

### Fixes

- **Actions:** Busy controls remain locked after panel updates, with feedback during execution and the brief wait between actions.
- **Concentration:** Ctrl + click ends spell concentration through the native D&D command; hints show its source and explain when all maintained effects will end.
- **GM ping:** Pinging a creature no longer blocks other controls or forces a panel refresh.

Documentation: [Player guide](docs/player-guide.md) · [Companions](docs/companions-guide.md) · [Layout editor](docs/layout-guide.md).

## 2.2.0

### New

- **Settings menu:** A new section-based menu brings together search, appearance previews, guides and troubleshooting. Apply changes without closing and see whether they are saved.
- **Card details:** Choose which details appear on item and action cards, with separate settings for players and the GM.
- **Effect filter:** Show all effects, conditions only or your own selection.
- **Appearance:** Customize theme colours and preview HP and turn animations before saving.
- **Character and spells:** The HUD uses your assigned character by default; choose another opening policy or edit remaining spell slots directly on the panel.
- **Companion status:** Hover over a companion to see its effects and conditions.

### Changes and improvements

- **Cards and inventory:** More compact cards, built-in favorite stars, clearer shortcut hints and a combined weight and coins block.
- **Panel layout:** More control over layout and visibility, with filters, collapsible groups and better use of wide windows.
- **Companions:** More compact controls, healing to full HP and separate camera and shared-senses options.
- **Troubleshooting:** Record problems from the diagnostic report; repair automatically backs up settings and checks more of the module.

### Fixes

- **Settings:** Applying a language change updates the open menu; restored settings are retained when saving.
- **Cards:** Shift + right click sends an item to chat, preserving quick rolls with Shift + left click. Unprepared favorites are grey, cannot be cast by clicking and are labelled in their preview.
- **Compatibility:** Fixed translation loading and GM column resizing, including the extra column.
- **GM actions:** Spells also appear under their action type when using both action and item categories.
- **Appearance:** Improved theme previews, control alignment and readability across themes and window sizes.

Documentation: [Player guide](docs/player-guide.md) · [Companions](docs/companions-guide.md) · [Layout editor](docs/layout-guide.md).

## 2.1.0

- Shared GM layout editing, movable action categories and defenses, one extra column, reset/undo and responsive roster/action grids. New GM windows start at 1000 × 450, bottom-left.
- Compact combat preparation with initiative resets and participant removal. Unrolled initiative rolls immediately; fully rolled groups confirm rerolls.
- Drag NPC actors, nested actor folders or Encounter actors from Actors/compendiums into the creature list during preparation or combat. Encounter quantities are preserved; an immediate Drop here hint guides placement. Enabled by default, configurable in GM settings.
- Follow and End turn use native turn order, including players. Current-turn and inspected-card highlights are distinct; defeated creatures remain usable.
- Per-creature Ping, To token, visibility and defeat controls; confirmed hidden-NPC reveal and defeated removal. Deleted tokens leave the panel and removed NPCs leave initiative.
- Search beside the GM name, clearer HP/effects, embedded item-sheet buttons, movable pinned descriptions and repeatable recent actions. GM dice tray supports native visibility modes.
- Troubleshooting previews repairs, preserves valid settings, backs up originals and repairs supported legacy layouts. Improved resize, expansion, refresh and stale-session handling.

See [2.1 notes](docs/release-2.0.md#21-update) ([Русский](docs/release-2.0.ru.md#изменения-21)) and the [layout editor](docs/layout-guide.md). Saved preferences take priority over new defaults.

**Development plans.** After 2.1, near-term updates will focus on bug fixes only. No major changes to module behavior or HUD layouts are planned.

## 2.0.0

### HUD editor

- One pen edits blocks, tabs and cards: drag/arrows, column placement, hiding and restoration, including inventory in both modes. Personal layouts preserve native item order and favorites.

### Character search and dice tray

- Movable search covers the entire character, including hidden categories and native rolls.
- A compact bottom-toolbar tray rolls d2–d100, sets and formulas through native chat, with quick/highest/lowest gestures.

### Familiar senses and backups

- Optional Find Familiar (2024) mode verifies native summons, uses a native Bonus Action activity and adds a Familiars filter.
- JSON backup/restore covers personal settings, editor layouts and windows, with rollback on failure.

### Default two-column player layout

- Character details and rolls on the left; favorites, companions, search and action categories on the right, with effects and quick controls below. Narrow windows use one column; saved layouts and preferences are preserved.

### Window and controls

- Compact character controls, fixed bottom toolbar, adjustable columns, edge snapping, axis resizing, separate mode sizes and slide mode enabled by default.
- Separate category buttons at every width; clearer settings groups, full effect descriptions/removal and all coin denominations. Exploration companions no longer show combat initiative.

### Fixes and quality of life

- Restored layouts survive subsequent actions and queued writes; supported legacy backups round-trip.
- Full reset includes the editor; window-only reset preserves layouts and native favorites.
- Inventory uses the shared list editor; hidden active tabs close and GM fallback skips them.
- Search focus/scroll, spell groups, companion transitions and cleanup retain their native/session contracts. Updated paired guides and a dedicated companions guide.

See [2.0 details and upgrade notes](docs/release-2.0.md) ([Русский](docs/release-2.0.ru.md)). Existing preferences are preserved; resetting is optional.

## 1.4.1

- **Companions:** a compact, collapsible list of owned creatures and characters, with **On scene** and **All** filters. Open their actions in the same window, switch between companions and return to your character by name. Sheets, HP, effects and turn highlights are available alongside individual and group initiative rolls. The group roll button disappears once all have rolled; companion preferences have their own settings submenu.
- **Companions on the map:** place an absent creature from its prototype token when permitted, or ping an existing token. Optional camera and token-vision follow preserves the exact character token when returning, including outside the companion's vision.
- **Familiar senses:** a green eye button adds the familiar's configured sight while your character stays selected and keeps their actions. Camera movement for shared senses can be disabled independently of token selection. Sharing follows the Find Familiar (2024) duration: until your next turn, or six seconds of game time outside combat.

![Companions panel](media/summons-panel.webp)

- **Creature actions:** Epic Actions, Villain Actions and other activity activation types appear in their GM action groups. The player menu combines nonstandard types, including minutes and hours, under Special. Features shows activated abilities by default, with a saved switch between active and passive traits; hover or keyboard focus previews descriptions, with pinning for longer reading.
- **Diagnostics:** record a problem for up to ten minutes, mark the failure and preview or download a bounded report with anonymous context, HUD dimensions, action outcomes and reasons for unavailable controls. No automatic uploads; error text is opt-in.
- **Fixes:** preserve native initiative advantage/disadvantage, show consistent Cast-source details and restore custom action categories after reopening.
- **Other improvements:** player character inspection, simpler GM settings and initiative controls, Troubleshooting tools, wider favorites and inventory weight/gold. Fixed rest controls, themes, visibility, keyboard focus and HP editing after switching creatures; removed automatic NPC deletion. Updated both player and GM guides.

## 1.3.2

- Added GM/player switching for GMs, light and dark themes, and optional window dimensions in the title bar.
- Improved compact and wide layouts, player block order, and GM turn controls.
- Added independent window sizes and pins for GM and player panels; Escape closing is optional.
- Fixed controls staying disabled after rolls and preserved expanded tools, focus and scroll during updates.
- Added downloadable diagnostics with clear feedback and reduced unnecessary HUD updates.
- Split HUD code into smaller modules, added checked contracts and expanded test coverage.
- Updated the player and GM guides; added a check-only release mode and confirmation before publishing.

## 1.3.1

### GM combat HUD

- Added a dedicated GM HUD with its own Token Controls button and GM-only settings. GMs open the GM panel by default; players keep the character HUD.
- Switch between monsters in initiative order, see token HP at a glance, or follow the current turn. Creature changes keep the same HUD window.
- Use a compact vertical layout or resize to a wide, low window with separate columns. Turn controls stay visible at the bottom.
- Roll attacks, spells and saving throws; see attack bonuses, save DCs, resistances, immunities and remaining resources. Additional speeds expand on click.
- Use Legendary Resistance from its counter and expand legendary actions beside their remaining pool. Lair actions appear when the creature has them.
- Clear action icons and a highlighted Start Combat button make encounter setup easier.
- Create a combat, add the GM's NPCs or all tokens from the current scene, roll or reroll initiative for one creature or all, then start or end the encounter.
- Move to or ping a token, end a turn, and remove defeated NPC tokens. Optional settings follow the next NPC, remove defeated creatures automatically, and open or close the panel with combat.
- Added configurable Foundry keybindings for previous turn, next turn and End Turn. Assign shortcuts in Configure Controls.

> **Screenshot placeholder 1:** Compact vertical GM HUD with token HP, legendary resources and expanded actions.

> **Screenshot placeholder 2:** Wide, low GM HUD with the creature roster, action columns and persistent turn controls.

### Fixes

- Fixed stale resource counters after spending charges and duplicate NPC spells.

## 1.2.1

- Replaced Resources with Features after Actions. Click a feature to use its D&D activity and configured resource consumption.
- Added Skills as the combat tab.
- Spell levels and slot counters stay pinned while scrolling; the next level replaces the previous heading.
- Favorites sync with the character sheet, including modern Tidy sheets.
- HP damage and healing use D&D's native handling, including temporary HP.
- Hover over conditions for descriptions; Shift-click an item's description button to share its description in chat.
- Added a brief cooldown between rolls and character actions to prevent repeated clicks.
- Improved narrow layouts for spell slots and cards; show up to five conditions before expanding the rest.
- Simplified settings and added a HUD integrity check with repair for damaged saved data.
- Show or hide mode buttons from the window's three-dot menu.
- Fixed duplicate HUD windows and lost favorite changes during rapid clicks.
- Tightened token matching so a removed combatant cannot redirect HUD actions to another token of the same character.
- HP-bar labels show health thresholds without implying that a D&D condition has been applied.

## 1.1.1

- Combat conditions show up to six icons with a button to reveal the rest.
- Shortened setting descriptions and removed tooltips that repeated visible button labels.

## 1.1.0

- Reorganized the combat HUD
- Added an End Turn button and a brief gold glow when your turn begins.
- Added a personal option to open the HUD automatically on login or page refresh.
- Double-click the character portrait or name to open their sheet.
- Shift-click the HP bar to restore HP to maximum, and prepare eligible spells directly from their cards, including spells in D&D 5e 5.3+. Spell cards show A, BA, or R for their action type.
- Remaining spell slots can be corrected directly from the spell list; regular and pact slots have distinct labels and colors.
- Restored the initiative roll button when the GM clears a character's initiative for a reroll.
- Corrected weapon range and the attack bonus and damage shown for favorite activities; removed activation type from item cards.
- Fixed reopening the HUD after changing its language.
- Tool proficiencies now update when the character or their tools change.

## 1.0.0

- Removed the separate death-save mode. At 0 HP, exploration and combat show a red death-save control under the HP bar, an Unconscious label, and a grayscale HUD; after three failures the control shows a death message.
- Added a per-user switch in Additional Settings to disable animated damage, healing, HP, and initiative feedback without hiding health colors or status labels.
- Consolidated one-option settings groups, clarified action-menu descriptions, and revised both READMEs and the adapter guide to match current defaults and verified compatibility.
- Highlighted the rolled initiative value after the HUD refresh and added the shared HP bar to exploration.
- Reused the HP renderer across exploration and combat and removed stale health selectors during code review.
- Added a persistent, default-on filter in exploration skills for proficiency and expertise, with a one-click switch to all skills.
- Added relative HP input: plain numbers set current or temporary HP, while signed numbers add or subtract; both values are saved in one actor update.
- Added a per-user Adventurer HUD language setting with automatic, English, and Russian choices, independent of Foundry's interface language.
- Fixed live HUD updates after combat changes and initiative rolls, including a missing function reference during exploration refresh.
- Fixed the HP dialog saving current and temporary HP, including when temporary HP starts at zero; made the combined HP bar reliably visible.
- Increased the visibility of damage and healing flashes, simplified check and save cards, and moved class resources to the bottom of the combat HUD.
- Replaced the action-type grouping option with a visibility option for the grouped action-type menu.
- Localized the Additional Settings and Reset Settings menus to the selected HUD language; clarified that the Token Controls button setting takes effect after a page reload.
- Applied negative HP input to temporary HP before regular HP, and added a gold initiative flash only when the current token enters combat without initiative.
- Added local HP change feedback, bloodied and critical markers, initiative result highlighting, turn emphasis, and a clear no-charges label on item cards.
- Reviewed the affected settings, combat hooks, HP input, and death-save rendering; added targeted tests for their behavior.

## 0.15.1

- Replaced duplicate check and save grids with six ability cards containing directly accessible save and check buttons.
- Made favorites collapsible and moved exploration initiative and inspiration beside the rest controls.
- Combined current and temporary HP in one compact health bar and one edit dialog; Enter now saves both values.
- Added subtle damage and healing border flashes, and changed the HP bar to red at half health with darker red at lower values.
- Added an option to group action types into one menu and hid combat categories that have no items.

## 0.13.1

- Combined ability checks and saving throws into one collapsible matrix in exploration and combat modes, keeping both roll types one click away.
- Reworked combat HP into a prominent card with a precise value, health bar, and a separate compact temporary HP indicator; kept AC and speed alongside it.
- Moved combat favorites and actions above reference rolls and resources, and replaced large mode links with a compact mode switcher.
- Reduced visual weight of secondary cards, improved small labels, and displayed item range, activation, resource costs, and remaining uses directly on action cards.

## 0.12.0

- Added live search across combat actions, spells, and inventory, matching item and activity names while keeping the query across category changes.
- Added an inline chooser for items with multiple usable D&D 5e activities. The selected activity uses the native system workflow; Shift-click continues to use the native item shortcut.
- Added per-user, per-character favorites for items and individual activities, available in exploration and combat modes.
- Restored Additional Settings with separate controls for search, favorites, and the activity chooser; reorganized settings into quick access, item use, window controls, and death saves.
- Allowed items with different activity activation types to appear in each matching combat category.

## 0.11.0

- Moved manual mode navigation into Foundry's main module settings and removed the Additional Settings screen and its template.
- Removed the mode-heading, automatic-combat, and adaptive-layout settings. Mode headings remain visible, combat detection remains automatic, and the HUD always uses the responsive layout.
- Fixed active-effect changes leaving actor statistics stale, resources with matching labels hiding each other, and resource costs missing their fallback label.
- Extracted HUD actions and window lifecycle from the application controller, split combat items and conditions into focused renderers, and removed the unused condition-only refresh path.
- Split HUD styles into ordered dialog, base, combat, shared, death-save, and responsive files.
- Ignored the local maintenance context document in Git.

## 0.10.1

- Disabled the optional Token Controls button by default; it can still be enabled in the module settings.
- Replaced the keep-open preference with an opt-in close-after-roll setting.
- Removed redundant exploration and combat visibility controls; supported sections are now always available when provided by the active system adapter.
- Removed obsolete settings migrations and legacy storage keys ahead of the public release.

## 0.10.0

- Applied visibility and runtime settings to the open HUD without resetting its current view, filters, or expanded sections.
- Coalesced Foundry document updates into one prioritized refresh per frame and centralized hook cleanup.
- Reorganized actor selection, window geometry, title controls, combat resources, and settings refresh behavior into focused modules.
- Replaced duplicated setting lists with one declarative settings schema and expanded escaping for system-adapter data.
- Made localization validation discover every JavaScript source file automatically.

## 0.9.3

- Fixed the dedicated title-bar pin control and added behavioral coverage for its placement, state, and Escape handling.

## 0.9.2

- Added a collapsed-by-default ability-check section to combat mode and moved the pin toggle from the title menu to a dedicated, stateful title-bar button.
- Small fixes

## 0.9.1

- Split the HUD monolith into a focused application controller, shared components, and separate exploration, combat, and death-save renderers.
- Preserved the HUD's attached actor when settings trigger a refresh, escaped custom condition labels, and localized the dialog close action.
- Expanded adapter and renderer regression coverage for system isolation, damage formulas, resources, spell slots, roll delegation, and condition markup.
- Forwarded initiative advantage and disadvantage shortcuts through the D&D adapter without creating combatants.
- Added collapsible exploration checks and combat saves, both expanded by default, improved narrow resource cards, and added an optional Escape-resistant pinned window mode.
- Rebalanced text sizes to Small, Medium, Large, and Extra Large while migrating existing preferences to equivalent visual scales.
- Prevented multiclass summaries from colliding with header controls at narrow widths while retaining the full summary in a tooltip.
- Renamed the user-facing regular mode to Exploration, added a Token Controls visibility setting, and expanded user and adapter documentation.

## 0.9.0

- Added an inventory browser to exploration mode with Equipped, Consumables, and Other filters.
- Added remaining-charge indicators to inventory and combat item cards when an item has limited uses.
- Added an optional inventory visibility setting and English/Russian inventory localization.
- Added D&D 5e adapter coverage for inventory categories and charge data in both 5.3 and 6.x item shapes.
- Added a public system-adapter registry with capability-driven UI and safe defaults for unsupported mechanics.
- Moved D&D-specific data access, rolls, item use, resources, rests, and combat normalization behind the bundled D&D 5e adapter.
- Added contributor documentation and contract tests for implementing future game-system integrations.

## 0.8.7

- Added initiative to the exploration HUD for characters already added to an encounter, including before combat starts.
- Fixed the extra-large text-size option and aligned class-resource shortcut hints with the HUD's other keyboard hints.
- Moved selected-token following into the main settings and shortcut hints into Additional Settings; Additional Settings and Reset Settings now remain at the bottom of the module section.
- Completed the Foundry VTT 14 manifest metadata with the package type, project, documentation, support, license, author, and media links.
- Added regression coverage for exploration-mode initiative, typography, resource hints, settings placement, and release manifest URLs.

## 0.8.6

- Fixed the Foundry V14 settings application and restored common options directly in Module Settings while keeping granular controls under Additional Settings.
- Added a reset-to-defaults control and made selected-token following opt-in.
- Fixed concentration removal, added full resource restoration, and added Shift-click quick resource adjustments.
- Removed the free-form layout editor and replaced its useful visibility controls with explicit settings for mode headings, combat statistics, and active conditions.
- Preserved manual access to death-save mode before death saves become active and expanded regression coverage for settings templates and HUD state.

## 0.8.5

- Extracted version-tolerant D&D 5e actor and item adapters with dedicated 5.3 and 6.x fixtures.
- Replaced three manual-mode flags with one explicit HUD state and centralized mode resolution.
- Centralized layout schemas and saved-layout normalization.
- Added mode and exploration-view render dispatchers; exploration subviews are attached one at a time.
- Added targeted refreshes for active conditions and combat action filters while retaining full refreshes for structural changes.
- Replaced the flat Foundry settings list with a grouped Adventurer HUD settings application while preserving existing setting keys and user preferences.
- Expanded regression coverage for compatibility adapters, mode priority, view dispatch, layouts, and settings groups.
- Streamlined the project documentation and added a complete Russian README with reciprocal language links.

## 0.7.9

- Fixed automatic actor tracking so changing or deselecting a token refreshes the complete actor/token context.
- Allowed initiative rolls for an owned actor when its combatant is known without requiring the token to remain selected.
- Prevented restoring resources that do not define a finite maximum and centralized resource-value clamping.
- Changed migration bookkeeping to per-user scope and stopped overwriting an existing manual-navigation preference.
- Added regression tests for token context, combatant selection, resource bounds, setting defaults and migrations.

## 0.7.8

- Added a collapsible saving-throw section, expanded by default.
- Added the spell browser to exploration mode with prepared/all filtering.
- Kept inspiration beside the actor identity and moved rest controls below the header in exploration mode.
- Reduced active condition controls to compact icon-only buttons.
- Added resource restoration alongside resource consumption.
- Made active-combat initiative lookup resilient to combat recreation.
- Replaced nested action-list scrolling with the HUD window's shared scrollbar.
- Increased the extra-large text-size option.
- Confirmed manual mode navigation is hidden by default and English provides the localization fallback set.

## 0.7.5

- Fixed the owned-character picker when the HUD is opened without a selected token.
- Changed compact combat saving throws to a two-column layout and kept combat filters at two columns at the minimum width.
- Replaced the conditions browser with removable chips for currently active conditions.
- Added editable current and temporary HP cards; temporary HP now remains visible at zero.
- Disabled manual mode navigation by default.

## 0.7.0

- Added a persistent per-user layout editor with drag-and-drop section ordering, hide/add controls, and access to all HUD modes while editing.
- Opened Adventurer HUD's category directly when using the title-menu settings action.
- Resolved roll-data variables in damage formulas and added the weapon ability modifier when it is applied implicitly by D&D 5e.
- Moved the combat saving-throw label above its buttons to reduce horizontal usage.
- Added resource-consumption dialogs for class-feature and custom actor resources.
- Made class resources collapsible in narrow combat layouts.

## 0.6.7

- Replaced the nested percentage-height scroller with Foundry's native window-content scrolling.
- Added an owned-character picker when no token is selected.

## 0.6.6

- Fixed HUD sections collapsing to nearly zero height inside resized windows.
- Restored usable full-window vertical scrolling in every mode.

## 0.6.5

- Added a collapsed-by-default condition picker with enable/disable controls and separate active-condition removal buttons.
- Fixed live condition and class-feature resource updates.
- Added consumable class features, including Focus Points, to combat resources when they expose limited uses.
- Added attack bonuses and damage formulas to weapon and spell cards.
- Added character class and level information, including multiclass summaries.
- Added Heroic Inspiration controls to every mode and short/long rest controls to exploration mode.
- Made death-save mode manually accessible outside zero HP while keeping death-save rolls gated by character state.
- Moved mode navigation directly below the actor header and added an option to hide manual navigation.
- Strengthened vertical scrolling for the full HUD, skills, tools, condition picker and combat item lists.
- Reviewed the settings surface and retained distinct visibility controls where they affect independent HUD sections.

## 0.6.0

- Reworked responsive grids so controls gain columns instead of stretching excessively in wide windows.
- Added full-window scrolling and independent scrolling for combat item lists.
- Added selectable HUD font sizes and larger, clearer ability controls.
- Moved combat initiative beside the actor name, removed it from exploration mode and highlighted unrolled initiative.
- Hid temporary HP and maximum-HP modifiers when their values are zero.
- Added class/custom resource cards and per-section combat visibility settings.
- Grouped spells by level with prepared/all filtering and spell-slot indicators.
- Added best-effort resource costs to action cards.
- Added live active-effect updates and direct condition removal.
- Added consistent navigation among exploration, combat and death-save modes.
- Removed redundant mode subtitles below actor names.

## 0.5.0

- Added optional adaptive layout and responsive typography.
- Improved narrow combat layouts for filters, items, statistics and saves.
- Added minimum widths for adaptive and fixed layouts.
- Moved keep-open and window-reset controls into the title-bar menu.
- Added optional combat-card details for spell and weapon range, activation, concentration and rituals.
- Added description buttons for weapons, spells, features and other combat items.
- Made the configurable Foundry keybinding toggle the HUD open and closed.

## 0.3.1

- Synchronized the Russian and English localization dictionaries.
- Added HUD settings to the window controls menu.
- Made combat mode manually available outside an active encounter.
- Added temporary HP and maximum HP modifier statistics.
- Replaced combat skills and tools with weapons, spells and action filters.
- Added active condition display and owner-controlled condition removal.

## 0.3.0

- Added actor portrait and identity to every HUD mode.
- Added automatic combat mode with combat statistics and exploration-mode fallback.
- Converted all source comments to English.
- Added local validation, linting, tests, release packaging and GitHub Actions workflows.
- Added initial combat-interface localization.

## 0.2.0

- Moved persistent HUD state to Foundry user and client settings.
- Added a Token Controls button and a default `Shift+R` keybinding.
- Added automatic actor switching when token selection changes.
- Completed English and Russian localization of the HUD and notifications.
- Added per-user visibility settings for HUD sections.
- Added one-time migration of the previous macro's local storage values.

## 0.1.0

- Added the initial Foundry VTT module scaffold.
- Split the working macro into bootstrap, HUD logic, constants, styles and template files.
- Added an assignable keybinding and a public `open()` API.
