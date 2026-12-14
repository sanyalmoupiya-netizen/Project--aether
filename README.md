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

## Run locally

Requires Node.js 20.19+ or 22.12+.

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
    ├── index.html       Page shell and HUD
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
