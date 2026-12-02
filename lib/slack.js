// Slack threads, for the Context panel and for the Inbox's briefs. lasso never searches Slack
// or reads a channel's messages: only a thread somebody linked, and its channel's name.
// readThread is what an agent already read of it (its transcript): free, but as old as that
// read. mods/lasso-data also reads a thread as it is now, through the Slack connector
// (bin/lasso-slack-thread).
import { exec } from "herdr";

// "p1793274803396029" -> "1793274803.396029", the ts Slack's API and the MCP tools use.
export const slackTs = (url) => /\/p(\d{10})(\d{6})/.exec(url)?.slice(1).join(".") ?? null;

// The lines of `path` that hold any of `texts`.
const grepLines = async (path, ...texts) =>
  (
    (await exec("grep", ["-F", ...texts.flatMap((text) => ["-e", text]), path]).catch(() => null))
      ?.stdout ?? ""
  ).split("\n");

// The text of the latest slack_read_thread call on the thread `ts` in the transcript, or null
// when the agent never read it.
export async function readThread(path, ts) {
  const [call] = (await grepLines(path, `"message_ts":"${ts}"`))
    .reverse()
    .flatMap((line) => [...line.matchAll(/"id":"(toolu_\w+)","name":"[^"]*slack_read_thread"/g)])
    .map((match) => match[1]);
  if (!call) return null;
  for (const line of await grepLines(path, `"tool_use_id":"${call}"`)) {
    let entry;
    try {
      entry = JSON.parse(line);
    } catch {
      continue;
    }
    const block = entry.message?.content?.find?.((b) => b.tool_use_id === call);
    let text = typeof block?.content === "string" ? block.content : block?.content?.[0]?.text;
    try {
      text = JSON.parse(text).messages ?? text;
    } catch {}
    if (typeof text === "string" && !block.is_error) return text;
  }
  return null;
}

// A Slack message link, a reply's thread_ts included.
export const SLACK_URL = /https:\/\/[a-z0-9-]+\.slack\.com\/archives\/[A-Z0-9]+\/p\d{16}[^\s)>"']*/;
// What the Link Slack button and New work ask an agent. herdr-agents.md tells it what to do.
export const linkAsk = (url) => `Connect this Slack link to this work: ${url}`;
export const UNLINK_ASK = "Unlink the Slack thread from this work";

// What bin/herdr-slack-link prints. The newest one in a transcript is the agent's Slack link.
const LINKED = /Linked Slack (thread|message): (https:\/\/\S+)|Unlinked Slack/g;
const UNLINKED = "Unlinked Slack";
const COMMAND = "herdr-slack-link";

const blocksOf = (line) => {
  try {
    const content = JSON.parse(line).message?.content;
    return Array.isArray(content) ? content : [];
  } catch {
    return [];
  }
};
const textOf = (block) =>
  typeof block.content === "string"
    ? block.content
    : (block.content ?? []).map((part) => part.text ?? "").join("\n");

// The Slack link in transcript `lines` as { url, message }, or null. Unlinked: { url: null }. Only the output of the
// agent's own herdr-slack-link call counts: `hc read` of a child shows the child's line too.
export function linkedIn(lines) {
  const calls = new Set();
  let found = null;
  for (const block of lines.flatMap(blocksOf)) {
    if (block.type === "tool_use" && String(block.input?.command ?? "").includes(COMMAND))
      calls.add(block.id);
    if (block.type !== "tool_result" || block.is_error || !calls.has(block.tool_use_id)) continue;
    const match = [...textOf(block).matchAll(LINKED)].at(-1);
    if (match) found = { url: match[2] ?? null, message: match[1] === "message" };
  }
  return found;
}

export const linkedSlack = async (path) =>
  linkedIn(await grepLines(path, COMMAND, "Linked Slack ", UNLINKED));
