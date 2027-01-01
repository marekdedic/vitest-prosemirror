import type { Mark, Node } from "prosemirror-model";
import type { Selection } from "prosemirror-state";

import { stringifyAttrs } from "./stringifyAttrs";
import { containsRTL } from "./typing/direction";

type Markers = Map<number, string>;

export function stringifyProseMirrorNode(
  node: Node,
  selection?: Selection,
  indentation = "",
): string {
  const markers: Markers = new Map();

  if (selection !== undefined) {
    if (selection.anchor === selection.head) {
      markers.set(selection.anchor, "<cursor>");
    } else {
      markers.set(selection.anchor, "<anchor>");
      markers.set(selection.head, "<head>");
    }
  }

  return render(node, markers, indentation, 0);
}

// A `toDebugString` hook's output has no place for selection markers, so they can
// only go next to such text. Markers strictly inside it are left out.
function canHoldMarkers(node: Node): boolean {
  return (
    node.type.name === "text" && node.type.spec.toDebugString === undefined
  );
}

function escapeText(text: string): string {
  // `\p{Cf}` (format) and `\p{Cc}` (control) are invisible characters
  return text.replace(/[\p{Cc}\p{Cf}'\\]/gu, (char) => {
    switch (char) {
      case "\f":
        return "\\f";
      case "\n":
        return "\\n";
      case "\r":
        return "\\r";
      case "\t":
        return "\\t";
      case "\b":
        return "\\b";
      case "'":
        return "\\'";
      case "\\":
        return "\\\\";
      default: {
        // eslint-disable-next-line @typescript-eslint/no-non-null-assertion -- the regex always matches a character
        const codePoint = char.codePointAt(0)!;
        const hex = codePoint.toString(16);
        return codePoint > 0xffff
          ? `\\u{${hex}}`
          : `\\u${hex.padStart(4, "0")}`;
      }
    }
  });
}

function quoteWithMarkers(
  text: string,
  start: number,
  markers: Markers,
): string {
  const inside = [...markers.entries()]
    .filter(([pos]) => pos >= start && pos <= start + text.length)
    .sort(([a], [b]) => a - b);

  // A marker is LTR text spliced into the source; in right-to-left text it would
  // visually reorder the surrounding characters, so wrap it in U+2066 LRI ...
  // U+2069 PDI to pin it in place.
  const wrapMarker = containsRTL(text)
    ? (notation: string): string => `\u2066${notation}\u2069`
    : (notation: string): string => notation;

  let quoted = "";
  let last = 0;
  for (const [pos, notation] of inside) {
    markers.delete(pos);
    const offset = pos - start;
    quoted += escapeText(text.slice(last, offset)) + wrapMarker(notation);
    last = offset;
  }
  quoted += escapeText(text.slice(last));
  return `'${quoted}'`;
}

// `contentStart` is the absolute document position of the start of `node`'s
// content (0 for the top-level node)
function render(
  node: Node,
  markers: Markers,
  indentation: string,
  contentStart: number,
): string {
  if (node.type.spec.toDebugString !== undefined) {
    return `${indentation}${wrapMarks(node.marks, node.type.spec.toDebugString(node))}`;
  }

  if (node.type.name === "text") {
    return `${indentation}${wrapMarks(node.marks, quoteWithMarkers(node.textContent, contentStart, markers))}`;
  }

  return renderElement(node, markers, indentation, contentStart);
}

// Renders a non-text node as `type(...)`. The arguments — an attrs object, the
// children, and any standalone selection markers — are collected as indented
// lines; whether the call collapses onto a single line is then decided from the
// node's shape (see `singleLine`).
function renderElement(
  node: Node,
  markers: Markers,
  indentation: string,
  contentStart: number,
): string {
  const type = node.type.name;
  const hasAttrs = Object.keys(node.attrs).length > 0;
  const nextIndentation = `${indentation}  `;
  const args: Array<string> = [];

  const pushArg = (content: string): void => {
    args.push(`${nextIndentation}${content},`);
  };
  const pushMarkerAt = (pos: number): void => {
    const notation = markers.get(pos);
    if (notation !== undefined) {
      markers.delete(pos);
      pushArg(`'${notation}'`);
    }
  };

  if (hasAttrs) {
    pushArg(stringifyAttrs(node.attrs));
  }

  if (!node.type.isLeaf) {
    if (node.content.childCount === 0) {
      pushMarkerAt(contentStart);
    }
    node.content.forEach((child, offset, index) => {
      const childStart = contentStart + offset;
      const isText = child.type.name === "text";
      const prevHoldsMarkers =
        index > 0 && canHoldMarkers(node.content.child(index - 1));

      if (!prevHoldsMarkers && !canHoldMarkers(child)) {
        pushMarkerAt(childStart);
      }

      // Text has no opening token, so its content starts where the node does
      const childContentStart = isText ? childStart : childStart + 1;
      args.push(
        `${render(child, markers, nextIndentation, childContentStart)},`,
      );
    });

    const { lastChild } = node.content;
    if (lastChild === null || !canHoldMarkers(lastChild)) {
      pushMarkerAt(contentStart + node.content.size);
    }
  }

  // A node fits on one line when it has no attrs and its content is empty
  // (possibly holding a cursor) or a single text child — never a nested node or
  // text with a standalone marker next to it.
  // The lone argument is then unwrapped from its indented, comma-suffixed form.
  const singleLine =
    !hasAttrs &&
    args.length <= 1 &&
    (node.content.childCount === 0 ||
      (node.content.childCount === 1 &&
        node.content.firstChild?.type.name === "text"));

  const body = singleLine
    ? `${type}(${args.map((arg) => arg.slice(nextIndentation.length, -1)).join("")})`
    : `${type}(\n${args.join("\n")}\n${indentation})`;

  return `${indentation}${wrapMarks(node.marks, body)}`;
}

function wrapMarks(marks: ReadonlyArray<Mark>, origContent: string): string {
  let content = origContent;

  for (const mark of [...marks].reverse()) {
    const hasAttrs = Object.keys(mark.attrs).length > 0;
    const items: Array<string> = [content];

    if (hasAttrs) {
      items.unshift(stringifyAttrs(mark.attrs));
    }

    content = `${mark.type.name}(${items.join(", ")})`;
  }

  return content;
}
