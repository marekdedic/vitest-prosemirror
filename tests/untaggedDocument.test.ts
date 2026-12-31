import { schema } from "prosemirror-schema-basic";
import { describe, expect, test } from "vitest";

import { renderProseMirror } from "../src/index";

// Importing prosemirror-test-builder, even indirectly, would define `tag` on
// every node, so this file must not do so.
const untaggedDoc = schema.node("doc", null, [
  schema.node("paragraph", null, [schema.text("abc")]),
]);

describe("a document without tags", () => {
  test.each(["__proto__", "constructor", "prototype", "toString"])(
    "should throw on the unknown tag %s",
    (name) => {
      const testEditor = renderProseMirror(untaggedDoc);
      const message = `no tag named "${name}" in the document. The document has no tags.`;

      expect(untaggedDoc).not.toHaveProperty("tag");
      expect(() => {
        testEditor.setSelection(name);
      }).toThrow(message);
      expect(() => {
        testEditor.setSelection({ anchor: 1, head: name });
      }).toThrow(message);
      expect(() => testEditor.click({ at: name })).toThrow(message);
    },
  );
});
