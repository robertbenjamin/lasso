// What the Inbox's buttons and keys do: open an agent, send a reply, press a key in a blocked
// agent, peek, dismiss, and the page's keyboard. inbox.js draws; this file acts.

import { InputState } from "gpui-base";
import { run, shared, setShared, hc, notify } from "herdr";
import { screenEnd } from "./lib/shared.js";
import { showBoard } from "./board.js";
import { VIEW, DISMISSED, inboxRows, target } from "./inbox-rows.js";

const ENTER_GRACE = 400; // ms a new card ignores Enter: a held key repeats about this fast

export function jump(member) {
  if (member.depth === 0 && member.pane) run("pane.focus", { pane: member.pane.pane });
  else run(member.pane ? "agent.focus" : "terminal.peek", { terminal: member.agent.address });
  showBoard(false, { back: false });
}

const firstLine = (text) => (text ?? "").trim().split("\n")[0];

// A reply goes out once: the buttons give way to "Sent" until the thread changes.
export function send(cx, view, row, choice) {
  view.acted.set(row.key, row.print);
  cx.notify();
  cx.spawn(async (cx) => {
    const result = await hc(["send", choice.target, choice.text]).catch(() => null);
    if (result?.code === 0) return;
    view.acted.delete(row.key);
    notify({
      title: "The message was not sent",
      body: firstLine(result?.stderr) || `to ${choice.target}`,
      level: "error",
    });
    cx.notify();
  });
}

// Your own words to an agent, typed in its card. The page has one field: it moves to the
// card you reply in. Enter sends, and leaving it empty puts the "Reply" row back.
export function startReply(cx, view, row, member) {
  if (!view.reply) {
    const field = InputState.new({ placeholder: "Your reply. Enter sends it" });
    field.on("submit", (_e, cx) => {
      const text = field.value().trim(),
        to = view.replyTo;
      if (!text || !to) return;
      view.replyTo = null;
      field.set_value("");
      view.keys?.focus();
      send(cx, view, to, { target: to.target, text });
    });
    field.on("blur", (_e, cx) => {
      if (field.value().trim()) return;
      view.replyTo = null;
      cx.notify();
    });
    view.reply = field;
  }
  view.replyTo = { key: row.key, print: row.print, target: member.agent.address };
  view.reply.set_value("");
  view.reply.focus();
  cx.notify();
}

// Presses a key in a blocked agent only if its screen still shows what the card showed.
export function press(cx, view, row, member, shown, key) {
  cx.spawn(async (cx) => {
    const now = await hc(["read", member.agent.address]).catch(() => null);
    if (now?.code !== 0 || screenEnd(now.stdout) !== shown)
      return notify({
        title: "The screen changed, nothing was pressed",
        body: "Open the agent and answer there.",
        level: "warning",
      });
    const result = await hc(["keys", member.agent.address, key]).catch(() => null);
    if (result?.code !== 0)
      return notify({
        title: "The key was not pressed",
        body: firstLine(result?.stderr),
        level: "error",
      });
    view.acted.set(row.key, row.print);
    cx.notify();
  });
}

export const dismiss = (row) => setShared(DISMISSED, { ...shared(DISMISSED), [row.key]: row.mark });
// Peek shows the agent over the page, to look at. Herdr hands a peek the keyboard, and the
// page takes it back: P or Esc closes the peek, and every other key still does its thing.
// shortcut: a peek closed with its own ✕ is noticed only at the next press on the page; until
// then one P does nothing. Herdr has no list of open overlays for a mod to ask.
// Herdr moves the keyboard when a peek opens and again when it closes: both times the page
// takes it back a moment later.
const keepKeys = (cx, view) => cx.timer?.after(80, () => view.keys?.focus());
export function closePeek(cx, view) {
  if (!view.peeking) return false;
  view.peeking = null;
  run("overlay.close");
  keepKeys(cx, view);
  return true;
}
export function togglePeek(cx, view, row) {
  if (closePeek(cx, view)) return;
  view.peeking = row.key;
  run("terminal.peek", { terminal: target(row).agent.address });
  keepKeys(cx, view);
}

// Opens a thread from the overview: one that needs you, in the one-at-a-time view; any other,
// at its agent.
export function openRow(view, row) {
  if (row.section !== "needs") return jump(target(row));
  view.oneKey = row.key;
  view.fromList = true;
  setShared(VIEW, "one");
}

// The "view" command: the overview, or one thread at a time.
export const toggleView = () => setShared(VIEW, shared(VIEW) === "one" ? "list" : "one");

// The "next" command: straight to the agent of the thread that needs you most.
export function openNext() {
  const row = inboxRows().rows.find((row) => row.section === "needs");
  if (row) jump(target(row));
  else notify({ title: "Nothing needs you" });
}

// The page's keys. They act on what the last draw showed (view.nav), and only plain keys:
// with ⌘, ctrl or alt a key is Herdr's.
export function keyDown(view, e, cx) {
  const held = e.modifiers ?? {};
  const nav = view.nav;
  if (!nav || held.platform || held.control || held.alt) return;
  const key = e.key;
  // A peek is closed by Esc or P, and by any key that moves on: it showed the thread you left.
  const peeked = key === "p" ? false : closePeek(cx, view);
  if (peeked && key === "escape") {
    // Esc closed the peek. The next Esc leaves the view.
  } else if (view.replyTo) {
    // While you type a reply, only Esc is the page's: it gives the reply up.
    if (key !== "escape") return;
    view.replyTo = null;
    view.keys?.focus();
  } else if (key === "escape") {
    // Esc goes back: to the overview when a row there opened this thread, else out of the
    // page, to the agent you came from.
    if (nav.one && view.fromList) setShared(VIEW, "list");
    else showBoard(false);
  } else if (key === "tab") toggleView();
  else if (nav.one) {
    const action = /^[1-9]$/.test(key) ? nav.actions?.[Number(key) - 1] : null;
    if (action) action.run(cx);
    else if (!nav.row) return;
    else if (key === "left") nav.step(-1);
    else if (key === "right") nav.step(1);
    else if (key === "up" || key === "down") {
      if (!nav.actions?.length) return;
      const next = nav.pick + (key === "down" ? 1 : -1);
      view.pick = { key: nav.row.key, at: Math.max(0, Math.min(nav.actions.length - 1, next)) };
    } else if (key === "enter") {
      if (!nav.actions?.[nav.pick] || Date.now() - (nav.shownAt ?? 0) < ENTER_GRACE) return;
      nav.actions[nav.pick].run(cx);
    } else if (key === "o") jump(target(nav.row));
    else if (key === "p") togglePeek(cx, view, nav.row);
    else if (key === "d" && nav.row.canDismiss) dismiss(nav.row);
    else return;
  } else {
    const at = nav.order.findIndex((row) => row.key === view.sel);
    const move = { down: 1, up: -1 }[key];
    if (move && nav.order.length) {
      // The first press shows where you are: the top row.
      const next = view.keyed && at >= 0 ? at + move : 0;
      view.sel = nav.order[Math.max(0, Math.min(nav.order.length - 1, next))].key;
      view.keyed = true;
    } else if (key === "enter" && view.keyed && at >= 0) openRow(view, nav.order[at]);
    else return;
  }
  cx.stop_propagation();
  cx.notify();
}
