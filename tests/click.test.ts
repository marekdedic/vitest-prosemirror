import type { Node as ProseMirrorNode } from "prosemirror-model";
import type { EditorProps } from "prosemirror-view";

import { NodeSelection, TextSelection } from "prosemirror-state";
import { describe, expect, test, vi } from "vitest";

import { type ProseMirrorEditor, renderProseMirror } from "../src/index";
import { blockquote, codeBlock, doc, hr, img, link, p } from "./builders";

const render = (
  document_: ProseMirrorNode,
  props: EditorProps = {},
): { editor: ProseMirrorEditor; log: Array<string> } => {
  const log: Array<string> = [];
  const editor = renderProseMirror(document_, {
    editorProps: {
      handleClick: (_view, pos, event): boolean => {
        log.push(
          `click ${pos.toString()} ${(event.target as Element).tagName}`,
        );
        return false;
      },
      handleClickOn: (_view, _pos, node, nodePos, _event, direct): boolean => {
        log.push(
          `on ${node.type.name} ${nodePos.toString()}${direct ? " direct" : ""}`,
        );
        return false;
      },
      handleDoubleClick: (_view, pos): boolean => {
        log.push(`double ${pos.toString()}`);
        return false;
      },
      handleTripleClick: (_view, pos): boolean => {
        log.push(`triple ${pos.toString()}`);
        return false;
      },
      ...props,
    },
  });
  return { editor, log };
};

const linked = doc(p("a", link({ href: "x" }, "<start>bcd"), "<after>e"));

describe("click at a character", () => {
  test("should run the handlers and move the cursor before it", () => {
    const { editor, log } = render(doc(blockquote(p("abc"))));

    editor.click({ at: 3 });

    expect(log).toStrictEqual([
      "on paragraph 1 direct",
      "on blockquote 0",
      "click 3 P",
    ]);
    expect(editor).toHaveSelection({ anchor: 3, head: 3 });
  });

  test.each([
    [1, "P"],
    ["start", "A"],
    [4, "A"],
    ["after", "P"],
  ])("should target the element around the character at %s", (at, tag) => {
    const { editor, log } = render(linked);

    editor.click({ at });

    expect(log.at(-1)).toMatch(new RegExp(` ${tag}$`, "u"));
  });

  test("should run the handlers in a non-editable editor", () => {
    const { editor, log } = render(doc(p("abc")), { editable: () => false });

    expect(editor.click({ at: 2 })).toBe(false);
    expect(log).toStrictEqual(["on paragraph 0 direct", "click 2 P"]);
  });

  test("should return whether the click event was prevented", () => {
    const { editor } = render(doc(p("abc")), {
      handleDOMEvents: {
        click: (_view, event): boolean => {
          event.preventDefault();
          return false;
        },
      },
    });

    expect(editor.click({ at: 2 })).toBe(true);
  });
});

describe("click at a node", () => {
  test.each([
    [
      "an inline atom",
      doc(p("ab", img({ src: "i.png" }), "c")),
      "image",
      "IMG",
    ],
    ["a block atom", doc(p("a"), hr(), p("b")), "horizontal_rule", "HR"],
  ])("should select %s", (_name, document_, type, tag) => {
    const { editor, log } = render(document_);

    editor.click({ at: 3 });

    expect(log[0]).toBe(`on ${type} 3 direct`);
    expect(log.at(-1)).toBe(`click 3 ${tag}`);
    expect(editor.state.selection).toBeInstanceOf(NodeSelection);
    expect(editor.state.selection.from).toBe(3);
  });

  test.each([
    ["a paragraph", p("abc"), 4, "P"],
    ["an empty paragraph", p(), 1, "P"],
    ["a code block", codeBlock("abc"), 4, "PRE"],
  ])("should click after the text of %s", (_name, block, pos, tag) => {
    const { editor, log } = render(doc(block));

    editor.click({ at: 0 });

    expect(log).toStrictEqual([
      `on ${block.type.name} 0 direct`,
      `click ${pos.toString()} ${tag}`,
    ]);
    expect(editor.state.selection).toBeInstanceOf(TextSelection);
    expect(editor).toHaveSelection({ anchor: pos, head: pos });
  });
});

describe("dblClick and tripleClick", () => {
  test("should double-click a word", () => {
    const { editor, log } = render(doc(p("one two three")));

    editor.dblClick({ at: 6 });

    expect(log).toStrictEqual([
      "on paragraph 0 direct",
      "click 6 P",
      "double 6",
    ]);
    expect(editor).toHaveSelection({ anchor: 5, head: 8 });
  });

  test("should triple-click a paragraph", () => {
    const { editor, log } = render(doc(p("one two")));

    editor.tripleClick({ at: 6 });

    expect(log.slice(1)).toStrictEqual(["click 6 P", "double 6", "triple 6"]);
    expect(editor).toHaveSelection({ anchor: 1, head: 8 });
  });

  test("should treat separate clicks as single clicks", () => {
    const { editor, log } = render(doc(p("abc")));

    editor.click({ at: 2 });
    editor.click({ at: 2 });

    expect(log.filter((entry) => entry.startsWith("click"))).toHaveLength(2);
    expect(log.some((entry) => entry.startsWith("double"))).toBe(false);
  });

  test("should dispatch the events in the order of a browser", () => {
    const events: Array<string> = [];
    const record = (_view: unknown, event: MouseEvent): boolean => {
      events.push(`${event.type} ${event.detail.toString()}`);
      return false;
    };
    const { editor } = render(doc(p("abc")), {
      handleDOMEvents: {
        click: record,
        dblclick: record,
        mousedown: record,
        mouseup: record,
      },
    });

    editor.dblClick({ at: 2 });

    expect(events).toStrictEqual([
      "mousedown 1",
      "mouseup 1",
      "click 1",
      "mousedown 2",
      "mouseup 2",
      "click 2",
      "dblclick 2",
    ]);
  });
});

describe("dblClick and tripleClick on an element", () => {
  const renderRecording = (
    onClick?: (event: MouseEvent) => void,
  ): { editor: ProseMirrorEditor; events: Array<string> } => {
    const events: Array<string> = [];
    const record = (_view: unknown, event: MouseEvent): boolean => {
      events.push(
        `${event.type} ${event.detail.toString()} ${(event.target as Element).tagName}`,
      );
      onClick?.(event);
      return false;
    };
    const editor = renderProseMirror(doc(p("a", img({ src: "i.png" }))), {
      editorProps: { handleDOMEvents: { click: record, dblclick: record } },
    });
    return { editor, events };
  };

  test("should dispatch the events in the order of a browser", () => {
    const { editor, events } = renderRecording();

    editor.click("img");
    editor.dblClick(editor.element("img"));
    editor.tripleClick("img");

    const double = ["click 1 IMG", "click 2 IMG", "dblclick 2 IMG"];

    expect(events).toStrictEqual([
      "click 1 IMG",
      ...double,
      ...double,
      "click 3 IMG",
    ]);
  });

  test("should return whether the last event was prevented", () => {
    const { editor } = renderRecording((event) => {
      if (event.type === "dblclick") {
        event.preventDefault();
      }
    });

    expect(editor.dblClick("img")).toBe(true);
    expect(editor.tripleClick("img")).toBe(false);
  });

  test("should follow a selector when the element is re-rendered", () => {
    const targets = new Set<EventTarget | null>();
    const { editor, events } = renderRecording((event) => {
      targets.add(event.target);
      if (event.detail === 1) {
        editor.command((state, dispatch) => {
          dispatch?.(state.tr.replaceWith(2, 3, img({ src: "other.png" })));
          return true;
        });
      }
    });

    editor.dblClick("img");

    expect(events).toHaveLength(3);
    expect(targets.size).toBe(2);
    expect(targets).toContain(editor.element("img"));
  });

  test("should stop when nothing matches the selector anymore", () => {
    const { editor, events } = renderRecording(() => {
      editor.command((state, dispatch) => {
        dispatch?.(state.tr.delete(2, 3));
        return true;
      });
    });

    expect(editor.dblClick("img")).toBe(false);
    expect(events).toStrictEqual(["click 1 IMG"]);
  });

  test("should stop when the editor is destroyed", () => {
    const { editor, events } = renderRecording(() => {
      editor.destroy();
    });

    expect(editor.dblClick("img")).toBe(false);
    expect(events).toStrictEqual(["click 1 IMG"]);
  });
});

describe("click changing the document", () => {
  test("should click whatever is at the position then", () => {
    const { editor } = render(doc(p("a"), hr(), p("b")), {
      handleClickOn: (view, _pos, node, nodePos): boolean => {
        if (node.type.name !== "horizontal_rule") {
          return false;
        }
        view.dispatch(view.state.tr.delete(nodePos, nodePos + node.nodeSize));
        return true;
      },
    });

    editor.dblClick({ at: 3 });

    expect(editor.doc).toEqualProseMirrorNode(doc(p("a"), p("b")));
  });

  test("should cope with nothing being left at the position", () => {
    const { editor } = render(doc(p("a"), p("bcd")), {
      handleClick: (view): boolean => {
        view.dispatch(view.state.tr.delete(3, view.state.doc.content.size));
        return true;
      },
    });

    editor.dblClick({ at: 6 });

    expect(editor.doc).toEqualProseMirrorNode(doc(p("a")));
  });
});

describe("click destroying the editor", () => {
  test("should stop the click", () => {
    const click = vi.fn<() => boolean>().mockReturnValue(false);
    const { editor } = render(doc(p("abc")), {
      handleClick: (): boolean => {
        editor.destroy();
        return true;
      },
      handleDOMEvents: { click },
    });

    expect(editor.dblClick({ at: 2 })).toBe(false);
    expect(click).not.toHaveBeenCalled();
  });
});

describe("click errors", () => {
  test("should throw at the end of a node", () => {
    const { editor } = render(doc(p("abc<end>")));

    expect(() => editor.click({ at: 4 })).toThrow(
      "nothing to click at position 4",
    );
    expect(() => editor.click({ at: "end" })).toThrow('tag "end"');
  });

  test("should throw for a node containing other blocks", () => {
    const { editor } = render(doc(blockquote(p("abc"))));

    expect(() => editor.click({ at: 0 })).toThrow('a "blockquote" node starts');
  });

  test("should throw for an unknown tag", () => {
    const { editor } = render(doc(p("abc")));

    expect(() => editor.click({ at: "x" })).toThrow('click: no tag named "x"');
  });

  test("should throw for a position outside the document", () => {
    const { editor } = render(doc(p("abc")));

    expect(() => editor.click({ at: 100 })).toThrow(RangeError);
  });

  test("should restore posAtCoords", () => {
    const handler = vi.fn<() => boolean>().mockReturnValue(false);
    const { editor } = render(doc(p("abc")), { handleClick: handler });
    editor.click({ at: 2 });

    expect(() => editor.click("p")).toThrow("{ at }");
    expect(handler).toHaveBeenCalledTimes(1);
  });
});
