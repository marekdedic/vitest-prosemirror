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
