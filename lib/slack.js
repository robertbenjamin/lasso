// "p1793274803396029" -> "1793274803.396029", the ts Slack's API and the MCP tools use.
export const slackTs = (url) => /\/p(\d{10})(\d{6})/.exec(url)?.slice(1).join(".") ?? null;
