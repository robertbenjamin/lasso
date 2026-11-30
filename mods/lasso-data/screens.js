// Shared state this file writes:
//   task.screens  { [address]: { text, at } }  what each blocked agent's screen shows
// Its own loop (main.js), so a slow brief never leaves the Inbox an old screen: it compares
// the screen before it presses a key.

import { terminals, shared, setShared, hc } from "herdr";
import { settled, screenEnd } from "./lib/shared.js";

// Each blocked agent's screen: the Inbox shows what it asks, and checks it before a key press.
// True when a screen changed: a blocked thread's brief reads it.
export async function refreshScreens() {
  const blocked = terminals().filter(
    (terminal) => terminal.state === "live" && settled(terminal.status) === "blocked",
  );
  const old = shared("task.screens") ?? {};
  const next = {};
  for (const agent of blocked) {
    const result = await hc(["read", agent.address]).catch(() => null);
    const text = result?.code === 0 ? screenEnd(result.stdout) : null;
    const prev = old[agent.address];
    if (text) next[agent.address] = prev?.text === text ? prev : { text, at: Date.now() };
    else if (prev) next[agent.address] = prev;
  }
  if (JSON.stringify(next) === JSON.stringify(old)) return false;
  setShared("task.screens", next);
  return true;
}
