import type { Node as ProseMirrorNode } from "prosemirror-model";
import type { EditorView } from "prosemirror-view";

import {
  createDataTransfer,
  type TransferContent,
} from "../clipboard/createDataTransfer";
import { resolvePos } from "../selection";
import { dispatchDrop } from "./dispatchDrop";

export type DropContent = ProseMirrorNode | TransferContent | string;

// Dispatches a real drop event, as for a drag that started outside the editor.
export const drop = (
  view: EditorView,
  content: DropContent,
  at: number | string,
): void => {
  const pos = resolvePos(view.state.doc, at, "drop");
  dispatchDrop(view, pos, createDataTransfer(view, content), false);
};
