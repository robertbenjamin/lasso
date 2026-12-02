// The Slack threads a thread of agents links, for its brief. Only links somebody typed into a
// prompt: no search, no channel reads. A thread is read as it is now through Claude's own Slack
// connector (bin/lasso-slack-thread). When it doesn't answer, the brief gets what an agent last
// read of it.

import { exec, shared, setShared, terminals } from "herdr";
import { bin, slackTs, readThread, linkedSlack } from "./lib/shared.js";
import { readSession } from "./titles.js";

const THREADS = 2; // Slack threads read for one brief
// A Slack thread is asked for again after this long. The connector is a Haiku call (about
// 6 s): it is asked only for a brief Haiku makes, at most this often, and after a failure
// twice as seldom each time, up to CONNECTOR_MAX.
const EVERY = 2 * 60000,
  CONNECTOR_EVERY = 10 * 60000,
  CONNECTOR_MAX = 4 * 60 * 60000;
const HEAD = 500, // of a long thread, its start (the ask)
  TAIL = 1000; // and its end (where it stands)

// Shared state this file writes:
//   task.slack  { [address]: { created, url, message } }  the Slack link each agent connected
//               (herdr-slack-link). Kept across /clear, which starts a transcript without it.

const checked = new Set(); // addresses read since Herdr started, so an idle agent is read once

// Only an agent at work runs herdr-slack-link, so only those are read again.
export async function refreshLinked() {
  const paths = shared("task.transcripts") ?? {},
    old = shared("task.slack") ?? {},
    next = {};
  for (const agent of terminals()) {
    const kept = old[agent.address]?.created === agent.created_ms ? old[agent.address] : null;
    const path = paths[agent.address];
    const read = path && (agent.status === "working" || !checked.has(agent.address));
    const found = read ? await linkedSlack(path).catch(() => null) : null;
    if (read) checked.add(agent.address);
    if (found || kept) next[agent.address] = found ? { created: agent.created_ms, ...found } : kept;
  }
  if (JSON.stringify(next) !== JSON.stringify(old)) setShared("task.slack", next);
}

// Kept between runs, so a quiet thread costs nothing: its links until an agent takes a new
// turn, and each Slack thread's text for EVERY.
const linksOf = new Map(); // root address → { key, links }
const read = new Map(); // url → { at, via, text, latest }
const connectorOff = new Map(); // url → { until, wait } after a failed connector read

// A long thread as its start and its end.
export const clipThread = (text) =>
  text.length <= HEAD + TAIL ? text : `${text.slice(0, HEAD)}\n[...]\n${text.slice(-TAIL)}`;

async function linksIn(members, paths) {
  const root = members[0].agent;
  // The thread the lead agent connected is the one: a message has none.
  const linked = shared("task.slack")?.[root.address];
  const key = [
    linked?.url,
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
  const links =
    linked?.created === root.created_ms
      ? linked.message
        ? []
        : slackLinks(linked.url)
      : slackLinks(typed.filter(Boolean).join("\n")).slice(0, THREADS);
  linksOf.set(root.address, { key, links });
  return links;
}

// Forgets the threads that are gone (`roots`: the root addresses alive now) and their links.
export function forgetGone(roots) {
  for (const root of linksOf.keys()) if (!roots.has(root)) linksOf.delete(root);
  const kept = new Set([...linksOf.values()].flatMap(({ links }) => links.map((link) => link.url)));
  for (const cache of [read, connectorOff])
    for (const url of cache.keys()) if (!kept.has(url)) cache.delete(url);
}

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

// One "name: text" line per message. Haiku copies the thread, and two copies can differ by a
// space: the count of messages is what tells a new reply.
export const connectorThread = (stdout) => {
  const text = stdout.trim();
  return { text, latest: `messages${text.split("\n").filter(Boolean).length}`, via: "connector" };
};

async function viaConnector(link, now) {
  const off = connectorOff.get(link.url);
  if (off && now < off.until) return null;
  const copied = await exec(bin("lasso-slack-thread"), [link.channel, link.ts], {
    timeout: 45000,
  }).catch(() => null);
  if (copied?.code === 0 && copied.stdout.trim()) {
    connectorOff.delete(link.url);
    return connectorThread(copied.stdout);
  }
  const wait = Math.min((off?.wait ?? CONNECTOR_EVERY / 2) * 2, CONNECTOR_MAX);
  connectorOff.set(link.url, { until: now + wait, wait });
  return null;
}

async function readNow(link, members, paths, connector, now) {
  const copied = connector && (await viaConnector(link, now));
  if (copied) return copied;
  // No connector: what an agent of the thread last read of it, free. Its length stands in for
  // "latest", so a longer read makes the brief fresh again.
  for (const { agent } of members) {
    const text = paths[agent.address] && (await readThread(paths[agent.address], link.ts));
    if (text) return { text, latest: `read${text.length}`, via: "transcript" };
  }
  return null;
}

// A connector read stands until the next brief Haiku makes: a free read of the same thread
// marks it another way, and that alone would make a new brief.
export function upToDate(kept, connector, now) {
  if (!kept) return false;
  if (kept.via === "connector") return !connector || now - kept.at < CONNECTOR_EVERY;
  return !connector && now - kept.at < EVERY;
}

// The thread's Slack threads as { threads: [{ url, text }], mark }. `mark` goes into the
// brief's print: it changes when a Slack thread gets a new reply. `connector`: Haiku makes a
// brief now, so the connector may be asked.
export async function threadSlack(members, paths, { connector = false, now = Date.now() } = {}) {
  const threads = [];
  for (const link of await linksIn(members, paths)) {
    let kept = read.get(link.url);
    if (!upToDate(kept, connector, now)) {
      const fresh = await readNow(link, members, paths, connector, now).catch(() => null);
      // A failed read keeps what was read before, and is tried again later.
      kept = { ...kept, ...fresh, at: now };
      read.set(link.url, kept);
    }
    if (kept.text)
      threads.push({ url: link.url, text: clipThread(kept.text), latest: kept.latest });
  }
  return { threads, mark: threads.map((thread) => `${thread.url}@${thread.latest}`).join("|") };
}
