// The status block an agent ends its turn with (herdr-agents.md, "End a turn with a status"):
//   **Decide:** the question          also "Need input", "Waiting" and "Done"
//   - a fact to decide by             up to 3, optional
//   1. the recommended option         2 to 4, for "Decide"
// The Inbox reads it as the agent's own word on who has the next step, so no model has to
// guess it from the answer.

const HEAD = /^\s*\*\*(decide|need input|waiting|done):\*\*\s*(\S.*?)\s*$/i;
const KIND = { decide: "decide", "need input": "input", waiting: "waiting", done: "done" };
const FACT = /^\s*[-*]\s+(\S.*?)\s*$/;
const OPTION = /^\s*\d[.)]\s+(\S.*?)\s*$/;
const NEAR_END = 14; // lines: a block further up is part of the answer, not its ending

// { kind, text, facts, options }, or null when the answer does not end with a block. A
// "Decide" with fewer than two options is a question to answer in your own words: "input".
export function parseHandoff(answer) {
  const lines = (answer ?? "").trimEnd().split("\n");
  const at = lines.findLastIndex((line) => HEAD.test(line));
  if (at < 0 || lines.length - at > NEAR_END) return null;
  const [, label, text] = HEAD.exec(lines[at]);
  const after = lines.slice(at + 1);
  const pick = (pattern, max) =>
    after
      .map((line) => pattern.exec(line)?.[1])
      .filter(Boolean)
      .slice(0, max);
  const options = pick(OPTION, 4);
  const kind = KIND[label.toLowerCase()];
  return {
    kind: kind === "decide" && options.length < 2 ? "input" : kind,
    text,
    facts: pick(FACT, 3),
    options: kind === "decide" && options.length >= 2 ? options : [],
  };
}
