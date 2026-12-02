// The Slack threads a thread of agents links, for its brief. Only the link its agent connected
// (herdr-slack-link) or links somebody typed into a prompt: no search. A thread is read as it
// is now through Slack's API (lib/slack.js), else what an agent last read of it.

import {
  slackTs,
  readThread,
  fetchSlackThread,
  savedSlackLinks,
  slackLinkOf,
  SLACK_URL,
} from "./lib/shared.js";
import { readSession } from "./titles.js";

const THREADS = 2; // Slack threads read for one brief
const EVERY = 60000; // a Slack thread is read again after this long
const HEAD = 500, // of a long thread, its start (the ask)
  TAIL = 1000; // and its end (where it stands)

// Kept between runs, so a quiet thread costs nothing: its links until an agent takes a new
// turn, and each Slack thread's text for EVERY.
const linksOf = new Map(); // root address → { key, links }
const read = new Map(); // url → { at, text, latest }

// A long thread as its start and its end.
export const clipThread = (text) =>
  text.length <= HEAD + TAIL ? text : `${text.slice(0, HEAD)}\n[...]\n${text.slice(-TAIL)}`;

async function linksIn(members, paths) {
  const root = members[0].agent;
  // The Slack link the lead agent connected is the one (herdr-slack-link).
  const linked = slackLinkOf(await savedSlackLinks(), root);
  const key = [
    JSON.stringify(linked),
    ...members.map(({ agent }) => `${agent.address}:${agent.created_ms}:${agent.turn}`),
  ].join("|");
  const kept = linksOf.get(root.address);
  if (kept?.key === key) return kept.links;
  const sessions = await Promise.all(
    members.map(({ agent }) =>
      paths[agent.address] ? readSession(paths[agent.address]).catch(() => null) : null,
    ),
  );
  const typed = sessions.flatMap((session) => [session?.opening, ...(session?.prompts ?? [])]);
  let links = slackLinks(typed.filter(Boolean).join("\n")).slice(0, THREADS);
  if (linked) links = linked.url ? slackLinks(linked.url) : [];
  linksOf.set(root.address, { key, links });
  return links;
}

// Forgets the threads that are gone (`roots`: the root addresses alive now) and their links.
export function forgetGone(roots) {
  for (const root of linksOf.keys()) if (!roots.has(root)) linksOf.delete(root);
  const kept = new Set([...linksOf.values()].flatMap(({ links }) => links.map((link) => link.url)));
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

async function readNow(link, members, paths) {
  const fresh = await fetchSlackThread(link.url);
  if (fresh) return fresh;
  // No token: what an agent of the thread last read of it. Its length stands in for "latest",
  // so a longer read makes the brief fresh again.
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
  for (const link of await linksIn(members, paths)) {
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
