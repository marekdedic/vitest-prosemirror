import type { EditorView } from "prosemirror-view";

// For checking after an event whose handlers may have destroyed the editor, e.g.
// by closing a dialog it is in.
export const assertNotDestroyed = (view: EditorView, method: string): void => {
  if (view.isDestroyed) {
    throw new Error(
      `${method}: a handler destroyed the editor before the action was finished.`,
    );
  }
};
