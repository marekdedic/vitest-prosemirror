import type { Node as ProseMirrorNode } from "prosemirror-model";
import type { EditorView } from "prosemirror-view";

import { keyIdentity } from "../typing/keyIdentity";
import { ClipboardEventMock } from "./ClipboardEventMock";
import { createDataTransfer, type TransferContent } from "./createDataTransfer";

export interface PasteContent extends TransferContent {
  plainText?: boolean;
}

export type PasteInput = PasteContent | ProseMirrorNode | string;

const dispatchShift = (view: EditorView, type: "keydown" | "keyup"): void => {
  const identity = keyIdentity("Shift");
  view.dispatchEvent(
    new KeyboardEvent(type, {
      bubbles: true,
      cancelable: true,
      code: identity.code,
      composed: true,
      key: identity.key,
      // eslint-disable-next-line @typescript-eslint/no-deprecated -- Dispatching including deprecated properties for compatibility with legacy code.
      keyCode: identity.keyCode,
      location: identity.location,
      shiftKey: true,
    }),
  );
};

// Dispatches a real paste event through view.dom, exercising the full browser path.
export const paste = (view: EditorView, content: PasteInput): void => {
  const plainText =
    typeof content === "object" && "plainText" in content && content.plainText;
  const data = createDataTransfer(view, content);

  if (plainText) {
    dispatchShift(view, "keydown");
  }

  view.dom.dispatchEvent(new ClipboardEventMock("paste", data));

  if (plainText) {
    dispatchShift(view, "keyup");
  }
};
