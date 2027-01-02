import type { Node } from "prosemirror-model";

import type { TesterSelection } from "./index.js";

import "vitest";

export interface CustomMatchers<R = unknown> {
  toEqualProseMirrorNode(expected: Node): R;
  toHaveSelection(expected: TesterSelection): R;
}

/* eslint-disable @typescript-eslint/no-empty-object-type, @typescript-eslint/no-explicit-any -- This is an override for vitest matchers */

// Vitest's own `Matchers` interface doesn't exist before 3.2 and has different
// type parameters in 5, so no single augmentation of it fits all the supported
// versions. These two interfaces have no type parameters in any of them, and
// Vitest builds `Assertion` from `Chai.Assertion`, promisifying the matchers
// for `resolves`, `rejects` and `poll`.
declare global {
  namespace Chai {
    interface Assertion extends CustomMatchers<void> {}
  }
}

declare module "vitest" {
  interface AsymmetricMatchersContaining extends CustomMatchers<any> {}
}

/* eslint-enable */
