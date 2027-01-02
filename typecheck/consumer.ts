import type { Node } from "prosemirror-model";

import { expect } from "vitest";
import { type ProseMirrorEditor } from "vitest-prosemirror";
import "vitest-prosemirror/setup";

type Equals<A, B> =
  (<X>() => X extends A ? 1 : 2) extends <X>() => X extends B ? 1 : 2
    ? true
    : false;

declare const node: Node;
declare const editor: ProseMirrorEditor;

const sync = expect(node).toEqualProseMirrorNode(node);
const resolves = expect(Promise.resolve(node)).resolves.toEqualProseMirrorNode(
  node,
);
const poll = expect.poll(() => node).toEqualProseMirrorNode(node);

export const syncReturnsVoid: Equals<typeof sync, void> = true;
export const resolvesReturnsPromise: Equals<
  typeof resolves,
  Promise<void>
> = true;
export const pollReturnsPromise: Equals<typeof poll, Promise<void>> = true;

expect(editor).toHaveSelection("all");
expect(editor).not.toHaveSelection({ anchor: 1, head: 2 });
expect.soft(node).toEqualProseMirrorNode(node);
expect({ node }).toEqual({ node: expect.toEqualProseMirrorNode(node) });

// @ts-expect-error -- The argument has to be a node
expect(node).toEqualProseMirrorNode(1);
// @ts-expect-error -- The argument has to be a selection
expect(editor).toHaveSelection(true);
