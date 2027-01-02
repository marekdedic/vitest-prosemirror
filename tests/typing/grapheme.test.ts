import { describe, expect, test } from "vitest";

import { backspaceBoundary, graphemeBoundary } from "../../src/typing/grapheme";

describe("graphemeBoundary", () => {
  test("should step forward over a surrogate pair", () => {
    expect(graphemeBoundary("a👍b", 1, 1)).toBe(3);
  });

  test("should step backward over a surrogate pair", () => {
    expect(graphemeBoundary("a👍b", 3, -1)).toBe(1);
  });

  test("should return null at the end when moving forward", () => {
    expect(graphemeBoundary("ab", 2, 1)).toBeNull();
  });

  test("should return null at the start when moving backward", () => {
    expect(graphemeBoundary("ab", 0, -1)).toBeNull();
  });
});

describe("backspaceBoundary", () => {
  test.each([
    { expected: 1, name: "a letter", text: "ab" },
    { expected: 1, name: "an emoji", text: "a😀" },
    { expected: 1, name: "an emoji with a skin tone", text: "a👍🏽" },
    { expected: 1, name: "a joined emoji", text: "a👨‍👩‍👧" },
    { expected: 1, name: "a flag", text: "a🇨🇿" },
    { expected: 1, name: "a keycap", text: "a1\uFE0F\u20E3" },
    { expected: 1, name: "a non-emoji surrogate pair", text: "a𝒳" },
    {
      expected: 1,
      name: "a flag with a tag sequence",
      text: "a🏴\u{E0067}\u{E0062}\u{E0073}\u{E0063}\u{E0074}\u{E007F}",
    },
    { expected: 1, name: "an emoji with a selector", text: "a❤\uFE0F" },
    { expected: 1, name: "a letter with a selector", text: "a葛\u{E0100}" },
    { expected: 1, name: "a digit with a selector", text: "a1\uFE0F" },
    { expected: 2, name: "only a combining mark", text: "ae\u0301" },
    {
      expected: 3,
      name: "only a combining mark after an emoji",
      text: "a😀\u0301",
    },
    {
      expected: 3,
      name: "only a selector after a combining mark",
      text: "ae\u0301\uFE0F",
    },
    { expected: 1, name: "a line break", text: "a\n" },
  ])("should step over $name", ({ expected, text }) => {
    expect(backspaceBoundary(text, text.length)).toBe(expected);
  });

  test("should return null at the start", () => {
    expect(backspaceBoundary("ab", 0)).toBeNull();
  });
});
