import type { EditorView } from "prosemirror-view";

export const element = (view: EditorView, selector: string): HTMLElement => {
  const found = view.dom.querySelector<HTMLElement>(selector);
  if (found === null) {
    throw new Error(
      `No element matching "${selector}" was found in the editor DOM.`,
    );
  }
  return found;
};

export const elements = (
  view: EditorView,
  selector: string,
): Array<HTMLElement> => [...view.dom.querySelectorAll<HTMLElement>(selector)];
