import type { EditorView } from "prosemirror-view";

import { assertNotDestroyed } from "./assertNotDestroyed";

// In a browser, keyboard and clipboard events go to the focused element, so
// with the focus inside a node view, they would never reach the document.
export const focusForInput = (view: EditorView, method: string): void => {
  const { activeElement } = view.dom.ownerDocument;
  if (activeElement !== view.dom && view.dom.contains(activeElement)) {
    throw new Error(
      `${method}: a <${activeElement?.localName ?? ""}> inside the editor has the focus, so the input would go to it instead of the document. To act on the document, blur the element first.`,
    );
  }
  view.focus();
  assertNotDestroyed(view, method);
};
