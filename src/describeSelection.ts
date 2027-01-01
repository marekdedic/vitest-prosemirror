import type { Selection } from "prosemirror-state";

export function describeSelection({
  anchor,
  constructor,
  head,
}: Selection): string {
  return `${constructor.name}, anchor ${String(anchor)}, head ${String(head)}`;
}
