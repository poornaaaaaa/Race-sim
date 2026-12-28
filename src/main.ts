import { createView } from "./render/scene";

const view = createView(document.body);

// One picture is enough while nothing moves. Step 2 replaces this with a loop.
view.render();
