// Agents that have not reported a status yet, as rows of the Agents list.
import { panes, spaces, terminals, knownAgents } from "herdr";

// An agent reports a status only once it has started. Before that it may sit on a screen that
// needs you (trust this folder, login, MCP approval), so a silent agent pane gets a row.
const SETUP_MS = 5000;
const firstSeen = new Map();
// Herdr opens an agent inside the login shell, so the pane's program is the shell at first.
const agentCommands = new Set(["claude"]);
const runsAgent = (argv) =>
  (argv ?? []).some((arg) => agentCommands.has(String(arg).split("/").pop()));
function silentPanes() {
  const silent = panes().filter((p) => p.terminal && !p.status);
  if (!silent.length) return silent;
  const argvOf = new Map(terminals().map((t) => [t.address, t.argv]));
  return silent.filter((p) => p.program?.agent || runsAgent(argvOf.get(p.terminal)));
}

export function withSetup(list) {
  const now = Date.now();
  const silent = silentPanes();
  for (const terminal of firstSeen.keys())
    if (!silent.some((p) => p.terminal === terminal)) firstSeen.delete(terminal);
  const rows = [];
  for (const pane of silent) {
    if (!firstSeen.has(pane.terminal)) firstSeen.set(pane.terminal, now);
    if (
      now - firstSeen.get(pane.terminal) < SETUP_MS ||
      list.some((a) => a.address === pane.terminal)
    )
      continue;
    const space = spaces().find((s) => s.tabs.some((tab) => tab.id === pane.tab));
    const tabIndex = space?.tabs.findIndex((tab) => tab.id === pane.tab) ?? -1;
    rows.push({
      address: pane.terminal,
      pane: pane.pane,
      space: space?.id ?? "",
      space_name: space?.name ?? "",
      tab: pane.tab,
      tab_index: tabIndex,
      tab_name: space?.tabs[tabIndex]?.name ?? "",
      status: "blocked",
      app: null,
      program: pane.program?.agent ? pane.program : { ...pane.program, name: "Agent" },
      title: pane.title,
      seq: 0,
      pinned: false,
      focused: pane.focused,
      setup: true,
    });
  }
  return rows.length ? [...list, ...rows] : list;
}

// Learns the commands that start an agent, and redraws while a silent pane waits its turn.
export function watchSetup(cx) {
  cx.spawn(async () => {
    try {
      for (const agent of await knownAgents())
        if (agent.run?.[0]) agentCommands.add(agent.run[0].split("/").pop());
    } catch {}
  });
  cx.timer.every(2000, (cx) => {
    if (silentPanes().length) cx.notify();
  });
}
