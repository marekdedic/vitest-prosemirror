import type { EditorView } from "prosemirror-view";

import { Plugin } from "prosemirror-state";
import { describe, expect, test } from "vitest";

import { renderProseMirror } from "../../src/index";
import { doc, p, strong } from "../builders";

describe("cut", () => {
  test("should delete the selection and return what copy would", () => {
    const testEditor = renderProseMirror(doc(p("hello ", strong("world"))));
    testEditor.setSelection({ anchor: 7, head: 12 });
    const copied = testEditor.copy();

    expect(testEditor.cut()).toStrictEqual(copied);
    expect(copied.text).toBe("world");
    expect(testEditor.doc).toEqualProseMirrorNode(doc(p("hello ")));
  });

  test("should round-trip through paste", () => {
    const testEditor = renderProseMirror(doc(p("a", strong("b"))));
    testEditor.setSelection("all");

    testEditor.paste(testEditor.cut());

    expect(testEditor.doc).toEqualProseMirrorNode(doc(p("a", strong("b"))));
  });

  test("should set the cut metadata on the transaction", () => {
    const metas: Array<unknown> = [];
    const recordMeta = new Plugin({
      filterTransaction: (tr): boolean => {
        metas.push(tr.getMeta("uiEvent"));
        return true;
      },
    });
    const testEditor = renderProseMirror(doc(p("hello")), {
      editorProps: { plugins: [recordMeta] },
    });
    testEditor.setSelection("all");

    testEditor.cut();

    expect(metas).toContain("cut");
  });

  test("should do nothing for an empty selection", () => {
    const testEditor = renderProseMirror(doc(p("hello")));
    testEditor.setSelection("start");

    expect(testEditor.cut()).toStrictEqual({ html: "", text: "" });
    expect(testEditor.doc).toEqualProseMirrorNode(doc(p("hello")));
  });

  test("should do nothing in a non-editable editor", () => {
    const testEditor = renderProseMirror(doc(p("hello")), {
      editorProps: { editable: () => false },
    });
    testEditor.setSelection("all");

    expect(testEditor.cut()).toStrictEqual({ html: "", text: "" });
    expect(testEditor.doc).toEqualProseMirrorNode(doc(p("hello")));
  });

  test("should let a handler cut something for an empty selection", () => {
    const testEditor = renderProseMirror(doc(p("hello")), {
      editorProps: {
        handleDOMEvents: {
          cut: (view: EditorView, event: ClipboardEvent): void => {
            event.clipboardData?.setData(
              "text/plain",
              view.state.doc.textContent,
            );
            event.preventDefault();
            view.dispatch(view.state.tr.delete(1, 6));
          },
        },
      },
    });
    testEditor.setSelection("start");

    expect(testEditor.cut()).toStrictEqual({ html: "", text: "hello" });
    expect(testEditor.doc).toEqualProseMirrorNode(doc(p()));
  });
});
