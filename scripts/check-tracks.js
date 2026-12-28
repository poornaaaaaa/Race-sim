// Vite loads the TypeScript for us, exactly as it does for the game.
import { runnerImport } from "vite";

const { module } = await runnerImport("./src/tools/checkTracks.ts");
const { text, hasProblems } = module.checkTracks();
console.log(text);
// Any other number than 0 tells the terminal, or a CI job, that it failed.
process.exitCode = hasProblems ? 1 : 0;
