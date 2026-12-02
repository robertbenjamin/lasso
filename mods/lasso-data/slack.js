// The Slack threads of a thread of agents, for its brief: each agent's Slack link
// (lib/links.js). Each as an agent of the thread last read it: lasso itself never calls Slack.

import { slackTs, readThread, linksOf, SLACK_URL } from "./lib/shared.js";

const THREADS = 2; // Slack threads read for one brief
const EVERY = 2 * 60000; // a Slack thread is read again after this long
const HEAD = 500, // of a long thread, its start (the ask)
  TAIL = 1000; // and its end (where it stands)

// Each Slack thread's text, kept for EVERY, so a quiet thread costs nothing.
const read = new Map(); // url → { at, text, latest }

// A long thread as its start and its end.
export const clipThread = (text) =>
  text.length <= HEAD + TAIL ? text : `${text.slice(0, HEAD)}\n[...]\n${text.slice(-TAIL)}`;

const linksIn = (members) =>
  slackLinks(
    members
      .map(({ agent }) => linksOf(agent).slack?.url)
      .filter(Boolean)
      .join("\n"),
  ).slice(0, THREADS);

// Forgets the Slack threads no live agent links any more (`agents`: the live ones).
export function forgetGone(agents) {
  const kept = new Set(agents.map((agent) => linksOf(agent).slack?.url).filter(Boolean));
  for (const url of read.keys()) if (!kept.has(url)) read.delete(url);
}

// The Slack threads a text links, as [{ url, channel, ts }], each thread once. A link to a
// reply names its thread in `thread_ts`: that thread is the one meant.
export function slackLinks(text) {
  const found = new Map();
  for (const [link] of (text ?? "").matchAll(new RegExp(SLACK_URL, "g"))) {
    const url = link.split("?")[0],
      channel = /archives\/([A-Z0-9]+)/.exec(url)[1];
    const ts = /thread_ts=(\d{10}\.\d{6})/.exec(link)?.[1] ?? slackTs(url);
    if (!found.has(`${channel}:${ts}`)) found.set(`${channel}:${ts}`, { url, channel, ts });
  }
  return [...found.values()];
}

// What an agent of the thread last read of it. Its length stands in for "latest", so a longer
// read makes the brief fresh again.
async function readNow(link, members, paths) {
  for (const { agent } of members) {
    const text = paths[agent.address] && (await readThread(paths[agent.address], link.ts));
    if (text) return { text, latest: `read${text.length}` };
  }
  return null;
}

// The thread's Slack threads as { threads: [{ url, text }], mark }. `mark` goes into the
// brief's print: it changes when a Slack thread gets a new reply.
export async function threadSlack(members, paths, now = Date.now()) {
  const threads = [];
  for (const link of linksIn(members)) {
    let kept = read.get(link.url);
    if (!kept || now - kept.at >= EVERY) {
      // A failed read keeps what was read before, and is tried again later.
      const fresh = await readNow(link, members, paths).catch(() => null);
      kept = { ...kept, ...fresh, at: now };
      read.set(link.url, kept);
    }
    if (kept.text)
      threads.push({ url: link.url, text: clipThread(kept.text), latest: kept.latest });
  }
  return { threads, mark: threads.map((thread) => `${thread.url}@${thread.latest}`).join("|") };
}
