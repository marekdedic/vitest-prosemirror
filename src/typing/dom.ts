import type { EditorView } from "prosemirror-view";

// The text node at a DOM position -- the one the position is inside, or the one that
// starts there. Null when the position lies between nodes that hold no text, such as a
// hard break, an image or ProseMirror's empty-block placeholder <br>.
export const characterDataAt = (
  node: Node,
  offset: number,
): { offset: number; target: CharacterData } | null => {
  if (node instanceof CharacterData) {
    return { offset, target: node };
  }
  const after = node.childNodes[offset] as Node | undefined;
  if (after instanceof CharacterData) {
    return { offset: 0, target: after };
  }
  return null;
};

// The text node next to a position in the given direction, or the one the position is inside.
// Widget decorations in between are skipped, but real content is not.
export const textNodeBeside = (
  view: EditorView,
  pos: number,
  direction: -1 | 1,
): CharacterData | null => {
  const $pos = view.state.doc.resolve(pos);
  const neighbour = direction < 0 ? $pos.nodeBefore : $pos.nodeAfter;
  if (neighbour?.isText !== true) {
    return null;
  }

  // At the edge of a text node, domAtPos may stop at a widget, but never inside the text.
  // nodeDOM ignores widgets, but only finds a text node from its start. Inline decorations can
  // split the text into several nodes, so going backward, the start is only known when the
  // node has a single character, which is exactly when domAtPos may fail.
  const start = direction < 0 ? pos - 1 : pos;
  for (const node of [view.domAtPos(start, 1).node, view.nodeDOM(start)]) {
    if (node instanceof CharacterData) {
      return node;
    }
  }
  return null;
};
