import type { Mark } from "prosemirror-model";

import { stringifyAttrs } from "./stringifyAttrs";

export const stringifyMark = (mark: Mark): string =>
  Object.keys(mark.attrs).length > 0
    ? `${mark.type.name}(${stringifyAttrs(mark.attrs)})`
    : mark.type.name;
