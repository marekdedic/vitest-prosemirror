import type { EditorView } from "prosemirror-view";

import { DataTransferMock } from "./DataTransferMock";
import { dispatchClipboardEvent } from "./dispatchClipboardEvent";

export interface Clipboard {
  html: string;
  text: string;
}

const dispatch = (view: EditorView, type: "copy" | "cut"): Clipboard => {
  const data = new DataTransferMock();
  const notPrevented = dispatchClipboardEvent(view, type, data);
  // Browsers discard what a handler wrote unless it prevents the default.
  if (notPrevented) {
    return { html: "", text: "" };
  }
  return { html: data.getData("text/html"), text: data.getData("text/plain") };
};

export const copy = (view: EditorView): Clipboard => dispatch(view, "copy");

export const cut = (view: EditorView): Clipboard => dispatch(view, "cut");
