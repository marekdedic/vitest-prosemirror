import { NodeSelection } from "prosemirror-state";
import { afterEach, describe, expect, test, vi } from "vitest";

import { renderProseMirror } from "../src/index";
import { mockSelectionChange } from "../src/mockSelectionChange";
import { doc, hr, img, p } from "./builders";

const nextTask = async (): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, 0);
  });

describe("node selections in a focused editor", () => {
  test.each([
    ["an inline node", doc(p("ab", img({ src: "i.png" }), "c")), 3],
    ["a block node", doc(p("a"), hr(), p("b")), 3],
  ])("should keep %s selected", async (_name, document_, pos) => {
    expect.assertions(4);

    const editor = renderProseMirror(document_);
    editor.element("p").parentElement?.focus();

    editor.setSelection(NodeSelection.create(editor.doc, pos));

    expect(editor.state.selection).toBeInstanceOf(NodeSelection);
    expect(editor.state.selection.from).toBe(pos);

    await nextTask();

    expect(editor.state.selection).toBeInstanceOf(NodeSelection);
    expect(editor.state.selection.from).toBe(pos);
  });
});

describe("selectionchange", () => {
  const listener = vi.fn<(event: Event) => void>();

  afterEach(() => {
    document.removeEventListener("selectionchange", listener);
    listener.mockClear();
  });

  test("should fire only after the code changing the selection", async () => {
    expect.assertions(2);

    renderProseMirror(doc(p("one")));
    renderProseMirror(doc(p("two")));
    await nextTask();
    document.addEventListener("selectionchange", listener);

    document.getSelection()?.collapse(document.body, 0);
    document.getSelection()?.collapse(document.body, 1);

    expect(listener).not.toHaveBeenCalled();

    await nextTask();

    expect(listener).toHaveBeenCalledWith(expect.any(Event));
  });

  // Last, as it leaves the window listener installed in jsdom, too.
  test("should be deferred and coalesced where it is synchronous", async () => {
    expect.assertions(2);

    const probe = document.implementation.createHTMLDocument();
    vi.spyOn(probe, "getSelection").mockReturnValue({
      collapse: () => probe.dispatchEvent(new Event("selectionchange")),
    } as unknown as Selection);
    vi.spyOn(document.implementation, "createHTMLDocument").mockReturnValue(
      probe,
    );
    mockSelectionChange();
    // Jsdom still has events queued from the previous test's cleanup.
    await nextTask();
    document.addEventListener("selectionchange", listener);

    document.dispatchEvent(new Event("selectionchange"));
    document.dispatchEvent(new Event("selectionchange"));

    expect(listener).not.toHaveBeenCalled();

    await nextTask();

    expect(listener).toHaveBeenCalledTimes(1);
  });
});
