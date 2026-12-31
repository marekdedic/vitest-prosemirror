import { type Node, Schema } from "prosemirror-model";
import { schema as basicSchema } from "prosemirror-schema-basic";
import { describe, expect, test } from "vitest";

import { doc, p } from "./builders";

const paragraph = (text: string): Node => doc(p(text));

describe("toEqualProseMirrorNode", () => {
  test("should report a diff when two nodes differ", () => {
    expect.assertions(4);

    expect(() => {
      expect(paragraph("received")).toEqualProseMirrorNode(
        paragraph("expected"),
      );
    }).toThrow(/Expected value of document to equal/u);

    expect(() => {
      expect(paragraph("received")).toEqualProseMirrorNode(
        paragraph("expected"),
      );
    }).toThrow(/Difference/u);
  });

  test("should fail when texts differ only in format characters above U+FFFF", () => {
    // The flags of England and Scotland
    const england =
      "\u{1f3f4}\u{e0067}\u{e0062}\u{e0065}\u{e006e}\u{e0067}\u{e007f}";
    const scotland =
      "\u{1f3f4}\u{e0067}\u{e0062}\u{e0073}\u{e0063}\u{e0074}\u{e007f}";

    expect(paragraph(england)).toEqualProseMirrorNode(paragraph(england));
    expect(paragraph(england)).not.toEqualProseMirrorNode(paragraph(scotland));
  });

  test("should fail when two structurally identical nodes come from different schemas", () => {
    expect.assertions(2);

    const otherSchema = new Schema({
      marks: basicSchema.spec.marks,
      nodes: basicSchema.spec.nodes,
    });
    const otherParagraph = otherSchema.nodes["doc"].create(
      {},
      otherSchema.nodes["paragraph"].create({}, otherSchema.text("same")),
    );

    expect(() => {
      expect(paragraph("same")).toEqualProseMirrorNode(otherParagraph);
    }).toThrow(/come from different schemas/u);
  });

  test("should report a message when two equal nodes were expected to differ", () => {
    expect.assertions(2);

    expect(() => {
      expect(paragraph("same")).not.toEqualProseMirrorNode(paragraph("same"));
    }).toThrow(/Expected value of document to not equal/u);
  });
});
