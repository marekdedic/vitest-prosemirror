import type { EditorView } from "prosemirror-view";

type PosAtCoords = ReturnType<EditorView["posAtCoords"]>;

const positionAt = (view: EditorView, pos: number): PosAtCoords => {
  const $pos = view.state.doc.resolve(pos);
  // A non-zero affinity would make ProseMirror call Selection.modify, which
  // neither jsdom nor happy-dom has.
  return { affinity: 0, inside: $pos.depth > 0 ? $pos.before() : -1, pos };
};

// Without layout, view.posAtCoords returns null or a position unrelated to the
// event. This makes it return the given one while the callback runs.
export const withPosAtCoords = (
  view: EditorView,
  pos: number | null,
  callback: () => void,
): void => {
  const result = pos === null ? null : positionAt(view, pos);
  const original = Object.getOwnPropertyDescriptor(view, "posAtCoords");

  view.posAtCoords = (): PosAtCoords => result;
  try {
    callback();
  } finally {
    Reflect.deleteProperty(view, "posAtCoords");
    if (original !== undefined) {
      Object.defineProperty(view, "posAtCoords", original);
    }
  }
};
