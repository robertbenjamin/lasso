// Shared state this file writes:
//   task.links  { [address]: { created, start, ticket, pr, slack } }  what each live agent works
//               on, as lasso finds it (lib/links.js detectLinks). `start`: its first prompt's links.
// A link set by hand (bin/herdr-link) is a terminal label, not here: lib/links.js linksOf wins
// with it.

import { panes, terminals, shared, setShared, exec } from "herdr";
import { detectLinks, startLinks, worktreeRepo } from "./lib/shared.js";

const USER_MESSAGE = '"message":{"role":"user","content":"';

// The links of the first plain user message, or null until the transcript has one.
async function readStart(path) {
  const result = await exec("grep", ["-m", "20", "-F", USER_MESSAGE, path]);
  for (const line of result.stdout.split("\n")) {
    let entry;
    try {
      entry = JSON.parse(line);
    } catch {
      continue;
    }
    if (entry.isMeta || typeof entry.message?.content !== "string") continue;
    return startLinks(entry.message.content).map((link) => link.url ?? link.key);
  }
  return null;
}

export async function refreshLinks() {
  const old = shared("task.links") ?? {};
  const prs = shared("task.prs")?.list ?? [];
  const made = shared("task.sessionPrs") ?? {};
  const titles = shared("task.titles") ?? {};
  const transcripts = shared("task.transcripts") ?? {};
  const paneOf = new Map(panes().map((pane) => [pane.terminal, pane]));
  const next = {};
  for (const agent of terminals().filter((t) => t.state === "live" && t.program?.agent)) {
    const kept = old[agent.address]?.created === agent.created_ms ? old[agent.address] : null;
    // Read once: the first prompt never changes, and a /clear starts a new transcript.
    let start = kept?.start ?? null;
    if (!start && transcripts[agent.address])
      start = await readStart(transcripts[agent.address]).catch(() => null);
    const pane = paneOf.get(agent.address);
    const cwd = pane?.cwd ?? agent.cwd;
    next[agent.address] = {
      created: agent.created_ms,
      start,
      ...detectLinks({
        start: start ?? [],
        branch: pane?.branch,
        repo: worktreeRepo(cwd),
        prs,
        made: made[agent.address]?.urls ?? [],
        // A lead agent's title is its tab's; a child's is its own.
        asked: (titles[agent.address] ?? (agent.parent ? null : titles[pane?.tab]))?.ticket,
      }),
    };
  }
  if (JSON.stringify(next) !== JSON.stringify(old)) setShared("task.links", next);
  // The working agents whose first prompt is not in a transcript yet: read again soon.
  return terminals()
    .filter((t) => t.status === "working" && next[t.address] && !next[t.address].start)
    .map((t) => t.address)
    .join(",");
}
