// An agent's links: the Linear ticket, the GitHub PR and the Slack thread it works on, one of
// each. A slot is linked (the agent's terminal label link.<slot>, set by bin/herdr-link),
// unlinked (the label is "none") or detected (task.links, from mods/lasso-data). The Context
// panel and the sidebar read an agent's links with linksOf.
import { shared } from "herdr";
import { prForBranch } from "./git.js";

export const SLOTS = ["ticket", "pr", "slack"];
const SLOT_OF = { issue: "ticket", pr: "pr", review: "pr", slack: "slack" };

export const URL_RE = String.raw`https://(linear\.app/[a-z0-9-]+/(issue|project|document|review)/[A-Za-z0-9-]+|github\.com/[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+/pull/[0-9]+|[a-z0-9-]+\.slack\.com/archives/[A-Z0-9]+/p[0-9]+)`;
// A ticket ID in prose. Capitals only, unlike TICKET (lib/git.js): "utf-8" is no ticket.
export const PROSE_TICKET = /\b[A-Z]{2,6}-\d+\b/;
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
  // Linear's page for a GitHub PR: bin/lasso-review-pr finds the PR.
  if (
    (match = /^https:\/\/linear\.app\/[^/]+\/review\/(?:[A-Za-z0-9-]+-)?[0-9a-f]{12}(?![\w-])/.exec(
      url,
    ))
  )
    return { kind: "review", key: match[0], url: match[0] };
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

// The links in a prompt, each once, then its bare ticket IDs.
export function startLinks(prompt) {
  const links = new Map();
  for (const url of prompt.match(new RegExp(URL_RE, "g")) ?? []) {
    const link = parse(url);
    if (link && !links.has(link.key)) links.set(link.key, link);
  }
  for (const id of prompt.match(new RegExp(PROSE_TICKET, "g")) ?? [])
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
    PROSE_TICKET.exec(title)?.[0] ??
    null;
  return { ticket, pr, slack: first("slack")?.url ?? null };
}

// `issues`: task.issues' byId. A bare ID that Linear doesn't know ("UTF-8", "SHA-256") is no ticket.
export const unknownTicket = (link, issues) =>
  link.kind === "issue" && !link.url && Boolean(issues[link.key]) && !issues[link.key].data;

// Null for a bare ID that Linear has not been asked about (no API key).
export const issueUrl = (link, issues) => link.url ?? issues[link.key]?.data?.url ?? null;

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
