// Slack threads, for the Context panel and for the Inbox's briefs. lasso never searches Slack
// or reads a channel's messages: only a thread somebody linked, and its channel's name.
// readThread is what an agent already read of it (its transcript): free, but as old as that
// read. mods/lasso-data also reads a thread as it is now, through the Slack connector
// (bin/lasso-slack-thread).
import { exec, readTextFile, appHome } from "herdr";
import { bin } from "./config.js";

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

// An "in: <where>" line, then one "name: text" line per message. Haiku copies the thread, and
// two copies can differ by a space: the count of messages is what tells a new reply.
export const connectorThread = (stdout) => {
  const [, where = null, text] = /^(?:in: (.*)\n)?([\s\S]*)$/.exec(stdout.trim());
  const count = text.split("\n").filter(Boolean).length;
  return { text, where, latest: `messages${count}`, via: "connector" };
};

// A Slack thread as it is now, through the connector (about 7 s): { text, where, latest }, or
// null when it can't be read.
export async function readSlackThread(url) {
  const channel = /archives\/([A-Z0-9]+)\/p\d{16}/.exec(url)?.[1];
  if (!channel) return null;
  const copied = await exec(bin("lasso-slack-thread"), [channel, slackTs(url)], {
    timeout: 45000,
  }).catch(() => null);
  return copied?.code === 0 && copied.stdout.trim() ? connectorThread(copied.stdout) : null;
}

// A Slack message link, a reply's thread_ts included.
export const SLACK_URL = /https:\/\/[a-z0-9-]+\.slack\.com\/archives\/[A-Z0-9]+\/p\d{16}[^\s)>"']*/;
// What the Link Slack button and New work ask an agent. herdr-agents.md tells it what to do.
export const linkAsk = (url) => `Connect this Slack link to this work: ${url}`;

// The Slack link each agent connected (bin/herdr-slack-link): { [address]: { created, url,
// message } }, url null when it unlinked Slack.
export async function savedSlackLinks() {
  const text = await readTextFile(`${appHome()}/slack-links.json`).catch(() => null);
  try {
    return text ? JSON.parse(text) : {};
  } catch {
    return {};
  }
}
// The agent's own entry in `links`, or null. One from an earlier agent at its address is not.
export const slackLinkOf = (links, agent) =>
  links[agent.address]?.created === agent.created_ms ? links[agent.address] : null;
