import { MODULE_ID } from "./module-id.js";
import { createModuleTranslator } from "./localization.js";
import {
  getSetting,
  getSettingDefinitions,
  SETTINGS
} from "./settings-access.js";

export function moveSettingsMenusToBottom(root) {
  const element = root?.querySelector ? root : root?.[0];
  if (!element) {
    return;
  }

  for (const key of ["configure", "companions", "gm", "troubleshooting"]) {
    const settingId = `${MODULE_ID}.${key}`;
    const control = element.querySelector(
      `[data-key="${settingId}"], [data-setting-id="${settingId}"], [name="${settingId}"]`
    );
    const row = control?.closest?.(".form-group");
    row?.parentElement?.append(row);
  }
}

export async function localizeSettingsRows(root) {
  const element = root?.querySelector ? root : root?.[0];
  if (!element) return;

  const { t } = await createModuleTranslator({
    language: getSetting(SETTINGS.language),
    i18n: game.i18n
  });

  const definitions = getSettingDefinitions();
  for (const key of Object.keys(definitions)) {
    const settingId = `${MODULE_ID}.${key}`;
    const control = element.querySelector(
      `[data-key="${settingId}"], [data-setting-id="${settingId}"], [name="${settingId}"]`
    );
    const row = control?.closest?.(".form-group");
    if (!row) continue;

    const label = row.querySelector("label");
    if (label) label.textContent = t(`Settings.${key}.Name`);
    const hint = row.querySelector(".hint");
    if (hint) hint.textContent = t(`Settings.${key}.Hint`);

    for (const [value, choice] of Object.entries(
      definitions[key].choices ?? {}
    )) {
      const option = row.querySelector(`option[value="${value}"]`);
      if (option) {
        option.textContent = choice.startsWith("ADVENTURER_HUD.")
          ? t(choice.slice("ADVENTURER_HUD.".length))
          : choice;
      }
    }
  }

  for (const [key, section] of [
    ["configure", "Advanced"],
    ["companions", "Companions"],
    ["gm", "GM"],
    ["troubleshooting", "Troubleshooting"]
  ]) {
    const settingId = `${MODULE_ID}.${key}`;
    const control = element.querySelector(
      `[data-key="${settingId}"], [data-setting-id="${settingId}"], [name="${settingId}"]`
    );
    const row = control?.closest?.(".form-group");
    if (!row) continue;
    const label = row.querySelector("label, h4");
    if (label) label.textContent = t(`Settings.${section}.Name`);
    const hint = row.querySelector(".hint");
    if (hint) hint.textContent = t(`Settings.${section}.Hint`);
    const button = row.querySelector("button");
    if (button) {
      const textNodes = [];
      const visit = node => {
        if (node.nodeType === 3 && node.textContent.trim())
          textNodes.push(node);
        for (const child of node.childNodes ?? []) visit(child);
      };
      visit(button);
      const textNode = textNodes.at(-1);
      if (textNode) textNode.textContent = t(`Settings.${section}.Label`);
      else
        button.append(document.createTextNode(t(`Settings.${section}.Label`)));
    }
  }
}
