import type { EditorView } from "prosemirror-view";

import type { DataTransferMock } from "./DataTransferMock";

import { elementAt } from "../domPosition";
import { ClipboardEventMock } from "./ClipboardEventMock";

// Browsers fire the event where the selection starts, so that node views'
// `stopEvent` gets it. ProseMirror also puts the DOM selection on side -1.
// Returns false if the event was prevented.
export const dispatchClipboardEvent = (
  view: EditorView,
  type: "copy" | "cut" | "paste",
  data: DataTransferMock,
): boolean =>
  elementAt(view, view.state.selection.from, -1).dispatchEvent(
    new ClipboardEventMock(type, data),
  );
