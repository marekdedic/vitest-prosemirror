import type { EditorView } from "prosemirror-view";

import { Fragment, Node as ProseMirrorNode, Slice } from "prosemirror-model";

import { DataTransferMock } from "./DataTransferMock";

export interface TransferContent {
  files?: Array<File>;
  html?: string;
  text?: string;
}

const normalize = (
  view: EditorView,
  content: ProseMirrorNode | TransferContent | string,
): TransferContent => {
  if (typeof content === "string") {
    return { text: content };
  }
  if (content instanceof ProseMirrorNode) {
    // The top node usually has no `toDOM`, and copying a whole document only
    // copies its content too.
    const fragment =
      content.type === content.type.schema.topNodeType
        ? content.content
        : Fragment.from(content);
    const { dom, text } = view.serializeForClipboard(new Slice(fragment, 0, 0));
    return { html: dom.innerHTML, text };
  }
  return content;
};

export const createDataTransfer = (
  view: EditorView,
  content: ProseMirrorNode | TransferContent | string,
): DataTransferMock => {
  const { files, html, text } = normalize(view, content);

  const data = new DataTransferMock(files);
  if (text !== undefined) {
    data.setData("text/plain", text);
  }
  if (html !== undefined) {
    data.setData("text/html", html);
  }
  return data;
};
