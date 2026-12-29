import type { DataTransferMock } from "../clipboard/DataTransferMock";

// Jsdom has no DragEvent. This isn't a class extending MouseEvent, because that
// would fail on import in Vitest's node environment, where the setup file and
// the matchers have to work.
export const createDragEvent = (
  type: "dragend" | "dragstart" | "drop",
  dataTransfer: DataTransferMock,
  copy: boolean,
): MouseEvent =>
  Object.assign(
    new MouseEvent(type, {
      // ProseMirror copies on Alt on macOS and on Ctrl elsewhere.
      altKey: copy,
      bubbles: true,
      cancelable: type !== "dragend",
      composed: true,
      ctrlKey: copy,
    }),
    { dataTransfer },
  );
