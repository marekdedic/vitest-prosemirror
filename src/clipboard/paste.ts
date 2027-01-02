import type { Node as ProseMirrorNode } from "prosemirror-model";
import type { EditorView } from "prosemirror-view";

import { assertNotDestroyed } from "../assertNotDestroyed";
import { keyIdentity } from "../typing/keyIdentity";
import { createDataTransfer, type TransferContent } from "./createDataTransfer";
import { dispatchClipboardEvent } from "./dispatchClipboardEvent";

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

// Dispatches a real paste event, exercising the full browser path.
export const paste = (view: EditorView, content: PasteInput): void => {
  const plainText =
    typeof content === "object" && "plainText" in content && content.plainText;
  const data = createDataTransfer(view, content);

  if (plainText) {
    dispatchShift(view, "keydown");
    assertNotDestroyed(view, "paste");
  }

  dispatchClipboardEvent(view, "paste", data);

  if (plainText) {
    dispatchShift(view, "keyup");
  }
};
