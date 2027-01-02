import type { DirectEditorProps } from "prosemirror-view";

import { Plugin } from "prosemirror-state";
import { afterEach, describe, expect, test, vi } from "vitest";

import { type ProseMirrorEditor, renderProseMirror } from "../../src/index";
import { doc, p } from "../builders";

const message = "type: the editor was destroyed while typing";

const keyup = vi.fn<(event: KeyboardEvent) => void>();

afterEach(() => {
  document.removeEventListener("keyup", keyup);
  keyup.mockClear();
});

const render = (
  props: (destroy: () => void) => Partial<DirectEditorProps>,
): ProseMirrorEditor => {
  const editor: ProseMirrorEditor = renderProseMirror(doc(p("abc")), {
    editorProps: props(() => {
      editor.destroy();
    }),
  });
  editor.setSelection(2);
  document.addEventListener("keyup", keyup);
  return editor;
};

const destroyOn =
  (type: "copy" | "cut" | "keydown" | "keypress" | "keyup", editable = true) =>
  (destroy: () => void): Partial<DirectEditorProps> => ({
    editable: () => editable,
    handleDOMEvents: {
      [type]: (): boolean => {
        destroy();
        return false;
      },
    },
  });

const destroyOnTextInput = (
  destroy: () => void,
): Partial<DirectEditorProps> => ({
  handleTextInput: (): boolean => {
    destroy();
    return true;
  },
});

const destroyOnKeyDown =
  (handled: boolean) =>
  (destroy: () => void): Partial<DirectEditorProps> => ({
    handleKeyDown: (): boolean => {
      destroy();
      return handled;
    },
  });

const destroyOnUpdate = (destroy: () => void): Partial<DirectEditorProps> => {
  let armed = false;
  return {
    handleKeyDown: (): boolean => {
      armed = true;
      return false;
    },
    plugins: [
      new Plugin({
        view: () => ({
          update: (): void => {
            if (armed) {
              destroy();
            }
          },
        }),
      }),
    ],
  };
};

describe("when a handler destroys the editor", () => {
  test.each([
    {
      key: "x",
      name: "handleTextInput",
      props: destroyOnTextInput,
    },
    { key: "x", name: "handled handleKeyDown", props: destroyOnKeyDown(true) },
    {
      key: "x",
      name: "unhandled handleKeyDown",
      props: destroyOnKeyDown(false),
    },
    {
      key: "{Escape}",
      name: "unhandled handleKeyDown",
      props: destroyOnKeyDown(false),
    },
    {
      key: "{Backspace}",
      name: "unhandled handleKeyDown",
      props: destroyOnKeyDown(false),
    },
    { key: "x", name: "keydown", props: destroyOn("keydown") },
    { key: "x", name: "keypress", props: destroyOn("keypress") },
    {
      key: "x",
      name: "keydown in a read-only editor",
      props: destroyOn("keydown", false),
    },
    { key: "{Mod-c}", name: "copy", props: destroyOn("copy") },
    { key: "{Mod-x}", name: "cut", props: destroyOn("cut") },
    {
      key: "{ArrowLeft}",
      name: "a plugin view's update",
      props: destroyOnUpdate,
    },
    { key: "x", name: "a plugin view's update", props: destroyOnUpdate },
    {
      key: "{Backspace}",
      name: "a plugin view's update",
      props: destroyOnUpdate,
    },
  ])("on $name, $key finishes and the next key throws", ({ key, props }) => {
    const last = render(props);
    last.type(key);

    expect(() => last.doc).toThrow("has been destroyed");
    expect(keyup).toHaveBeenCalledTimes(1);

    const editor = render(props);

    expect(() => {
      editor.type(`${key}y`);
    }).toThrow(`${message}, so "y"`);
  });

  test("the next key throws when it was destroyed on keyup", () => {
    const editor = render(destroyOn("keyup"));

    expect(() => {
      editor.type("xy");
    }).toThrow(`${message}, so "y"`);
  });
});
