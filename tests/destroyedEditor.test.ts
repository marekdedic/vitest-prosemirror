import type { Slice } from "prosemirror-model";
import type { DirectEditorProps } from "prosemirror-view";

import { describe, expect, test } from "vitest";

import { type ProseMirrorEditor, renderProseMirror } from "../src/index";
import { doc, p } from "./builders";

const render = (
  props: (destroy: () => void) => Partial<DirectEditorProps>,
): ProseMirrorEditor => {
  const editor: ProseMirrorEditor = renderProseMirror(doc(p("abcdef")), {
    editorProps: props(() => {
      editor.destroy();
    }),
  });
  editor.setSelection({ anchor: 2, head: 4 });
  return editor;
};

const destroyOn =
  (
    type: "dragstart" | "focus" | "keydown" | "mousedown",
    prevent = false,
  ): ((destroy: () => void) => Partial<DirectEditorProps>) =>
  (destroy) => ({
    handleDOMEvents: {
      [type]: (_view: unknown, event: Event): boolean => {
        destroy();
        if (prevent) {
          event.preventDefault();
        }
        return prevent;
      },
    },
  });

const message = (method: string): string =>
  `${method}: a handler destroyed the editor before the action was finished.`;

const actions: Array<{
  act(editor: ProseMirrorEditor): void;
  method: string;
}> = [
  {
    act: (editor): void => {
      editor.type("x");
    },
    method: "type",
  },
  {
    act: (editor): void => {
      editor.paste("x");
    },
    method: "paste",
  },
  {
    act: (editor): void => {
      editor.copy();
    },
    method: "copy",
  },
  {
    act: (editor): void => {
      editor.cut();
    },
    method: "cut",
  },
  {
    act: (editor): void => {
      editor.dragTo(6);
    },
    method: "dragTo",
  },
  {
    act: (editor): void => {
      editor.drop("x", 6);
    },
    method: "drop",
  },
];

describe("when a handler destroys the editor", () => {
  test.each(actions)("$method() throws on focus", ({ act, method }) => {
    const editor = render(destroyOn("focus"));

    expect(() => {
      act(editor);
    }).toThrow(message(method));
  });

  test("a plain-text paste throws on the Shift keydown", () => {
    const editor = render(destroyOn("keydown"));

    expect(() => {
      editor.paste({ plainText: true, text: "x" });
    }).toThrow(message("paste"));
  });

  test("dragTo() throws on dragstart", () => {
    const editor = render(destroyOn("dragstart"));

    expect(() => {
      editor.dragTo(6);
    }).toThrow(message("dragTo"));
  });

  test("dragTo() throws while the dragged content is serialised", () => {
    const editor = render((destroy) => ({
      transformCopied: (slice): Slice => {
        destroy();
        return slice;
      },
    }));

    expect(() => {
      editor.dragTo(6);
    }).toThrow(message("dragTo"));
  });

  test("dragTo() doesn't throw on a prevented dragstart", () => {
    const editor = render(destroyOn("dragstart", true));

    expect(() => {
      editor.dragTo(6);
    }).not.toThrow();
  });

  // Jsdom reports errors thrown in listeners to the window, failing the run.
  test.each(["click", "dblClick", "tripleClick"] as const)(
    "%s() ends on an unprevented mousedown",
    (method) => {
      const editor = render(destroyOn("mousedown"));

      expect(editor[method]({ at: 2 })).toBe(false);
      expect(() => editor.doc).toThrow("has been destroyed");
    },
  );
});
