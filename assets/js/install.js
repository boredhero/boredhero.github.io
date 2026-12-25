// Installing the garden as an app of its own, called Percy's Garden. It lives at /garden/, away from the portfolio.
const root = document.documentElement;
export const app = root.classList.contains("garden-app"); // this page is the app, not the portfolio
export const installMenu = document.querySelector("#install-menu"); // only the app's page has it

const { userAgent, maxTouchPoints } = navigator;
const apple = /iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1); // an iPad says it is a Mac
const prompts = "onbeforeinstallprompt" in window; // Chrome, Edge, Samsung Internet
const installed = Boolean(navigator.standalone) || matchMedia("(display-mode: standalone), (display-mode: fullscreen)").matches;
const row = document.querySelector("#scene-install");
if (installed || !(apple || prompts)) row.remove();
export const installRow = row.isConnected ? row : undefined;

let offer; // the browser's own install window, once it allows one. Each opens a single time
// Whether there is anything to press. Chrome waits until someone has tapped and looked around for half a minute.
export const canInstall = () => Boolean(installRow) && (!prompts || Boolean(offer));

// changed: called when that answer may have changed
export function watchOffers(changed) {
  if (!installRow) return;
  if (!prompts) {
    // Safari has no install window, so the app's page shows the steps. The portfolio links there.
    if (app) installRow.addEventListener("click", () => installMenu.showPopover());
    return;
  }
  const take = (next) => { offer = next; changed(); };
  addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault(); // the offer is in the settings, so no banner over the page
    take(event);
  });
  addEventListener("appinstalled", () => {
    take(undefined);
    if (!app) register(new URL("garden/", document.baseURI)).catch(() => {}); // so even its first start works offline. It cannot control this page
  });
  installRow.addEventListener("click", (event) => {
    event.preventDefault(); // no need for the app's page: the window opens right here
    const ready = offer;
    take(undefined);
    ready?.prompt();
  });
}

// The portfolio's settings link here with #install. Show the choice at once.
export function arrive(open) {
  if (!app || location.hash !== "#install") return;
  history.replaceState(null, "", location.pathname); // so a reload is just the game
  if (installRow && !prompts) open();
}

const register = (home) => navigator.serviceWorker.register(new URL("sw.js", home), { scope: home.pathname, updateViaCache: "none" });
// Offline copies, and new releases for an app that stays open for days.
async function keep() {
  const worker = navigator.serviceWorker;
  const registration = await register(new URL("./", location));
  let replaced = false;
  worker.addEventListener("controllerchange", () => { replaced = true; });
  document.addEventListener("visibilitychange", async () => {
    if (!document.hidden) return registration.update().catch(() => {}); // offline: try again next time
    // The new worker may be for the release this page already has. If not, change over while nobody is looking.
    if (replaced && !(await caches.has(`percys-garden-${root.dataset.release}`))) location.reload();
  });
}
if (app) keep().catch((error) => console.warn("The garden is not saved for offline:", error));
