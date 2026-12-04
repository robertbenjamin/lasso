// An agent's links: the Linear ticket, the GitHub PR and the Slack thread it works on, one of
// each. A slot is linked (the agent's terminal label link.<slot>, set by bin/herdr-link),
// unlinked (the label is "none") or detected (task.links, from mods/lasso-data). The Context
// panel, the sidebar and the Inbox all read an agent's links with linksOf.
import { shared } from "herdr";
import { prForBranch } from "./git.js";

export const SLOTS = ["ticket", "pr", "slack"];
const SLOT_OF = { issue: "ticket", pr: "pr", slack: "slack" };

export const URL_RE = String.raw`https://(linear\.app/[a-z0-9-]+/(issue|project|document)/[A-Za-z0-9-]+|github\.com/[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+/pull/[0-9]+|[a-z0-9-]+\.slack\.com/archives/[A-Z0-9]+/p[0-9]+)`;
const BARE_TICKET = /^[A-Z]{2,6}-\d+$/;
// A branch's ticket starts it or follows a "/": "abc-12-fix", "me/ABC-12", not "release-2024-10".
const IN_BRANCH = /(?:^|\/)([a-z]{2,6}-\d+)(?=-|$)/i;

// A link as { kind, key, url, ... }, or null. A bare ticket ID ("ABC-12") has no url.
export function parse(url) {
  let match;
  if (BARE_TICKET.test(url ?? "")) return { kind: "issue", key: url, url: null };
  if ((match = /^(https:\/\/linear\.app\/[^/]+\/issue\/([A-Za-z]+-\d+))/.exec(url)))
    return { kind: "issue", key: match[2].toUpperCase(), url: match[1] };
  if ((match = /linear\.app\/[^/]+\/(?:project|document)\/(.+)$/.exec(url))) {
    const name = match[1].replace(/-[0-9a-f]{8,}$/, "").replace(/-/g, " ");
    return { kind: "doc", key: url, url, title: name.charAt(0).toUpperCase() + name.slice(1) };
  }
  // Only these characters in owner and repo: fetchPrs puts them in a GraphQL query.
  if ((match = /github\.com\/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)\/pull\/(\d+)/.exec(url))) {
    const [, owner, repo, number] = match;
    return {
      kind: "pr",
      key: `${owner}/${repo}#${number}`.toLowerCase(),
      url: `https://github.com/${owner}/${repo}/pull/${number}`,
      repo,
      number: Number(number),
    };
  }
  if ((match = /\/archives\/[A-Z0-9]+\/p(\d{10})\d{6}/.exec(url)))
    return { kind: "slack", key: url, url, at: Number(match[1]) * 1000 };
  return null;
}

// The slot a link goes in, or null.
export const slotOf = (url) => SLOT_OF[parse(url)?.kind] ?? null;

// The links in a prompt, each once. Bare ticket IDs count in uppercase only: "ABC-4601", not "utf-8".
export function startLinks(prompt) {
  const links = new Map();
  for (const url of prompt.match(new RegExp(URL_RE, "g")) ?? []) {
    const link = parse(url);
    if (link && !links.has(link.key)) links.set(link.key, link);
  }
  for (const id of prompt.match(/\b[A-Z]{2,6}-\d+\b/g) ?? [])
    if (!links.has(id)) links.set(id, { kind: "issue", key: id, url: null });
  return [...links.values()];
}

// What an agent works on, as lasso finds it ({ ticket, pr, slack }: a link or a bare ticket
// ID, else null). `start`: the links of its first prompt. `prs`: your PRs (lib/prs.js); `made`:
// the PR links its session made; `asked`: the ticket its prompts name (task.titles).
// The PR: the branch's, else the newest it made, else one its first prompt names.
// The ticket: one its first prompt links, the branch's, one it names, else its PR's title's.
export function detectLinks({ start = [], branch, repo, prs = [], made = [], asked }) {
  const links = start.map(parse).filter(Boolean);
  const first = (kind, has = () => true) => links.find((l) => l.kind === kind && has(l));
  const madePr = [...made].reverse().find((url) => prs.some((pr) => pr.url === url));
  const pr = prForBranch(prs, branch, repo)?.url ?? madePr ?? first("pr")?.url ?? null;
  const title = prs.find((p) => p.url === pr)?.title ?? "";
  const ticket =
    first("issue", (l) => l.url)?.url ??
    IN_BRANCH.exec(branch ?? "")?.[1]?.toUpperCase() ??
    first("issue")?.key ??
    asked ??
    /\b([A-Z]{2,6}-\d+)\b/.exec(title)?.[1] ??
    null;
  return { ticket, pr, slack: first("slack")?.url ?? null };
}

// The agent's links as { ticket, pr, slack }: each { url, link, linked } or null. `url` is the
// label's or detected value (a bare ticket ID too), `link` it parsed, `linked` true when set by
// hand. `detected`: task.links.
export function linksOf(agent, detected = shared("task.links") ?? {}) {
  const found = detected[agent?.address];
  const own = found && found.created === agent?.created_ms ? found : {};
  const labels = agent?.labels ?? {};
  return Object.fromEntries(
    SLOTS.map((slot) => {
      const label = labels[`link.${slot}`];
      const url = label === "none" ? null : (label ?? own[slot] ?? null);
      const link = url ? parse(url) : null;
      return [slot, link ? { url, link, linked: Boolean(label) } : null];
    }),
  );
}
