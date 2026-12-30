import { keymap } from "prosemirror-keymap";
import { Plugin } from "prosemirror-state";
import { describe, expect, test } from "vitest";

import { type ProseMirrorEditor, renderProseMirror } from "../../src/index";
import { doc, img, p, strong } from "../builders";

const render = (
  initialDoc: ReturnType<typeof doc>,
  editable = true,
): { editor: ProseMirrorEditor; events: Array<string> } => {
  const events: Array<string> = [];
  const record = (_view: unknown, event: Event): false => {
    events.push(event.type);
    return false;
  };
  const recorder = new Plugin({
    filterTransaction: (tr): boolean => {
      if (tr.docChanged) {
        events.push(`change:${String(tr.getMeta("uiEvent"))}`);
      }
      return true;
    },
    props: {
      handleDOMEvents: {
        copy: record,
        cut: record,
        keydown: record,
        keypress: record,
        keyup: record,
      },
    },
  });
  const editor = renderProseMirror(initialDoc, {
    editorProps: { editable: () => editable, plugins: [recorder] },
  });
  return { editor, events };
};

describe("clipboard keys", () => {
  describe.each(["{Shift-Delete}", "{Mod-x}"])("%s", (key) => {
    test.each([
      ["text", doc(p("a<from>b<to>c")), doc(p("ac"))],
      [
        "several text nodes",
        doc(p("a<from>b", strong("c"), "d<to>e")),
        doc(p("ae")),
      ],
      ["several blocks", doc(p("a<from>b"), p("c<to>d")), doc(p("ad"))],
      ["an image", doc(p("a<from>", img({ src: "x" }), "<to>")), doc(p("a"))],
    ])("should cut %s", (_, initialDoc, expectedDoc) => {
      const { editor, events } = render(initialDoc);
      editor.setSelection({ anchor: "from", head: "to" });

      editor.type(key);

      expect(editor.doc).toEqualProseMirrorNode(expectedDoc);
      expect(events).toStrictEqual(["keydown", "cut", "change:cut", "keyup"]);
    });

    test("should only dispatch the event for an empty selection", () => {
      const initialDoc = doc(p("a<cursor>b"));
      const { editor, events } = render(initialDoc);
      editor.setSelection("cursor");

      editor.type(key);

      expect(editor.doc).toEqualProseMirrorNode(initialDoc);
      expect(events).toStrictEqual(["keydown", "cut", "keyup"]);
    });

    test("should not change a read-only editor", () => {
      const initialDoc = doc(p("ab"));
      const { editor } = render(initialDoc, false);
      editor.setSelection("all");

      editor.type(key);

      expect(editor.doc).toEqualProseMirrorNode(initialDoc);
    });
  });

  test("should copy on Mod-c", () => {
    const initialDoc = doc(p("ab"));
    const { editor, events } = render(initialDoc);
    editor.setSelection("all");

    editor.type("{Mod-c}");

    expect(editor.doc).toEqualProseMirrorNode(initialDoc);
    expect(events).toStrictEqual(["keydown", "copy", "keyup"]);
  });

  test.each(["{Mod-Shift-c}", "{Mod-Shift-x}", "{Mod-Alt-x}", "{Meta-x}"])(
    "should neither copy nor cut on %s",
    (key) => {
      const { editor, events } = render(doc(p("ab")));
      editor.setSelection("all");

      editor.type(key);

      expect(events).toStrictEqual(["keydown", "keyup"]);
    },
  );

  test.each(["{Mod-v}", "{Mod-Shift-v}"])("should throw on %s", (key) => {
    const { editor } = render(doc(p("ab")));

    expect(() => {
      editor.type(key);
    }).toThrow("Use paste() instead");
  });

  test.each(["Shift-Delete", "Mod-x", "Mod-c", "Mod-v"])(
    "should leave %s to a handler that takes it",
    (key) => {
      const initialDoc = doc(p("ab"));
      const events: Array<string> = [];
      const editor = renderProseMirror(initialDoc, {
        editorProps: {
          handleDOMEvents: {
            copy: (): void => {
              events.push("copy");
            },
            cut: (): void => {
              events.push("cut");
            },
          },
          plugins: [
            keymap({
              [key]: (): boolean => {
                events.push("handled");
                return true;
              },
            }),
          ],
        },
      });
      editor.setSelection("all");

      editor.type(`{${key}}`);

      expect(events).toStrictEqual(["handled"]);
      expect(editor.doc).toEqualProseMirrorNode(initialDoc);
    },
  );
});
