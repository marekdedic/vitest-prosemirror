import type { EditorState } from "prosemirror-state";

import { describeSelection } from "./describeSelection";
import { stringifyMark } from "./stringifyMark";
import { stringifyProseMirrorNode } from "./stringifyProseMirrorNode";

export function stringifyEditorState(
  state: EditorState,
  indentation = "",
): string {
  const { doc, selection, storedMarks } = state;

  const lines = [
    stringifyProseMirrorNode(doc, selection, indentation),
    `${indentation}# selection: ${describeSelection(selection)}`,
  ];

  if (storedMarks !== null) {
    lines.push(
      `${indentation}# storedMarks: [${storedMarks.map(stringifyMark).join(", ")}]`,
    );
  }

  return lines.join("\n");
}
