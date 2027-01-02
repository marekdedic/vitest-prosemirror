import { afterEach, beforeEach, describe, expect, test } from "vitest";

import { type ProseMirrorEditor, renderProseMirror } from "../../src/index";
import { doc, p } from "../builders";

let input: HTMLInputElement;

beforeEach(() => {
  input = document.createElement("input");
  document.body.append(input);
});

afterEach(() => {
  input.remove();
});

const logKeyEvents = (target: HTMLElement): Array<string> => {
  const events: Array<string> = [];
  for (const type of ["keydown", "keypress", "keyup"]) {
    target.addEventListener(type, () => {
      events.push(type);
    });
  }
  return events;
};

interface RenderOptions {
  editable?: boolean;
  on?: "keydown" | "keypress" | "keyup";
  onKey(editorElement: HTMLElement): void;
  prevent?: boolean;
  trigger?: string;
}

const render = ({
  editable = true,
  on = "keydown",
  onKey,
  prevent = true,
  trigger = "k",
}: RenderOptions): ProseMirrorEditor => {
  const editor = renderProseMirror(doc(p("abc")), {
    editorProps: {
      editable: () => editable,
      handleDOMEvents: {
        [on]: (view: { dom: HTMLElement }, event: KeyboardEvent): boolean => {
          if (event.key !== trigger) {
            return false;
          }
          onKey(view.dom);
          if (prevent) {
            event.preventDefault();
          }
          return prevent;
        },
      },
    },
  });
  editor.setSelection(2);
  return editor;
};

const focusInput = (): void => {
  input.focus();
};

describe("when a key moves the focus out of the editor", () => {
  test("the following keys throw", () => {
    const editor = render({ onKey: focusInput });

    expect(() => {
      editor.type("x{Mod-k}zz");
    }).toThrow(
      'type: the focus moved from the editor to <input> while typing, so the input of "z"',
    );
    expect(editor.doc).toEqualProseMirrorNode(doc(p("axbc")));
  });

  test("the following keys throw when the focus moved on keyup", () => {
    const editor = render({ on: "keyup", onKey: focusInput });

    expect(() => {
      editor.type("kz");
    }).toThrow('the input of "z"');
    expect(editor.doc).toEqualProseMirrorNode(doc(p("akbc")));
  });

  test("the following keys throw after a plain blur", () => {
    const editor = render({
      onKey: (element) => {
        element.blur();
      },
      trigger: "Escape",
    });

    expect(() => {
      editor.type("{Escape}z");
    }).toThrow("the focus moved from the editor to <body>");
    expect(editor.doc).toEqualProseMirrorNode(doc(p("abc")));
  });

  test("a prevented last key doesn't throw, and its keyup goes to the new element", () => {
    const events = logKeyEvents(input);
    const editor = render({ onKey: focusInput });
    editor.type("{Mod-k}");

    expect(events).toStrictEqual(["keyup"]);
    expect(document.activeElement).toBe(input);
  });

  test("a later type() call focuses the editor again", () => {
    const editor = render({ onKey: focusInput });
    editor.type("{Mod-k}");
    editor.type("zz");

    expect(editor.doc).toEqualProseMirrorNode(doc(p("azzbc")));
  });

  test("a character that wasn't prevented throws after its keypress on the new element", () => {
    const events = logKeyEvents(input);
    const editor = render({ onKey: focusInput, prevent: false });

    expect(() => {
      editor.type("k");
    }).toThrow('the input of "k"');
    expect(events).toStrictEqual(["keypress"]);
    expect(editor.doc).toEqualProseMirrorNode(doc(p("abc")));
  });

  test("a character doesn't throw when the new element prevents its keypress", () => {
    const events = logKeyEvents(input);
    input.addEventListener("keypress", (event) => {
      event.preventDefault();
    });
    const editor = render({ onKey: focusInput, prevent: false });
    editor.type("k");

    expect(events).toStrictEqual(["keypress", "keyup"]);
    expect(editor.doc).toEqualProseMirrorNode(doc(p("abc")));
  });

  test("a character throws when the focus moved on keypress", () => {
    const editor = render({
      on: "keypress",
      onKey: focusInput,
      prevent: false,
    });

    expect(() => {
      editor.type("k");
    }).toThrow('the input of "k"');
    expect(editor.doc).toEqualProseMirrorNode(doc(p("abc")));
  });

  test.each([
    { key: "{Backspace}", trigger: "Backspace" },
    { key: "{Delete}", trigger: "Delete" },
    { key: "{ArrowLeft}", trigger: "ArrowLeft" },
    { key: "{Mod-c}", trigger: "c" },
    { key: "{Mod-x}", trigger: "x" },
  ])("$key that wasn't prevented throws", ({ key, trigger }) => {
    const editor = render({ onKey: focusInput, prevent: false, trigger });

    expect(() => {
      editor.type(key);
    }).toThrow("the focus moved from the editor to <input>");
    expect(editor.doc).toEqualProseMirrorNode(doc(p("abc")));
    expect(editor).toHaveSelection(2);
  });

  test("a key without an effect on the document doesn't throw", () => {
    const events = logKeyEvents(input);
    const editor = render({
      onKey: focusInput,
      prevent: false,
      trigger: "Tab",
    });
    editor.type("{Tab}");

    expect(events).toStrictEqual(["keyup"]);
  });
});

test("typing continues when a handler returns the focus to the editor", () => {
  const editor = render({
    onKey: (element) => {
      input.focus();
      element.focus();
    },
  });
  editor.type("{Mod-k}zz");

  expect(editor.doc).toEqualProseMirrorNode(doc(p("azzbc")));
});

test("a read-only editor that never had the focus doesn't throw", () => {
  const events = logKeyEvents(input);
  const editor = render({ editable: false, onKey: focusInput });
  editor.type("{Mod-k}zz");

  expect(events).toStrictEqual([]);
  expect(editor.doc).toEqualProseMirrorNode(doc(p("abc")));
});
