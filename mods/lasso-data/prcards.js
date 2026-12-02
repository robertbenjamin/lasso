// Shared state this file writes:
//   task.prCards  { at, byUrl: { [url]: data } }  each live agent's PR as the Context panel
//                 shows it (lib/github.js fetchPrs), so its card and next step show at once on
//                 any agent. `at`: the last change; a read that finds nothing new writes nothing.

import { terminals, shared, setShared } from "herdr";
import { fetchPrs, deployFinal, linksOf, focusedTerminal } from "./lib/shared.js";

const MINUTE = 60000;
const read = new Map(); // url → { at, sig } of its last read

// The live agents' PRs, each once.
export function linkedPrs() {
  const links = terminals()
    .filter((agent) => agent.state === "live" && agent.program?.agent)
    .map((agent) => linksOf(agent).pr?.link)
    .filter(Boolean);
  return [...new Map(links.map((link) => [link.url, link])).values()];
}

// When a PR is read again. Your PR list (task.prs) is fresher: a change there means the PR
// changed. Running checks, sooner; a merged one until its deploy settles; a closed one, never.
function due(link, data, now, mine, focused) {
  const last = read.get(link.url);
  if (!last) return true;
  const age = now - last.at,
    sig = signature(mine, link);
  if (!data) return age > MINUTE;
  if (sig && sig !== last.sig) return true;
  if (data.state === "MERGED") return !deployFinal(data) && age > MINUTE;
  if (data.state === "CLOSED") return false;
  const checksRun = ["PENDING", "EXPECTED"].includes(
    data.commits?.nodes?.[0]?.commit?.statusCheckRollup?.state,
  );
  if (focused) return age > (checksRun ? 30000 : MINUTE);
  return age > (checksRun ? MINUTE : sig ? 5 * MINUTE : 2 * MINUTE);
}

const signature = (mine, link) => {
  const pr = mine.get(link.url.toLowerCase());
  return pr ? `${pr.updated}|${pr.ci}|${pr.review}|${pr.merged}|${pr.draft}` : null;
};

export async function refreshPrCards(now = Date.now()) {
  const byUrl = shared("task.prCards")?.byUrl ?? {},
    links = linkedPrs();
  const mine = new Map((shared("task.prs")?.list ?? []).map((pr) => [pr.url.toLowerCase(), pr]));
  const focus = focusedTerminal(),
    focused = focus ? linksOf(focus).pr?.link.url : null;
  const todo = links.filter((link) => due(link, byUrl[link.url], now, mine, link.url === focused));
  const got = todo.length ? await fetchPrs(todo) : [];
  const next = Object.fromEntries(
    links.filter((l) => l.url in byUrl).map((l) => [l.url, byUrl[l.url]]),
  );
  // A failed read (null) keeps what was read before.
  todo.forEach((link, i) => {
    read.set(link.url, { at: now, sig: signature(mine, link) });
    if (got[i] || !(link.url in next)) next[link.url] = got[i];
  });
  if (JSON.stringify(next) !== JSON.stringify(byUrl))
    setShared("task.prCards", { at: now, byUrl: next });
}
