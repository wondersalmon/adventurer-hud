import { createIntegrityApplication } from "./integrity-ui.js";
import {
  getSettingDefinitions,
  saveChangedSettings,
  SETTINGS
} from "./settings-access.js";
import { flushWindowGeometry } from "./window-geometry.js";

let IntegrityApplication = null;

/** Reset window geometry for the player HUD, the GM HUD or both. */
async function resetWindowPositions(mode = "all") {
  await flushWindowGeometry();
  await saveChangedSettings([
    ...(mode !== "gm"
      ? [
          [SETTINGS.pinWindow, false],
          [SETTINGS.windowGeometry, {}],
          [SETTINGS.windowModeSizes, {}],
          [
            SETTINGS.playerColumnRatio,
            getSettingDefinitions()[SETTINGS.playerColumnRatio].default
          ]
        ]
      : []),
    ...(mode !== "player" && game.user?.isGM
      ? [
          [SETTINGS.gmPinWindow, false],
          [SETTINGS.gmWindowGeometry, {}]
        ]
      : [])
  ]);
  const app = globalThis.__adventurerHud?.app;
  const isGm = Boolean(app?.hudGmActive);
  if (app?.rendered && (mode === "all" || isGm === (mode === "gm"))) {
    if (app.hudStowed) await app.close({ hudForce: true });
    else await app.hudActions?.resetwindow?.call(app);
  }
}

/** Build the troubleshooting application class; called when menus register. */
export function registerTroubleshootingApplication({ openResetSettings }) {
  IntegrityApplication = createIntegrityApplication({
    openResetSettings,
    resetWindowPositions
  });
  return IntegrityApplication;
}

export function createTroubleshootingController() {
  return new IntegrityApplication();
}
