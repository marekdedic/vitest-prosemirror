# Simulating input

Once a [tester is set up](/guide/writing-a-test), you drive it the way a user
would: by typing, running the commands your keymap runs, using the clipboard, and
dragging and dropping. This page covers all four.

## Typing

`type` types into the editor at the current selection. Plain text is typed
character by character:

```ts
editor.type("Hello world");
```

Each character dispatches a real `keydown` → `keypress` → `keyup` sequence and
makes the DOM edit a browser would, which ProseMirror reads back through its own
input path — so input rules, `handleTextInput` and the rest fire exactly as in
the browser.

### Special keys

Keys that aren't a literal character go in a group, named by the key. A group can
be delimited with braces `{…}` or square brackets `[…]` — the parser treats the
two the same, so use whichever reads best:

```ts
editor.type("Hello{Enter}world");
editor.type("typo{Backspace}");
editor.type("{ArrowLeft}{ArrowLeft}");
```

The one special form is a `Key<Letter>` group, which resolves to that letter —
`{KeyA}` and `[KeyA]` both produce `a`, after the DOM `code` for that physical
key. It's conventionally written with brackets, but, like every group, either
delimiter works:

```ts
editor.type("[KeyH][KeyI]"); // types "hi"
```

Groups and text can be mixed freely in one call, and a group can follow plain
text with no separator:

```ts
editor.type("first line{Enter}second line");
```

A line break in the text (`\n`, `\r\n` or `\r`) presses `Enter`, and a tab character
presses `Tab`, just like `{Enter}` and `{Tab}`. No key types any other control
character, so those throw.

To type a literal delimiter, double the opener — a pair of `{` yields one `{`, and
a pair of `[` yields one `[`:

```ts
editor.type("{{"); // types a single {
editor.type("[["); // types a single [
```

### Modifiers and chords

Combine a key with modifiers using `-`, just like a `prosemirror-keymap` binding:

```ts
editor.type("{Mod-b}bold{Mod-b} not bold");
editor.type("{Shift-ArrowRight}"); // extend the selection one grapheme
```

The modifier names match prosemirror-keymap: `Shift`, `Ctrl` (or `Control`),
`Alt`, `Meta` (or `Cmd`), and `Mod`. Because the headless DOM reports no
platform, **`Mod` resolves to `Ctrl`** (it would be `Meta` on macOS). A trailing `-` is the literal
minus key, so `{Mod--}` is Ctrl-minus.

A modifier on its own is a no-op — `{Shift}` presses and releases Shift without
typing anything — which is occasionally useful for exercising a plugin that keys
off `shiftKey`.

::: warning No hold or repeat syntax
The testing-library extensions for holding a key down (`{/Shift}`) or repeating
one (`{a>5}`) are not supported and throw. Press each key with its own token
instead.
:::

### What a key actually does

This is the part worth understanding, because it explains why `{Enter}` splits a
paragraph in one test and does nothing in another.

Every key's `keydown` fires **through your plugins and keymaps first**. If a
handler takes it — a keymap binding, an input rule, ProseMirror's own key
handling — that handler's transaction is what changes the document, and the
tester does nothing further.

Only when **no** handler claims the keydown does the tester fall back to what a
browser would natively do:

| Key(s)                              | Native effect                                      |
| ----------------------------------- | -------------------------------------------------- |
| a printable character               | insert that character                              |
| `Backspace` / `Delete`              | delete before / after the caret                    |
| `Shift-Delete` / `Mod-x`            | [cut](#cutting) the selection                      |
| `Mod-c`                             | [copy](#copying) the selection                     |
| `ArrowLeft` / `ArrowRight`          | move the caret one grapheme                        |
| `Shift-ArrowLeft` / `Shift-ArrowRight` | extend the selection one grapheme               |
| `Shift`, `Ctrl`, `Alt`, `Meta`, `CapsLock`, `Tab` | ignored (no-op)                     |

Horizontal motion steps by a whole **grapheme cluster**, not a UTF-16 code unit —
so one press moves past an entire emoji, a base character plus its combining
marks, or a ZWJ sequence, just as a real caret does.

`Delete` removes a whole grapheme cluster too. `Backspace` follows Chromium: it
removes a whole emoji, or a character together with its variation selector, but
otherwise only the last code point, such as a combining mark.

So `{Enter}` only splits a paragraph if a keymap binds `Enter` (for example
`baseKeymap`). With no such binding, ProseMirror itself stops the browser from
acting on the key in an editable editor, so nothing happens. The same goes for
`Escape`. In a read-only editor, `{Enter}` does nothing either.

Cutting and copying with a key runs the same events as `cut()` and `copy()`, but
`type` doesn't return the clipboard's contents, so call those methods if you need
them. With an empty selection, `Shift-Delete` deletes nothing, as in a browser. On
macOS, `Shift-Delete` only deletes, but the tester never simulates that.

`Mod-v` and `Mod-Shift-v` throw if no handler claims them, because there is no
clipboard to paste from. Use [`paste`](#pasting) instead.

Any other named key throws if neither your plugins nor ProseMirror handle it, e.g.
`Cannot simulate the "ArrowUp" key`, rather than silently type its name into your
document. This includes keys a headless DOM genuinely can't reproduce, because they
depend on layout it doesn't have:

- **Vertical motion** (`ArrowUp` / `ArrowDown`) picks its target from the caret's
  on-screen x-coordinate.
- **Word and line motion** (`Ctrl`/`Alt`/`Meta` with an arrow) has
  browser- and OS-specific boundaries.
- **`Home` / `End` / `PageUp` / `PageDown`** likewise need real geometry.

When you hit one of these, drive the behaviour a different way — bind it to a
command and test that (see below), or set the selection directly with
[`setSelection`](/guide/writing-a-test#describing-selections).

### Checking whether a key is handled

Where a key has a visible effect, type it and check the document or the selection.
That can't tell a key your plugins leave to the browser from one they handle by
doing nothing, such as `Tab` in the last field of a form. To check that, call the
`handleKeyDown` props directly, through [`command`](#running-commands):

```ts
import type { ProseMirrorEditor } from "vitest-prosemirror";

const handlesKey = (
  editor: ProseMirrorEditor,
  init: KeyboardEventInit,
): boolean =>
  editor.command(
    (_state, _dispatch, view) =>
      view?.someProp("handleKeyDown", (handler) =>
        handler(view, new KeyboardEvent("keydown", init)),
      ) === true,
  );

expect(handlesKey(editor, { key: "Tab", shiftKey: true })).toBe(false);
```

This asks every plugin's handler in order, keymaps included, until one handles the
key. The handler really runs, so the document may change. `handleDOMEvents` and
ProseMirror's own checks, such as ignoring keys in a read-only editor, are skipped.

For a character with modifiers, pass its `keyCode` too, as `prosemirror-keymap` needs
it to match some bindings. Without it, a `Mod-Shift-z` binding looks unhandled:

```ts
handlesKey(editor, { key: "Z", keyCode: 90, ctrlKey: true, shiftKey: true });
```

::: warning Don't check `defaultPrevented` instead
In an editable editor, ProseMirror prevents the default of some keys itself:
always for `Enter`, `Escape` and `Mod-b`, `Mod-i`, `Mod-y` and `Mod-z`, and in some
positions for `Backspace`, `Delete` and the arrow keys. A test dispatching a
`keydown` and checking `event.defaultPrevented` can therefore pass without your
handler.
:::

## Input rules

Because `type` synthesises the DOM edit and lets ProseMirror read it back
through its own input path, [input rules](https://prosemirror.net/docs/ref/#inputrules)
fire as you type: typing a rule's trigger runs the rule, exactly as it would in
the browser.

Configure them the way your app does — as an `inputRules` plugin — then type the
trigger:

```ts
import { InputRule, inputRules } from "prosemirror-inputrules";
import { schema } from "prosemirror-schema-basic";
import { builders } from "prosemirror-test-builder";
import { renderProseMirror } from "vitest-prosemirror";
import { expect, test } from "vitest";

const { doc, paragraph: p } = builders(schema);

test("typing !! runs the input rule", () => {
  const editor = renderProseMirror(doc(p("Hello World<cursor>")), {
    editorProps: {
      plugins: [
        inputRules({
        rules: [
          new InputRule(/!!/u, (state, _match, start, end) =>
            state.tr.replaceWith(start, end, schema.text("‼")),
          ),
        ],
      }),
    ],
    },
  });

  editor.setSelection("cursor");
  editor.type("!!");

  expect(editor.doc).toEqualProseMirrorNode(doc(p("Hello World‼")));
});
```

Typing only part of the trigger (`!`) leaves the document untouched, and a
character typed after the match (`!!x`) still fires the rule then inserts the
character — the same partial-match behaviour a user sees.

::: tip Pass input rules as a plugin, not an option
There is deliberately no shortcut option for input rules — you pass them as a
plugin, as above. Where the `inputRules` plugin sits in the array decides its
`handleTextInput` precedence, and `undoInputRule` needs a matching keymap
binding, so an option that appended the plugin for you would make an invisible
ordering decision. Passing the plugin yourself keeps the test faithful to how
your editor is really configured.
:::

## Running commands

Sometimes you want to test a ProseMirror
[`Command`](https://prosemirror.net/docs/ref/#state.Command) directly, without
routing it through a keybinding. `command` runs one against the current state and
returns whether it applied:

```ts
import { toggleMark } from "prosemirror-commands";

editor.setSelection({ anchor: "a", head: "b" });
const applied = editor.command(toggleMark(schema.marks.strong));

expect(applied).toBe(true);
```

This is the most direct way to unit-test a command. To test the *binding* — that
pressing a key runs the command — pass the keymap as a plugin and type the chord
instead:

```ts
import { keymap } from "prosemirror-keymap";

const editor = renderProseMirror(doc(p("<a>some text<b>")), {
  editorProps: {
    plugins: [keymap({ "Mod-b": toggleMark(schema.marks.strong) })],
  },
});

editor.setSelection({ anchor: "a", head: "b" });
editor.type("{Mod-b}");

expect(editor.doc).toEqualProseMirrorNode(doc(p(strong("some text"))));
```

## Clipboard

`paste`, `copy` and `cut` go through the editor's real clipboard path, so app
`handlePaste` and `handleDOMEvents` handlers, `transformPasted*` hooks and the
clipboard parsers and serializers all run.

### Pasting

`paste` dispatches a real `paste` event. Its argument can be a plain string
(pasted as `text/plain`), a ProseMirror `Node` (serialized to clipboard HTML and
text), or an object describing the clipboard contents:

```ts
editor.paste("just text");
editor.paste(p("a ", strong("rich"), " paragraph"));
editor.paste({ html: "<p>from <em>HTML</em></p>" });
```

Two fields of the object form are worth knowing:

- **`plainText: true`** forces the plain-text paste path, as if the user held
  Shift while pasting — useful for testing that your editor strips formatting.
- **`files`** carries pasted images as real `File`s, which reach a `handlePaste`
  handler reading `event.clipboardData.files`:

```ts
editor.paste({ files: [new File([bytes], "cat.png", { type: "image/png" })] });
```

If a node view's `stopEvent` stops the event, a browser would insert the content
itself. That isn't simulated, so nothing is pasted then.

### Copying

`copy` dispatches a real `copy` event and returns what was written to the
clipboard as `{ html, text }`:

```ts
editor.setSelection("all");
const clipboard = editor.copy();
```

Because a `copy` result is a valid `paste` argument, the two round-trip — handy
for asserting that copying and pasting a slice reproduces it:

```ts
const clipboard = source.copy();
target.paste(clipboard);
```

Both are empty strings when nothing was written, such as when the selection is
empty. As in a browser, what your own `copy` handler writes only counts if it
calls `event.preventDefault()`. If it returns `true` without that, or a node
view's `stopEvent` stops the event, a browser would copy the rendered selection
itself. That isn't simulated, so the result is empty then too.

### Cutting

`cut` dispatches a real `cut` event, which also deletes the selection. It returns
the same as [`copy`](#copying), so cut content can be pasted back:

```ts
const clipboard = editor.cut();
editor.paste(clipboard);
```

ProseMirror marks the transaction with the `uiEvent: "cut"` metadata, so plugins
can tell a cut from a deletion. In a non-editable editor, nothing is cut and the
result is empty.

## Drag and drop

There are two methods, depending on where the drag starts: `dragTo` drags
something within the editor, and `drop` drops content from outside it. Both go
through ProseMirror's own drop handling, so `handleDrop` and `transformPasted`
run.

A headless DOM can't tell which position the pointer is over, so you say where the
drop lands — as a position or a `prosemirror-test-builder` tag.

### Dragging within the editor

`dragTo` moves the selection to a position:

```ts
const editor = renderProseMirror(doc(p("<a>one<b> two<end>")));

editor.setSelection({ anchor: "a", head: "b" });
editor.dragTo("end");

expect(editor.doc).toEqualProseMirrorNode(doc(p(" twoone")));
```

Pass `copy: true` to copy it instead, as if the user held the copy modifier. To
drag a node that isn't selected, pass its element or a selector as `dragged`:

```ts
editor.dragTo("end", { copy: true });
editor.dragTo("end", { dragged: "img" });
```

`dragged` always drags that element, even when it is inside the selection, where a
browser would drag the whole selection.

### Dropping from outside

`drop` takes the same content as [`paste`](#pasting), except for `plainText`, and
the position to drop it at:

```ts
editor.drop("just text", "end");
editor.drop({ html: "<em>dropped</em>" }, "end");
editor.drop({ files: [new File([bytes], "cat.png", { type: "image/png" })] }, "end");
```

::: info No drop cursor
What the user sees while dragging, such as the drop cursor, depends on layout and
is not simulated: no `dragenter` or `dragover` events are dispatched.
:::

## Next steps

- [Writing a test](/guide/writing-a-test) — building documents, the tester
  lifecycle and describing selections.
- [API reference](/guide/api) — every method, option and matcher in one place.
