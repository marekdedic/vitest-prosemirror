// @vitest-environment node

import { expect, test } from "vitest";

import { renderProseMirror } from "../src/index";
import { doc, p } from "./builders";

test("the setup file and the matchers should work without a DOM", () => {
  expect(typeof document).toBe("undefined");
  expect(doc(p("one"))).toEqualProseMirrorNode(doc(p("one")));
  expect(doc(p("one"))).not.toEqualProseMirrorNode(doc(p("two")));
});

test("renderProseMirror should throw a helpful error without a DOM", () => {
  expect(() => renderProseMirror(doc(p("one")))).toThrow(
    'renderProseMirror needs a DOM. Set the Vitest "environment" option to "jsdom" or "happy-dom".',
  );
});
