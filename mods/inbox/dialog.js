// The dialog at the end of a blocked agent's screen, or null:
//   question  the lines above its options, back to the rule that opens the dialog
//   options   [{ label, note, keys }]: `keys` are the key presses that pick the option
// Two kinds of dialog. Numbered options ("❯ 1. Yes", "  2. No"): the number picks one, and
// the indented text under an option is its note. A plain list with a cursor ("❯ No, exit",
// "  Yes, I trust this folder"): the arrows move to the option, then Enter.
// Options that only open a text field are left out: those you answer in the agent.
const OPTION = /^[\s│]*([❯›])?\s*(\d)\.\s+(\S.*?)\s*$/;
const PLAIN = /^(\s*)([❯›])\s+(\S.*?)\s*$/;
const NEEDS_TYPING = /^(type something|chat about this)/i;
const RULE = /^[\s│]*[─━═-]{5,}\s*$/;
const QUESTION_LINES = 8;
const bare = (line) => line.replace(/^[\s│]+/, "").trimEnd();
// The lines above line `start`, back to the rule that opens the dialog, without their indent
// and without blank rows: what is asked, and what it is about (a command, a folder).
function questionAbove(lines, start) {
  const question = [];
  for (let i = start - 1; i >= 0 && question.length < QUESTION_LINES; i--) {
    if (RULE.test(lines[i])) break;
    if (bare(lines[i])) question.unshift(bare(lines[i]));
  }
  return question;
}

function numberedDialog(lines) {
  const found = lines.map((line) => OPTION.exec(line));
  const start = found.findLastIndex((match) => match?.[2] === "1");
  if (start < 0) return null;
  const options = [];
  let picked = false;
  for (let i = start; i < lines.length; i++) {
    const match = found[i];
    if (match) {
      if (Number(match[2]) !== options.length + 1) break;
      picked ||= Boolean(match[1]);
      options.push({ label: match[3].replace(/\s*\(esc\)$/, ""), note: "", keys: [match[2]] });
    } else if (RULE.test(lines[i]) || !/^\s{3,}\S/.test(lines[i])) {
      // A rule sets the typing options apart; anything not indented ends the list.
      if (!RULE.test(lines[i]) && bare(lines[i])) break;
    } else options.at(-1).note = `${options.at(-1).note} ${bare(lines[i])}`.trim();
  }
  // A dialog has its cursor on one option. A plain numbered list in an answer has none.
  if (!picked) return null;
  return {
    question: questionAbove(lines, start),
    options: options.filter((option) => !NEEDS_TYPING.test(option.label)),
  };
}

function plainDialog(lines) {
  const at = lines.findLastIndex((line) => PLAIN.test(line));
  // A numbered list is the other kind of dialog: when that one did not hold, this is none.
  if (at < 0 || /^\d\.\s/.test(PLAIN.exec(lines[at])[3])) return null;
  // The other options stand in the cursor line's text column, right above and below it.
  const column = PLAIN.exec(lines[at])[1].length + 2;
  const sibling = (line) =>
    line && line.length > column && !line.slice(0, column).trim() && /\S/.test(line[column])
      ? line.slice(column).trimEnd()
      : null;
  let first = at,
    last = at;
  while (sibling(lines[first - 1])) first--;
  while (sibling(lines[last + 1])) last++;
  if (first === last) return null;
  const options = [];
  for (let i = first; i <= last; i++) {
    const moves = i - at;
    options.push({
      label: i === at ? PLAIN.exec(lines[i])[3] : sibling(lines[i]),
      note: "",
      keys: [...Array(Math.abs(moves)).fill(moves > 0 ? "down" : "up"), "enter"],
    });
  }
  return { question: questionAbove(lines, first), options };
}

export function screenDialog(text) {
  const lines = text.split("\n");
  return numberedDialog(lines) ?? plainDialog(lines);
}

// A screen that is no dialog, as lines worth showing: no rules and no blank rows.
export const screenLines = (text, max) =>
  text
    .split("\n")
    .filter((line) => bare(line) && !RULE.test(line))
    .map(bare)
    .slice(-max);
