import type { EditorView } from "prosemirror-view";

export interface DocumentPosition {
  // The position before the innermost node at `pos`, or -1 at the top level.
  inside: number;
  pos: number;
}

type PosAtCoords = ReturnType<EditorView["posAtCoords"]>;

export const positionAt = (view: EditorView, pos: number): DocumentPosition => {
  const $pos = view.state.doc.resolve(pos);
  return { inside: $pos.depth > 0 ? $pos.before() : -1, pos };
};

// Without layout, view.posAtCoords returns null or a position unrelated to the
// event. This makes it return the given one while the callback runs.
export const withPosAtCoords = (
  view: EditorView,
  locate: () => DocumentPosition | null,
  callback: () => void,
): void => {
  const original = Object.getOwnPropertyDescriptor(view, "posAtCoords");

  view.posAtCoords = (): PosAtCoords => {
    const position = locate();
    // A non-zero affinity would make ProseMirror call Selection.modify, which
    // neither jsdom nor happy-dom has.
    return position && { ...position, affinity: 0 };
  };
  try {
    callback();
  } finally {
    Reflect.deleteProperty(view, "posAtCoords");
    if (original !== undefined) {
      Object.defineProperty(view, "posAtCoords", original);
    }
  }
};
