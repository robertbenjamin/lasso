// Linear tickets, for the Context panel and for the Inbox's briefs. A Linear API key in
// $LINEAR_API_KEY or ~/.config/herdr-app/linear-key turns this on; without one nothing is asked.
import { exec, appHome, readTextFile } from "herdr";

const ISSUE = "identifier title url state { name type color }";
const ISSUE_FIELDS = `${ISSUE} parent { ${ISSUE} } project { name url }
  relations { nodes { type relatedIssue { ${ISSUE} } } } inverseRelations { nodes { type issue { ${ISSUE} } } }
  children { nodes { state { type } } }`;

let linearKey;
async function readLinearKey() {
  const fromEnv = (await exec("printenv", ["LINEAR_API_KEY"]).catch(() => null))?.stdout.trim();
  return fromEnv || (await readTextFile(`${appHome()}/linear-key`).catch(() => "")).trim();
}

// In the order of `ids`, null for an ID Linear doesn't know. Null when there is no key or no network.
export async function fetchIssues(ids) {
  linearKey ??= await readLinearKey();
  if (!linearKey) return null;
  const query = `{ ${ids.map((id, i) => `i${i}: issue(id: "${id}") { ${ISSUE_FIELDS} }`).join(" ")} }`;
  try {
    const response = await fetch("https://api.linear.app/graphql", {
      method: "POST",
      headers: { Authorization: linearKey, "Content-Type": "application/json" },
      body: JSON.stringify({ query }),
    });
    const data = (await response.json()).data ?? {};
    return ids.map((_, i) => data[`i${i}`] ?? null);
  } catch {
    return null;
  }
}

// A ticket as a brief reads it: where it stands and what still blocks it. An open blocker is
// a ticket that "blocks" this one and is neither done nor cancelled.
export function ticketLine(issue) {
  const blockers = (issue.inverseRelations?.nodes ?? [])
    .filter((relation) => relation.type === "blocks" && relation.issue)
    .map((relation) => relation.issue)
    .filter((blocker) => !["completed", "canceled"].includes(blocker.state?.type));
  return {
    id: issue.identifier,
    title: issue.title ?? "",
    state: issue.state?.name ?? "",
    blockedBy: blockers.map(
      (blocker) => `${blocker.identifier} (${blocker.state?.name ?? "open"})`,
    ),
  };
}
