// Shared state this file writes:
//   task.slackChannels  { [channel id]: { name } | { failed: at } }  the name of each Slack
//                       channel an agent links ("#name", "DM with Ana"), kept for good.
// Read through Claude's Slack connector (bin/lasso-ask), once per channel. A failure (no
// connector, no access) waits a day before the next try.

import { terminals, shared, setShared, exec } from "herdr";
import { bin, linksOf } from "./lib/shared.js";

const DAY = 86400000;
const TOOL = "mcp__claude_ai_Slack__slack_read_channel";
const PROMPT = `Call ${TOOL} once with the channel id you are given, limit 1, response_format concise, and use only its "Channel:" line. Reply with one line and nothing else: a channel as its #name, a DM as "DM with <their name>", a group DM as "group DM". If the tool is missing or fails, reply with exactly: FAILED`;
// The name in Claude's answer, or null: anything else (an error, a message's text) is a failure.
const NAME = /^(#[\w.-]{1,80}|DM with [^\n]{1,60}|group DM)$/;
export const channelName = (answer) => (NAME.test(answer ?? "") ? answer : null);

export const channelOf = (url) => /\/archives\/([A-Z0-9]+)\//.exec(url ?? "")?.[1] ?? null;

// The channels linked now, as a string: render() wakes the job when it changes.
export const linkedChannels = () =>
  [...new Set(terminals().map((agent) => channelOf(linksOf(agent).slack?.url)))]
    .filter(Boolean)
    .join(",");

export async function refreshChannels(now = Date.now()) {
  const known = shared("task.slackChannels") ?? {};
  const due = linkedChannels()
    .split(",")
    .filter((id) => id && !known[id]?.name && !(now - (known[id]?.failed ?? 0) < DAY));
  for (const id of due) {
    const result = await exec(bin("lasso-ask"), ["--tools", TOOL, PROMPT, id]).catch(() => null);
    const name = result?.code === 0 ? channelName(result.stdout.trim()) : null;
    const entry = name ? { name } : { failed: now };
    setShared("task.slackChannels", { ...shared("task.slackChannels"), [id]: entry });
  }
}
