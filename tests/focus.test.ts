import { afterEach, describe, expect, test, vi } from "vitest";

import { type ProseMirrorEditor, renderProseMirror } from "../src/index";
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

interface Action {
  name: string;
  run(editor: ProseMirrorEditor): void;
}

const keyboardActions: Array<Action> = [
  {
    name: "type()",
    run: (editor): void => {
      editor.type("a");
    },
  },
  {
    name: "paste()",
    run: (editor): void => {
      editor.paste("a");
    },
  },
  {
    name: "copy()",
    run: (editor): void => {
      editor.copy();
    },
  },
  {
    name: "cut()",
    run: (editor): void => {
      editor.cut();
    },
  },
];

const dragActions: Array<Action> = [
  {
    name: "dragTo()",
    run: (editor): void => {
      editor.dragTo(1);
    },
  },
  {
    name: "drop()",
    run: (editor): void => {
      editor.drop("a", 1);
    },
  },
];

describe("focusing on input", () => {
  test.each([...keyboardActions, ...dragActions])(
    "$name takes the focus from an element outside the editor before acting",
    ({ run }) => {
      const events: Array<string> = [];
      const log = (_: unknown, event: Event): void => {
        events.push(event.type);
      };
      const editor = renderProseMirror(doc(p("hello")), {
        editorProps: {
          handleDOMEvents: {
            copy: log,
            cut: log,
            dragstart: log,
            drop: log,
            focus: log,
            keydown: log,
            paste: log,
          },
        },
      });
      editor.setSelection({ anchor: 2, head: 5 });
      addInput().focus();
      run(editor);

      expect(editor.hasFocus).toBe(true);
      expect(events[0]).toBe("focus");
      expect(events.filter((event) => event === "focus")).toHaveLength(1);
      expect(events.length).toBeGreaterThan(1);
    },
  );

  const renderWithFocusedInput = (editable: boolean): ProseMirrorEditor => {
    const editor = renderProseMirror(doc(p("hello", img({ src: "x.png" }))), {
      editorProps: {
        editable: () => editable,
        nodeViews: {
          image: () => ({ dom: document.createElement("input") }),
        },
      },
    });
    editor.setSelection({ anchor: 2, head: 5 });
    editor.element("input").focus();
    return editor;
  };

  describe.each([true, false])("with editable: %s", (editable) => {
    test.each(keyboardActions)(
      "$name throws while an input in a node view has the focus",
      ({ name, run }) => {
        const editor = renderWithFocusedInput(editable);
        const input = editor.element("input");
        const before = editor.doc;

        expect(() => {
          run(editor);
        }).toThrow(
          `${name.slice(0, -2)}: a <input> inside the editor has the focus`,
        );
        expect(document.activeElement).toBe(input);
        expect(editor.doc).toBe(before);

        input.blur();

        expect(() => {
          run(editor);
        }).not.toThrow();
      },
    );
  });

  test.each(dragActions)(
    "$name takes the focus from an input in a node view",
    ({ run }) => {
      const editor = renderWithFocusedInput(true);
      run(editor);

      expect(editor.hasFocus).toBe(true);
    },
  );
});
