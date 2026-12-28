export interface SliderRange {
  label: string;
  min: number;
  max: number;
  step: number;
}

/**
 * Adds a slider with its name and value. onInput runs when the user moves it.
 * Returns a function that shows another value without calling onInput.
 */
export function addSlider(
  container: HTMLElement,
  { label, min, max, step }: SliderRange,
  onInput: (value: number) => void,
): (value: number) => void {
  const row = document.createElement("label");
  const name = document.createElement("span");
  const output = document.createElement("output");
  const slider = document.createElement("input");

  name.textContent = label;
  slider.type = "range";
  slider.min = String(min);
  slider.max = String(max);
  slider.step = String(step);

  slider.addEventListener("input", () => {
    output.textContent = slider.value;
    onInput(Number(slider.value));
  });

  row.append(name, output, slider);
  container.appendChild(row);

  return (value) => {
    slider.value = String(value);
    output.textContent = slider.value;
  };
}

/** Adds a button that copies the data as text for a JSON file. */
export function addCopyButton(
  container: HTMLElement,
  label: string,
  fileName: string,
  data: unknown,
): void {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = label;

  button.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(data, null, 2));
      button.textContent = `Copied. Paste into ${fileName}`;
    } catch (error) {
      // The browser may refuse, for example if the page is not in front.
      console.error("Could not copy the settings:", error);
      button.textContent = "Could not copy";
    }
    setTimeout(() => (button.textContent = label), 2000);
  });

  container.appendChild(button);
}
