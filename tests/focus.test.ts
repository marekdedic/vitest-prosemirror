import { afterEach, expect, test, vi } from "vitest";

import { renderProseMirror } from "../src/index";
import { doc, img, p } from "./builders";

afterEach(() => {
  document.querySelector("body > input")?.remove();
});

const addInput = (): HTMLInputElement => {
  const input = document.createElement("input");
  document.body.append(input);
  return input;
};

test("an editor isn't focused when rendered", () => {
  expect(renderProseMirror(doc(p("hello"))).hasFocus).toBe(false);
});

test("focus() focuses the editor and runs its focus handlers", () => {
  const onFocus = vi.fn<() => void>();
  const editor = renderProseMirror(doc(p("hello")), {
    editorProps: { handleDOMEvents: { focus: onFocus } },
  });
  editor.focus();

  expect(editor.hasFocus).toBe(true);
  expect(onFocus).toHaveBeenCalledTimes(1);
});

test("focus() keeps the selection", async () => {
  expect.assertions(1);

  const editor = renderProseMirror(doc(p("hello")));
  editor.setSelection({ anchor: 2, head: 5 });
  editor.focus();
  // Lets a queued selectionchange event arrive
  await new Promise((resolve) => {
    setTimeout(resolve, 50);
  });

  expect(editor).toHaveSelection({ anchor: 2, head: 5 });
});

test("typing works after focus()", () => {
  const editor = renderProseMirror(doc(p("hello")));
  editor.focus();
  editor.setSelection("end");
  editor.type("abc");

  expect(editor.doc).toEqualProseMirrorNode(doc(p("helloabc")));
});

test("focusing another element takes the focus from the editor, and focus() returns it", () => {
  const input = addInput();
  const editor = renderProseMirror(doc(p("hello")));
  editor.focus();
  input.focus();

  expect(editor.hasFocus).toBe(false);

  editor.focus();

  expect(editor.hasFocus).toBe(true);
  expect(document.activeElement).not.toBe(input);
});

test("hasFocus is false while an input in a node view has the focus", () => {
  const editor = renderProseMirror(doc(p(img({ src: "x.png" }))), {
    editorProps: {
      nodeViews: {
        image: () => ({ dom: document.createElement("input") }),
      },
    },
  });
  editor.focus();
  editor.element("input").focus();

  expect(document.activeElement).toBe(editor.element("input"));
  expect(editor.hasFocus).toBe(false);
});

test("focus() does nothing in a read-only editor", () => {
  const editor = renderProseMirror(doc(p("hello")), {
    editorProps: { editable: () => false },
  });
  editor.focus();

  expect(editor.hasFocus).toBe(false);
});

test("both throw once the editor is destroyed", () => {
  const editor = renderProseMirror(doc(p("hello")));
  editor.destroy();

  expect(() => {
    editor.focus();
  }).toThrow("has been destroyed");
  expect(() => editor.hasFocus).toThrow("has been destroyed");
});
