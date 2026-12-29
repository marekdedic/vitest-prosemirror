import type { EditorView } from "prosemirror-view";

import type { DataTransferMock } from "../clipboard/DataTransferMock";

import { elementAt } from "../domPosition";
import { withPosAtCoords } from "../withPosAtCoords";
import { createDragEvent } from "./createDragEvent";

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
