// Rules of the conversation topic, shared by the API and the booking form.

/** Every character that counts as a line break: CR, LF, VT, FF, NEL, line and paragraph separators. */
const LINE_BREAKS = ["\r", "\n", "\u000B", "\u000C", "\u0085", "\u2028", "\u2029"];

const isBlank = (char: string) => char.trim() === "" || LINE_BREAKS.includes(char);

export function hasLineBreak(topic: string): boolean {
  return LINE_BREAKS.some((lineBreak) => topic.includes(lineBreak));
}

/** `trim()` that also drops line breaks it does not know (NEL). */
export function trimTopic(topic: string): string {
  let start = 0;
  let end = topic.length;
  while (start < end && isBlank(topic.charAt(start))) start += 1;
  while (end > start && isBlank(topic.charAt(end - 1))) end -= 1;
  return topic.slice(start, end);
}
