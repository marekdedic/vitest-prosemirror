// @vitest-environment node

import { expect, test } from "vitest";

import { doc, p } from "./builders";

test("the setup file and the matchers should work without a DOM", () => {
  expect(typeof document).toBe("undefined");
  expect(doc(p("one"))).toEqualProseMirrorNode(doc(p("one")));
  expect(doc(p("one"))).not.toEqualProseMirrorNode(doc(p("two")));
});
