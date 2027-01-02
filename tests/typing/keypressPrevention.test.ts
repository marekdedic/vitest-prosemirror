import { NodeSelection } from "prosemirror-state";
import { describe, expect, test } from "vitest";

import { renderProseMirror } from "../../src/index";
import { doc, img, p } from "../builders";

describe("a prevented keypress", () => {
  test("types once over the whole document", () => {
    const editor = renderProseMirror(doc(p("ab"), p("cd")));
    editor.setSelection("all");
    editor.type("xy");

    expect(editor.doc).toEqualProseMirrorNode(doc(p("xy")));
  });

  test("types once over a selection across paragraphs", () => {
    const editor = renderProseMirror(doc(p("a<from>b"), p("c<to>d")));
    editor.setSelection({ anchor: "from", head: "to" });
    editor.type("xy");

    expect(editor.doc).toEqualProseMirrorNode(doc(p("axyd")));
  });

  test("types once over a selected node", () => {
    const initialDoc = doc(p("a", img({ src: "image.png" }), "b"));
    const editor = renderProseMirror(initialDoc);
    editor.setSelection(NodeSelection.create(initialDoc, 2));
    editor.type("x");

    expect(editor.doc).toEqualProseMirrorNode(doc(p("axb")));
  });

  const initialDoc = doc(p("a<from>", img({ src: "image.png" })), p("c<to>d"));

  test.each([
    { name: "the whole document", selection: "all" as const },
    { name: "a selected node", selection: NodeSelection.create(initialDoc, 2) },
    { name: "two paragraphs", selection: { anchor: "from", head: "to" } },
  ])("rejects a character above U+FFFF over $name", ({ selection }) => {
    const editor = renderProseMirror(initialDoc);
    editor.setSelection(selection);

    expect(() => {
      editor.type("😀");
    }).toThrow("above U+FFFF");
    expect(editor.doc).toEqualProseMirrorNode(initialDoc);
  });

  test("types nothing when handleKeyPress handles it", () => {
    const editor = renderProseMirror(doc(p("ab")), {
      editorProps: { handleKeyPress: (_view, event) => event.key === "x" },
    });
    editor.setSelection("end");
    editor.type("xy");

    expect(editor.doc).toEqualProseMirrorNode(doc(p("aby")));
  });

  test("types nothing when a DOM event handler prevents it, but still fires keyup", () => {
    const events: Array<string> = [];
    const editor = renderProseMirror(doc(p("ab")), {
      editorProps: {
        handleDOMEvents: {
          keypress: (_view, event) => {
            event.preventDefault();
            return false;
          },
          keyup: (_view, event) => {
            events.push(event.type);
            return false;
          },
        },
      },
    });
    editor.setSelection("end");
    editor.type("x");

    expect(editor.doc).toEqualProseMirrorNode(doc(p("ab")));
    expect(events).toStrictEqual(["keyup"]);
  });
});
