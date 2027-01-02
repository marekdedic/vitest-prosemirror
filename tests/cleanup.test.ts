import type { Node as ProseMirrorNode } from "prosemirror-model";

import { Plugin } from "prosemirror-state";
import { describe, expect, test } from "vitest";

import { type ProseMirrorEditor, renderProseMirror } from "../src/index";
import { cleanupEditors } from "../src/renderProseMirror";
import { doc, p } from "./builders";

const makeDoc = (): ProseMirrorNode => doc(p("Hello"));

const destroyedMessage =
  "This ProseMirror editor has been destroyed. Editors are destroyed automatically after each test; pass { autoCleanup: false } to keep one alive (e.g. across a beforeAll).";

const styleCount = (): number => document.head.querySelectorAll("style").length;

const renderWithThrowingDestroy = (message: string): ProseMirrorEditor =>
  renderProseMirror(makeDoc(), {
    editorProps: {
      nodeViews: {
        paragraph: () => {
          const dom = document.createElement("p");
          return {
            contentDOM: dom,
            destroy: (): void => {
              throw new Error(message);
            },
            dom,
          };
        },
      },
    },
  });

describe("failed creation", () => {
  const throwBoom = (): never => {
    throw new Error("boom");
  };

  test.each([
    ["a node view", { nodeViews: { paragraph: throwBoom } }],
    ["a plugin view", { plugins: [new Plugin({ view: throwBoom })] }],
    [
      "a plugin state",
      {
        plugins: [
          new Plugin({ state: { apply: (): null => null, init: throwBoom } }),
        ],
      },
    ],
  ])("should clean up when %s throws", (_name, editorProps) => {
    const styles = styleCount();

    expect(() => renderProseMirror(makeDoc(), { editorProps })).toThrow("boom");
    expect(document.body.children).toHaveLength(0);
    expect(styleCount()).toBe(styles);
  });

  test("should keep the stylesheet for other live editors", () => {
    renderProseMirror(makeDoc());
    const styles = styleCount();

    expect(() =>
      renderProseMirror(makeDoc(), {
        editorProps: { nodeViews: { paragraph: throwBoom } },
      }),
    ).toThrow("boom");
    expect(document.body.children).toHaveLength(1);
    expect(styleCount()).toBe(styles);
  });
});

describe("destroy", () => {
  test("should remove the editor element from the document", () => {
    const before = document.body.children.length;
    const testEditor = renderProseMirror(makeDoc());

    expect(document.body.children).toHaveLength(before + 1);

    testEditor.destroy();

    expect(document.body.children).toHaveLength(before);
  });

  test("should be idempotent", () => {
    const testEditor = renderProseMirror(makeDoc());
    testEditor.destroy();

    expect(() => {
      testEditor.destroy();
    }).not.toThrow();
  });

  test("should clear the DOM selection inside the editor", () => {
    const testEditor = renderProseMirror(makeDoc());
    testEditor.setSelection(2);
    testEditor.focus();

    expect(document.getSelection()?.rangeCount).toBe(1);

    testEditor.destroy();

    expect(document.getSelection()?.rangeCount).toBe(0);
  });

  test("should clear the DOM selection in a node removed from the editor", () => {
    const testEditor = renderProseMirror(doc(p("ab"), p("cd")));
    testEditor.setSelection(6);
    testEditor.focus();
    testEditor
      .element("p:last-child")
      .closest<HTMLElement>(".ProseMirror")
      ?.blur();
    testEditor.command((state, dispatch) => {
      dispatch?.(state.tr.delete(4, 8));
      return true;
    });

    testEditor.destroy();

    expect(document.getSelection()?.rangeCount).toBe(0);
  });

  test("should clear the DOM selection when the editor was already removed from the document", () => {
    const testEditor = renderProseMirror(makeDoc());
    testEditor.setSelection(2);
    testEditor.focus();
    document.body.innerHTML = "";

    testEditor.destroy();

    expect(document.getSelection()?.rangeCount).toBe(0);
  });

  test("should keep the DOM selection of another editor", () => {
    const first = renderProseMirror(makeDoc());
    const second = renderProseMirror(makeDoc());
    second.setSelection(2);
    second.focus();

    const anchorNode = document.getSelection()?.anchorNode;

    first.destroy();

    expect(document.getSelection()?.rangeCount).toBe(1);
    expect(document.getSelection()?.anchorNode).toBe(anchorNode);
    expect(second.element("p").contains(anchorNode ?? null)).toBe(true);
  });

  test("should make getters throw after destruction", () => {
    const testEditor = renderProseMirror(makeDoc());
    testEditor.destroy();

    expect(() => testEditor.doc).toThrow(destroyedMessage);
    expect(() => testEditor.state).toThrow(destroyedMessage);
    expect(() => testEditor.html).toThrow(destroyedMessage);
    expect(() => testEditor.text).toThrow(destroyedMessage);
  });

  test("should make methods throw after destruction", () => {
    const testEditor = renderProseMirror(makeDoc());
    testEditor.destroy();

    expect(() => {
      testEditor.type("x");
    }).toThrow(destroyedMessage);
    expect(() => {
      testEditor.setSelection("end");
    }).toThrow(destroyedMessage);
  });
});

describe("failed destruction", () => {
  test("should clean up and report the error", () => {
    const styles = styleCount();
    const testEditor = renderWithThrowingDestroy("boom");

    expect(() => {
      testEditor.destroy();
    }).toThrow("boom");
    expect(document.body.children).toHaveLength(0);
    expect(styleCount()).toBe(styles);
    expect(() => testEditor.doc).toThrow(destroyedMessage);
  });

  test("should not stop cleanupEditors from destroying the other editors", () => {
    const styles = styleCount();
    renderWithThrowingDestroy("boom");
    const other = renderProseMirror(makeDoc());

    expect(cleanupEditors).toThrow(/^boom$/u);
    expect(() => other.doc).toThrow(destroyedMessage);
    expect(document.body.children).toHaveLength(0);
    expect(styleCount()).toBe(styles);
  });

  test("should make cleanupEditors report every error", () => {
    renderWithThrowingDestroy("first");
    renderWithThrowingDestroy("second");

    expect(cleanupEditors).toThrow(
      "Destroying 2 editors failed:\nError: first\nError: second",
    );
    expect(document.body.children).toHaveLength(0);
  });
});

describe("cleanupEditors", () => {
  test("should destroy testers with auto-cleanup enabled", () => {
    const testEditor = renderProseMirror(makeDoc());

    cleanupEditors();

    expect(() => testEditor.doc).toThrow(destroyedMessage);
  });

  test("should leave testers created with autoCleanup: false alive", () => {
    const testEditor = renderProseMirror(makeDoc(), { autoCleanup: false });

    cleanupEditors();

    expect(() => testEditor.doc).not.toThrow();

    testEditor.destroy();
  });
});

describe("auto-cleanup hook", () => {
  test("should leave a tester behind for the afterEach hook", () => {
    // No reference kept and no manual destroy; the afterEach registered in
    // src/index.ts must clean it up before the next test runs.
    renderProseMirror(makeDoc());

    expect(document.body.children.length).toBeGreaterThan(0);
  });

  test("should find the previous test's editor already removed", () => {
    expect(document.body.children).toHaveLength(0);
  });
});
