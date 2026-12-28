import { addBox } from "./render/box";
import { createView } from "./render/scene";

const view = createView(document.body);
addBox(view.scene);

// One picture is enough while nothing moves. Step 2 replaces this with a loop.
view.render();
