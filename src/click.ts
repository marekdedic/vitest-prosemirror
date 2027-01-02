import type { Node as ProseMirrorNode } from "prosemirror-model";
import type { EditorView } from "prosemirror-view";

import { element } from "./domInteraction";
import { elementAt, isElement } from "./domPosition";
import { resolvePos } from "./selection";
import {
  type DocumentPosition,
  positionAt,
  withPosAtCoords,
} from "./withPosAtCoords";

export type ClickCount = 1 | 2 | 3;

export interface ClickPosition {
  at: number | string;
}

export type ClickTarget = ClickPosition | Element | string;

const clickHandlerProps = [
  "handleClick",
  "handleClickOn",
  "handleDoubleClick",
  "handleDoubleClickOn",
  "handleTripleClick",
  "handleTripleClickOn",
] as const;

interface Clicked extends DocumentPosition {
  element: Element;
}

// Null if there is nothing to click on, or no obvious position to click at.
const clickedAt = (view: EditorView, at: number): Clicked | null => {
  const { doc } = view.state;
  const node = at <= doc.content.size ? doc.nodeAt(at) : null;
  if (node?.isText === true) {
    return { ...positionAt(view, at), element: elementAt(view, at, 1) };
  }
  if (node?.isAtom !== true && node?.isTextblock !== true) {
    return null;
  }

  const dom = view.nodeDOM(at);
  return {
    element: isElement(dom) ? dom : elementAt(view, at, 1),
    inside: at,
    // In a textblock, the empty space after its content.
    pos: node.isAtom ? at : at + 1 + node.content.size,
  };
};

const nothingToClick = (
  node: ProseMirrorNode | null,
  { at }: ClickPosition,
): Error => {
  const position =
    typeof at === "number" ? `position ${at.toString()}` : `tag "${at}"`;
  return new Error(
    node === null
      ? `click: there is nothing to click at ${position}, as it is at the end of its parent node. To click the empty space at the end of a textblock, use the position before the textblock.`
      : `click: a "${node.type.name}" node starts at ${position}, but only characters, atoms and textblocks can be clicked. Use the position of something inside it.`,
  );
};

// Returns whether the last event was prevented.
const dispatchClicks = (
  count: ClickCount,
  types: ReadonlyArray<string>,
  dispatch: (type: string, detail: number) => boolean,
): boolean => {
  let prevented = false;
  for (let detail = 1; detail <= count; detail++) {
    for (const type of detail === 2 ? [...types, "dblclick"] : types) {
      prevented = dispatch(type, detail);
    }
  }
  return prevented;
};

// Dispatches the events of a real click, exercising ProseMirror's own click
// handling, which runs on mouseup or, in a non-editable editor since
// prosemirror-view 1.45.0, on click.
const clickAt = (
  view: EditorView,
  target: ClickPosition,
  count: ClickCount,
): boolean => {
  const at = resolvePos(view.state.doc, target.at, "click");
  const node = view.state.doc.resolve(at).nodeAfter;
  if (clickedAt(view, at) === null) {
    throw nothingToClick(node, target);
  }

  // If a handler changes the document, the following events hit whatever is at
  // the position then, like a mouse that stays in place.
  const dispatch = (type: string, detail: number): boolean => {
    // A handler may have destroyed the editor, e.g. by closing a dialog it is in.
    if (view.isDestroyed) {
      return false;
    }
    const event = new MouseEvent(type, {
      bubbles: true,
      buttons: type === "mousedown" ? 1 : 0,
      cancelable: true,
      composed: true,
      detail,
    });
    (clickedAt(view, at)?.element ?? view.dom).dispatchEvent(event);
    return event.defaultPrevented;
  };

  let prevented = false;
  withPosAtCoords(
    view,
    // ProseMirror still asks after a mousedown handler destroyed the editor.
    () => (view.isDestroyed ? null : clickedAt(view, at)),
    () => {
      prevented = dispatchClicks(
        count,
        ["mousedown", "mouseup", "click"],
        dispatch,
      );
    },
  );
  return prevented;
};

const clickElement = (
  view: EditorView,
  target: Element | string,
  count: ClickCount,
): boolean => {
  if (
    clickHandlerProps.some((prop) => view.someProp(prop, () => true) === true)
  ) {
    throw new Error(
      "Clicking an element cannot reach handleClick / handleClickOn / handleDoubleClick* / handleTripleClick* handlers: without layout, posAtCoords cannot find the clicked position, so ProseMirror does not call them. Click at a document position instead: { at }.",
    );
  }

  const first = typeof target === "string" ? element(view, target) : target;

  return dispatchClicks(count, ["click"], (type, detail) => {
    if (view.isDestroyed) {
      return false;
    }
    // A handler may have re-rendered or removed the element a selector matched.
    const current =
      typeof target === "string" && !view.dom.contains(first)
        ? view.dom.querySelector(target)
        : first;
    const event = new MouseEvent(type, {
      bubbles: true,
      cancelable: true,
      detail,
    });
    current?.dispatchEvent(event);
    return event.defaultPrevented;
  });
};

export const click = (
  view: EditorView,
  target: ClickTarget,
  count: ClickCount,
): boolean =>
  typeof target === "object" && "at" in target
    ? clickAt(view, target, count)
    : clickElement(view, target, count);
