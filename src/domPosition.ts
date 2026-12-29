import type { EditorView } from "prosemirror-view";

export const isElement = (node: Node | null): node is Element =>
  node?.nodeType === Node.ELEMENT_NODE;

export const elementAt = (view: EditorView, pos: number, side = 0): Element => {
  const { node } = view.domAtPos(pos, side);
  return isElement(node) ? node : (node.parentElement ?? view.dom);
};
