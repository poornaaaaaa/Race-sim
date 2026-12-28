import "./notice.css";

export interface Notice {
  /** undefined hides it. */
  show: (text: string | undefined) => void;
}

/** Adds one line of text above the road, for what the driver has to know now. */
export function createNotice(container: HTMLElement): Notice {
  const line = document.createElement("p");
  line.className = "notice";
  line.setAttribute("role", "status");
  line.hidden = true;
  container.appendChild(line);
  let shown: string | undefined;

  return {
    show(text) {
      if (text === shown) return; // changing text is slow
      shown = text;
      line.hidden = text === undefined;
      line.textContent = text ?? "";
    },
  };
}
