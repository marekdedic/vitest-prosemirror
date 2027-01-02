import type { Node as ProseMirrorNode } from "prosemirror-model";
import type { Command, EditorState } from "prosemirror-state";

import type { ClickTarget } from "./click";
import type { Clipboard } from "./clipboard/copy";
import type { PasteInput } from "./clipboard/paste";
import type { DragOptions } from "./dragAndDrop/dragTo";
import type { DropContent } from "./dragAndDrop/drop";
import type { TesterSelection } from "./selection";

/**
 * The handle returned by `renderProseMirror`: a live editor mounted in jsdom,
 * exposing readers for its document and rendered DOM plus verbs that drive the
 * ProseMirror input path.
 */
export interface ProseMirrorEditor {
  /** Click the target selector, captured element or whatever starts at a document position. */
  click(target: ClickTarget): boolean;
  /** Run a ProseMirror command against the current state. */
  command(command: Command): boolean;
  /** Focus the editor and copy the current selection through the DOM copy path. */
  copy(): Clipboard;
  /** Focus the editor and cut the current selection through the DOM cut path. */
  cut(): Clipboard;
  /** Double-click a target, as for `click`. */
  dblClick(target: ClickTarget): boolean;
  /** Tear down the editor and its DOM node. Does nothing if already destroyed. */
  destroy(): void;

  /** The current document (`state.doc`). */
  readonly doc: ProseMirrorNode;
  /** Focus the editor and drag the selection or an element in it to a document position. */
  dragTo(at: number | string, options?: DragOptions): void;
  /** Focus the editor and drop content from outside it at a document position. */
  drop(content: DropContent, at: number | string): void;
  /** The single element matching the selector. */
  element(selector: string): HTMLElement;
  /** Every element matching the selector. */
  elements(selector: string): Array<HTMLElement>;
  /** Focus the editor, keeping its selection. Does nothing in a read-only editor. */
  focus(): void;
  /** Whether the editor itself has the focus, as opposed to e.g. an input in a node view. */
  readonly hasFocus: boolean;
  /** The rendered `innerHTML` of the editor DOM. */
  readonly html: string;
  /** Focus the editor and paste content through the DOM paste path. */
  paste(content: PasteInput): void;
  /** Set the selection from a {@link TesterSelection}. */
  setSelection(selection: TesterSelection): void;
  /** The current editor state. Live getter - reads the latest dispatch. */
  readonly state: EditorState;
  /** The rendered `textContent` of the editor DOM. */
  readonly text: string;
  /** Triple-click a target, as for `click`. */
  tripleClick(target: ClickTarget): boolean;
  /** Focus the editor and type key strings through the DOM input path. */
  type(text: string): void;
}
