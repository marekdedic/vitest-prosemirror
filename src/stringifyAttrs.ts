import type { Attrs } from "prosemirror-model";

import stringifyObject from "stringify-object";

// `stringify-object` leaves out keys named `__proto__`, so attrs differing only
// in one would compare equal. It does render symbol keys, so a symbol stands in
// for the key. Quotes inside strings are escaped, so no string value can
// contain the rendered symbol.
const protoKey = Symbol("__proto__");
const renderedProtoKey = "[Symbol('__proto__')]";

const isPlainObject = (value: object): boolean => {
  const prototype: unknown = Object.getPrototypeOf(value);
  return prototype === null || prototype === Object.prototype;
};

// `copies` keeps circular references circular, which `stringify-object` handles.
const replaceProtoKeys = (
  value: unknown,
  copies = new Map<object, unknown>(),
): unknown => {
  if (typeof value !== "object" || value === null) {
    return value;
  }
  if (copies.has(value)) {
    return copies.get(value);
  }

  if (Array.isArray(value)) {
    const copy: Array<unknown> = [];
    copies.set(value, copy);
    for (const item of value) {
      copy.push(replaceProtoKeys(item, copies));
    }
    return copy;
  }

  if (!isPlainObject(value)) {
    return value;
  }

  const copy: Record<PropertyKey, unknown> = {};
  copies.set(value, copy);
  for (const key of Reflect.ownKeys(value)) {
    if (Object.prototype.propertyIsEnumerable.call(value, key)) {
      copy[key === "__proto__" ? protoKey : key] = replaceProtoKeys(
        (value as Record<PropertyKey, unknown>)[key],
        copies,
      );
    }
  }
  return copy;
};

// Shared by nodes, marks wrapping content, and standalone stored marks, so that
// their attrs all format identically.
export const stringifyAttrs = (attrs: Attrs): string =>
  stringifyObject(replaceProtoKeys(attrs), {
    indent: "  ",
    inlineCharacterLimit: 1000,
  }).replaceAll(renderedProtoKey, "['__proto__']");
