import type { EditorProps, EditorView } from "prosemirror-view";

import {
  type NodeSpec,
  type Node as ProseMirrorNode,
  Schema,
  type Slice,
} from "prosemirror-model";
import { schema as basicSchema } from "prosemirror-schema-basic";
import { NodeSelection, Plugin } from "prosemirror-state";
import { builders } from "prosemirror-test-builder";
import { describe, expect, test, vi } from "vitest";

import { renderProseMirror } from "../../src/index";
import { blockquote, doc, em, hr, img, link, p, strong } from "../builders";

const draggableParagraphs = (
  spec: NodeSpec = {},
): {
  b: ReturnType<typeof builders>;
  document: ProseMirrorNode;
} => {
  const { marks, nodes } = basicSchema.spec;
  const b = builders(
    new Schema({
      marks,
      nodes: nodes.update("paragraph", {
        ...nodes.get("paragraph"),
        draggable: true,
        ...spec,
      }),
    }),
  );
  return {
    b,
    document: b["doc"](
      b["paragraph"](b["strong"]("one")),
      b["paragraph"]("two"),
    ),
  };
};

describe("dragTo", () => {
  test("should move the selection", () => {
    const editor = renderProseMirror(doc(p("<a>one<b> two<end>")));
    editor.setSelection({ anchor: "a", head: "b" });

    editor.dragTo("end");

    expect(editor.doc).toEqualProseMirrorNode(doc(p(" twoone")));
    expect(editor).toHaveSelection({ anchor: 5, head: 8 });
  });

  test("should copy the selection", () => {
    const editor = renderProseMirror(doc(p("<a>one<b> two<end>")));
    editor.setSelection({ anchor: "a", head: "b" });

    editor.dragTo("end", { copy: true });

    expect(editor.doc).toEqualProseMirrorNode(doc(p("one twoone")));
  });

  test("should move a selected node", () => {
    const editor = renderProseMirror(doc(hr(), p("one")));
    editor.setSelection(NodeSelection.create(editor.doc, 0));

    editor.dragTo(editor.doc.content.size);

    expect(editor.doc).toEqualProseMirrorNode(doc(p("one"), hr()));
  });

  test("should move an element that isn't selected", () => {
    const editor = renderProseMirror(
      doc(p("<a>one"), p("two", img({ src: "i.png" }))),
    );

    editor.dragTo("a", { dragged: "img" });

    expect(editor.doc).toEqualProseMirrorNode(
      doc(p(img({ src: "i.png" }), "one"), p("two")),
    );
  });

  test("should drag only the given element when it is in the selection", () => {
    const editor = renderProseMirror(
      doc(p("<a>one", img({ src: "i.png" }), "<b>"), p("<end>two")),
    );
    editor.setSelection({ anchor: "a", head: "b" });

    editor.dragTo("end", { dragged: editor.element("img") });

    expect(editor.doc).toEqualProseMirrorNode(
      doc(p("one"), p(img({ src: "i.png" }), "two")),
    );
  });

  test("should throw when there is nothing to drag", () => {
    const editor = renderProseMirror(doc(p("one")));

    expect(() => {
      editor.dragTo(2);
    }).toThrow(/nothing to drag/u);
    expect(editor.doc).toEqualProseMirrorNode(doc(p("one")));
  });

  test("should throw when the element isn't draggable", () => {
    const editor = renderProseMirror(doc(p("one")));

    expect(() => {
      editor.dragTo(2, { dragged: "p" });
    }).toThrow(/not draggable/u);
  });

  test("should throw on an empty selection in a draggable node", () => {
    const { b, document } = draggableParagraphs();
    const editor = renderProseMirror(document);
    editor.setSelection(2);

    expect(() => {
      editor.dragTo(editor.doc.content.size);
    }).toThrow(/nothing to drag/u);
    expect(editor.doc).toEqualProseMirrorNode(
      b["doc"](b["paragraph"](b["strong"]("one")), b["paragraph"]("two")),
    );
  });

  test.each(["p", "strong"])(
    "should drag a draggable block by %s",
    (dragged) => {
      const { b, document } = draggableParagraphs();
      const editor = renderProseMirror(document);

      editor.dragTo(editor.doc.content.size, { dragged });

      expect(editor.doc).toEqualProseMirrorNode(
        b["doc"](b["paragraph"]("two"), b["paragraph"](b["strong"]("one"))),
      );
    },
  );

  test("should throw for a draggable block that isn't selectable", () => {
    const { document } = draggableParagraphs({ selectable: false });
    const editor = renderProseMirror(document);

    expect(() => {
      editor.dragTo(editor.doc.content.size, { dragged: "p" });
    }).toThrow(/not draggable/u);
    expect(editor.doc).toEqualProseMirrorNode(document);
  });

  describe("in a draggable block with leaves that aren't draggable", () => {
    const { marks, nodes } = basicSchema.spec;
    const b = builders(
      new Schema({
        marks,
        nodes: nodes.append({
          box: {
            content: "block+",
            draggable: true,
            group: "block",
            toDOM: () => ["section", 0],
          },
          chip: {
            atom: true,
            group: "inline",
            inline: true,
            toDOM: () => ["span", ["i", "x"]],
          },
          item: {
            content: "inline*",
            draggable: true,
            group: "block",
            toDOM: () => ["h6", 0],
          },
        }),
      }),
    );
    const rule = b["horizontal_rule"];
    const box = b["box"](rule(), b["paragraph"]("one"), rule());
    const item = b["item"]("a", b["chip"](), b["strong"]("b"), b["chip"]());
    const end = b["paragraph"]("end");

    test.each([
      ["a leaf at the start", "hr:first-child"],
      ["a leaf at the end", "hr:last-child"],
      ["a block", "section p"],
      ["an inline atom", "span"],
      ["an element in an inline atom", "strong + span i"],
    ])("should throw for %s", (_, dragged) => {
      const document = b["doc"](box, item, end);
      const editor = renderProseMirror(document);

      expect(() => {
        editor.dragTo(editor.doc.content.size, { dragged });
      }).toThrow(/not draggable/u);
      expect(editor.doc).toEqualProseMirrorNode(document);
    });

    test("should drag the block by itself", () => {
      const editor = renderProseMirror(b["doc"](box, end));

      editor.dragTo(editor.doc.content.size, { dragged: "section" });

      expect(editor.doc).toEqualProseMirrorNode(b["doc"](end, box));
    });

    test("should drag the block by text next to an atom", () => {
      const editor = renderProseMirror(b["doc"](item, end));

      editor.dragTo(editor.doc.content.size, { dragged: "strong" });

      expect(editor.doc).toEqualProseMirrorNode(b["doc"](end, item));
    });
  });

  test("should throw instead of dragging the selection for a link", () => {
    const editor = renderProseMirror(
      doc(p("<a>one<b> ", link({ href: "#" }, "two")), p("<end>three")),
    );
    editor.setSelection({ anchor: "a", head: "b" });
    const before = editor.doc;

    expect(() => {
      editor.dragTo("end", { dragged: "a" });
    }).toThrow(/not draggable/u);
    expect(editor.doc).toEqualProseMirrorNode(before);
  });

  test("should drop what an app's own dragstart handler drags", () => {
    const editor = renderProseMirror(
      doc(p("one ", link({ href: "#" }, "two")), p("<end>three")),
      {
        editorProps: {
          handleDOMEvents: {
            dragstart: (view): boolean => {
              view.dragging = {
                move: false,
                slice: view.state.doc.slice(1, 4),
              };
              return true;
            },
          },
        },
      },
    );

    editor.dragTo("end", { dragged: "a" });

    expect(editor.doc).toEqualProseMirrorNode(
      doc(p("one ", link({ href: "#" }, "two")), p("onethree")),
    );
  });

  test("should throw when the element is no longer in the editor", () => {
    const editor = renderProseMirror(doc(p("one", img({ src: "i.png" }))));
    const image = editor.element("img");
    editor.command((state, dispatch) => {
      dispatch?.(state.tr.delete(4, 5));
      return true;
    });

    expect(() => {
      editor.dragTo(1, { dragged: image });
    }).toThrow(/not in the editor/u);
  });

  test("should not leak the drag into the next drop", () => {
    const handled = vi.fn<() => boolean>().mockReturnValueOnce(true);
    const editor = renderProseMirror(doc(p("<a>one<b> two<end>")), {
      editorProps: {
        handleDOMEvents: { drop: (): boolean => handled() },
      },
    });
    editor.setSelection({ anchor: "a", head: "b" });

    editor.dragTo("end");
    editor.drop("x", "end");

    expect(editor.doc).toEqualProseMirrorNode(doc(p("one twox")));
  });

  test("should not drop when dragstart is prevented", () => {
    const events: Array<string> = [];
    const editor = renderProseMirror(doc(p("<a>one<b> two<end>")), {
      editorProps: {
        handleDOMEvents: {
          dragend: (): void => {
            events.push("dragend");
          },
          dragstart: (_view, event): void => {
            events.push("dragstart");
            event.preventDefault();
          },
          drop: (): void => {
            events.push("drop");
          },
        },
      },
    });
    editor.setSelection({ anchor: "a", head: "b" });

    editor.dragTo("end");

    expect(events).toStrictEqual(["dragstart"]);
    expect(editor.doc).toEqualProseMirrorNode(doc(p("one two")));
  });

  test("should dispatch the events at the elements under the pointer", () => {
    const events: Array<[string, string]> = [];
    const record = (_view: EditorView, event: Event): void => {
      events.push([event.type, (event.target as Element).tagName]);
    };
    const editor = renderProseMirror(
      doc(p(strong("<a>one<b>")), blockquote(p(em("t<end>wo")))),
      {
        editorProps: {
          handleDOMEvents: { dragend: record, dragstart: record, drop: record },
        },
      },
    );
    editor.setSelection({ anchor: "a", head: "b" });

    editor.dragTo("end", { copy: true });

    expect(events).toStrictEqual([
      ["dragstart", "STRONG"],
      ["drop", "EM"],
      ["dragend", "STRONG"],
    ]);
  });
});

describe("drop", () => {
  test("should drop text", () => {
    const editor = renderProseMirror(doc(p("o<a>ne")));

    editor.drop("x", "a");

    expect(editor.doc).toEqualProseMirrorNode(doc(p("oxne")));
  });

  test("should drop HTML", () => {
    const editor = renderProseMirror(doc(p("o<a>ne")));

    editor.drop({ html: "<em>x</em>" }, "a");

    expect(editor.doc).toEqualProseMirrorNode(doc(p("o", em("x"), "ne")));
  });

  test("should drop a ProseMirror node", () => {
    const editor = renderProseMirror(doc(p("one")));

    editor.drop(p(strong("x")), 0);

    expect(editor.doc).toEqualProseMirrorNode(doc(p(strong("x")), p("one")));
  });

  test("should carry dropped files to handleDrop", () => {
    const file = new File(["bytes"], "cat.png", { type: "image/png" });
    const files: Array<File | undefined> = [];
    const editor = renderProseMirror(doc(p("one")), {
      editorProps: {
        handleDrop: (_view, event): boolean => {
          files.push(event.dataTransfer?.files[0]);
          return true;
        },
      },
    });

    editor.drop({ files: [file] }, 1);

    expect(files).toStrictEqual([file]);
    expect(editor.doc).toEqualProseMirrorNode(doc(p("one")));
  });
});

describe("the drop path", () => {
  test("should run transformPasted and handleDrop with the slice", () => {
    const transformPasted = vi.fn((slice: Slice): Slice => slice);
    const handleDrop = vi.fn<NonNullable<EditorProps["handleDrop"]>>(
      () => true,
    );
    const editor = renderProseMirror(doc(p("<a>one<b> two<end>")), {
      editorProps: { handleDrop, transformPasted },
    });
    editor.setSelection({ anchor: "a", head: "b" });

    editor.dragTo("end");
    editor.dragTo("end", { copy: true });

    expect(transformPasted.mock.calls).toHaveLength(2);
    expect(
      handleDrop.mock.calls.map(([, , slice, moved]) => [
        slice.content.textBetween(0, slice.content.size),
        moved,
      ]),
    ).toStrictEqual([
      ["one", true],
      ["one", false],
    ]);
    expect(editor.doc).toEqualProseMirrorNode(doc(p("one two")));
  });

  test("should mark the transaction as a drop", () => {
    const uiEvents: Array<unknown> = [];
    const editor = renderProseMirror(doc(p("one")), {
      editorProps: {
        plugins: [
          new Plugin({
            appendTransaction: (transactions): null => {
              for (const tr of transactions) {
                uiEvents.push(tr.getMeta("uiEvent"));
              }
              return null;
            },
          }),
        ],
      },
    });

    editor.drop("x", 1);

    expect(uiEvents).toStrictEqual(["drop"]);
  });

  test("should replace posAtCoords only during the drop", () => {
    const positions: Array<ReturnType<EditorView["posAtCoords"]>> = [];
    const replaced: Array<boolean> = [];
    const editor = renderProseMirror(doc(blockquote(p("o<a>ne"))), {
      editorProps: {
        handleDrop: (view): boolean => {
          positions.push(view.posAtCoords({ left: 0, top: 0 }));
          return true;
        },
      },
    });

    editor.drop("x", "a");
    editor.drop("x", 0);
    editor.command((_state, _dispatch, view) => {
      replaced.push(view !== undefined && Object.hasOwn(view, "posAtCoords"));
      return true;
    });

    expect(positions).toStrictEqual([
      { affinity: 0, inside: 1, pos: 3 },
      { affinity: 0, inside: -1, pos: 0 },
    ]);
    expect(replaced).toStrictEqual([false]);
  });

  test("should keep a posAtCoords the test has replaced itself", () => {
    const editor = renderProseMirror(doc(p("one")));
    const own = { affinity: 0, inside: 0, pos: 2 } as const;
    const positions: Array<ReturnType<EditorView["posAtCoords"]>> = [];
    editor.command((_state, _dispatch, view) => {
      if (view !== undefined) {
        view.posAtCoords = (): typeof own => own;
      }
      return true;
    });

    editor.drop("x", 1);
    editor.command((_state, _dispatch, view) => {
      positions.push(view?.posAtCoords({ left: 0, top: 0 }) ?? null);
      return true;
    });

    expect(positions).toStrictEqual([own]);
    expect(editor.doc).toEqualProseMirrorNode(doc(p("xone")));
  });

  test("should name the missing tag", () => {
    const editor = renderProseMirror(doc(p("o<a>ne")));

    expect(() => {
      editor.drop("x", "typo");
    }).toThrow(/^drop: no tag named "typo"/u);
    expect(() => {
      editor.dragTo("typo");
    }).toThrow(/^dragTo: no tag named "typo"/u);
  });
});
