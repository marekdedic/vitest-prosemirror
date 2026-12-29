const deferred = new WeakSet<Event>();
const pending = new WeakSet<Document>();

const deferSelectionChange = (event: Event): void => {
  if (deferred.has(event)) {
    return;
  }
  event.stopImmediatePropagation();

  const target = event.target as Document;
  if (pending.has(target)) {
    return;
  }
  pending.add(target);
  // Not setTimeout, which a test's fake timers would hold back.
  queueMicrotask(() => {
    pending.delete(target);
    const replacement = new Event("selectionchange");
    deferred.add(replacement);
    target.dispatchEvent(replacement);
  });
};

// Probes a separate document, so that the test's own selection stays untouched.
const firesSynchronously = (): boolean => {
  const probe = document.implementation.createHTMLDocument();
  let fired = false;
  probe.addEventListener("selectionchange", () => {
    fired = true;
  });
  // Null in jsdom, as the document has no window.
  probe.getSelection()?.collapse(probe.body, 0);
  return fired;
};

// Browsers and jsdom queue selectionchange, but happy-dom fires it synchronously. ProseMirror writes the DOM
// selection in two steps, so it would read back a half-written one and overwrite the editor's selection with it.
export const mockSelectionChange = (): void => {
  if (firesSynchronously()) {
    // Adding the same listener again does nothing, so this can run for every editor.
    window.addEventListener("selectionchange", deferSelectionChange, true);
  }
};
