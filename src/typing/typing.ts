import type { EditorView } from "prosemirror-view";

import { copy, cut } from "../clipboard/copy";
import {
  backward,
  deleteText,
  forward,
  moveCaret,
  typeCharacter,
} from "./domEditing";
import { tokenizeKeyboardInput } from "./keyboardInput";
import { type KeyboardModifiers, parseKeyChord } from "./keyChord";
import { keyIdentity } from "./keyIdentity";

type KeyAction =
  | { character: string; type: "type" }
  | { direction: -1 | 1; extend: boolean; type: "moveCaret" }
  | { direction: -1 | 1; type: "delete" }
  | { type: "copy" }
  | { type: "cut" }
  | { type: "ignore" };

const ignoredKeys = new Set([
  "Alt",
  "CapsLock",
  "Control",
  "Meta",
  "Shift",
  "Tab",
]);

const hasModifiers = (modifiers?: KeyboardModifiers): boolean =>
  modifiers !== undefined && Object.values(modifiers).includes(true);

// A browser produces no character when Ctrl, Meta or Alt is held.
const suppressesCharacter = (modifiers?: KeyboardModifiers): boolean =>
  modifiers?.altKey === true ||
  modifiers?.ctrlKey === true ||
  modifiers?.metaKey === true;

const isOnlyCtrl = (modifiers?: KeyboardModifiers): boolean =>
  modifiers?.ctrlKey === true &&
  modifiers.altKey !== true &&
  modifiers.metaKey !== true;

const isLetter = (key: string): boolean => /^[a-z]$/iu.test(key);

export function type(view: EditorView, text: string): void {
  for (const token of tokenizeKeyboardInput(text)) {
    const { key, modifiers } = parseKeyChord(token);
    const character =
      isLetter(key) && modifiers.shiftKey === true ? key.toUpperCase() : key;
    const shiftKey = isLetter(character)
      ? character === character.toUpperCase()
      : (modifiers.shiftKey ?? false);
    const identity = keyIdentity(character);
    // Only keypress carries a charCode, and browsers only fire it for keys producing a character.
    const eventInit = {
      bubbles: true,
      cancelable: true,
      charCode: 0,
      code: identity.code,
      composed: true,
      key: identity.key,
      keyCode: identity.keyCode,
      location: identity.location,
      ...modifiers,
      shiftKey,
    };

    const keydownEvent = keyboardEvent("keydown", eventInit);
    view.dispatchEvent(keydownEvent);

    // A cancelled keydown suppresses the keypress and the typing, but not the keyup.
    if (!keydownEvent.defaultPrevented) {
      const action = keyAction(view, character, modifiers);
      if (action.type === "delete") {
        deleteText(view, action.direction);
      } else if (action.type === "copy") {
        copy(view);
      } else if (action.type === "cut") {
        cut(view);
      } else if (action.type === "moveCaret") {
        moveCaret(view, action.direction, action.extend);
      } else if (action.type === "type") {
        const keypressEvent = keyboardEvent("keypress", {
          ...eventInit,
          // Keypress reports the code point of the character, not the key's virtual code.
          // eslint-disable-next-line @typescript-eslint/no-deprecated -- supporting deprecated charCode for legacy code that reads it.
          charCode: identity.charCode,
          // eslint-disable-next-line @typescript-eslint/no-deprecated -- supporting deprecated keyCode for legacy code that reads it.
          keyCode: identity.charCode,
        });
        view.dispatchEvent(keypressEvent);
        // ProseMirror inserts the text itself and cancels the keypress for a selection that
        // isn't a TextSelection within one parent.
        if (!keypressEvent.defaultPrevented) {
          typeCharacter(view, action.character);
        }
      }
    }

    view.dispatchEvent(keyboardEvent("keyup", eventInit));
  }
}

// What a browser would do with a keydown no handler cancelled. Keys whose native effect
// cannot be reproduced in jsdom throw rather than fall back to typing their own name.
function keyAction(
  view: EditorView,
  key: string,
  modifiers?: KeyboardModifiers,
): KeyAction {
  if (ignoredKeys.has(key)) {
    return { type: "ignore" };
  }
  // Browsers cut on Shift-Delete everywhere but on a Mac, which is never simulated
  // (see parseKeyChord).
  if (
    key === "Delete" &&
    modifiers?.shiftKey === true &&
    !suppressesCharacter(modifiers)
  ) {
    return { type: "cut" };
  }
  // With Ctrl, Alt or Meta, a browser deletes up to a word or line boundary, which depends on
  // the browser and OS. No boundary is involved when there is a selection to delete, or when
  // the editor is read-only.
  if (
    (key === "Backspace" || key === "Delete") &&
    (!suppressesCharacter(modifiers) ||
      !view.state.selection.empty ||
      !view.editable)
  ) {
    return {
      direction: key === "Backspace" ? backward : forward,
      type: "delete",
    };
  }
  // Vertical motion picks its target from the caret's x-coordinate, which the zero-sized
  // Range rects make unknowable, and Ctrl/Alt word motion is not simulable yet, so those
  // fall through to the throw. Shift extends the selection; unmodified moves the caret.
  if (key === "ArrowLeft" || key === "ArrowRight") {
    const direction = key === "ArrowLeft" ? backward : forward;
    if (!hasModifiers(modifiers)) {
      return { direction, extend: false, type: "moveCaret" };
    }
    if (modifiers?.shiftKey === true && !suppressesCharacter(modifiers)) {
      return { direction, extend: true, type: "moveCaret" };
    }
  }
  if (isOnlyCtrl(modifiers)) {
    // With Shift, the letter is uppercase, and browsers neither copy nor cut.
    if (key === "c") {
      return { type: "copy" };
    }
    if (key === "x") {
      return { type: "cut" };
    }
    // With Shift, browsers paste as plain text.
    if (key === "v" || key === "V") {
      throw new Error(
        "Cannot simulate pasting with a key, as there is no clipboard to paste from. Use paste() instead.",
      );
    }
  }
  // Multi-character tokens are key names; anything else is the character it produces.
  if (key.length === 1) {
    if (suppressesCharacter(modifiers)) {
      return { type: "ignore" };
    }
    return { character: key, type: "type" };
  }
  throw new Error(`Cannot simulate the "${key}" key`);
}

function keyboardEvent(
  eventType: string,
  init: KeyboardEventInit,
): KeyboardEvent {
  const event = new KeyboardEvent(eventType, { ...init });
  // Happy-dom's KeyboardEvent ignores the legacy `charCode` init, so re-apply it
  if (!Object.hasOwn(event, "charCode")) {
    Object.defineProperty(event, "charCode", {
      configurable: true,
      // eslint-disable-next-line @typescript-eslint/no-deprecated -- supporting deprecated charCode for legacy code that reads it.
      value: init.charCode,
    });
  }
  return event;
}
