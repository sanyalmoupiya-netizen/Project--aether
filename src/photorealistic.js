// Project Aether — photorealistic Kolkata viewer.
// Google API key is loaded only from the ignored local config.local.js file.
const status = document.querySelector("#status");
const welcome = document.querySelector("#welcome");
const welcomeMessage = document.querySelector("#welcome-message");
const setupHelp = document.querySelector("#setup-help");
const retryButton = document.querySelector("#retry-button");
const coordinateReadout = document.querySelector("#coordinates");
const canvasHost = document.querySelector("#cesiumContainer");

let viewer;
let tileset;
let lastFrameTime = 0;
const pressed = new Set();

const START = { longitude: 88.3426, latitude: 22.5448, height: 1300 };

function setStatus(message) {
  status.textContent = message;
}

function showSetup(message) {
  welcome.hidden = false;
  welcomeMessage.textContent = message;
  setupHelp.hidden = false;
  retryButton.hidden = false;
  setStatus("API KEY REQUIRED");
}

async function readApiKey() {
  try {
    const localConfig = await import("../config.local.js");
    return localConfig.GOOGLE_MAPS_API_KEY || "";
  } catch {
    return "";
  }
}

function createViewer() {
  if (!window.Cesium) throw new Error("CesiumJS did not load. Check your internet connection and refresh.");
  viewer = new Cesium.Viewer("cesiumContainer", {
    baseLayer: false,
    baseLayerPicker: false,
    geocoder: false,
    homeButton: false,
    sceneModePicker: false,
    navigationHelpButton: false,
    animation: false,
    timeline: false,
    fullscreenButton: false,
    infoBox: false,
    selectionIndicator: false,
    requestRenderMode: true,
    maximumRenderTimeChange: Infinity,
    contextOptions: {
      webgl: {
        alpha: false,
        antialias: false,
        powerPreference: "low-power"
      }
    }
  });

  viewer.scene.globe.show = false;
  viewer.scene.skyAtmosphere.show = false;
  viewer.scene.backgroundColor = Cesium.Color.fromCssColorString("#9bb8b4");
  viewer.scene.screenSpaceCameraController.minimumZoomDistance = 8;
  viewer.scene.screenSpaceCameraController.maximumZoomDistance = 150000;
  viewer.scene.screenSpaceCameraController.enableCollisionDetection = true;
  viewer.resolutionScale = Math.min(window.devicePixelRatio || 1, 1.15);
  viewer.scene.postProcessStages.fxaa.enabled = false;
}

async function loadCity() {
  const apiKey = await readApiKey();
  if (!apiKey || apiKey.includes("PASTE_")) {
    showSetup("One small setup step: create a restricted Google Maps Platform key, then place it in config.local.js. Aether is ready to load the real city once that key is present.");
    return;
  }

  welcome.hidden = false;
  welcomeMessage.textContent = "Connecting to Google's photorealistic 3D tiles…";
  setupHelp.hidden = true;
  retryButton.hidden = true;
  setStatus("REQUESTING KOLKATA 3D DATA…");

  try {
    if (!viewer) createViewer();
    const url = "https://tile.googleapis.com/v1/3dtiles/root.json?key=" + encodeURIComponent(apiKey);
    tileset = await Cesium.Cesium3DTileset.fromUrl(url, {
      showCreditsOnScreen: true,
      maximumScreenSpaceError: 18,
      maximumMemoryUsage: 256,
      skipLevelOfDetail: true,
      preferLeaves: true,
      cullWithChildrenBounds: true
    });
    viewer.scene.primitives.add(tileset);
    viewer.camera.flyTo({
      destination: Cesium.Cartesian3.fromDegrees(START.longitude, START.latitude, START.height),
      orientation: {
        heading: Cesium.Math.toRadians(15),
        pitch: Cesium.Math.toRadians(-38),
        roll: 0
      },
      duration: 2.5,
      complete: () => viewer.scene.requestRender()
    });
    tileset.tileLoad.addEventListener(() => {
      setStatus("PHOTOREALISTIC 3D · TILES STREAMING");
    });
    tileset.tileFailed.addEventListener((error) => {
      console.warn("Aether tile request failed:", error);
      setStatus("A TILE COULD NOT LOAD · CHECK API KEY / COVERAGE");
    });
    welcomeMessage.textContent = "The 3D tiles are connected. Explore Kolkata.";
    setStatus("CONNECTED · LOADING CITY DETAIL…");
    window.setTimeout(() => { if (welcome) welcome.hidden = true; }, 5000);
  } catch (error) {
    console.error("Aether photorealistic city failed:", error);
    welcome.hidden = false;
    welcomeMessage.textContent = "The 3D city could not be loaded. Check that Map Tiles API and billing are enabled, and that the key allows this local website.";
    setupHelp.hidden = false;
    retryButton.hidden = false;
    setStatus("CITY LOAD FAILED");
  }
}

function jumpTo(latitude, longitude, height) {
  if (!viewer) return;
  viewer.camera.flyTo({
    destination: Cesium.Cartesian3.fromDegrees(longitude, latitude, height),
    orientation: {
      heading: viewer.camera.heading,
      pitch: Cesium.Math.toRadians(-38),
      roll: 0
    },
    duration: 2
  });
}

document.querySelectorAll("#locations button").forEach(button => {
  button.addEventListener("click", () => {
    jumpTo(Number(button.dataset.lat), Number(button.dataset.lon), Number(button.dataset.height));
  });
});

retryButton.addEventListener("click", loadCity);

document.addEventListener("keydown", event => {
  if (["KeyW", "KeyA", "KeyS", "KeyD", "KeyQ", "KeyE", "ShiftLeft", "ShiftRight"].includes(event.code)) {
    pressed.add(event.code);
  }
});
document.addEventListener("keyup", event => pressed.delete(event.code));
window.addEventListener("blur", () => pressed.clear());

function animateMovement(now) {
  requestAnimationFrame(animateMovement);
  if (!viewer || !viewer.scene || document.hidden) return;
  const delta = lastFrameTime ? Math.min((now - lastFrameTime) / 1000, 0.05) : 0;
  lastFrameTime = now;
  if (delta > 0 && pressed.size) {
    const fast = pressed.has("ShiftLeft") || pressed.has("ShiftRight");
    const speed = fast ? 90 : 28;
    if (pressed.has("KeyW")) viewer.camera.moveForward(speed * delta);
    if (pressed.has("KeyS")) viewer.camera.moveBackward(speed * delta);
    if (pressed.has("KeyA")) viewer.camera.moveLeft(speed * delta);
    if (pressed.has("KeyD")) viewer.camera.moveRight(speed * delta);
    if (pressed.has("KeyQ")) viewer.camera.moveDown(speed * delta);
    if (pressed.has("KeyE")) viewer.camera.moveUp(speed * delta);
    viewer.scene.requestRender();
  }
  const position = viewer.camera.positionCartographic;
  if (position) {
    const latitude = Cesium.Math.toDegrees(position.latitude);
    const longitude = Cesium.Math.toDegrees(position.longitude);
    const altitude = Math.round(position.height);
    coordinateReadout.textContent = latitude.toFixed(5) + "°N, " + longitude.toFixed(5) + "°E · " + altitude + "m";
  }
}

requestAnimationFrame(animateMovement);
loadCity();
