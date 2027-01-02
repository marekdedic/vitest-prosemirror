import type { Node as ProseMirrorNode } from "prosemirror-model";

import { type Command, EditorState } from "prosemirror-state";
import { type DirectEditorProps, EditorView } from "prosemirror-view";

import type { ProseMirrorEditor } from "./ProseMirrorEditor";

import { assertNotDestroyed } from "./assertNotDestroyed";
import { click, type ClickTarget } from "./click";
import { type Clipboard, copy, cut } from "./clipboard/copy";
import { paste, type PasteInput } from "./clipboard/paste";
import { element, elements } from "./domInteraction";
import { type DragOptions, dragTo } from "./dragAndDrop/dragTo";
import { drop, type DropContent } from "./dragAndDrop/drop";
import { focusForInput } from "./focusForInput";
import { mockElementFromPoint } from "./mockElementFromPoint";
import { mockRangeRects } from "./mockRangeRects";
import { mockSelectionChange } from "./mockSelectionChange";
import {
  installProseMirrorCSS,
  uninstallProseMirrorCSS,
} from "./proseMirrorCSS";
import { resolveSelection, type TesterSelection } from "./selection";
import { type } from "./typing/typing";

export interface Options {
  autoCleanup: boolean;
  editorProps: Omit<DirectEditorProps, "dispatchTransaction" | "state">;
}

// All undestroyed editors, driving the CSS refcount.
const liveEditors = new Set<ProseMirrorEditorImpl>();
// The subset the afterEach hook destroys -- opt-out editors stay out of it.
const autoCleanupEditors = new Set<ProseMirrorEditorImpl>();

export const cleanupEditors = (): void => {
  const errors: Array<unknown> = [];
  for (const editor of [...autoCleanupEditors]) {
    try {
      editor.destroy();
    } catch (error) {
      errors.push(error);
    }
  }
  if (errors.length === 1) {
    throw errors[0];
  }
  if (errors.length > 1) {
    throw new AggregateError(
      errors,
      `Destroying ${errors.length.toString()} editors failed:\n${errors.map(String).join("\n")}`,
    );
  }
};

export class ProseMirrorEditorImpl implements ProseMirrorEditor {
  public get doc(): ProseMirrorNode {
    this.assertAlive();
    return this.view.state.doc;
  }

  public get hasFocus(): boolean {
    this.assertAlive();
    return this.view.hasFocus();
  }

  public get html(): string {
    this.assertAlive();
    return this.view.dom.innerHTML;
  }

  public get state(): EditorState {
    this.assertAlive();
    return this.view.state;
  }

  public get text(): string {
    this.assertAlive();
    return this.view.dom.textContent;
  }

  private destroyed = false;
  private readonly mountPoint: HTMLElement;
  private readonly view: EditorView;

  public constructor(
    documentRoot: ProseMirrorNode,
    options: Partial<Options> = {},
  ) {
    if (typeof document === "undefined") {
      throw new Error(
        'renderProseMirror needs a DOM. Set the Vitest "environment" option to "jsdom" or "happy-dom".',
      );
    }

    const { autoCleanup = true, editorProps = {} } = options;
    const { plugins = [], ...directEditorProps } = editorProps;

    const state = EditorState.create({
      doc: documentRoot,
      plugins,
    });

    this.mountPoint = document.createElement("div");
    document.body.append(this.mountPoint);

    installProseMirrorCSS();
    mockElementFromPoint();
    mockRangeRects();
    mockSelectionChange();

    try {
      this.view = new EditorView(this.mountPoint, {
        state,
        ...directEditorProps,
      });
    } catch (error) {
      this.unmount();
      throw error;
    }

    liveEditors.add(this);
    if (autoCleanup) {
      autoCleanupEditors.add(this);
    }
  }

  public click(target: ClickTarget): boolean {
    this.assertAlive();
    return click(this.view, target, 1);
  }

  public command(command: Command): boolean {
    this.assertAlive();
    return command(
      this.view.state,
      this.view.dispatch.bind(this.view),
      this.view,
    );
  }

  public copy(): Clipboard {
    this.assertAlive();
    focusForInput(this.view, "copy");
    return copy(this.view);
  }

  public cut(): Clipboard {
    this.assertAlive();
    focusForInput(this.view, "cut");
    return cut(this.view);
  }

  public dblClick(target: ClickTarget): boolean {
    this.assertAlive();
    return click(this.view, target, 2);
  }

  public destroy(): void {
    if (this.destroyed) {
      return;
    }
    this.destroyed = true;
    try {
      this.view.destroy();
    } finally {
      this.unmount();
    }
  }

  public dragTo(at: number | string, options: DragOptions = {}): void {
    this.assertAlive();
    this.view.focus();
    assertNotDestroyed(this.view, "dragTo");
    dragTo(this.view, at, options);
  }

  public drop(content: DropContent, at: number | string): void {
    this.assertAlive();
    this.view.focus();
    assertNotDestroyed(this.view, "drop");
    drop(this.view, content, at);
  }

  public element(selector: string): HTMLElement {
    this.assertAlive();
    return element(this.view, selector);
  }

  public elements(selector: string): Array<HTMLElement> {
    this.assertAlive();
    return elements(this.view, selector);
  }

  public focus(): void {
    this.assertAlive();
    this.view.focus();
  }

  public paste(content: PasteInput): void {
    this.assertAlive();
    focusForInput(this.view, "paste");
    paste(this.view, content);
  }

  public setSelection(selection: TesterSelection): void {
    this.assertAlive();
    this.view.dispatch(
      this.view.state.tr.setSelection(resolveSelection(this.doc, selection)),
    );
  }

  public tripleClick(target: ClickTarget): boolean {
    this.assertAlive();
    return click(this.view, target, 3);
  }

  public type(text: string): void {
    this.assertAlive();
    focusForInput(this.view, "type");
    type(this.view, text);
  }

  private assertAlive(): void {
    if (this.destroyed) {
      throw new Error(
        "This ProseMirror editor has been destroyed. Editors are destroyed automatically after each test; pass { autoCleanup: false } to keep one alive (e.g. across a beforeAll).",
      );
    }
  }

  private unmount(): void {
    this.mountPoint.remove();
    autoCleanupEditors.delete(this);
    liveEditors.delete(this);
    // Checking whether the selection is in this editor instead would miss some
    // cases, as removing nodes can move the selection out of it or detach it.
    const selection = document.getSelection();
    if (
      selection &&
      ![...liveEditors].some(
        ({ mountPoint }) =>
          mountPoint.contains(selection.anchorNode) &&
          mountPoint.contains(selection.focusNode),
      )
    ) {
      selection.removeAllRanges();
    }
    if (liveEditors.size === 0) {
      uninstallProseMirrorCSS();
    }
  }
}

/**
 * Mount a ProseMirror `EditorView` on a jsdom node and return a
 * {@link ProseMirrorEditor} handle for driving it. Installs the mocks the
 * tester relies on (range rects, `elementFromPoint`) and registers the editor
 * for automatic cleanup after each test unless `autoCleanup: false` is passed.
 */
export const renderProseMirror = (
  documentRoot: ProseMirrorNode,
  options: Partial<Options> = {},
): ProseMirrorEditor => new ProseMirrorEditorImpl(documentRoot, options);
