// Grapheme segmentation is locale-independent, so the default locale is fine.
const segmenter = new Intl.Segmenter(undefined, { granularity: "grapheme" });

export const graphemeBoundary = (
  text: string,
  offset: number,
  direction: -1 | 1,
): number | null => {
  const segment = segmenter
    .segment(text)
    .containing(direction > 0 ? offset : offset - 1);
  if (segment === undefined) {
    return null;
  }
  return direction > 0 ? segment.index + segment.segment.length : segment.index;
};

const emojiPart = String.raw`\p{Extended_Pictographic}\p{Variation_Selector}?\p{Emoji_Modifier}?`;
const backspaceUnit = new RegExp(
  [
    // Emoji, possibly joined, and flags with a tag sequence, such as Scotland's
    String.raw`(?:${emojiPart}\u200D)*${emojiPart}(?:[\u{E0020}-\u{E007E}]+\u{E007F})?`,
    String.raw`\p{Regional_Indicator}{2}`,
    String.raw`[0-9#*]\p{Variation_Selector}?\u20E3`,
    String.raw`\P{Mark}\p{Variation_Selector}`,
    ".",
  ]
    .map((unit) => `${unit}$`)
    .join("|"),
  "su",
);

// Browsers differ in what Backspace removes. This follows Chromium's
// backspace_state_machine.cc: a whole emoji, or a character with its variation selector,
// but otherwise only the last code point, such as a combining mark.
export const backspaceBoundary = (
  text: string,
  offset: number,
): number | null => {
  const start = graphemeBoundary(text, offset, -1);
  if (start === null) {
    return null;
  }
  return start + text.slice(start, offset).search(backspaceUnit);
};
