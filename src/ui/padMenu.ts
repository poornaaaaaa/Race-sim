import type { PadButton } from "../input/gamepad";

/**
 * Lets a gamepad use the dialog that is open. Up and down go to another row, left
 * and right change what is chosen, A presses a button, and B or Start is the same as Esc.
 * Returns false without an open dialog.
 */
export function pressInMenu(button: PadButton): boolean {
  // The newest one lies on top.
  const dialog = [...document.querySelectorAll("dialog")]
    .filter(({ open }) => open)
    .at(-1);
  if (!dialog) return false;

  if (button === "b" || button === "start") {
    // What the browser does for Esc: ask first, and then close.
    const mayClose = dialog.dispatchEvent(new Event("cancel", { cancelable: true }));
    if (mayClose) dialog.close();
    return true;
  }
  const focused = document.activeElement;
  if (button === "a") {
    if (focused instanceof HTMLButtonElement) focused.click();
    else move(dialog, focused, 1);
    return true;
  }
  if (button === "up") move(dialog, focused, -1);
  if (button === "down") move(dialog, focused, 1);
  if (button === "left" || button === "right") {
    const step = button === "right" ? 1 : -1;
    if (focused instanceof HTMLInputElement) choose(focused, step);
    else move(dialog, focused, step);
  }
  return true;
}

/** Goes to the next stop. A row of options is one stop: the chosen one. */
function move(dialog: HTMLElement, focused: Element | null, step: number): void {
  const stops = [
    ...dialog.querySelectorAll<HTMLElement>("input:checked, button:not([hidden])"),
  ];
  const now = stops.findIndex((stop) => stop === focused);
  const next = now === -1 ? 0 : now + step;
  focusOn(stops[Math.min(Math.max(next, 0), stops.length - 1)]);
}

function choose(option: HTMLInputElement, step: number): void {
  const group = option.closest("fieldset");
  if (!group) return;
  const options = [...group.querySelectorAll("input")];
  const next = options[options.indexOf(option) + step];
  next?.click(); // also tells the menu about it, unlike setting "checked"
  focusOn(next);
}

function focusOn(element: HTMLElement | undefined): void {
  // Without this option, the browser may hide where the focus is.
  const options: FocusOptions & { focusVisible: boolean } = { focusVisible: true };
  element?.focus(options);
}
