import type { Node as ProseMirrorNode } from "prosemirror-model";

import { InputRule, inputRules } from "prosemirror-inputrules";
import { Plugin } from "prosemirror-state";
import { describe, expect, test, vi } from "vitest";

import { renderProseMirror } from "../../src/index";
import { doc, p } from "../builders";

describe("typing over a selection", () => {
  test("should pass the selected range to 'handleTextInput'", () => {
    const handleTextInput = vi.fn<(...args: Array<unknown>) => boolean>(
      () => true,
    );
    const editor = renderProseMirror(doc(p("abcd")), {
      editorProps: { handleTextInput },
    });
    editor.setSelection({ anchor: 2, head: 4 });
    editor.type("x");

    expect(handleTextInput).toHaveBeenCalledTimes(1);
    expect(handleTextInput.mock.calls[0]?.slice(1, 4)).toStrictEqual([
      2,
      4,
      "x",
    ]);
    expect(editor.doc).toEqualProseMirrorNode(doc(p("abcd")));
    expect(editor.text).toBe("abcd");
    expect(editor).toHaveSelection({ anchor: 2, head: 4 });
  });

  test("should let 'handleTextInput' wrap the selected text", () => {
    const editor = renderProseMirror(doc(p("abcd")), {
      editorProps: {
        handleTextInput: (view, from, to, text) => {
          if (text !== "(") {
            return false;
          }
          view.dispatch(
            view.state.tr.insertText(")", to).insertText("(", from),
          );
          return true;
        },
      },
    });
    editor.setSelection({ anchor: 2, head: 4 });
    editor.type("(");

    expect(editor.doc).toEqualProseMirrorNode(doc(p("a(bc)d")));
  });

  test("should replace the selection in a single transaction", () => {
    const docChanges: Array<string> = [];
    const editor = renderProseMirror(doc(p("abcd")), {
      editorProps: {
        plugins: [
          new Plugin({
            appendTransaction: (transactions, _, newState): null => {
              if (transactions.some((tr) => tr.docChanged)) {
                docChanges.push(newState.doc.textContent);
              }
              return null;
            },
          }),
        ],
      },
    });
    editor.setSelection({ anchor: 2, head: 4 });
    editor.type("x");

    expect(docChanges).toStrictEqual(["axd"]);
  });

  test("should run input rules on the replaced text", () => {
    const editor = renderProseMirror(doc(p("!abc")), {
      editorProps: {
        plugins: [inputRules({ rules: [new InputRule(/!!$/u, "X")] })],
      },
    });
    editor.setSelection({ anchor: 2, head: 5 });
    editor.type("!");

    expect(editor.doc).toEqualProseMirrorNode(doc(p("X")));
  });

  // The DOM change is then smaller than the selection, or none at all.
  test.each<{
    character: string;
    expected: ProseMirrorNode;
    head: number;
    initial: ProseMirrorNode;
    name: string;
    selection: { anchor: number; head: number };
  }>([
    {
      character: "b",
      expected: doc(p("abe")),
      head: 3,
      initial: doc(p("abcde")),
      name: "the first selected character",
      selection: { anchor: 2, head: 5 },
    },
    {
      character: "d",
      expected: doc(p("ade")),
      head: 3,
      initial: doc(p("abcde")),
      name: "the last selected character",
      selection: { anchor: 2, head: 5 },
    },
    {
      character: "b",
      expected: doc(p("abc")),
      head: 3,
      initial: doc(p("abc")),
      name: "the only selected character",
      selection: { anchor: 2, head: 3 },
    },
    {
      character: "b",
      expected: doc(p("abe")),
      head: 3,
      initial: doc(p("abcde")),
      name: "the first selected character of a backward selection",
      selection: { anchor: 5, head: 2 },
    },
  ])(
    "should replace it with a character matching $name",
    ({ character, expected, head, initial, selection }) => {
      const handleTextInput = vi.fn<(...args: Array<unknown>) => boolean>(
        () => false,
      );
      const editor = renderProseMirror(initial, {
        editorProps: { handleTextInput },
      });
      editor.setSelection(selection);
      editor.type(character);

      expect(handleTextInput.mock.calls[0]?.slice(1, 4)).toStrictEqual([
        Math.min(selection.anchor, selection.head),
        Math.max(selection.anchor, selection.head),
        character,
      ]);
      expect(editor.doc).toEqualProseMirrorNode(expected);
      expect(editor).toHaveSelection(head);
    },
  );
});
