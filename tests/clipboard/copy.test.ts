import type { EditorView, NodeView } from "prosemirror-view";

import { describe, expect, test } from "vitest";

import { renderProseMirror } from "../../src/index";
import { doc, p, strong } from "../builders";

describe("copy", () => {
  test("should serialise the selection to html and text", () => {
    const testEditor = renderProseMirror(doc(p("hello ", strong("world"))));
    testEditor.setSelection("all");

    const { html, text } = testEditor.copy();

    expect(html).toContain("<strong>world</strong>");
    expect(text).toBe("hello world");
  });

  test("should round-trip through paste", () => {
    const source = renderProseMirror(doc(p("a", strong("b"))));
    source.setSelection("all");
    const clipboard = source.copy();

    const target = renderProseMirror(doc(p()));
    target.setSelection("start");
    target.paste(clipboard);

    expect(target.doc).toEqualProseMirrorNode(doc(p("a", strong("b"))));
  });

  test("should return empty strings for an empty selection", () => {
    const testEditor = renderProseMirror(doc(p("hello")));
    testEditor.setSelection("start");

    expect(testEditor.copy()).toStrictEqual({ html: "", text: "" });
  });

  test("should copy from a non-editable editor", () => {
    const testEditor = renderProseMirror(doc(p("hello")), {
      editorProps: { editable: () => false },
    });
    testEditor.setSelection("all");

    expect(testEditor.copy().text).toBe("hello");
  });

  test("should return what a handler preventing the default wrote", () => {
    const testEditor = renderProseMirror(doc(p("hello")), {
      editorProps: {
        handleDOMEvents: {
          copy: (_: EditorView, event: ClipboardEvent): void => {
            event.clipboardData?.setData("text/plain", "custom");
            event.preventDefault();
          },
        },
      },
    });
    testEditor.setSelection("all");

    expect(testEditor.copy()).toStrictEqual({ html: "", text: "custom" });
  });

  test("should discard what a handler wrote without preventing the default", () => {
    const testEditor = renderProseMirror(doc(p("hello")), {
      editorProps: {
        handleDOMEvents: {
          copy: (_: EditorView, event: ClipboardEvent): boolean => {
            event.clipboardData?.setData("text/plain", "custom");
            return true;
          },
        },
      },
    });
    testEditor.setSelection("all");

    expect(testEditor.copy()).toStrictEqual({ html: "", text: "" });
  });

  test("should dispatch the event where the selection starts", () => {
    const targets: Array<EventTarget | null> = [];
    const testEditor = renderProseMirror(doc(p("a"), p("b", strong("cd"))), {
      editorProps: {
        handleDOMEvents: {
          copy: (_: EditorView, event: ClipboardEvent): void => {
            targets.push(event.target);
          },
        },
      },
    });
    testEditor.setSelection({ anchor: 7, head: 6 });
    testEditor.copy();
    testEditor.setSelection({ anchor: 2, head: 7 });
    testEditor.copy();

    expect(targets).toStrictEqual([
      testEditor.element("strong"),
      testEditor.element("p"),
    ]);
  });

  test("should let a node view stop the event", () => {
    const testEditor = renderProseMirror(doc(p("hello")), {
      editorProps: {
        nodeViews: {
          paragraph: (): NodeView => {
            const dom = document.createElement("p");
            return { contentDOM: dom, dom, stopEvent: () => true };
          },
        },
      },
    });
    testEditor.setSelection({ anchor: 1, head: 6 });

    expect(testEditor.copy()).toStrictEqual({ html: "", text: "" });
  });
});
