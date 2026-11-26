// Slack threads, for the Context panel and for the Inbox's briefs. lasso never searches Slack
// or reads a channel: only a thread somebody linked. Two ways to read one:
//   readThread        what an agent already read of it (its transcript). Free, but as old as
//                     that read.
//   fetchSlackThread  the thread as it is now, with a Slack token in $SLACK_TOKEN or
//                     ~/.config/herdr-app/slack-token (it needs channels:history, and
//                     groups:history for private channels). Without a token nothing is asked.
import { exec, appHome, readTextFile } from "herdr";

// "p1793274803396029" -> "1793274803.396029", the ts Slack's API and the MCP tools use.
export const slackTs = (url) => /\/p(\d{10})(\d{6})/.exec(url)?.slice(1).join(".") ?? null;

// The Slack threads a text links, as [{ url, channel, ts }], each thread once. A link to a
// reply names its thread in `thread_ts`: that thread is the one meant.
const SLACK_LINK =
  /https:\/\/[a-z0-9-]+\.slack\.com\/archives\/([A-Z0-9]+)\/p\d{16}(?:\?[^\s)>"']*thread_ts=(\d{10}\.\d{6}))?/g;
export function slackLinks(text) {
  const found = new Map();
  for (const match of (text ?? "").matchAll(SLACK_LINK)) {
    const url = match[0].split("?")[0];
    const ts = match[2] ?? slackTs(url);
    if (!found.has(`${match[1]}:${ts}`))
      found.set(`${match[1]}:${ts}`, { url, channel: match[1], ts });
  }
  return [...found.values()];
}

const grepLines = async (text, path) =>
  ((await exec("grep", ["-F", text, path]).catch(() => null))?.stdout ?? "").split("\n");

// The text of the latest slack_read_thread call on the thread `ts` in the transcript, or null
// when the agent never read it.
export async function readThread(path, ts) {
  const [call] = (await grepLines(`"message_ts":"${ts}"`, path))
    .reverse()
    .flatMap((line) => [...line.matchAll(/"id":"(toolu_\w+)","name":"[^"]*slack_read_thread"/g)])
    .map((match) => match[1]);
  if (!call) return null;
  for (const line of await grepLines(`"tool_use_id":"${call}"`, path)) {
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

let slackToken;
async function readSlackToken() {
  const fromEnv = (await exec("printenv", ["SLACK_TOKEN"]).catch(() => null))?.stdout.trim();
  return fromEnv || ((await readTextFile(`${appHome()}/slack-token`).catch(() => "")) ?? "").trim();
}

// Slack's messages of one thread as { text, latest }: one line per message, oldest first,
// and the ts of the newest one. Null for an empty or failed answer.
export function threadText(answer) {
  const messages = answer?.ok && Array.isArray(answer.messages) ? answer.messages : [];
  if (!messages.length) return null;
  const line = (message) =>
    `${message.user_name ?? message.username ?? message.user ?? "someone"}: ${(message.text ?? "").replace(/\s+/g, " ").trim()}`;
  return { text: messages.map(line).join("\n"), latest: messages.at(-1).ts ?? null };
}

// The thread as it is now, or null: no token, no network, or Slack said no.
export async function fetchSlackThread({ channel, ts }) {
  slackToken ??= await readSlackToken();
  if (!slackToken) return null;
  try {
    const response = await fetch(
      `https://slack.com/api/conversations.replies?channel=${channel}&ts=${ts}&limit=100`,
      { headers: { Authorization: `Bearer ${slackToken}` } },
    );
    return threadText(await response.json());
  } catch {
    return null;
  }
}
