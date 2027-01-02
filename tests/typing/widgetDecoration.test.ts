import { Plugin } from "prosemirror-state";
import { Decoration, DecorationSet } from "prosemirror-view";
import { describe, expect, test } from "vitest";

import { renderProseMirror } from "../../src/index";
import { br, doc, p, strong } from "../builders";

const widgets = (pos: number, sides: Array<number>): Plugin =>
  new Plugin({
    props: {
      decorations: (state) =>
        DecorationSet.create(
          state.doc,
          sides.map((side) =>
            Decoration.widget(
              pos,
              () => {
                const cursor = document.createElement("span");
                cursor.textContent = "Alice";
                return cursor;
              },
              { side },
            ),
          ),
        ),
    },
  });

describe.each([
  { name: "before the caret", sides: [-1] },
  { name: "after the caret", sides: [1] },
  { name: "on both sides of the caret", sides: [-1, 1] },
])("with a widget decoration $name", ({ sides }) => {
  test.each([
    [doc(p("😀<caret>b")), doc(p("b"))],
    [doc(p("a<caret>b")), doc(p("b"))],
    [doc(p("a😀<caret>b")), doc(p("ab"))],
    [doc(p(strong("😀<caret>"), "b")), doc(p("b"))],
    [doc(p("😀<caret>", strong("b"))), doc(p(strong("b")))],
  ])("should delete backward in %s", (initial, expected) => {
    const testEditor = renderProseMirror(initial, {
      editorProps: { plugins: [widgets(initial.tag["caret"], sides)] },
    });

    testEditor.setSelection("caret");
    testEditor.type("{Backspace}");

    expect(testEditor.doc).toEqualProseMirrorNode(expected);
  });

  test.each([
    [doc(p("a<caret>😀")), doc(p("a"))],
    [doc(p("a<caret>b")), doc(p("a"))],
    [doc(p("a<caret>", strong("😀"))), doc(p("a"))],
    [doc(p(strong("a<caret>"), "😀")), doc(p(strong("a")))],
  ])("should delete forward in %s", (initial, expected) => {
    const testEditor = renderProseMirror(initial, {
      editorProps: { plugins: [widgets(initial.tag["caret"], sides)] },
    });

    testEditor.setSelection("caret");
    testEditor.type("{Delete}");

    expect(testEditor.doc).toEqualProseMirrorNode(expected);
  });

  test.each([
    { initial: doc(p("a<end>😀<caret>b")), key: "{ArrowLeft}" },
    { initial: doc(p("a<caret>😀<end>b")), key: "{ArrowRight}" },
  ])("should move over a whole emoji with $key", ({ initial, key }) => {
    const testEditor = renderProseMirror(initial, {
      editorProps: { plugins: [widgets(initial.tag["caret"], sides)] },
    });

    testEditor.setSelection("caret");
    testEditor.type(key);

    expect(testEditor.state.selection.head).toBe(initial.tag["end"]);
  });

  test.each([doc(p("a<caret>שלום")), doc(p("שלום<caret>a"))])(
    "should throw for arrow keys next to right-to-left text in %s",
    (initial) => {
      const testEditor = renderProseMirror(initial, {
        editorProps: { plugins: [widgets(initial.tag["caret"], sides)] },
      });

      testEditor.setSelection("caret");

      expect(() => {
        testEditor.type("{ArrowRight}");
      }).toThrow("right-to-left text");
      expect(() => {
        testEditor.type("{ArrowLeft}");
      }).toThrow("right-to-left text");
    },
  );

  test("should not look for text past a hard break", () => {
    const initial = doc(p("😀", br(), "<caret>b"));
    const testEditor = renderProseMirror(initial, {
      editorProps: { plugins: [widgets(initial.tag["caret"], sides)] },
    });

    testEditor.setSelection("caret");
    testEditor.type("{ArrowLeft}");

    expect(testEditor.state.selection.head).toBe(initial.tag["caret"] - 1);
  });
});
