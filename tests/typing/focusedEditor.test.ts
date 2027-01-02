import type { Node as ProseMirrorNode } from "prosemirror-model";

import { describe, expect, test } from "vitest";

import {
  type ProseMirrorEditor,
  renderProseMirror,
  type TesterSelection,
} from "../../src/index";
import { doc, img, p, strong } from "../builders";

const renderFocused = (
  documentRoot: ProseMirrorNode,
  selection: TesterSelection,
): ProseMirrorEditor => {
  const editor = renderProseMirror(documentRoot);
  editor.element("p").parentElement?.focus();
  editor.setSelection(selection);
  return editor;
};

describe("typing in a focused editor", () => {
  test.each<{
    expected: ProseMirrorNode;
    head: number;
    initial: ProseMirrorNode;
    keys: string;
    name: string;
    selection: TesterSelection;
  }>([
    {
      expected: doc(p("helloabc")),
      head: 9,
      initial: doc(p("hello")),
      keys: "abc",
      name: "at the end of a paragraph",
      selection: "end",
    },
    {
      expected: doc(p("heabcllo")),
      head: 6,
      initial: doc(p("hello")),
      keys: "abc",
      name: "in the middle of a paragraph",
      selection: 3,
    },
    {
      expected: doc(p("abc")),
      head: 4,
      initial: doc(p()),
      keys: "abc",
      name: "in an empty paragraph",
      selection: "start",
    },
    {
      expected: doc(p(img({ src: "x.png" }), "abc")),
      head: 5,
      initial: doc(p(img({ src: "x.png" }))),
      keys: "abc",
      name: "after an inline node",
      selection: 2,
    },
    {
      expected: doc(p(strong("boldabc"), "plain")),
      head: 8,
      initial: doc(p(strong("bold"), "plain")),
      keys: "abc",
      name: "at the end of a mark",
      selection: 5,
    },
    {
      expected: doc(p("hxyo")),
      head: 4,
      initial: doc(p("hello")),
      keys: "xy",
      name: "over a selection",
      selection: { anchor: 2, head: 5 },
    },
    {
      expected: doc(p("hel")),
      head: 4,
      initial: doc(p("hello")),
      keys: "{Backspace}{Backspace}",
      name: "Backspace",
      selection: "end",
    },
    {
      expected: doc(p("ho")),
      head: 2,
      initial: doc(p("hello")),
      keys: "{Delete}{Delete}{Delete}",
      name: "Delete",
      selection: 2,
    },
  ])("$name", ({ expected, head, initial, keys, selection }) => {
    const editor = renderFocused(initial, selection);
    editor.type(keys);

    expect(editor.doc).toEqualProseMirrorNode(expected);
    expect(editor).toHaveSelection(head);
  });

  test("after clicking at a position", () => {
    const editor = renderProseMirror(doc(p("hello")));
    editor.click({ at: 1 });
    editor.setSelection("end");
    editor.type("abc");

    expect(editor.doc).toEqualProseMirrorNode(doc(p("helloabc")));
  });

  test("throws and leaves the DOM selection alone when a handler moves the focus away", () => {
    const outside = document.createElement("p");
    outside.tabIndex = 0;
    outside.textContent = "outside";
    document.body.append(outside);

    const editor = renderProseMirror(doc(p("hello")), {
      editorProps: {
        handleKeyDown: () => {
          outside.focus();
          document.getSelection()?.collapse(outside.firstChild, 3);
          return false;
        },
      },
    });
    editor.setSelection("end");

    expect(() => {
      editor.type("abc");
    }).toThrow("the focus moved from the editor to <p>");
    expect(editor.doc).toEqualProseMirrorNode(doc(p("hello")));
    expect(document.getSelection()?.focusNode).toBe(outside.firstChild);
    expect(document.getSelection()?.focusOffset).toBe(3);

    outside.remove();
  });
});
