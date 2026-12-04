// GitHub says when a PR an agent works on changes (github.com's event streams, read with
// `gh event listen`), so lasso reads it then and not on a timer. A mod cannot read a program
// that keeps running: exec returns when the program exits, after 10 minutes at most. So each
// PR is one gh that waits for one event, 9 minutes at most, and then starts again.
// Without events (an older gh, an account or a host that has none) the timers in pr.js go on
// alone. When Herdr quits, a waiting gh ends by its own timeout.

import { exec } from "herdr";

const EVENTS = [
  "com.github.pull_request.review.submitted.v1",
  "com.github.pull_request.state.changed.v1",
  "com.github.pull_request.head.changed.v1",
  "com.github.pull_request.merge_conflict.v1",
  "com.github.pull_request.check_suite.status.changed.v1",
].join(",");
const MINUTE = 60000;
const LISTEN_MINUTES = 9;
export const MAX_HEARD = 10; // each waiting gh holds about 45 MB
// gh is attached again about a second after it starts: a read after that misses nothing.
const ATTACH_MS = 2000;

const hearing = new Set(); // lowercase URLs with a gh waiting
const notBefore = new Map(); // lowercase URL → when to try it again

const lower = (url) => url.toLowerCase();

export const hears = (url) => hearing.has(lower(url));
export const hearsAny = () => hearing.size > 0;

// What one gh run says. Exit 8 is its own timeout. gh retries what can pass (the network, a
// server error), so one that fails at once was refused: no events for this PR.
export function outcome(result, ms) {
  if (result?.code === 0) return "event";
  if (result?.code === 8) return "quiet";
  return ms < 5000 ? "refused" : "failed";
}

async function hear(cx, url, wanted, changed) {
  const key = lower(url);
  hearing.add(key);
  try {
    while (wanted().some((other) => lower(other) === key)) {
      const started = Date.now();
      const result = await exec(
        "gh",
        [
          "event",
          "listen",
          "--resource",
          url,
          "--event",
          EVENTS,
          "--timeout",
          `${LISTEN_MINUTES}m`,
        ],
        { timeout: (LISTEN_MINUTES + 0.5) * MINUTE },
      ).catch(() => null);
      const said = outcome(result, Date.now() - started);
      // The next gh starts first: events are not replayed.
      if (said === "event") cx.sleep(ATTACH_MS).then(() => changed(url));
      else if (said !== "quiet") {
        notBefore.set(key, Date.now() + (said === "refused" ? 60 : 1) * MINUTE);
        return;
      }
    }
  } finally {
    hearing.delete(key);
  }
}

// Starts a listener for each wanted PR that has none. `wanted`: the URLs to hear now, asked
// again after every event. `changed(url)`: called when GitHub says a PR changed.
export function hearPrs(cx, wanted, changed) {
  for (const url of wanted())
    if (!hears(url) && Date.now() >= (notBefore.get(lower(url)) ?? 0))
      hear(cx, url, wanted, changed);
}
