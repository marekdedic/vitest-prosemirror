import { baseKeymap } from "prosemirror-commands";
import { InputRule, inputRules, undoInputRule } from "prosemirror-inputrules";
import { keymap } from "prosemirror-keymap";
import { schema as basicSchema } from "prosemirror-schema-basic";
import { describe, expect, test } from "vitest";

import { renderProseMirror } from "../../src/index";
import { blockquote, doc, em, img, p, strong } from "../builders";

describe("deletion", () => {
  test("should delete the character before the cursor", () => {
    const initialDoc = doc(p("Hello <cursor>World"));

    const testEditor = renderProseMirror(initialDoc);

    testEditor.setSelection("cursor");
    testEditor.type("{Backspace}");

    const expectedDoc = doc(p("HelloWorld"));

    expect(testEditor.doc).toEqualProseMirrorNode(expectedDoc);
  });

  test("should delete at the end of a paragraph", () => {
    const initialDoc = doc(p("foo"));

    const testEditor = renderProseMirror(initialDoc);

    testEditor.setSelection("end");
    testEditor.type("{Backspace}{Backspace}");

    const expectedDoc = doc(p("f"));

    expect(testEditor.doc).toEqualProseMirrorNode(expectedDoc);
  });

  test("should allow typing after emptying a paragraph", () => {
    const initialDoc = doc(p("a"));

    const testEditor = renderProseMirror(initialDoc);

    testEditor.setSelection("end");
    testEditor.type("{Backspace}b");

    const expectedDoc = doc(p("b"));

    expect(testEditor.doc).toEqualProseMirrorNode(expectedDoc);
  });

  test("should delete the character after the cursor", () => {
    const initialDoc = doc(p("Hello<cursor> World"));

    const testEditor = renderProseMirror(initialDoc);

    testEditor.setSelection("cursor");
    testEditor.type("{Delete}");

    const expectedDoc = doc(p("HelloWorld"));

    expect(testEditor.doc).toEqualProseMirrorNode(expectedDoc);
  });

  test("should throw when passed the removed { from, to } form", () => {
    const initialDoc = doc(p("Hello World"));

    const testEditor = renderProseMirror(initialDoc);

    expect(() => {
      // @ts-expect-error -- { from, to } was removed in favour of { anchor, head }
      testEditor.setSelection({ from: 6, to: 12 });
    }).toThrow("use { anchor, head } instead");
  });

  test("should delete a non-empty selection", () => {
    const initialDoc = doc(p("Hello<selStart> World<selEnd>"));

    const testEditor = renderProseMirror(initialDoc);

    testEditor.setSelection({ anchor: "selStart", head: "selEnd" });
    testEditor.type("{Backspace}");

    const expectedDoc = doc(p("Hello"));

    expect(testEditor.doc).toEqualProseMirrorNode(expectedDoc);
  });

  test("should let 'deleteSelection' handle a non-empty selection", () => {
    const initialDoc = doc(p("Hel<selStart>lo"), p("Wo<selEnd>rld"));

    const testEditor = renderProseMirror(initialDoc, {
      editorProps: {
        plugins: [keymap(baseKeymap)],
      },
    });

    testEditor.setSelection({ anchor: "selStart", head: "selEnd" });
    testEditor.type("{Backspace}");

    const expectedDoc = doc(p("Helrld"));

    expect(testEditor.doc).toEqualProseMirrorNode(expectedDoc);
  });

  test("should let 'joinBackward' handle a block boundary", () => {
    const initialDoc = doc(p("ab"), p("<cursor>cd"));

    const testEditor = renderProseMirror(initialDoc, {
      editorProps: {
        plugins: [keymap(baseKeymap)],
      },
    });

    testEditor.setSelection("cursor");
    testEditor.type("{Backspace}");

    const expectedDoc = doc(p("abcd"));

    expect(testEditor.doc).toEqualProseMirrorNode(expectedDoc);
  });

  test("should let 'joinForward' handle a block boundary", () => {
    const initialDoc = doc(p("ab<cursor>"), p("cd"));

    const testEditor = renderProseMirror(initialDoc, {
      editorProps: {
        plugins: [keymap(baseKeymap)],
      },
    });

    testEditor.setSelection("cursor");
    testEditor.type("{Delete}");

    const expectedDoc = doc(p("abcd"));

    expect(testEditor.doc).toEqualProseMirrorNode(expectedDoc);
  });

  test("should lift out of a blockquote", () => {
    const initialDoc = doc(blockquote(p("<cursor>ab")));

    const testEditor = renderProseMirror(initialDoc, {
      editorProps: {
        plugins: [keymap(baseKeymap)],
      },
    });

    testEditor.setSelection("cursor");
    testEditor.type("{Backspace}");

    const expectedDoc = doc(p("ab"));

    expect(testEditor.doc).toEqualProseMirrorNode(expectedDoc);
  });

  test("should undo an input rule", () => {
    const initialDoc = doc(p("Hello World"));

    const testEditor = renderProseMirror(initialDoc, {
      editorProps: {
        plugins: [
          inputRules({
            rules: [
              new InputRule(/!!/u, (state, _, start, end) =>
                state.tr.replaceWith(start, end, basicSchema.text("XX")),
              ),
            ],
          }),
          keymap({ Backspace: undoInputRule }),
        ],
      },
    });

    testEditor.setSelection("end");
    testEditor.type("!!{Backspace}");

    const expectedDoc = doc(p("Hello World!!"));

    expect(testEditor.doc).toEqualProseMirrorNode(expectedDoc);
  });

  test.each([
    {
      expected: doc(p()),
      initial: doc(p(strong("<selStart>cd<selEnd>"))),
      keys: "{Backspace}",
      name: "a whole marked paragraph",
    },
    {
      expected: doc(p("ab")),
      initial: doc(p("ab", strong("<selStart>cd<selEnd>"))),
      keys: "{Backspace}",
      name: "a whole mark after unmarked text",
    },
    {
      expected: doc(p("ab", strong("d"))),
      initial: doc(p("ab", strong("<selStart>c<selEnd>d"))),
      keys: "{Backspace}",
      name: "the first character of a mark",
    },
    {
      expected: doc(p("ab", strong("d"))),
      initial: doc(p("ab<selStart><selEnd>", strong("cd"))),
      keys: "{Delete}",
      name: "the character after a cursor before a mark",
    },
    {
      expected: doc(p(strong("ab"), "d")),
      initial: doc(p(strong("ab<selStart><selEnd>"), "cd")),
      keys: "{Delete}",
      name: "the character after a cursor at the end of a mark",
    },
    {
      expected: doc(p(em("ab", strong("d")))),
      initial: doc(p(em("ab", strong("<selStart>c<selEnd>d")))),
      keys: "{Backspace}",
      name: "the first character of a nested mark",
    },
  ])("should delete $name", ({ expected, initial, keys }) => {
    const testEditor = renderProseMirror(initial);

    testEditor.setSelection({ anchor: "selStart", head: "selEnd" });
    testEditor.type(keys);

    expect(testEditor.doc).toEqualProseMirrorNode(expected);
  });

  test.each([
    {
      expected: doc(p("a")),
      initial: doc(p("a😀<cursor>")),
      keys: "{Backspace}",
      name: "an emoji before the cursor",
    },
    {
      expected: doc(p("a")),
      initial: doc(p("<cursor>😀a")),
      keys: "{Delete}",
      name: "an emoji after the cursor",
    },
    {
      expected: doc(p("😀")),
      initial: doc(p("😀😀<cursor>")),
      keys: "{Backspace}",
      name: "one of two identical emoji",
    },
    {
      expected: doc(p("a", "b")),
      initial: doc(p("a", strong("😀<cursor>"), "b")),
      keys: "{Backspace}",
      name: "a marked emoji before the cursor",
    },
    {
      expected: doc(p("a", "b")),
      initial: doc(p("a<cursor>", strong("😀"), "b")),
      keys: "{Delete}",
      name: "a marked emoji after the cursor",
    },
    {
      expected: doc(p("e")),
      initial: doc(p("e\u0301<cursor>")),
      keys: "{Backspace}",
      name: "only the combining mark before the cursor",
    },
    {
      expected: doc(p("a")),
      initial: doc(p("<cursor>e\u0301a")),
      keys: "{Delete}",
      name: "a letter with its combining mark after the cursor",
    },
    {
      expected: doc(p("א")),
      initial: doc(p("אב<cursor>")),
      keys: "{Backspace}",
      name: "a right-to-left character",
    },
  ])("should delete $name", ({ expected, initial, keys }) => {
    const testEditor = renderProseMirror(initial);

    testEditor.setSelection("cursor");
    testEditor.type(keys);

    expect(testEditor.doc).toEqualProseMirrorNode(expected);
  });

  test("should throw for an unhandled selection spanning several DOM nodes", () => {
    const initialDoc = doc(p(strong("a<selStart>b"), "c<selEnd>d"));

    const testEditor = renderProseMirror(initialDoc);

    testEditor.setSelection({ anchor: "selStart", head: "selEnd" });

    expect(() => {
      testEditor.type("{Backspace}");
    }).toThrow(
      "Cannot simulate deleting a range that is not inside a single text node",
    );
  });

  test("should throw for an unhandled selection with no text to delete", () => {
    const initialDoc = doc(p(img({ src: "image.png" })));

    const testEditor = renderProseMirror(initialDoc);

    testEditor.setSelection({ anchor: 1, head: 2 });

    expect(() => {
      testEditor.type("{Backspace}");
    }).toThrow(
      "Cannot simulate deleting a range that is not inside a single text node",
    );
  });

  // ProseMirror deletes an atom itself rather than letting the browser near it.
  test("should let ProseMirror delete an atom before the cursor", () => {
    const initialDoc = doc(p(img({ src: "image.png" })));

    const testEditor = renderProseMirror(initialDoc);

    testEditor.setSelection("end");
    testEditor.type("{Backspace}");

    const expectedDoc = doc(p());

    expect(testEditor.doc).toEqualProseMirrorNode(expectedDoc);
  });

  describe.each(["Mod", "Alt", "Meta", "Mod-Shift"])("with %s", (modifier) => {
    test.each(["Backspace", "Delete"])(
      "should throw for %s without a selection",
      (key) => {
        const initialDoc = doc(p("foo b<cursor>ar"));

        const testEditor = renderProseMirror(initialDoc);

        testEditor.setSelection("cursor");

        expect(() => {
          testEditor.type(`{${modifier}-${key}}`);
        }).toThrow(`Cannot simulate the "${key}" key`);
        expect(testEditor.doc).toEqualProseMirrorNode(initialDoc);
      },
    );

    test.each(["Backspace", "Delete"])(
      "should delete the selection on %s",
      (key) => {
        const initialDoc = doc(p("foo <start>ba<end>r"));

        const testEditor = renderProseMirror(initialDoc);

        testEditor.setSelection({ anchor: "start", head: "end" });
        testEditor.type(`{${modifier}-${key}}`);

        expect(testEditor.doc).toEqualProseMirrorNode(doc(p("foo r")));
      },
    );
  });

  test("should let a keymap handle a key with a modifier", () => {
    const initialDoc = doc(p("foo"));

    const testEditor = renderProseMirror(initialDoc, {
      editorProps: { plugins: [keymap({ "Mod-Backspace": () => true })] },
    });

    testEditor.setSelection("end");
    testEditor.type("{Mod-Backspace}");

    expect(testEditor.doc).toEqualProseMirrorNode(initialDoc);
  });
});
