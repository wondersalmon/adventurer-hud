import { reportFailure } from "../../diagnostics.js";

// Optional tray code is needed only when its player-toolbar button is opened.
export function bindHudDiceTray({
  app,
  actor,
  t,
  isActive,
  load = () => import("../dice-tray.js")
}) {
  const root = app.element;
  let disposed = false,
    loading = null,
    unbind = null;
  const current = () => !disposed && app.element === root && isActive();
  const open = event => {
    const button = event.target?.closest?.('[data-dice-tray="toggle"]');
    if (
      !button ||
      !root.contains(button) ||
      !current() ||
      !(globalThis.game?.user?.isGM || actor?.isOwner)
    )
      return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (loading) return;
    loading = Promise.resolve()
      .then(load)
      .then(({ bindDiceTray }) => {
        if (
          !current() ||
          !(globalThis.game?.user?.isGM || actor?.isOwner) ||
          !button.isConnected
        )
          return;
        unbind = bindDiceTray({ app, actor, t, isActive: current });
        root.removeEventListener("click", open, true);
        button.click();
      })
      .catch(error => reportFailure("hud.dice-tray.load", error))
      .finally(() => {
        loading = null;
      });
  };
  root.addEventListener("click", open, true);
  return () => {
    if (disposed) return;
    disposed = true;
    root.removeEventListener("click", open, true);
    unbind?.();
  };
}
