# Node views & the DOM

Most tests assert on the document. But some behaviour lives in the **rendered
DOM** — a [node view](https://prosemirror.net/docs/ref/#view.NodeView) with its
own widgets, a `handleDOMEvents` handler, an element whose class or attribute
reflects state. This page is about inspecting and interacting with that rendered
output.

The tester keeps the underlying `EditorView` private on purpose — mutating its
DOM directly would desync ProseMirror's view of the document. Instead it exposes
a small, safe surface: getters that read the DOM, and helpers that query and
click it.

## Reading the rendered DOM

Two getters return what the editor actually rendered:

```ts
editor.html; // view.dom.innerHTML — the rendered markup
editor.text; // view.dom.textContent — the rendered text
```

Keep the distinction between **rendered** and **model** text in mind:

- `editor.text` is what the DOM shows — including anything a node view or
  decoration adds that isn't in the document.
- `editor.doc.textContent` is the text of the document model.

They usually agree, but when a node view renders extra chrome, or a widget
decoration injects text, they diverge — and which one you assert on depends on
what you're testing.

## Querying elements

`element` and `elements` run a CSS selector against the editor's DOM:

```ts
const box = editor.element('input[type="checkbox"]'); // first match
const boxes = editor.elements('input[type="checkbox"]'); // all matches
```

They differ in how they report a miss, which shapes how you assert:

- `element` returns a single `HTMLElement` and **throws** — naming the selector —
  when nothing matches, so a missing element fails the test loudly at the point
  of the query.
- `elements` returns an array (empty when nothing matches), so absence is just a
  `length` of `0` you can assert on.

```ts
expect(editor.elements("span.missing")).toHaveLength(0);
```

## Clicking

`click` dispatches a real, bubbling `MouseEvent`. It reaches a node view's own
event listeners and the editor's `handleDOMEvents`, and returns whether the
default was prevented:

```ts
const prevented = editor.click('input[type="checkbox"]');
```

The target can be a selector (resolved like `element`) or an `Element` you
captured earlier. Capturing the element first is what lets you click a node view
*after* its node is gone — exercising the `getPos() === undefined` path that
real node views must guard:

```ts
const box = editor.elements('input[type="checkbox"]')[0];

// delete the node the checkbox belongs to
editor.command((state, dispatch) => {
  dispatch?.(state.tr.delete(0, state.doc.child(0).nodeSize));
  return true;
});

editor.click(box); // the element is detached; the guard should make this a no-op
```

`dblClick` and `tripleClick` take the same targets as `click`. On an element,
`dblClick` dispatches two `click` events and a `dblclick` event, and `tripleClick`
another `click` event after that. If a handler re-renders the element, a selector
matches the new one for the following events.

::: warning Clicking an element and `handleClick`
Clicking an element, once or more, **throws** if the editor configures any of `handleClick`,
`handleClickOn`, `handleDoubleClick*` or `handleTripleClick*`. ProseMirror runs
those props only after finding the clicked document position, which it can't do
without a layout. To reach them, click at a document position instead.
:::

## Clicking at a document position

To click on the content of the document, pass the position of what to click. It
is a number or the name of a `prosemirror-test-builder` tag:

```ts
const editor = renderProseMirror(doc(p("Hello ", a("<link>world"))), {
  editorProps: { handleClick },
});

editor.click({ at: "link" }); // clicks the "w"
editor.dblClick({ at: "link" }); // double-clicks it, selecting the word
```

This dispatches the same events as a real click, so ProseMirror moves the
selection and runs `handleClick`, `handleClickOn` and their double and
triple-click variants.

`at` clicks on whatever *starts* at the position:

| At the position | What is clicked |
| --------------- | --------------- |
| A character | The character, placing the cursor before it |
| An atom, such as an image or a horizontal rule | The node, selecting it if it is selectable |
| A textblock, such as a paragraph | The empty space after its text, placing the cursor at its end |

Anything else throws: the end of a node, where nothing starts, and nodes
containing other blocks, such as a blockquote.

::: tip
The position before a paragraph and the one before its first character are
different: in `doc(p("abc"))`, `{ at: 0 }` clicks after the text and `{ at: 1 }`
clicks the "a".
:::

If a handler changes the document, the remaining events of the click hit whatever
is at the position then, like a mouse that stays in place.

The return value is whether the last event was prevented, as for an element. In
an editable editor, it doesn't tell you whether `handleClick` handled the click, as
ProseMirror runs it on `mouseup`.

## Focus

An editor isn't focused when it's rendered. `type()`, `paste()`, `copy()`, `cut()`,
`dragTo()` and `drop()` focus it first, as a user would, and so does clicking at a
document position. If your UI depends on the focus without any of these, such as a
popover that shows for a selection in a focused editor, call `focus()`. `hasFocus` tells
you whether the editor has the focus, for example after closing the popover:

```ts
editor.focus();
editor.setSelection("link");

const input = document.querySelector<HTMLInputElement>(".link-popover input");
input?.focus();
expect(editor.hasFocus).toBe(false);

input?.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
expect(editor.hasFocus).toBe(true);
```

`hasFocus` is only `true` when the editor itself has the focus. While an input in a
node view has it, `hasFocus` is `false`; compare `document.activeElement` with the
input instead.

In a browser, keyboard input and clipboard events would go to that input, so `type()`,
`paste()`, `copy()` and `cut()` throw while an element inside the editor has the focus.
To act on the document, call `blur()` on the element first. `dragTo()` and `drop()`
don't throw, as they are mouse actions; they move the focus to the editor.

If a key handler moves the focus out of the editor, for example to a link dialog's
input, the rest of that key's events go to the newly focused element, as in a browser.
`type()` throws if there is more input after that, as it would no longer reach the
document. End the `type()` call at the key that moves the focus.

The same goes for a handler that destroys the editor, for example by closing the dialog
it is in: that key finishes without an error, but `type()` throws if there is another key
after it. The other methods throw if the editor is destroyed before they have done what
they were called for, except for clicks, which just end.

To take the focus away from the editor, focus another element, or call `blur()` on
`document.activeElement`.

## A worked node-view test

Here's the whole loop against a todo-item node view whose checkbox toggles a
`checked` attribute. The node view puts the click listener on its own
`<input>` — exactly the pattern that works with `click`:

```ts
import { renderProseMirror } from "vitest-prosemirror";
import { expect, test } from "vitest";

// A `todo` node with a `checked` attribute, rendered by TodoView below.
// (schema and TodoView omitted for brevity — TodoView's <input> carries a
// click listener that dispatches a setNodeAttribute transaction.)

test("clicking the second checkbox toggles only the second item", () => {
  const editor = renderProseMirror(makeDoc(), {
    editorProps: { nodeViews: { todo } },
  });

  const boxes = editor.elements('input[type="checkbox"]');
  editor.click(boxes[1]);

  expect(editor.doc.child(0).attrs.checked).toBe(false);
  expect(editor.doc.child(1).attrs.checked).toBe(true);
});
```

Because the click goes through the real DOM, the node view's listener runs, its
transaction dispatches, and the assertion reads the resulting document — the same
sequence that happens when a user clicks in the browser.

You can assert on `handleDOMEvents` the same way: configure a `click` handler in
the tester options, click an element, and check the handler ran. As in the browser,
ProseMirror (since `prosemirror-view` 1.45.0) skips `handleDOMEvents.click` when a
node view's own listener has already called `preventDefault()`.

::: tip Node views from a plugin
The `nodeViews` option is the direct way in, but node views are also just an
`EditorProps` entry — so a plugin that supplies them through its own `props`
works too, and is how many real editors register them:

```ts
renderProseMirror(doc, {
  editorProps: {
    plugins: [new Plugin({ props: { nodeViews: { todo } } })],
  },
});
```

Either way ProseMirror builds the views itself, giving them the real `update()` /
`destroy()` lifecycle and a real `getPos`. Configuring them exactly as your app
does keeps the test honest.
:::

## Next steps

- [Simulating input](/guide/simulating-input) — typing, commands and the
  clipboard.
- [API reference](/guide/api) — every getter and method, including the matchers
  you'll assert with.
