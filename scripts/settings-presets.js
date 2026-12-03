import { SETTINGS } from "./settings-schema.js";

/**
 * Switches covered by the quick presets: the "Visible sections" toggles. Presets only fill the form; nothing changes until the user applies
 * it, and the stored defaults are untouched.
 */
export const PRESET_SWITCHES = Object.freeze([
  SETTINGS.showArmorClass,
  SETTINGS.showInitiative,
  SETTINGS.showSpeed,
  SETTINGS.showActorLevel,
  SETTINGS.showActorClasses,
  SETTINGS.showActionTypes,
  SETTINGS.showCombatSkills,
  SETTINGS.showSpellPreparation
]);

/** Switches that stay on in "minimal": armor class and action categories. */
const MINIMAL_KEEP = new Set([
  SETTINGS.showArmorClass,
  SETTINGS.showActionTypes
]);

export const SETTINGS_PRESETS = Object.freeze({
  minimal: Object.freeze(
    Object.fromEntries(PRESET_SWITCHES.map(key => [key, MINIMAL_KEEP.has(key)]))
  ),
  full: Object.freeze(
    Object.fromEntries(PRESET_SWITCHES.map(key => [key, true]))
  )
});

/** Preset definitions for the form: id plus localization suffixes. */
export const settingsPresetChoices = t =>
  Object.keys(SETTINGS_PRESETS).map(id => {
    const suffix = id[0].toUpperCase() + id.slice(1);
    return {
      id,
      label: t(`Settings.Presets.${suffix}`),
      hint: t(`Settings.Presets.${suffix}Hint`)
    };
  });

/**
 * Apply a preset to the rendered checkboxes and notify the form so the draft
 * state, previews and dependencies update as for a manual change.
 * @returns {string[]} names of the switches whose value changed
 */
export function applySettingsPreset(root, presetId) {
  const preset = SETTINGS_PRESETS[presetId];
  if (!preset || !root?.querySelector) return [];
  const view = root.ownerDocument?.defaultView ?? globalThis;
  const changed = [];
  for (const [key, value] of Object.entries(preset)) {
    const input = root.querySelector(`input[type="checkbox"][name="${key}"]`);
    if (!input || input.disabled || input.checked === value) continue;
    input.checked = value;
    changed.push(key);
    input.dispatchEvent(new view.Event("change", { bubbles: true }));
  }
  return changed;
}
