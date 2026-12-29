import type { EditorView } from "prosemirror-view";

import type { DataTransferMock } from "../clipboard/DataTransferMock";

import { withPosAtCoords } from "../withPosAtCoords";
import { createDragEvent } from "./createDragEvent";

export const isElement = (node: Node | null): node is Element =>
  node?.nodeType === Node.ELEMENT_NODE;

export const elementAt = (view: EditorView, pos: number, side = 0): Element => {
  const { node } = view.domAtPos(pos, side);
  return isElement(node) ? node : (node.parentElement ?? view.dom);
};

export const dispatchDrop = (
  view: EditorView,
  at: number,
  data: DataTransferMock,
  copy: boolean,
): void => {
  withPosAtCoords(view, at, () => {
    elementAt(view, at).dispatchEvent(createDragEvent("drop", data, copy));
  });
};
