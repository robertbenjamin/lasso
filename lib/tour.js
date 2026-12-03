import { div } from "gpui-kit";
import { shared, setShared, settings } from "herdr";

// The tour's demo repo (mods/tour). An agent in one of its worktrees is a scripted one, and
// the Context panel shows it sample data.
export const TOUR_REPO = "lasso-demo";

// Sizes two mods must agree on. New work's, as in mods/new-work/mod.json: its tour window
// matches it, and the tour's card sits beside it. One row of the Agents list (mods/tasks).
export const NEW_WORK_SIZE = { width: 560, height: 400 };
export const AGENT_ROW = 32;

// While a tour runs, every section of lasso adds `.children(tourVeil(t, "its-name"))` to its
// root. That puts a layer over it that takes the clicks, so a click outside the tour cannot
// leave it in a state the tour does not expect: the tour's card says so instead (tourNote).
// mods/tour names in shared "tour.focus" the sections a step is about. The others fade under
// the layer. Mods cannot blur, and only mods can draw this: mods/tour lays a window over the
// terminals.
export const VEIL = "d9"; // 85%, as hex alpha
// A section fades out of focus and back in this long.
export const VEIL_FADE = 260;

export function tourVeiled(section) {
  const focus = shared("tour.step") ? shared("tour.focus") : null;
  return Boolean(focus?.length) && !focus.includes(section);
}

const count = (key) => () => setShared(key, (shared(key) ?? 0) + 1);
// The card says that the tour is on.
export const tourNote = count("tour.noted");
// The same after a press on one of the tour's own windows: a pressed window comes to the
// front, so the card and all that belongs above it open again on top.
export const tourNudge = count("tour.top");

export function tourVeil(t, section) {
  if (!shared("tour.step")) return [];
  return [
    div()
      .id(`tour-veil-${section}`)
      .absolute()
      .inset_0()
      .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
      .on_click(tourNote)
      // Always there, so it has a state to fade from.
      .child(
        div()
          .id(`tour-tint-${section}`)
          .size_full()
          .bg(t.chrome + VEIL)
          .opacity(tourVeiled(section) ? 1 : 0)
          .transition("opacity", { duration: VEIL_FADE, easing: "ease-out" }),
      ),
  ];
}

// Where the parts the tour's sparkle points at are (mods/tour/places.js). Herdr tells a mod
// only the sizes of what it draws, so a mod hands `tourStack` the parts it stacks, top to
// bottom, as [{ key, el }]. Each part reports its height after layout; while a tour runs, the
// stack's parts go to shared "tour.anchors"[name] as { [key]: { y, h } }: px below the stack's
// `top`, its scroll taken off. Outside a tour it only keeps the heights.
// Herdr reports sizes in window px, zoomed (settings().zoom); scroll and the tour's places are
// not.
const heights = new Map(); // `${name}:${key}` → px, unzoomed
const zoom = () => settings()?.zoom ?? 1;
// A part's last measured height, unzoomed, or undefined before its first layout.
export const stackHeight = (name, key) => heights.get(`${name}:${key}`);
export function tourStack(name, parts, { gap = 0, top = 0, scroll } = {}) {
  if (shared("tour.step")) {
    let y = top - (scroll?.offset().y ?? 0);
    const anchors = {};
    for (const { key } of parts) {
      const h = heights.get(`${name}:${key}`) ?? 0;
      anchors[key] = { y, h };
      y += h + gap;
    }
    const all = shared("tour.anchors") ?? {};
    if (JSON.stringify(all[name]) !== JSON.stringify(anchors))
      setShared("tour.anchors", { ...all, [name]: anchors });
  }
  return parts.map(({ key, el }) =>
    el.on_size_change((size, cx) => {
      const h = size.height / zoom();
      if (heights.get(`${name}:${key}`) === h) return;
      heights.set(`${name}:${key}`, h);
      if (shared("tour.step")) cx.notify();
    }),
  );
}
