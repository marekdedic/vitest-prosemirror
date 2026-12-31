import { type Node, Schema } from "prosemirror-model";
import { describe, expect, test } from "vitest";

import { stringifyAttrs } from "../src/stringifyAttrs";

const schema = new Schema({
  marks: { mark: { attrs: { ["__proto__"]: { default: null } } } },
  nodes: {
    doc: { attrs: { ["__proto__"]: { default: null } }, content: "text*" },
    text: {},
  },
});

const docWith = (nodeAttr: number, markAttr: number): Node =>
  schema.node("doc", { ["__proto__"]: nodeAttr }, [
    schema.text("x", [schema.mark("mark", { ["__proto__"]: markAttr })]),
  ]);

describe("stringifyAttrs", () => {
  test.each(["constructor", "prototype", "toString"])(
    "should render an attribute named %s",
    (name) => {
      expect(stringifyAttrs({ [name]: 1 })).toBe(`{${name}: 1}`);
    },
  );

  test("should render __proto__ keys at any depth", () => {
    expect(
      stringifyAttrs({
        ["__proto__"]: 1,
        list: [{ ["__proto__"]: 2 }],
        nested: { ["__proto__"]: 3 },
      }),
    ).toBe(
      "{list: [{['__proto__']: 2}], nested: {['__proto__']: 3}, ['__proto__']: 1}",
    );
  });

  test("should keep strings that look like the rendered key", () => {
    expect(stringifyAttrs({ a: "[Symbol('__proto__')]" })).toBe(
      String.raw`{a: '[Symbol(\'__proto__\')]'}`,
    );
  });

  test("should handle circular references and non-plain objects", () => {
    const circular: Record<string, unknown> = { date: new Date(0) };
    circular["self"] = circular;

    expect(stringifyAttrs(circular)).toBe(
      `{date: new Date('1970-01-01T00:00:00.000Z'), self: "[Circular]"}`,
    );
  });

  test("should tell apart documents differing only in a __proto__ attribute", () => {
    expect(docWith(1, 1)).toEqualProseMirrorNode(docWith(1, 1));
    expect(docWith(1, 1)).not.toEqualProseMirrorNode(docWith(2, 1));
    expect(docWith(1, 1)).not.toEqualProseMirrorNode(docWith(1, 2));
  });
});
