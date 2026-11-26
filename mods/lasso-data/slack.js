// The Slack threads a thread of agents links, for its brief. Only links somebody typed into a
// prompt: no search, no channel reads. With a Slack token the thread is read as it is now;
// without one, as an agent last read it (lib/slack.js).

import { slackLinks, fetchSlackThread, readThread } from "./lib/shared.js";
import { readSession } from "./titles.js";

const THREADS = 2; // Slack threads read for one brief
const EVERY = 2 * 60000; // a Slack thread is asked for again after this long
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

async function readNow(link, members, paths) {
  const now = await fetchSlackThread(link);
  if (now) return now;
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
      const fresh = await readNow(link, members, paths).catch(() => null);
      // A failed read keeps what was read before, and is tried again after EVERY.
      kept = { ...kept, ...fresh, at: now };
      read.set(link.url, kept);
    }
    if (kept.text)
      threads.push({ url: link.url, text: clipThread(kept.text), latest: kept.latest });
  }
  return { threads, mark: threads.map((thread) => `${thread.url}@${thread.latest}`).join("|") };
}
