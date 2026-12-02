// No Herdr imports here (shared.js is stubbed in tests), so node can test it.
import { isFeatureBranch, STEPS, deployState } from "./lib/shared.js";

// `=== false`: a PR fetched before the field existed reads as yours.
const reviewing = (pr) => pr?.viewerDidAuthor === false;

const plural = (count, word, many = `${word}s`) => `${count} ${count === 1 ? word : many}`;
const conflictsUrl = (pr) => (pr?.url ? `${pr.url}/conflicts` : null);

// An open thread whose last comment is from the PR's author is "answered": it only waits for Resolve.
function reviewFacts(pr) {
  const author = pr?.author?.login;
  const open = (pr?.reviewThreads?.nodes ?? []).filter((thread) => !thread.isResolved);
  const lastComment = (thread) => thread.comments?.nodes?.[0];
  const answered = open.filter((thread) => author && lastComment(thread)?.author?.login === author);
  const toAnswer = open.filter((thread) => !answered.includes(thread));
  const changes = (pr?.latestReviews?.nodes ?? []).filter(
    (review) => review.state === "CHANGES_REQUESTED",
  );
  return {
    toAnswer: toAnswer.length,
    answered: answered.length,
    answerUrl: lastComment(toAnswer[0] ?? {})?.url ?? null,
    resolveUrl: lastComment(answered[0] ?? {})?.url ?? null,
    changesUrl: changes[0]?.url ?? null,
    changesBy: changes.map((review) => review.author?.login).filter(Boolean),
    reviewers: (pr?.reviewRequests?.nodes ?? [])
      .map((request) => request.requestedReviewer?.login ?? request.requestedReviewer?.name)
      .filter(Boolean),
  };
}

// tone: "act" (your turn), "dim" (waiting, or a fact) or "good". Checks are in checkList().
// On someone else's PR the author's to-dos are facts, not yours: they stay unlit.
export function readiness(pr) {
  if (!pr || pr.state !== "OPEN") return [];
  const lines = [],
    facts = reviewFacts(pr),
    by = (who) => (who.length ? ` · ${who.join(", ")}` : ""),
    act = reviewing(pr) ? "dim" : "act";
  if (!pr.isDraft) {
    if (pr.reviewDecision === "CHANGES_REQUESTED")
      lines.push({
        text: `Changes requested${by(facts.changesBy).replace(" · ", " by ")}`,
        tone: act,
        url: facts.changesUrl,
      });
    else if (pr.reviewDecision === "APPROVED") lines.push({ text: "Approved", tone: "good" });
    else if (pr.reviewDecision === "REVIEW_REQUIRED")
      lines.push({ text: `Needs review${by(facts.reviewers)}`, tone: "dim" });
  }
  if (facts.toAnswer)
    lines.push({
      text: `${plural(facts.toAnswer, "review comment")} to answer`,
      tone: act,
      url: facts.answerUrl,
    });
  if (facts.answered)
    lines.push({
      text: `${plural(facts.answered, "answered comment")} to resolve`,
      tone: act,
      url: facts.resolveUrl,
    });
  if (pr.mergeable === "CONFLICTING")
    lines.push({ text: `Conflicts with ${pr.baseRefName}`, tone: act, url: conflictsUrl(pr) });
  if (pr.autoMergeRequest) lines.push({ text: "Auto-merge on", tone: "dim" });
  return lines;
}

// The PR's review in one short row: its state ("Changes requested", "Approved", "Needs review")
// and the one most urgent extra ("Conflicts", "2 to answer"). `all`: every line in full, with
// names, for the row's hover. Null when there is nothing to say. On someone else's PR the state
// is yours: your latest review, or `requested` (it waits for your review).
const YOURS = {
  APPROVED: { text: "You approved", tone: "good" },
  CHANGES_REQUESTED: { text: "You requested changes", tone: "dim" },
  COMMENTED: { text: "You commented", tone: "dim" },
};
const SHORT = [
  [/^Conflicts/, () => "Conflicts"],
  [/^(\d+) review comments? to answer/, (m) => `${m[1]} to answer`],
  [/^(\d+) answered comments? to resolve/, (m) => `${m[1]} to resolve`],
  [/^Auto-merge on/, () => "Auto-merge"],
];
// No review decision from GitHub (no review required, or a draft): what reviews it has.
function noDecision(pr) {
  if (pr.isDraft) return "Draft, not in review yet";
  const states = (pr.latestReviews?.nodes ?? []).map((review) => review.state);
  if (states.includes("CHANGES_REQUESTED")) return "Changes requested";
  if (states.includes("APPROVED")) return "Approved";
  return states.length ? "Commented on" : "No reviews yet";
}

export function reviewSummary(pr, requested = false) {
  const lines = readiness(pr);
  const theirs = reviewing(pr) && pr.state === "OPEN";
  if (!lines.length && !theirs) return null;
  const state = lines.find((line) => /^(Changes requested|Approved|Needs review)/.test(line.text));
  let extra = null;
  for (const [re, short] of SHORT) {
    const line = lines.find((l) => re.test(l.text));
    if (line) {
      extra = { ...line, text: short(re.exec(line.text)) };
      break;
    }
  }
  const yours = theirs
    ? (YOURS[pr.viewerLatestReview?.state] ??
      (requested
        ? { text: "Your review is requested", tone: "act" }
        : { text: "Not reviewed by you", tone: "dim" }))
    : null;
  return {
    state:
      yours ??
      (state
        ? { ...state, text: /^(Changes requested|Approved|Needs review)/.exec(state.text)[1] }
        : { text: noDecision(pr), tone: "dim" }),
    extra,
    url: lines.find((line) => line.url)?.url ?? null,
    all: lines.map((line) => line.text).join("\n"),
  };
}

const DONE = new Set(["completed", "canceled"]);
export function linearLinks(issue) {
  const toLink = (related, blocked) => ({
    blocked,
    key: related.identifier,
    title: related.title,
    url: related.url,
    state: related.state,
    done: DONE.has(related.state?.type),
  });
  const blocks = [
    ...(issue?.inverseRelations?.nodes ?? [])
      .filter((relation) => relation.type === "blocks")
      .map((relation) => toLink(relation.issue, true)),
    ...(issue?.relations?.nodes ?? [])
      .filter((relation) => relation.type === "blocks")
      .map((relation) => toLink(relation.relatedIssue, false)),
  ];
  const children = issue?.children?.nodes ?? [];
  return {
    blocks,
    subs: children.length
      ? {
          done: children.filter((child) => DONE.has(child.state?.type)).length,
          total: children.length,
        }
      : null,
  };
}

const FAILED = new Set(["FAILURE", "ERROR", "TIMED_OUT", "STARTUP_FAILURE", "ACTION_REQUIRED"]);
const ORDER = ["failed", "running", "cancelled", "passed", "skipped"];
function checkState(check) {
  if (check.__typename === "StatusContext" || check.context)
    return check.state === "SUCCESS" ? "passed" : FAILED.has(check.state) ? "failed" : "running";
  if (check.status && check.status !== "COMPLETED") return "running";
  if (check.conclusion === "SUCCESS") return "passed";
  if (FAILED.has(check.conclusion)) return "failed";
  if (check.conclusion === "CANCELLED") return "cancelled";
  return "skipped";
}

// Worst first. The same name with the same state is one row with a count (a check that runs
// on every commit).
export function checkList(pr) {
  const rows = new Map();
  for (const check of pr?.commits?.nodes?.[0]?.commit?.statusCheckRollup?.contexts?.nodes ?? []) {
    const name = check.name ?? check.context,
      state = checkState(check),
      key = `${name}\0${state}`;
    const row = rows.get(key);
    if (row) {
      row.count++;
      row.required ||= Boolean(check.isRequired);
    } else
      rows.set(key, {
        name,
        state,
        required: Boolean(check.isRequired),
        url: check.detailsUrl ?? check.targetUrl ?? null,
        count: 1,
      });
  }
  return [...rows.values()].sort(
    (a, b) =>
      ORDER.indexOf(a.state) - ORDER.indexOf(b.state) ||
      b.required - a.required ||
      a.name.localeCompare(b.name),
  );
}

export function afterMerge(pr) {
  if (pr?.state !== "MERGED") return [];
  const { release, deploy, urls } = deployState(pr);
  if (release === "failed") return [{ text: "Release failed", tone: "act", url: urls.release }];
  if (deploy === "failed") return [{ text: "Deploy failed", tone: "act", url: urls.deploy }];
  if (deploy === "done") return [{ text: "Deployed", tone: "good", url: urls.deploy }];
  if (deploy === "running") return [{ text: "Deploying", tone: "dim", url: urls.deploy }];
  if (release === "running") return [{ text: "Releasing", tone: "dim", url: urls.release }];
  if (release === "done") return [{ text: "Released", tone: "dim", url: urls.release }];
  return [];
}

// `yours`: the tasks mod's PR list. `base` is null when the base PR isn't yours.
export function stackLine(pr, yours, repo) {
  const baseName = pr?.baseRefName;
  if (pr?.state !== "OPEN" || !isFeatureBranch(baseName)) return null;
  const onBase = yours.filter((mine) => mine.repo === repo && mine.branch === baseName);
  const base = onBase.find((mine) => !mine.merged) ?? onBase[0];
  if (!base) return { text: `Stacked on ${baseName}`, tone: "dim", base: null, baseName };
  return base.merged
    ? {
        text: `Base #${base.number} is merged: rebase`,
        tone: "act",
        mergedBase: base.number,
        base,
        baseName,
      }
    : { text: `Stacked on #${base.number}`, tone: "dim", base, baseName };
}

// The first rule that holds wins: first what you can do now, then what you wait for.
export function nextStep({ pr, stack, blocks = [], issueState, reviewLabel }) {
  const blocker = blocks.find((block) => block.blocked && !block.done);
  const blocked = blocker && {
    text: `Blocked by ${blocker.key}`,
    tone: "dim",
    url: blocker.url ?? null,
  };
  if (!pr) return blocked ?? null;
  const say = (text, tone, url = pr.url ?? null) => ({ text, tone, url });
  if (pr.state === "MERGED") {
    const [after] = afterMerge(pr);
    if (after?.tone === "act") return after;
    if (after?.text === "Deployed")
      return say(`Deployed${issueState ? ` · ${issueState}` : ""}`, "good", after.url);
    return say(
      `Merged · ${after ? after.text.toLowerCase() : (issueState ?? "done")}`,
      "good",
      after?.url ?? pr.url,
    );
  }
  if (pr.state === "CLOSED") return say("PR closed without merge", "dim");
  const act = (text, url) => say(`Next: ${text}`, "act", url ?? pr.url ?? null);
  const labels = pr.labels?.nodes ?? [];
  if (labels.some((label) => /^do[ -]not[ -]merge$/i.test(label.name)))
    return say("On hold: do not merge", "dim");
  if (reviewing(pr)) return reviewStep(pr, say, act);
  if (stack?.mergedBase) return act(`rebase, base #${stack.mergedBase} is merged`);
  const checks = checkList(pr),
    failed = checks.filter((check) => check.state === "failed" && check.required);
  if (failed.length)
    return act(
      `fix ${failed[0].name}${failed.length > 1 ? ` and ${failed.length - 1} more` : ""}`,
      failed[0].url,
    );
  if (pr.mergeable === "CONFLICTING")
    return act(`resolve conflicts with ${pr.baseRefName}`, conflictsUrl(pr));
  const facts = reviewFacts(pr);
  if (pr.reviewDecision === "CHANGES_REQUESTED")
    return act(
      `address the changes requested${facts.changesBy.length ? ` by ${facts.changesBy.join(", ")}` : ""}`,
      facts.changesUrl,
    );
  if (facts.toAnswer)
    return act(`answer ${plural(facts.toAnswer, "review comment")}`, facts.answerUrl);
  if (blocked) return blocked;
  if (pr.isDraft) return say("Draft: mark it ready when done", "dim");
  if (reviewLabel && !labels.some((label) => label.name === reviewLabel))
    return act(`post for review (${reviewLabel})`);
  if (facts.answered)
    return act(`resolve ${plural(facts.answered, "answered comment")}`, facts.resolveUrl);
  if (checks.some((check) => check.required && check.state === "running"))
    return say("Waiting for checks", "dim", pr.url ? `${pr.url}/checks` : null);
  if (pr.reviewDecision === "REVIEW_REQUIRED")
    return say(
      `Waiting for review${facts.reviewers.length ? ` · ${facts.reviewers.join(", ")}` : ""}`,
      "dim",
    );
  if (pr.reviewDecision === "APPROVED")
    return pr.autoMergeRequest ? say("Merges by itself", "good") : say("Ready to merge", "good");
  return null;
}

// The recap's steps, then your latest prompt when the recap does not have it yet. At most
// STEPS: the first step stays.
export function withLatest(steps = [], latest) {
  const last = steps.at(-1);
  if (!latest || (last && (last.at ?? 0) >= (latest.at ?? 0))) return steps;
  return [...(steps.length >= STEPS ? [steps[0], ...steps.slice(2)] : steps), latest];
}

// Your side of a review. "Replies": open threads where the author spoke last.
function reviewStep(pr, say, act) {
  const review = pr.viewerLatestReview?.state;
  if (pr.isDraft) return say("Draft: not ready for review yet", "dim");
  if (!review || review === "PENDING" || review === "DISMISSED") return act("review this PR");
  const facts = reviewFacts(pr);
  if (facts.answered)
    return act(`re-review, ${plural(facts.answered, "reply", "replies")}`, facts.resolveUrl);
  if (review === "APPROVED") return say("You approved", "good");
  return say("Waiting for the author", "dim");
}
