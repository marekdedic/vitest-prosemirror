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
    const { dom, text } = view.serializeForClipboard(
      new Slice(Fragment.from(content), 0, 0),
    );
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
