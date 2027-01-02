import { expect, test } from "vitest";

import { tokenizeKeyboardInput } from "../../src/typing/keyboardInput";

test("Keyboard input tokenization", () => {
  expect(tokenizeKeyboardInput("foo")).toStrictEqual(["f", "o", "o"]);
  expect(tokenizeKeyboardInput("{{a[[")).toStrictEqual(["{", "a", "["]);
  expect(tokenizeKeyboardInput("{Enter}{f}{o}{o}")).toStrictEqual([
    "Enter",
    "f",
    "o",
    "o",
  ]);
  expect(tokenizeKeyboardInput("{Enter}{f}o{o}")).toStrictEqual([
    "Enter",
    "f",
    "o",
    "o",
  ]);
  expect(tokenizeKeyboardInput("[Enter][f][o][o]")).toStrictEqual([
    "Enter",
    "f",
    "o",
    "o",
  ]);
  expect(tokenizeKeyboardInput("[Enter][f]o[o]")).toStrictEqual([
    "Enter",
    "f",
    "o",
    "o",
  ]);
  expect(tokenizeKeyboardInput("{\\}}")).toStrictEqual(["}"]);
  expect(tokenizeKeyboardInput("{]}")).toStrictEqual(["]"]);
  expect(tokenizeKeyboardInput("[\\]]")).toStrictEqual(["]"]);
  expect(tokenizeKeyboardInput("{\\]}")).toStrictEqual(["\\]"]);
  expect(tokenizeKeyboardInput("[\\}]")).toStrictEqual(["\\}"]);
  expect(tokenizeKeyboardInput("[}]")).toStrictEqual(["}"]);
  expect(tokenizeKeyboardInput("{KeyF}")).toStrictEqual(["f"]);
});

test("Keyboard input chord keys with special characters", () => {
  expect(tokenizeKeyboardInput("{Mod->}")).toStrictEqual(["Mod->"]);
  expect(tokenizeKeyboardInput("{Shift-Mod->}")).toStrictEqual(["Shift-Mod->"]);
  expect(tokenizeKeyboardInput("{Mod-Shift-\\\\}")).toStrictEqual([
    "Mod-Shift-\\",
  ]);
  expect(tokenizeKeyboardInput("[Mod-Shift-\\\\]")).toStrictEqual([
    "Mod-Shift-\\",
  ]);
});

test("Keyboard input line breaks and tabs", () => {
  expect(tokenizeKeyboardInput("a\nb")).toStrictEqual(["a", "Enter", "b"]);
  expect(tokenizeKeyboardInput("a\r\nb")).toStrictEqual(["a", "Enter", "b"]);
  expect(tokenizeKeyboardInput("a\rb")).toStrictEqual(["a", "Enter", "b"]);
  expect(tokenizeKeyboardInput("\n\r\n")).toStrictEqual(["Enter", "Enter"]);
  expect(tokenizeKeyboardInput("a\tb")).toStrictEqual(["a", "Tab", "b"]);
});

test.each([
  ["\0", "U+0000"],
  ["\b", "U+0008"],
  ["\u001B", "U+001B"],
  ["\u007F", "U+007F"],
  ["\u0085", "U+0085"],
  ["{\n}", "U+000A"],
  ["{Mod-\t}", "U+0009"],
])("Keyboard input control character in %j", (input, codePoint) => {
  expect(() => tokenizeKeyboardInput(input)).toThrow(
    `Cannot simulate typing the control character ${codePoint}`,
  );
});

test("Keyboard input unterminated group", () => {
  expect(() => tokenizeKeyboardInput("{Enter")).toThrow(
    "Unterminated group in keyboard input",
  );
  expect(() => tokenizeKeyboardInput("[Enter")).toThrow(
    "Unterminated group in keyboard input",
  );
  // A single trailing backslash escapes the closing brace, leaving the group open.
  expect(() => tokenizeKeyboardInput("{Mod-Shift-\\}")).toThrow(
    "Unterminated group in keyboard input",
  );
});

test("Keyboard input invalid values", () => {
  expect(() => tokenizeKeyboardInput(">")).not.toThrow();
  expect(() => tokenizeKeyboardInput("{>}")).not.toThrow();
  expect(() => tokenizeKeyboardInput("[>]")).not.toThrow();
  expect(() => tokenizeKeyboardInput("/")).not.toThrow();
  expect(() => tokenizeKeyboardInput("{/}")).not.toThrow();
  expect(() => tokenizeKeyboardInput("[/]")).not.toThrow();

  expect(() => tokenizeKeyboardInput("{a>}")).toThrow(
    "Unsupported keyboard input",
  );
  expect(() => tokenizeKeyboardInput("{Shift>}")).toThrow(
    "Unsupported keyboard input",
  );
  expect(() => tokenizeKeyboardInput("{a>5}")).toThrow(
    "Unsupported keyboard input",
  );
  expect(() => tokenizeKeyboardInput("{Shift>5}")).toThrow(
    "Unsupported keyboard input",
  );
  expect(() => tokenizeKeyboardInput("{a>55}")).toThrow(
    "Unsupported keyboard input",
  );
  expect(() => tokenizeKeyboardInput("{Shift>55}")).toThrow(
    "Unsupported keyboard input",
  );
  expect(() => tokenizeKeyboardInput("{a>5/}")).toThrow(
    "Unsupported keyboard input",
  );
  expect(() => tokenizeKeyboardInput("{Shift>5/}")).toThrow(
    "Unsupported keyboard input",
  );
  expect(() => tokenizeKeyboardInput("{a>55/}")).toThrow(
    "Unsupported keyboard input",
  );
  expect(() => tokenizeKeyboardInput("{Shift>55/}")).toThrow(
    "Unsupported keyboard input",
  );
  expect(() => tokenizeKeyboardInput("{/a}")).toThrow(
    "Unsupported keyboard input",
  );
  expect(() => tokenizeKeyboardInput("{/Shift}")).toThrow(
    "Unsupported keyboard input",
  );

  expect(() => tokenizeKeyboardInput("[a>]")).toThrow(
    "Unsupported keyboard input",
  );
  expect(() => tokenizeKeyboardInput("[Shift>]")).toThrow(
    "Unsupported keyboard input",
  );
  expect(() => tokenizeKeyboardInput("[a>5]")).toThrow(
    "Unsupported keyboard input",
  );
  expect(() => tokenizeKeyboardInput("[Shift>5]")).toThrow(
    "Unsupported keyboard input",
  );
  expect(() => tokenizeKeyboardInput("[a>55]")).toThrow(
    "Unsupported keyboard input",
  );
  expect(() => tokenizeKeyboardInput("[Shift>55]")).toThrow(
    "Unsupported keyboard input",
  );
  expect(() => tokenizeKeyboardInput("[a>5/]")).toThrow(
    "Unsupported keyboard input",
  );
  expect(() => tokenizeKeyboardInput("[Shift>5/]")).toThrow(
    "Unsupported keyboard input",
  );
  expect(() => tokenizeKeyboardInput("[a>55/]")).toThrow(
    "Unsupported keyboard input",
  );
  expect(() => tokenizeKeyboardInput("[Shift>55/]")).toThrow(
    "Unsupported keyboard input",
  );
  expect(() => tokenizeKeyboardInput("[/a]")).toThrow(
    "Unsupported keyboard input",
  );
  expect(() => tokenizeKeyboardInput("[/Shift]")).toThrow(
    "Unsupported keyboard input",
  );
  expect(() => tokenizeKeyboardInput("[a>]")).toThrow(
    "Unsupported keyboard input",
  );
  expect(() => tokenizeKeyboardInput("[Shift>]")).toThrow(
    "Unsupported keyboard input",
  );
  expect(() => tokenizeKeyboardInput("[a>5]")).toThrow(
    "Unsupported keyboard input",
  );
  expect(() => tokenizeKeyboardInput("[Shift>5]")).toThrow(
    "Unsupported keyboard input",
  );
  expect(() => tokenizeKeyboardInput("[a>55]")).toThrow(
    "Unsupported keyboard input",
  );
  expect(() => tokenizeKeyboardInput("[Shift>55]")).toThrow(
    "Unsupported keyboard input",
  );
  expect(() => tokenizeKeyboardInput("[a>5/]")).toThrow(
    "Unsupported keyboard input",
  );
  expect(() => tokenizeKeyboardInput("[Shift>5/]")).toThrow(
    "Unsupported keyboard input",
  );
  expect(() => tokenizeKeyboardInput("[a>55/]")).toThrow(
    "Unsupported keyboard input",
  );
  expect(() => tokenizeKeyboardInput("[Shift>55/]")).toThrow(
    "Unsupported keyboard input",
  );
  expect(() => tokenizeKeyboardInput("[/a]")).toThrow(
    "Unsupported keyboard input",
  );
  expect(() => tokenizeKeyboardInput("[/Shift]")).toThrow(
    "Unsupported keyboard input",
  );
});
