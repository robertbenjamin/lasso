// The end of an agent's screen, without the blank rows under it. mods/lasso-data saves it for
// a blocked agent, and the Inbox reads the screen again and compares before it presses a key.
const SCREEN_END = 1500;
export const screenEnd = (text) => text.replace(/\s+$/, "").slice(-SCREEN_END);
