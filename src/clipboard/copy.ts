import type { EditorView } from "prosemirror-view";

import { elementAt } from "../domPosition";
import { ClipboardEventMock } from "./ClipboardEventMock";
import { DataTransferMock } from "./DataTransferMock";

export interface Clipboard {
  html: string;
  text: string;
}

const dispatch = (view: EditorView, type: "copy" | "cut"): Clipboard => {
  const data = new DataTransferMock();
  // Browsers fire the event where the selection starts, so that node views'
  // `stopEvent` gets it. ProseMirror also puts the DOM selection on side -1.
  const notPrevented = elementAt(
    view,
    view.state.selection.from,
    -1,
  ).dispatchEvent(new ClipboardEventMock(type, data));
  // Browsers discard what a handler wrote unless it prevents the default.
  if (notPrevented) {
    return { html: "", text: "" };
  }
  return { html: data.getData("text/html"), text: data.getData("text/plain") };
};

export const copy = (view: EditorView): Clipboard => dispatch(view, "copy");

export const cut = (view: EditorView): Clipboard => dispatch(view, "cut");
