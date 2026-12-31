import type { EditorView } from "prosemirror-view";

import { Selection, TextSelection } from "prosemirror-state";

import { containsRTL } from "./direction";
import { characterDataAt } from "./dom";
import { graphemeBoundary } from "./grapheme";

export const backward = -1;
export const forward = 1;

export function deleteText(view: EditorView, direction: -1 | 1): void {
  if (!view.editable) {
    return;
  }

  const { selection } = view.state;
  const from =
    selection.empty && direction === backward
      ? selection.from - 1
      : selection.from;
  const to =
    selection.empty && direction === forward ? selection.to + 1 : selection.to;

  replaceText(view, from, to, "");
}

export function moveCaret(
  view: EditorView,
  direction: -1 | 1,
  extend: boolean,
): void {
  const { doc, selection } = view.state;
  if (extend) {
    const $pos = doc.resolve(graphemeStep(view, selection.head, direction));
    // For a position between textblocks, TextSelection.between searches back towards the
    // anchor, which would undo the step.
    const $head = Selection.findFrom($pos, direction, true)?.$head ?? $pos;
    view.dispatch(
      view.state.tr.setSelection(
        TextSelection.between(doc.resolve(selection.anchor), $head, direction),
      ),
    );
    return;
  }
  let pos = direction === backward ? selection.from : selection.to;
  if (selection.empty) {
    pos = graphemeStep(view, pos, direction);
  } else if (containsRTL(doc.textBetween(selection.from, selection.to))) {
    throwRTL(direction);
  }
  view.dispatch(
    view.state.tr.setSelection(Selection.near(doc.resolve(pos), direction)),
  );
}

// Edits the DOM the way a browser would and flushes the resulting mutation, so that
// ProseMirror's DOM observer picks the change up through its real input path.
export function typeCharacter(view: EditorView, character: string): void {
  if (!view.editable) {
    return;
  }

  const { selection } = view.state;
  if (!selection.empty) {
    replaceText(view, selection.from, selection.to, character);
    return;
  }

  const { node, offset: domOffset } = view.domAtPos(selection.from, backward);
  const point = characterDataAt(node, domOffset);
  if (point !== null) {
    const { offset, target } = point;
    target.data =
      target.data.slice(0, offset) + character + target.data.slice(offset);
    placeDOMCaret(view, target, offset + character.length);
    flushDOMChanges(view);
    return;
  }

  // There is no text node at the caret, so the browser creates one. ProseMirror's
  // trailing <br> placeholder, if the caret sits before one, is left in place -- it is
  // ignored when the change is read back and removed by the redraw that follows.
  const textNode = new Text(character);
  // .item() is null past the end of the list, where the character is simply appended.
  const nextSibling = node.childNodes.item(domOffset) as Node | null;
  node.insertBefore(textNode, nextSibling);
  placeDOMCaret(view, textNode, character.length);
  flushDOMChanges(view);
}

// The DOM edit has already queued a real mutation record on ProseMirror's observer.
// flush() drains it via takeRecords(), so ProseMirror reads the change synchronously
// and the observer's asynchronous delivery never sees it a second time.
function flushDOMChanges(view: EditorView): void {
  const { domObserver } = view as unknown as {
    domObserver?: { flush?(): void };
  };
  if (typeof domObserver?.flush !== "function") {
    throw new Error(
      "Cannot simulate typing: this prosemirror-view version has no DOMObserver.flush()",
    );
  }
  domObserver.flush();
}

function graphemeStep(
  view: EditorView,
  pos: number,
  direction: -1 | 1,
): number {
  const dom = view.domAtPos(pos, direction);
  const point = characterDataAt(dom.node, dom.offset);
  if (point === null) {
    return pos + direction;
  }

  if (containsRTL(point.target.data)) {
    throwRTL(direction);
  }
  const nodeStart = view.posAtDOM(point.target, 0);
  const boundary = graphemeBoundary(
    point.target.data,
    pos - nodeStart,
    direction,
  );
  return boundary === null ? pos + direction : nodeStart + boundary;
}

// Writing to a text node doesn't move the caret after the edit, as a browser would when
// typing. ProseMirror reads the DOM selection back only while the editor is focused;
// if a handler moved the focus away, the selection may belong to something else.
function placeDOMCaret(
  view: EditorView,
  node: CharacterData,
  offset: number,
): void {
  if (view.hasFocus()) {
    document.getSelection()?.collapse(node, offset);
  }
}

// A single DOM edit and flush, so that ProseMirror sees one change. Deleting the range first
// would hide it from handleTextInput.
function replaceText(
  view: EditorView,
  from: number,
  to: number,
  text: string,
): void {
  const range = textRange(view, from, to);
  if (range === null) {
    throw new Error(
      "Cannot simulate deleting a range that is not inside a single text node",
    );
  }

  const { fromOffset, target, toOffset } = range;
  target.data =
    target.data.slice(0, fromOffset) + text + target.data.slice(toOffset);
  placeDOMCaret(view, target, fromOffset + text.length);
  flushDOMChanges(view);
}

function textRange(
  view: EditorView,
  from: number,
  to: number,
): { fromOffset: number; target: CharacterData; toOffset: number } | null {
  // At a mark boundary, the text node containing the range is only found from one side.
  for (const side of [backward, forward]) {
    const { node, offset } = view.domAtPos(from, side);
    const target = characterDataAt(node, offset)?.target;
    if (target !== undefined) {
      const nodeStart = view.posAtDOM(target, 0);
      const fromOffset = from - nodeStart;
      const toOffset = to - nodeStart;
      if (fromOffset >= 0 && toOffset <= target.data.length) {
        return { fromOffset, target, toOffset };
      }
    }
  }
  return null;
}

function throwRTL(direction: -1 | 1): never {
  const key = direction === backward ? "ArrowLeft" : "ArrowRight";
  throw new Error(`Cannot simulate the "${key}" key in right-to-left text.`);
}
