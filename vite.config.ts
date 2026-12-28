import { defineConfig } from "vite";

export default defineConfig({
  build: {
    // Two pages: the game and the track editor.
    rolldownOptions: { input: ["index.html", "editor.html"] },
  },
});
