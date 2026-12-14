# Project Aether

**A browser-based 3D exploration project focused on making Kolkata feel explorable from anywhere.**

Aether currently has two implementations:

- **Original map prototype:** Three.js + OpenStreetMap data, with simple extruded building footprints, roads, movement and collision logic.
- **Photorealistic experiment:** CesiumJS + Google Maps Platform Photorealistic 3D Tiles, intended to display textured real-world city geometry.

The photorealistic experiment lives on the `photorealistic-cesium` branch. It is deliberately kept separate from `main` so the working prototype is preserved.

> **Current status:** The viewer and setup flow have been added, but the live Google 3D Tiles connection and Kolkata imagery coverage still need to be verified with a valid, restricted API key. This is a prototype, not a finished or production-ready city simulator.

---

## What this project is trying to become

The long-term goal is an immersive, navigable digital representation of Kolkata:

- Real-world buildings, roads, landmarks and urban layout.
- A camera that can move through and around the city.
- Later additions such as street-level views, live weather, traffic context and simulated pedestrians.
- A foundation for experimenting with 3D geospatial rendering and interactive world-building.

Photogrammetry can provide textured exterior geometry, but it does not automatically provide building interiors, live traffic, moving people or a fully walkable ground-level world. Those require separate data sources, services or simulation systems.

## Current features

### Photorealistic Cesium viewer

On the `photorealistic-cesium` branch:

- CesiumJS scene and camera.
- Google Photorealistic 3D Tiles connection.
- Initial camera position near Victoria Memorial.
- Location shortcuts for Victoria Memorial, Howrah Bridge, Park Street and Dakshineswar.
- Mouse camera controls and keyboard movement.
- Camera coordinate and altitude readout.
- Basic performance-conscious settings for lower-powered hardware.
- Local API-key configuration excluded from Git.

**Coverage warning:** Google imagery coverage and detail vary by location and zoom. The appearance and level of detail in Kolkata must be checked in the running application; do not assume every landmark or street is available in photorealistic 3D.

### Original Three.js prototype

The original implementation is retained in the repository, including:

- OpenStreetMap-derived building and road data.
- Extruded building footprints.
- First-person movement and flight controls.
- Basic building collision.
- Weather information from Open-Meteo.

The original map is geographically based, but its buildings are simplified geometry rather than photorealistic reconstructions.

---

## Run the photorealistic experiment

These instructions are for Windows and PowerShell.

### 1. Get the branch

If you already cloned the repository:

```powershell
git fetch origin
git switch photorealistic-cesium
git pull
```

If this is your first time cloning it:

```powershell
git clone https://github.com/sanyalmoupiya-netizen/Project--aether.git
cd Project--aether
git switch photorealistic-cesium
```

### 2. Configure Google Maps Platform

The photorealistic viewer requires a Google Maps Platform API key.

1. Open the [Google Cloud Console](https://console.cloud.google.com/google/maps-apis/overview).
2. Create or select a Google Cloud project.
3. Enable **Map Tiles API**.
4. Configure billing for the project.
5. Create an API key.
6. Restrict the key to the **Map Tiles API**.
7. Add website referrer restrictions for local development:
   - `http://localhost:8000/*`
   - `http://127.0.0.1:8000/*`

Google may change its console screens and billing terms, so check the current [Map Tiles API documentation](https://developers.google.com/maps/documentation/tile/3d-tiles) and [pricing](https://developers.google.com/maps/billing-and-pricing/pricing).

### 3. Store the key locally

Copy the example configuration:

```powershell
Copy-Item config.local.example.js config.local.js
notepad config.local.js
```

Replace the placeholder with your restricted key:

```javascript
export const GOOGLE_MAPS_API_KEY = "YOUR_RESTRICTED_API_KEY";
```

Save the file.

**Security:** Never commit `config.local.js`, publish the key, or paste it into an issue or chat. The file is listed in `.gitignore`. A key used in a browser is visible to browser users, so API restrictions and website referrer restrictions are important. If a key is accidentally exposed, rotate it in Google Cloud Console.

### 4. Start the local server

The simplest option is Python's built-in server:

```powershell
py -m http.server 8000
```

Open [http://localhost:8000](http://localhost:8000) in Chrome or Edge. Keep the PowerShell window open while using the application. Press `Ctrl+C` to stop the server.

Alternatively, use the Vite development server:

```powershell
npm install
npm run dev
```

Use the local URL printed by Vite. If you use a different port, add that exact local origin to the Google API key's website restrictions.

---

## Controls

| Input | Action |
| --- | --- |
| Left mouse drag | Rotate / look around |
| Mouse wheel | Zoom |
| W / A / S / D | Move camera |
| Q / E | Move down / up |
| Shift | Move faster |
| Location buttons | Fly to a preset Kolkata location |

The viewer starts near **Victoria Memorial**.

## Project structure

```text
Project--aether/
├── index.html
├── config.local.example.js
├── config.local.js          # local only; ignored by Git
├── src/
│   ├── main.js              # original Three.js prototype
│   ├── kolkata-map.js       # OpenStreetMap data loading
│   ├── weather.js           # Open-Meteo weather integration
│   ├── photorealistic.js    # Cesium photorealistic viewer
│   └── style.css
├── package.json
└── README.md
```

Some files may be shared between implementations; on the photorealistic branch, `index.html` loads `src/photorealistic.js`.

## Performance notes

Photogrammetric city scenes can be GPU- and memory-intensive. The viewer currently uses a reduced resolution scale, request-render mode, disabled FXAA and a limited tile-memory budget.

On an entry-level integrated GPU such as Intel UHD 620:

- Start zoomed out and move closer gradually.
- Close GPU-heavy browser tabs and applications.
- Avoid running multiple 3D viewers simultaneously.
- Expect frame-rate variation as the scene loads.

These settings are starting points, not a guarantee of smooth performance.

## Data, attribution and usage

- Photorealistic tiles are streamed from Google's service; this project does not download or package the city tiles.
- Keep all required Google and source-data attributions visible in the viewer.
- Follow the [Google Map Tiles API policies](https://developers.google.com/maps/documentation/tile/policies). Do not scrape, bulk-download, prefetch, extract or independently cache tiles outside the permitted use.
- OpenStreetMap data has its own [copyright and attribution requirements](https://www.openstreetmap.org/copyright).
- Weather data is provided by [Open-Meteo](https://open-meteo.com/).

## Known limitations / unfinished work

- The Google API key must be configured locally before the photorealistic viewer can connect.
- Successful loading of Google's 3D tiles in Kolkata has not yet been confirmed.
- Coverage and visual detail at each preset location have not yet been evaluated.
- Keyboard movement is camera movement; it is not yet a terrain-aware walking controller.
- There is no ground-level street panorama mode or walkable building interior.
- There is no live traffic, vehicle simulation, pedestrian simulation or live shop/stall information in the photorealistic branch.
- The original OSM prototype and the Cesium viewer are separate experiments, not yet integrated into one application.

## Suggested next milestone

Once the API key is configured, verify the viewer in this order:

1. Confirm the 3D tiles load at Victoria Memorial.
2. Inspect how much real-world detail is available at several zoom levels.
3. Test the other location presets.
4. Check frame rate and memory use on the target laptop.
5. Decide whether the next investment should be ground-level imagery, improved navigation, or integration of independent road and place data.

Do not merge the experimental branch into `main` until the live connection, attribution and performance have been checked.

## Technology

- JavaScript (ES modules)
- CesiumJS 1.127
- Google Maps Platform Map Tiles API / Photorealistic 3D Tiles
- Three.js 0.182 (original prototype)
- OpenStreetMap / Overpass API (original prototype)
- Open-Meteo (original prototype)
- Vite (optional development server)

---

**Project status: paused at the photorealistic viewer integration stage.** The next step is local API setup and a real coverage/performance test, not adding more features before the imagery is confirmed.
