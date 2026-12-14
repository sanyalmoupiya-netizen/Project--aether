# Project Aether

A small procedural 3D world built from code. This is an original learning project, not a recreation of GTA or another game.

## Field Test 001

- Three.js scene rendered with WebGL
- Deterministic procedural town: the same layout appears on each reload
- Street grid, simple buildings and trees
- First-person mouse look
- WASD movement, sprinting and jumping
- Basic collision against buildings
- Moving directional light and atmospheric fog

## Run locally (recommended on Windows with application-control restrictions)

This browser-native route avoids the Vite/Rollup native executable. It uses an import map to load Three.js from jsDelivr, so an internet connection is required.

1. Install Python 3 if it is not already installed.
2. Open PowerShell in the project folder.
3. Run:

       py -m http.server 8000

4. Open http://localhost:8000 in Chrome or Edge.

If the `py` command is unavailable, try `python -m http.server 8000`.

Stop the server with Ctrl+C in PowerShell.

## Run with Vite

Requires a compatible Node.js version and working permission to run its native dependencies.

    npm install
    npm run dev

Open the local URL printed by Vite, usually http://localhost:5173.

For a production build:

    npm run build
    npm run preview

## Controls

| Key | Action |
| --- | --- |
| W A S D | Move |
| Mouse | Look around |
| Space | Jump |
| Shift | Sprint |
| Esc | Release the mouse |

Click **Enter the World** to begin. Click the page again after releasing the mouse to resume.

## Structure

    Project--aether/
    ├── index.html       Page shell, import map and HUD
    ├── src/
    │   ├── main.js      Scene, world generation, movement and render loop
    │   └── style.css    Start screen and in-game interface
    ├── package.json     Dependencies and run scripts
    └── README.md        Project notes

## Roadmap

1. Field Test 001: procedural town and first-person exploration.
2. World systems: varied terrain, roads, sidewalks, interiors and improved collision.
3. Interaction: doors, objects, sound and simple missions.
4. Simulation: vehicles, traffic, pedestrians and weather.
5. Performance: world chunks, level of detail, instancing and save/load.

## Learning goals

We will study scene graphs, coordinate systems, vectors, camera transforms, procedural generation, collision detection, lighting, materials and rendering performance as the project grows.

The world is intentionally modest for an integrated-GPU laptop. If performance is low, reduce building count, shadow-map size or renderer pixel ratio in src/main.js.

## License

MIT
