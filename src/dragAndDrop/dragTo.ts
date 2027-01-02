import type { EditorView } from "prosemirror-view";

import { NodeSelection } from "prosemirror-state";

import { assertNotDestroyed } from "../assertNotDestroyed";
import { DataTransferMock } from "../clipboard/DataTransferMock";
import { element } from "../domInteraction";
import { elementAt, isElement } from "../domPosition";
import { resolvePos } from "../selection";
import { positionAt, withPosAtCoords } from "../withPosAtCoords";
import { createDragEvent } from "./createDragEvent";
import { dispatchDrop } from "./dispatchDrop";

export interface DragOptions {
  copy?: boolean;
  dragged?: Element | string;
}

const selectedElement = (view: EditorView): Element => {
  const { selection } = view.state;
  const node =
    selection instanceof NodeSelection ? view.nodeDOM(selection.from) : null;
  return isElement(node) ? node : elementAt(view, selection.from, 1);
};

const notDraggable = (): Error =>
  new Error(
    "dragTo: the dragged element is not draggable, so it can't be dragged on its own. Set `draggable: true` in the node's spec (and don't set `selectable: false`), or select the content and leave out `dragged`.",
  );

// ProseMirror makes nodes with content draggable only on mousedown, and only if
// they are selectable, so their elements don't have the attribute.
const draggableBlock = (view: EditorView, target: Element): Element | null => {
  const $pos = view.state.doc.resolve(view.posAtDOM(target, 0));
  const { draggable, selectable } = $pos.parent.type.spec;
  if ($pos.depth === 0 || draggable !== true || selectable === false) {
    return null;
  }
  // A leaf's position is next to it, so the parent would be the wrong node.
  const beside = [$pos.pos, $pos.pos - ($pos.nodeBefore?.nodeSize ?? 0)];
  if (beside.some((pos) => view.nodeDOM(pos)?.contains(target) === true)) {
    return null;
  }
  const node = view.nodeDOM($pos.before());
  return isElement(node) ? node : null;
};

const draggedElement = (
  view: EditorView,
  dragged: Element | string,
): Element => {
  const target = typeof dragged === "string" ? element(view, dragged) : dragged;
  if (!view.dom.contains(target)) {
    throw new Error(
      "dragTo: the dragged element is not in the editor. It may have been removed or re-rendered since it was captured.",
    );
  }
  // Browsers drag the closest draggable ancestor, and make images and links
  // draggable by default.
  const source = target.closest('[draggable="true"], img, a[href]');
  if (source !== null && view.dom.contains(source)) {
    return source;
  }
  const block = draggableBlock(view, target);
  if (block === null) {
    throw notDraggable();
  }
  return block;
};

// ProseMirror drags the selection when the element isn't a draggable node. It
// always sets `node`, unlike an app's own dragstart handler setting `dragging`.
const fellBackToSelection = ({ dragging }: EditorView): boolean =>
  dragging !== null && "node" in dragging && dragging.node === undefined;

// Dispatches real drag events, exercising ProseMirror's own drag handling.
export const dragTo = (
  view: EditorView,
  at: number | string,
  { copy = false, dragged }: DragOptions,
): void => {
  const pos = resolvePos(view.state.doc, at, "dragTo");

  // Not `selection.empty`, which is also true for a selected empty table cell.
  if (dragged === undefined && view.state.selection.content().size === 0) {
    throw new Error(
      "dragTo: there is nothing to drag. Select something first, or pass `dragged`. To drop content from outside the editor, use drop().",
    );
  }

  const data = new DataTransferMock();
  const source =
    dragged === undefined
      ? selectedElement(view)
      : draggedElement(view, dragged);
  const start = createDragEvent("dragstart", data, copy);

  try {
    // A position inside the selection would make ProseMirror drag the selection
    // instead of the element.
    const grabbedAt =
      dragged === undefined
        ? positionAt(view, view.state.selection.from)
        : null;
    withPosAtCoords(
      view,
      () => grabbedAt,
      () => {
        source.dispatchEvent(start);
      },
    );

    if (start.defaultPrevented) {
      return;
    }
    assertNotDestroyed(view, "dragTo");
    if (dragged !== undefined && fellBackToSelection(view)) {
      throw notDraggable();
    }

    dispatchDrop(view, pos, data, copy);
    source.dispatchEvent(createDragEvent("dragend", data, copy));
  } finally {
    // ProseMirror clears it on dragend only after a timeout, so the next drop
    // would still see this drag.
    view.dragging = null;
  }
};
