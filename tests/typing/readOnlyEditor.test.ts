import { describe, expect, test } from "vitest";

import { type ProseMirrorEditor, renderProseMirror } from "../../src/index";
import { doc, p } from "../builders";

const initialDoc = doc(p("hello"));

const renderReadOnly = (): ProseMirrorEditor =>
  renderProseMirror(initialDoc, {
    editorProps: {
      // Browsers only let a read-only editor take the focus with a tabindex.
      attributes: { tabindex: "0" },
      editable: () => false,
    },
  });

describe("typing in a read-only editor", () => {
  test.each([
    { keys: "ab", name: "a character", selection: 1 },
    { keys: "ab", name: "over a selection", selection: { anchor: 4, head: 1 } },
    { keys: "{Backspace}", name: "Backspace", selection: 3 },
    { keys: "{Delete}", name: "Delete", selection: 3 },
    { keys: "{Mod-Backspace}", name: "Mod-Backspace", selection: 3 },
    { keys: "{Enter}", name: "Enter", selection: 3 },
    { keys: "a\nb\tc", name: "multi-line text", selection: 3 },
    { keys: "{Shift-Enter}", name: "Shift-Enter", selection: 3 },
    { keys: "{ArrowLeft}", name: "ArrowLeft", selection: 3 },
    { keys: "{ArrowRight}", name: "ArrowRight", selection: 3 },
    {
      keys: "{ArrowLeft}",
      name: "ArrowLeft with a selection",
      selection: { anchor: 2, head: 4 },
    },
    {
      keys: "{ArrowRight}",
      name: "ArrowRight with a selection",
      selection: { anchor: 2, head: 4 },
    },
    { keys: "{Shift-ArrowLeft}", name: "Shift-ArrowLeft", selection: 3 },
    { keys: "{Shift-ArrowRight}", name: "Shift-ArrowRight", selection: 3 },
  ])("$name changes nothing when focused", ({ keys, selection }) => {
    const editor = renderReadOnly();
    const root = editor.element("p").parentElement;
    root?.focus();

    expect(document.activeElement).toBe(root);

    editor.setSelection(selection);
    editor.type(keys);

    expect(editor.doc).toEqualProseMirrorNode(initialDoc);
    expect(editor.text).toBe("hello");
    expect(editor).toHaveSelection(selection);
  });

  test.each([
    { head: 3, key: "{Shift-ArrowLeft}" },
    { head: 5, key: "{Shift-ArrowRight}" },
  ])("$key extends an existing selection", ({ head, key }) => {
    const editor = renderReadOnly();
    editor.setSelection({ anchor: 2, head: 4 });
    editor.type(key);

    expect(editor).toHaveSelection({ anchor: 2, head });
  });

  test("changes nothing when not focused", () => {
    const editor = renderReadOnly();
    editor.setSelection(3);
    editor.type("ab{Backspace}{Delete}");

    expect(editor.doc).toEqualProseMirrorNode(initialDoc);
    expect(editor.text).toBe("hello");
    expect(editor).toHaveSelection(3);
  });

  test("still dispatches key events", () => {
    const keys: Array<string> = [];
    const editor = renderProseMirror(initialDoc, {
      editorProps: {
        editable: () => false,
        handleDOMEvents: {
          keydown: (_view, event) => {
            keys.push(event.key);
            return false;
          },
        },
      },
    });
    editor.type("a{Backspace}");

    expect(keys).toStrictEqual(["a", "Backspace"]);
  });
});
