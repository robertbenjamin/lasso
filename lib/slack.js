// Slack threads, for the Context panel and for the Inbox's briefs. lasso never searches Slack
// or reads a channel's messages: only a thread somebody linked, and its channel's name.
// fetchSlackThread reads it as it is now, through Slack's API, with a token in $SLACK_TOKEN or
// ~/.config/herdr-app/slack-token (herdr-connect slack). Without one, readThread: what an
// agent already read of it (its transcript), as old as that read.
import { exec, readTextFile, appHome } from "herdr";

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

let slackToken;
async function readSlackToken() {
  const fromEnv = (await exec("printenv", ["SLACK_TOKEN"]).catch(() => null))?.stdout.trim();
  return fromEnv || ((await readTextFile(`${appHome()}/slack-token`).catch(() => "")) ?? "").trim();
}

// One call of Slack's Web API: its answer, or null (no token, no network, or Slack said no).
async function slackApi(method, params) {
  slackToken ??= await readSlackToken();
  if (!slackToken) return null;
  const query = Object.entries(params)
    .map(([key, value]) => `${key}=${encodeURIComponent(value)}`)
    .join("&");
  try {
    const response = await fetch(`https://slack.com/api/${method}?${query}`, {
      headers: { Authorization: `Bearer ${slackToken}` },
    });
    const answer = await response.json();
    return answer?.ok ? answer : null;
  } catch {
    return null;
  }
}

// Kept while the mod runs: names and places don't change often.
const names = new Map(), // user id -> name
  places = new Map(); // channel id -> where

async function nameOf(user) {
  if (!names.has(user)) {
    const found = (await slackApi("users.info", { user }))?.user;
    names.set(user, found?.profile?.display_name || found?.real_name || found?.name || "someone");
  }
  return names.get(user);
}

// "#deploys", "DM with Ana" or "group DM".
async function whereOf(channel) {
  if (!places.has(channel)) {
    const found = (await slackApi("conversations.info", { channel }))?.channel;
    const where = !found
      ? null
      : found.is_im
        ? `DM with ${await nameOf(found.user)}`
        : found.is_mpim
          ? "group DM"
          : `#${found.name}`;
    if (where) places.set(channel, where);
    return where;
  }
  return places.get(channel);
}

const replies = (channel, ts) => slackApi("conversations.replies", { channel, ts, limit: 200 });

// A Slack thread as it is now, as { text, where, latest }: one "name: text" line per message,
// oldest first, a line break inside a message as " ⏎ ", and the ts of the newest message.
// A link to a reply reads its thread. Null without a token, or when Slack says no.
export async function fetchSlackThread(url) {
  const channel = /archives\/([A-Z0-9]+)\//.exec(url)?.[1];
  const ts = /thread_ts=(\d{10}\.\d{6})/.exec(url)?.[1] ?? slackTs(url);
  if (!channel || !ts) return null;
  let answer = await replies(channel, ts);
  const top = answer?.messages?.[0];
  if (top?.thread_ts && top.thread_ts !== top.ts) answer = await replies(channel, top.thread_ts);
  const messages = answer?.messages ?? [];
  if (!messages.length) return null;
  const lines = [];
  for (const message of messages) {
    const name = message.user
      ? await nameOf(message.user)
      : (message.bot_profile?.name ?? message.username ?? "someone");
    let text = message.text ?? "";
    for (const [mention, user] of text.matchAll(/<@([UW][A-Z0-9]+)>/g))
      text = text.replaceAll(mention, `@${await nameOf(user)}`);
    lines.push(`${name}: ${text.replace(/\s*\n\s*/g, " ⏎ ")}`);
  }
  return { text: lines.join("\n"), where: await whereOf(channel), latest: messages.at(-1).ts };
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
