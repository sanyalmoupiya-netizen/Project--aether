# Project Aether — Photorealistic Kolkata

This branch adds a CesiumJS viewer for Google's Photorealistic 3D Tiles. It is a real-world textured 3D map experience, not a hand-modelled game city. Coverage and detail vary by location; Kolkata must be checked in the live viewer.

## 1. Configure the Google Maps Platform key

1. Open [Google Cloud Console](https://console.cloud.google.com/google/maps-apis/overview).
2. Create or select a project.
3. Enable **Map Tiles API** and configure billing.
4. Create an API key.
5. Restrict the key to **Map Tiles API**. Add website referrer restrictions for local testing:
   - `http://localhost:8000/*`
   - `http://127.0.0.1:8000/*`
6. In the project folder, copy `config.local.example.js` to `config.local.js`.
7. Open `config.local.js` and replace the placeholder with your key.

**Never commit `config.local.js` or share the key in chat.** The file is ignored by Git. A browser key is visible to browser users, so API and referrer restrictions are essential.

## 2. Run on Windows

Open PowerShell in the repository folder:

```powershell
Copy-Item config.local.example.js config.local.js
# Edit config.local.js and add your key, then:
py -m http.server 8000
```

Open **http://localhost:8000** in Chrome or Edge. Keep the PowerShell window open while exploring. Stop the server with Ctrl+C.

If you already copied the config file, do not copy it again; just edit it.

## 3. Controls

- Left mouse drag: rotate / look around
- Mouse wheel: zoom
- W / A / S / D: move camera
- Q / E: move down / up
- Shift: move faster
- Location buttons: jump to Victoria Memorial, Howrah Bridge, Park Street or Dakshineswar

## Performance

The viewer uses Cesium's request-render mode, disables expensive post-processing, caps resolution scale, and sets a modest tile-memory budget. An Intel UHD 620 laptop may still struggle with dense photogrammetry. Close other GPU-heavy tabs and start zoomed out.

## Important data notes

- The Google 3D tiles are streamed from Google's service; this project does not download or store the tiles.
- The renderer displays tile credits. Keep Google and source-data attributions visible.
- Do not scrape, prefetch, cache, bulk-download, or extract the 3D tiles. Follow the [Map Tiles API policies](https://developers.google.com/maps/documentation/tile/policies).
- Photogrammetry provides textured exterior geometry. It does not provide walkable building interiors or live pedestrians/traffic.
- The original Three.js + OpenStreetMap implementation remains in `src/main.js` and `src/kolkata-map.js` for reference; this branch uses `src/photorealistic.js` as its entry point.

## Technology

- CesiumJS 1.127
- Google Maps Platform Map Tiles API / Photorealistic 3D Tiles
- Vite remains available for development, while Python's static server is the simplest Windows run path.
