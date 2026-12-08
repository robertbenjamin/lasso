// A tab's kind: what its work is, set by you or guessed (mods/tasks/work.js). The sidebar and
// the Inbox both open its menu, which mods/tasks draws.
import { openOverlay } from "herdr";

export const KINDS = [
  { id: "ship", label: "Ship", color: "ansi6" },
  { id: "review", label: "Review", color: "ansi4" },
  // "side" is the id of Other since kinds were first saved: the label alone changed.
  { id: "side", label: "Other", color: "ansi5" },
];
export const AUTO = { id: "auto", label: "Auto", color: "dim" };

// `now`: the tab's kind now and whether you set it (kindOf in mods/tasks), for the Auto row.
export function kindItems(tab, tabSpace, pin, now = { manual: true }) {
  const auto = {
    ...AUTO,
    label: now.manual || now.kind === AUTO ? "Auto" : `Auto (${now.kind.label.toLowerCase()} now)`,
  };
  // Pin comes first: it keeps the agent at the top, whatever its kind.
  const items = pin
    ? [
        {
          id: "pin",
          label: pin.pinned ? "Unpin" : "Pin to top",
          icon: pin.pinned ? "pin-off" : "pin",
          cmd: "terminal.pin",
          args: { terminal: pin.terminal, pinned: !pin.pinned },
        },
      ]
    : [];
  items.push(
    ...[...KINDS, auto].map((k, i) => ({ ...k, dot: k.color, sep: Boolean(pin) && i === 0 })),
  );
  if (tabSpace)
    items.push(
      {
        id: "rename",
        label: "Rename",
        icon: "square-pen",
        sep: true,
        cmd: "tab.rename",
        args: { id: tab },
      },
      { id: "new", label: "New tab", icon: "plus", cmd: "tab.new", args: { space: tabSpace } },
      { id: "close", label: "Close", icon: "x", cmd: "tab.close", args: { id: tab } },
    );
  return items;
}

// A popup needs its height up front: 5px padding top and bottom, 31px rows, 9px separators
// (mods/tasks/pick-menu.js). mods/tasks-tabs/lasso.js has this number for the tab menu.
export const menuHeight = (items) =>
  10 + 31 * items.length + 9 * items.filter((item) => item.sep).length;

export const openKindMenu = (tab, { tabSpace = null, pin = null } = {}) =>
  openOverlay({
    mod: "tasks",
    kind: "popup",
    width: 200,
    height: menuHeight(kindItems(tab, tabSpace, pin)),
    at: "pointer",
    props: { kindMenu: tab, tabSpace, pin },
  });
