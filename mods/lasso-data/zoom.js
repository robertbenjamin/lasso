// Each screen keeps its own zoom: moving Herdr to a screen brings back the zoom last used there.
// Herdr has one zoom, and its window.json does not follow a move, so bin/lasso-screen asks
// macOS, only after the window moved or changed size.
//
// Shared state: zoom.screens { <screen name>: zoom }.
import { appHome, exec, readTextFile, settings, setShared, shared, writeTextFile } from "herdr";
import { bin } from "./lib/shared.js";

// On arriving at a known screen its zoom comes back (`set`), else the zoom is saved (`keep`).
export function zoomStep(kept, arrived, zoom) {
  if (kept === zoom) return {};
  return arrived && kept ? { set: kept } : { keep: zoom };
}

async function setZoom(zoom) {
  const path = `${appHome()}/settings.json`;
  const text = await readTextFile(path);
  await writeTextFile(path, `${JSON.stringify({ ...JSON.parse(text), zoom }, null, 2)}\n`, text);
}

let place = null,
  screen = null;

export async function keepZoom() {
  const now = JSON.stringify(globalThis.window.bounds());
  const name = now === place ? screen : (await exec(bin("lasso-screen"))).stdout.trim();
  if (!name) return;
  const screens = shared("zoom.screens") ?? {};
  const { set, keep } = zoomStep(screens[name], name !== screen, settings().zoom);
  if (set) await setZoom(set);
  if (keep) setShared("zoom.screens", { ...screens, [name]: keep });
  // Last, so a failed write is tried again instead of saving the old screen's zoom here.
  place = now;
  screen = name;
}
