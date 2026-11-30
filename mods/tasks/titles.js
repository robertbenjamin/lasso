import { isNamedTab, words, fallbackTitle } from "./lib/shared.js";

export function shortTitle(tab, lead, info) {
  if (isNamedTab(tab, lead)) return tab.name;
  if (lead?.program?.agent && (info?.summaryShort || info?.summary))
    return info.summaryShort ?? words(info.summary, 3);
  return fallbackTitle(lead, info);
}
