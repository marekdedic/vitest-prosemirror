import type { EditorView } from "prosemirror-view";

import type { DataTransferMock } from "../clipboard/DataTransferMock";

import { elementAt } from "../domPosition";
import { positionAt, withPosAtCoords } from "../withPosAtCoords";
import { createDragEvent } from "./createDragEvent";

export const dispatchDrop = (
  view: EditorView,
  at: number,
  data: DataTransferMock,
  copy: boolean,
): void => {
  const position = positionAt(view, at);
  withPosAtCoords(
    view,
    () => position,
    () => {
      elementAt(view, at).dispatchEvent(createDragEvent("drop", data, copy));
    },
  );
};
