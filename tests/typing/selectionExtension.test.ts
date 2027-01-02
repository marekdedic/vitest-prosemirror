import { Schema } from "prosemirror-model";
import { NodeSelection } from "prosemirror-state";
import { describe, expect, test } from "vitest";

import { renderProseMirror } from "../../src/index";
import { blockquote, doc, hr, p } from "../builders";

const textSchema = new Schema({
  nodes: { doc: { content: "text*" }, text: {} },
});

describe("selection extension", () => {
  test("should extend the selection forward from a caret", () => {
    const testEditor = renderProseMirror(doc(p("H<caret>ello")));

    testEditor.setSelection("caret");
    testEditor.type("{Shift-ArrowRight}");

    expect(testEditor.state.selection.anchor).toBe(2);
    expect(testEditor.state.selection.head).toBe(3);
  });

  test("should extend the selection backward from a caret", () => {
    const testEditor = renderProseMirror(doc(p("He<caret>llo")));

    testEditor.setSelection("caret");
    testEditor.type("{Shift-ArrowLeft}");

    expect(testEditor.state.selection.anchor).toBe(3);
    expect(testEditor.state.selection.head).toBe(2);
  });

  test("should extend over a whole grapheme cluster", () => {
    const testEditor = renderProseMirror(doc(p("a<caret>👍b")));

    testEditor.setSelection("caret");
    testEditor.type("{Shift-ArrowRight}");

    expect(testEditor.state.selection.from).toBe(2);
    expect(testEditor.state.selection.to).toBe(4);

    // Typing over the extended range replaces the whole emoji.
    testEditor.type("x");

    expect(testEditor.doc).toEqualProseMirrorNode(doc(p("axb")));
  });

  test("should shrink the selection when the head moves back", () => {
    const testEditor = renderProseMirror(doc(p("Hello")));

    testEditor.setSelection({ anchor: 2, head: 4 });
    testEditor.type("{Shift-ArrowLeft}");

    expect(testEditor.state.selection.anchor).toBe(2);
    expect(testEditor.state.selection.head).toBe(3);
  });

  test("should replace the range built by repeated extension", () => {
    const testEditor = renderProseMirror(doc(p("<caret>Hello")));

    testEditor.setSelection("caret");
    testEditor.type("{Shift-ArrowRight}{Shift-ArrowRight}x");

    expect(testEditor.doc).toEqualProseMirrorNode(doc(p("xllo")));
  });

  test("should extend the selection forward into the next paragraph", () => {
    const testEditor = renderProseMirror(doc(p("ab<a>"), p("<b>cd")));

    testEditor.setSelection("a");
    testEditor.type("{Shift-ArrowRight}");

    expect(testEditor).toHaveSelection({ anchor: "a", head: "b" });
  });

  test("should extend the selection backward into the previous paragraph", () => {
    const testEditor = renderProseMirror(doc(p("ab<a>"), p("<b>cd")));

    testEditor.setSelection("b");
    testEditor.type("{Shift-ArrowLeft}");

    expect(testEditor).toHaveSelection({ anchor: "b", head: "a" });
  });

  test("should shrink the selection back across a paragraph boundary", () => {
    const testEditor = renderProseMirror(doc(p("<a>ab<b>"), p("<c>cd")));

    testEditor.setSelection({ anchor: "a", head: "c" });
    testEditor.type("{Shift-ArrowLeft}");

    expect(testEditor).toHaveSelection({ anchor: "a", head: "b" });
  });

  test("should extend the selection over a leaf block into a nested paragraph", () => {
    const testEditor = renderProseMirror(
      doc(p("ab<a>"), hr(), blockquote(p("<b>cd"))),
    );

    testEditor.setSelection("a");
    testEditor.type("{Shift-ArrowRight}");

    expect(testEditor).toHaveSelection({ anchor: "a", head: "b" });
  });

  test("should not extend the selection past the edges of the document", () => {
    const testEditor = renderProseMirror(doc(p("<a>ab<b>")));

    testEditor.setSelection({ anchor: "a", head: "b" });
    testEditor.type("{Shift-ArrowRight}");

    expect(testEditor).toHaveSelection({ anchor: "a", head: "b" });

    testEditor.setSelection({ anchor: "b", head: "a" });
    testEditor.type("{Shift-ArrowLeft}");

    expect(testEditor).toHaveSelection({ anchor: "b", head: "a" });
  });

  test("should keep an all selection at the end of the document", () => {
    const testEditor = renderProseMirror(doc(p("ab"), p("cd")));

    testEditor.setSelection("all");
    testEditor.type("{Shift-ArrowRight}");

    expect(testEditor).toHaveSelection("all");
  });

  test("should keep a node selection on the last block", () => {
    const testEditor = renderProseMirror(doc(p("ab"), hr()));
    const selection = NodeSelection.create(testEditor.doc, 4);

    testEditor.setSelection(selection);
    testEditor.type("{Shift-ArrowRight}");

    expect(testEditor).toHaveSelection(selection);
  });

  test.each([
    { key: "{ArrowLeft}", pos: 0 },
    { key: "{Shift-ArrowLeft}", pos: 0 },
    { key: "{ArrowRight}", pos: 2 },
    { key: "{Shift-ArrowRight}", pos: 2 },
  ])("should stop $key at the edge of a textblock document", ({ key, pos }) => {
    const testEditor = renderProseMirror(
      textSchema.node("doc", null, [textSchema.text("ab")]),
    );

    testEditor.setSelection(pos);
    testEditor.type(key);

    expect(testEditor).toHaveSelection(pos);
  });

  test.each([
    { key: "{Shift-ArrowLeft}", pos: 0 },
    { key: "{ArrowRight}", pos: 3 },
    { key: "{Shift-ArrowRight}", pos: 3 },
  ])(
    "should still reject right-to-left motion with $key at a document edge",
    ({ key, pos }) => {
      const testEditor = renderProseMirror(
        textSchema.node("doc", null, [textSchema.text("אבג")]),
      );
      testEditor.setSelection(pos);

      expect(() => {
        testEditor.type(key);
      }).toThrow("right-to-left");
    },
  );

  test("should throw for word motion and word extension", () => {
    const testEditor = renderProseMirror(doc(p("Hello")));
    testEditor.setSelection("start");

    expect(() => {
      testEditor.type("{Ctrl-ArrowRight}");
    }).toThrow('Cannot simulate the "ArrowRight" key');
    expect(() => {
      testEditor.type("{Shift-Ctrl-ArrowRight}");
    }).toThrow('Cannot simulate the "ArrowRight" key');
  });
});
