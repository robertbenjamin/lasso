// Linear tickets, for the Context panel and for the Inbox's briefs (mods/lasso-data/tickets.js). A Linear API key in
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

// In the order of `ids`: the issue, null for an ID Linear doesn't know, undefined when its
// request failed. One request per ID, all at once: Linear answers nothing at all for a request
// with one unknown ID ("SHA-256" in a prompt). Null when there is no key.
export async function fetchIssues(ids) {
  linearKey ??= await readLinearKey();
  if (!linearKey) return null;
  return Promise.all(
    ids.map(async (id) => {
      try {
        const response = await fetch("https://api.linear.app/graphql", {
          method: "POST",
          headers: { Authorization: linearKey, "Content-Type": "application/json" },
          body: JSON.stringify({ query: `{ issue(id: "${id}") { ${ISSUE_FIELDS} } }` }),
        });
        const body = await response.json();
        return body.data?.issue ?? (body.errors ? null : undefined);
      } catch {
        return undefined;
      }
    }),
  );
}
