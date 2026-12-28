/** Adds a panel that starts hidden. The key with this code shows and hides it. */
export function createPanel(
  container: HTMLElement,
  className: string,
  key: string,
): HTMLElement {
  const panel = document.createElement("div");
  panel.className = `debug-panel ${className}`;
  panel.hidden = true;
  container.appendChild(panel);

  window.addEventListener("keydown", (event) => {
    const isShortcut = event.metaKey || event.ctrlKey || event.altKey;
    if (event.code === key && !event.repeat && !isShortcut) {
      panel.hidden = !panel.hidden;
    }
  });
  return panel;
}
