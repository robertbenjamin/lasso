import { test } from "node:test";
import assert from "node:assert/strict";
import { screenDialog, screenLines } from "./dialog.js";

test("screenDialog", () => {
  const permission = `● Bash(npm run db:migrate)

──────────────────────────────
 Bash command
   npm run db:migrate
   Run the migrations

 Do you want to proceed?
 ❯ 1. Yes
   2. Yes, and don't ask again for npm run db:migrate
   3. No, and tell Claude what to do differently (esc)`;
  assert.deepEqual(screenDialog(permission), {
    question: [
      "Bash command",
      "npm run db:migrate",
      "Run the migrations",
      "Do you want to proceed?",
    ],
    options: [
      { label: "Yes", note: "", keys: ["1"] },
      { label: "Yes, and don't ask again for npm run db:migrate", note: "", keys: ["2"] },
      { label: "No, and tell Claude what to do differently", note: "", keys: ["3"] },
    ],
  });
  // A question with notes, under an answer that holds a numbered list of its own. The cursor
  // is on 2, and the options that need typing are left out.
  const question = `1. First finding
2. Second finding
────────────
←  ☐ 1/3 · medium  ✔ Submit  →
│ The flags are ignored.
│ Fix it?
  1. Fix as suggested
     Both hooks also read the dir
     from the flag. Adds tests.
❯ 2. Skip
     Leave the code as it is.
  3. Type something.
────────────
  4. Chat about this
Enter to select · Esc to cancel`;
  assert.deepEqual(screenDialog(question), {
    question: ["←  ☐ 1/3 · medium  ✔ Submit  →", "The flags are ignored.", "Fix it?"],
    options: [
      {
        label: "Fix as suggested",
        note: "Both hooks also read the dir from the flag. Adds tests.",
        keys: ["1"],
      },
      { label: "Skip", note: "Leave the code as it is.", keys: ["2"] },
    ],
  });
  assert.equal(screenDialog("Done:\n1. Fixed the test\n2. Opened the PR"), null);
  assert.equal(screenDialog("❯ 2. Skip\n  3. More"), null);
  assert.equal(screenDialog(""), null);
});

test("screenDialog reads a plain list with a cursor, and how to reach each option", () => {
  const trust = `
────────────────────────────────────────────────────────────
 Accessing workspace:

 /tmp/some/folder

 Quick safety check: Is this a project you created or one you trust?

 Security guide

 ❯ No, exit
   Yes, I trust this folder

 Enter to confirm · Esc to cancel`;
  assert.deepEqual(screenDialog(trust), {
    question: [
      "Accessing workspace:",
      "/tmp/some/folder",
      "Quick safety check: Is this a project you created or one you trust?",
      "Security guide",
    ],
    options: [
      { label: "No, exit", note: "", keys: ["enter"] },
      { label: "Yes, I trust this folder", note: "", keys: ["down", "enter"] },
    ],
  });
  // The cursor in the middle: the options above it are reached with "up".
  const middle = "Pick one\n   First\n ❯ Second\n   Third\n";
  assert.deepEqual(
    screenDialog(middle).options.map((option) => option.keys),
    [["up", "enter"], ["enter"], ["down", "enter"]],
  );
  // A prompt line alone is no dialog.
  assert.equal(screenDialog("some output\n❯ typed text"), null);
});

test("screenLines drops rules and blank rows", () => {
  assert.deepEqual(screenLines("a\n\n────────\n  b  \n│ c\n", 8), ["a", "b", "c"]);
  assert.deepEqual(screenLines("1\n2\n3", 2), ["2", "3"]);
});
