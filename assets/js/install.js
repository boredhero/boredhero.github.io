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

if (app && installRow) {
  for (const part of installMenu.querySelectorAll("[data-for]")) part.hidden = part.dataset.for !== (prompts ? "prompt" : "share");
  // Opened from here and not with popovertarget, which would keep the sheet open behind it.
  let offered = () => false;
  if (prompts) offered = offerPrompt();
  installRow.addEventListener("click", () => { if (!offered()) installMenu.showPopover(); });
}

// Returns a function that opens the browser's install window, if the browser is ready.
function offerPrompt() {
  const note = installMenu.querySelector("#install-note");
  const now = installMenu.querySelector("#install-now");
  let offer; // the browser's own install window, once it allows it. Each one opens a single time
  const show = (next, text) => {
    offer = next;
    now.disabled = !offer;
    note.textContent = text;
  };
  const wait = () => show(undefined, "Your browser is getting ready. You can also look for Install or Add to Home screen in its menu.");
  wait();
  addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault(); // the offer is in the settings, so no banner over the game
    show(event, "It opens like any other app and works offline.");
  });
  addEventListener("appinstalled", () => {
    show(undefined, "Installed. Open it like any other app.");
    installRow.hidden = true;
  });
  const open = () => {
    const ready = offer;
    if (!ready) return false;
    wait();
    ready.prompt();
    return true;
  };
  now.addEventListener("click", open);
  return open;
}

// The portfolio's settings link here with #install. Show the choice at once.
export function arrive(open) {
  if (!app || location.hash !== "#install") return;
  history.replaceState(null, "", location.pathname); // so a reload is just the game
  if (installRow) open();
}

// Offline copies, and new releases for an app that stays open for days.
async function keep() {
  const worker = navigator.serviceWorker;
  const registration = await worker.register("./sw.js", { scope: "./", updateViaCache: "none" });
  let replaced = false;
  worker.addEventListener("controllerchange", () => { replaced = true; });
  document.addEventListener("visibilitychange", async () => {
    if (!document.hidden) return registration.update().catch(() => {}); // offline: try again next time
    // The new worker may be for the release this page already has. If not, change over while nobody is looking.
    if (replaced && !(await caches.has(`percys-garden-${root.dataset.release}`))) location.reload();
  });
}
if (app) keep().catch((error) => console.warn("The garden is not saved for offline:", error));
