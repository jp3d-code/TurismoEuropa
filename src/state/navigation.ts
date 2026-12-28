import type { useApp } from "./store";

type App = typeof useApp;
type State = ReturnType<App["getState"]>;
type View = Pick<
  State,
  "page" | "plannerTab" | "dialog" | "selected" | "selectedCity" | "activityId"
>;
type Entry = { view: View; canGoBack: boolean };

// Only navigation belongs here. A trip, its drafts and its undo stack stay
// in the store when the user goes back or forward.
function viewOf(s: State): View {
  return {
    page: s.page,
    plannerTab: s.plannerTab,
    dialog: s.dialog,
    selected: s.selected,
    selectedCity: s.selectedCity,
    activityId: s.activityId,
  };
}

function current(): Entry | undefined {
  return window.history.state?.turismoView;
}

export function returnToPreviousView(fallback: () => void) {
  if (current()?.canGoBack) window.history.back();
  else fallback();
}

export function clearSharedLink() {
  const { history, location } = window;
  history.replaceState(history.state, "", location.pathname + location.search);
}

export function bindNavigation(app: App) {
  let restoring = false;
  let active = true;
  const { history, location } = window;
  const sharedLink = () => location.hash.startsWith("#viaje=");

  function write(view: View, replace: boolean) {
    const canGoBack = !replace || !!current()?.canGoBack;
    // Retain Next.js' router metadata and leave the deployment path intact.
    const state = { ...history.state, turismoView: { view, canGoBack } };
    if (replace) history.replaceState(state, "");
    else history.pushState(state, "");
  }

  function restore() {
    const view = current()?.view;
    if (!view || sharedLink()) return;
    restoring = true;
    try {
      const { candidate, plan } = app.getState();
      const stale = view.dialog === "proposal" && candidate?.mode !== plan.mode;
      app.setState(stale ? { ...view, dialog: null } : view);
    } finally {
      restoring = false;
    }
  }

  if (current()) restore();
  else write({ ...viewOf(app.getState()), dialog: null }, true);
  window.addEventListener("popstate", restore);

  const unsubscribe = app.subscribe((state, before) => {
    if (restoring || sharedLink()) return;
    if (
      state.page === before.page &&
      state.plannerTab === before.plannerTab &&
      state.dialog === before.dialog &&
      state.selected === before.selected &&
      state.selectedCity === before.selectedCity &&
      state.activityId === before.activityId
    )
      return;

    const view = viewOf(state);
    const previous = current()?.view;
    if (!previous) return write(view, true);
    const sameScreen =
      view.page === previous.page && view.plannerTab === previous.plannerTab;
    if (sameScreen && !view.dialog) {
      if (!previous.dialog) return;
      // Closing and navigating can be part of one action (e.g. adding a visit).
      // Let that navigation replace the dialog instead of going back twice.
      queueMicrotask(() => {
        if (active && !app.getState().dialog && current()?.view.dialog)
          returnToPreviousView(() => write(view, true));
      });
      return;
    }
    // A chain of dialogs is one overlay above the original page.
    write(view, !!previous.dialog);
  });
  return () => {
    active = false;
    unsubscribe();
    window.removeEventListener("popstate", restore);
  };
}
