// Slack threads, for the Context panel and for the Inbox's briefs. lasso never searches Slack
// or reads a channel: only a thread somebody linked. readThread is what an agent already read
// of it (its transcript): free, but as old as that read. mods/lasso-data also reads a thread as
// it is now, through the Slack connector (bin/lasso-slack-thread).
import { exec } from "herdr";

// "p1793274803396029" -> "1793274803.396029", the ts Slack's API and the MCP tools use.
export const slackTs = (url) => /\/p(\d{10})(\d{6})/.exec(url)?.slice(1).join(".") ?? null;

const grepLines = async (text, path) =>
  ((await exec("grep", ["-F", text, path]).catch(() => null))?.stdout ?? "").split("\n");

// The text of the latest slack_read_thread call on the thread `ts` in the transcript, or null
// when the agent never read it.
export async function readThread(path, ts) {
  const [call] = (await grepLines(`"message_ts":"${ts}"`, path))
    .reverse()
    .flatMap((line) => [...line.matchAll(/"id":"(toolu_\w+)","name":"[^"]*slack_read_thread"/g)])
    .map((match) => match[1]);
  if (!call) return null;
  for (const line of await grepLines(`"tool_use_id":"${call}"`, path)) {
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
