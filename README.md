# Racing Sim

An open-wheel racing simulation that runs in the browser. It is a learning
project: the physics, game loop and tools are written by hand, without a physics
engine or game framework.

![A box driving around a grid, with a debug panel showing its speed](docs/phase-0.gif)

It is at an early stage. Right now the car is a box with four wheels on a flat grid.

## How to run it

You need [Node.js](https://nodejs.org/) 22.12 or newer.

```
npm install
npm run dev
```

Then open the address it prints, usually http://localhost:5173.

| Command | What it does |
|---|---|
| `npm run dev` | Runs the app while you work on it |
| `npm test` | Runs the automated tests |
| `npm run build` | Checks the types and builds the final app |

## Controls

| Key | Action |
|---|---|
| W or Up | Accelerate |
| S or Down | Brake |
| A, D or Left, Right | Steer |
| R | Back to the start |
| C | Switch between the chase and top-down cameras |
| Backtick (`` ` ``) | Show or hide the debug panel |
| F | Cap drawing at 30 fps, to test the game loop (only with `npm run dev`) |

## How it works

- **Fixed timestep:** physics always runs 120 times a second, so the car drives
  the same at any frame rate.
- **Separate simulation:** `src/sim/` works on plain numbers and knows nothing
  about graphics or the keyboard. `src/render/` draws the result with Three.js.
- **Repeatable:** the same inputs always give exactly the same drive.

The plan for each stage is in the `PHASE-*.md` files.
