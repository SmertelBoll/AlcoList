import { hasBackLayer } from "./backLayer";

// Registers sw.js (scripts/service-worker.js) and moves to a new version of the site once it has been downloaded:
// right after opening or returning to the site, or when leaving it, never while the user is in the middle of something.

const CHECK_EVERY_MS = 60 * 60 * 1000;

export const startServiceWorker = async () => {
  if (!("serviceWorker" in navigator)) return;
  const workers = navigator.serviceWorker;
  // The very first install takes over this page too, with the same files: nothing to reload then.
  let hadWorker = Boolean(workers.controller);
  let touched = false;
  let switched = false;
  let registration: ServiceWorkerRegistration;

  const typing = () => {
    const field = document.activeElement;
    return (field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement) && field.value !== "";
  };
  const free = () => (document.hidden || !touched) && !hasBackLayer() && !typing();
  const proceed = () => {
    if (!free()) return;
    if (switched) window.location.reload();
    else if (registration?.waiting) registration.waiting.postMessage("switch");
  };

  const touch = () => {
    touched = true;
  };
  window.addEventListener("pointerdown", touch, true);
  window.addEventListener("keydown", touch, true);

  workers.addEventListener("controllerchange", () => {
    switched = hadWorker;
    hadWorker = true;
    proceed();
  });

  try {
    registration = await workers.register("/sw.js", { updateViaCache: "none" });
  } catch (error) {
    console.warn("service worker:", error);
    return;
  }
  const watch = (worker: ServiceWorker | null) => worker?.addEventListener("statechange", proceed);
  watch(registration.installing);
  registration.addEventListener("updatefound", () => watch(registration.installing));
  proceed();

  const check = () => registration.update().catch(() => {});
  setInterval(check, CHECK_EVERY_MS);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) {
      touched = false;
      check();
    }
    proceed();
  });
};
