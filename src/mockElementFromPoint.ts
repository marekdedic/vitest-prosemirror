// ProseMirror resolves clicks in a non-editable editor via document.elementFromPoint, which jsdom lacks.
// Without layout, no element is ever at a point; happy-dom also always returns null.
export const mockElementFromPoint = (): void => {
  const documentPrototype = Document.prototype as Partial<Document>;
  if (typeof documentPrototype.elementFromPoint !== "function") {
    Document.prototype.elementFromPoint = (): null => null;
  }
};
