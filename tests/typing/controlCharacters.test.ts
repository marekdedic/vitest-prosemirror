import { baseKeymap } from "prosemirror-commands";
import { keymap } from "prosemirror-keymap";
import { describe, expect, test, vi } from "vitest";

import { renderProseMirror } from "../../src/index";
import { doc, p } from "../builders";

describe("control characters", () => {
  test.each(["\n", "\r\n", "\r"])("%j should press Enter", (lineBreak) => {
    const testEditor = renderProseMirror(doc(p("a")), {
      editorProps: { plugins: [keymap(baseKeymap)] },
    });

    testEditor.setSelection("end");
    testEditor.type(`x${lineBreak}y`);

    expect(testEditor.doc).toEqualProseMirrorNode(doc(p("ax"), p("y")));
  });

  test("a line break should do nothing without a handler, as {Enter}", () => {
    const testEditor = renderProseMirror(doc(p("a")));

    testEditor.setSelection("end");
    testEditor.type("x\ny");

    expect(testEditor.doc).toEqualProseMirrorNode(doc(p("axy")));
  });

  test("a tab should press Tab", () => {
    const onTab = vi.fn<() => boolean>(() => true);
    const testEditor = renderProseMirror(doc(p("a")), {
      editorProps: { plugins: [keymap({ Tab: onTab })] },
    });

    testEditor.setSelection("end");
    testEditor.type("x\ty");

    expect(onTab).toHaveBeenCalledTimes(1);
    expect(testEditor.doc).toEqualProseMirrorNode(doc(p("axy")));
  });

  test("other control characters should throw before typing anything", () => {
    const testEditor = renderProseMirror(doc(p("a")));

    testEditor.setSelection("end");

    expect(() => {
      testEditor.type("x\u001B");
    }).toThrow("Cannot simulate typing the control character U+001B");
    expect(testEditor.doc).toEqualProseMirrorNode(doc(p("a")));
  });
});
