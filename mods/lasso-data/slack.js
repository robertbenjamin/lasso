// The Slack threads a thread of agents links, for its brief. Only links somebody typed into a
// prompt: no search, no channel reads. A thread is read as it is now, with a Slack token
// (lib/slack.js) or else through Claude's own Slack connector (bin/lasso-slack-thread). When
// neither answers, the brief gets what an agent last read of it.

import { exec } from "herdr";
import { bin, slackLinks, fetchSlackThread, readThread } from "./lib/shared.js";
import { readSession } from "./titles.js";

const THREADS = 2; // Slack threads read for one brief
// A Slack thread is asked for again after this long. The connector is a Haiku call (about
// 6 s), so it is asked less often than Slack's own API.
const EVERY = 2 * 60000,
  CONNECTOR_EVERY = 10 * 60000;
const HEAD = 500, // of a long thread, its start (the ask)
  TAIL = 1000; // and its end (where it stands)

// Kept between runs, so a quiet thread costs nothing: its links until an agent takes a new
// turn, and each Slack thread's text for EVERY.
const linksOf = new Map(); // root address → { key, links }
const read = new Map(); // url → { at, every, text, latest }

// A long thread as its start and its end.
export const clipThread = (text) =>
  text.length <= HEAD + TAIL ? text : `${text.slice(0, HEAD)}\n[...]\n${text.slice(-TAIL)}`;

async function linksIn(members, paths) {
  const root = members[0].agent;
  const key = members
    .map(({ agent }) => `${agent.address}:${agent.created_ms}:${agent.turn}`)
    .join("|");
  const kept = linksOf.get(root.address);
  if (kept?.key === key) return kept.links;
  const sessions = await Promise.all(
    members.map(({ agent }) =>
      paths[agent.address] ? readSession(paths[agent.address]).catch(() => null) : null,
    ),
  );
  const typed = sessions.flatMap((session) => [session?.opening, ...(session?.prompts ?? [])]);
  const links = slackLinks(typed.filter(Boolean).join("\n")).slice(0, THREADS);
  linksOf.set(root.address, { key, links });
  return links;
}

// One "name: text" line per message. Haiku copies the thread, and two copies can differ by a
// space: the count of messages is what tells a new reply.
export const connectorThread = (stdout) => {
  const text = stdout.trim();
  return {
    text,
    latest: `messages${text.split("\n").filter(Boolean).length}`,
    every: CONNECTOR_EVERY,
  };
};

async function readNow(link, members, paths) {
  const now = await fetchSlackThread(link);
  if (now) return now;
  const copied = await exec(bin("lasso-slack-thread"), [link.channel, link.ts], {
    timeout: 45000,
  }).catch(() => null);
  if (copied?.code === 0 && copied.stdout.trim()) return connectorThread(copied.stdout);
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
    if (!kept || now - kept.at >= (kept.every ?? EVERY)) {
      const fresh = await readNow(link, members, paths).catch(() => null);
      // A failed read keeps what was read before, and is tried again later.
      kept = { every: CONNECTOR_EVERY, ...kept, ...fresh, at: now };
      read.set(link.url, kept);
    }
    if (kept.text)
      threads.push({ url: link.url, text: clipThread(kept.text), latest: kept.latest });
  }
  return { threads, mark: threads.map((thread) => `${thread.url}@${thread.latest}`).join("|") };
}
