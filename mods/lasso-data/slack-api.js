// A Slack thread as it is now, through Slack's own API, with a token in $SLACK_TOKEN or
// ~/.config/herdr-app/slack-token (it needs channels:history, and groups:history for private
// channels). Without a token nothing is asked.

import { exec, appHome, readTextFile } from "herdr";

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
