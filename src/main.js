import * as THREE from 'https://esm.sh/three@0.182.0';
import { PointerLockControls } from 'https://esm.sh/three@0.182.0/examples/jsm/controls/PointerLockControls.js';
import { mergeGeometries } from 'https://esm.sh/three@0.182.0/examples/jsm/utils/BufferGeometryUtils.js';
import { loadKolkataMap, KOLKATA_ORIGIN } from './kolkata-map.js';
import { startWeatherFeed, updateWeatherForPosition } from './weather.js';

// Aether's local world origin is Victoria Memorial, Kolkata.
// One Three.js world unit represents approximately one metre.
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9bb8b4);
scene.fog = new THREE.Fog(0x9bb8b4, 2500, 9000);

const camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.5, 12000);
camera.position.set(-300, 2, 100); // Start on the open Maidan, beside Victoria Memorial.

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
document.querySelector('#app').prepend(renderer.domElement);

const controls = new PointerLockControls(camera, document.body);
controls.pointerSpeed = 0.65;

scene.add(new THREE.HemisphereLight(0xd9eced, 0x53634d, 1.8));
const sun = new THREE.DirectionalLight(0xffe2b8, 2.0);
sun.position.set(-1200, 2400, 900);
scene.add(sun);

// Neutral ground is only a base surface. Actual streets and building footprints
// are loaded from OpenStreetMap; this is not a procedurally invented city.
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(14000, 14000),
  new THREE.MeshStandardMaterial({ color: 0x87927b, roughness: 1 })
);
ground.rotation.x = -Math.PI / 2;
ground.position.y = -0.12;
ground.receiveShadow = true;
scene.add(ground);

const colliders = [];
const colliderCells = new Map();
const CELL_SIZE = 100;

function cellKey(x, z) {
  return `${Math.floor(x / CELL_SIZE)},${Math.floor(z / CELL_SIZE)}`;
}

function indexColliders() {
  for (const box of colliders) {
    const minCellX = Math.floor(box.minX / CELL_SIZE);
    const maxCellX = Math.floor(box.maxX / CELL_SIZE);
    const minCellZ = Math.floor(box.minZ / CELL_SIZE);
    const maxCellZ = Math.floor(box.maxZ / CELL_SIZE);
    for (let x = minCellX; x <= maxCellX; x++) {
      for (let z = minCellZ; z <= maxCellZ; z++) {
        const key = cellKey(x * CELL_SIZE, z * CELL_SIZE);
        if (!colliderCells.has(key)) colliderCells.set(key, []);
        colliderCells.get(key).push(box);
      }
    }
  }
}

function nearbyColliders(x, z) {
  const result = new Set();
  for (let dx = -1; dx <= 1; dx++) {
    for (let dz = -1; dz <= 1; dz++) {
      const key = cellKey(x + dx * CELL_SIZE, z + dz * CELL_SIZE);
      for (const box of colliderCells.get(key) || []) result.add(box);
    }
  }
  return result;
}

const keys = new Set();
const direction = new THREE.Vector3();
const forwardDirection = new THREE.Vector3();
const rightDirection = new THREE.Vector3();
const flightDirection = new THREE.Vector3();
const playerRadius = 0.65;
let verticalVelocity = 0;
let grounded = true;
let flying = false;
let mapReady = false;
let weatherUpdateClock = 0;

function collidesAt(x, z) {
  for (const box of nearbyColliders(x, z)) {
    if (x + playerRadius > box.minX && x - playerRadius < box.maxX &&
        z + playerRadius > box.minZ && z - playerRadius < box.maxZ) return true;
  }
  return false;
}

function collidesInFlight(x, y, z) {
  for (const box of nearbyColliders(x, z)) {
    if (x + playerRadius > box.minX && x - playerRadius < box.maxX &&
        z + playerRadius > box.minZ && z - playerRadius < box.maxZ &&
        y + playerRadius > box.minY && y - playerRadius < box.maxY) return true;
  }
  return false;
}

document.addEventListener('keydown', event => {
  if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'ShiftLeft', 'ShiftRight', 'ControlLeft', 'ControlRight', 'KeyF'].includes(event.code)) {
    if (controls.isLocked) event.preventDefault();
    keys.add(event.code);
  }
  if (event.code === 'KeyF' && controls.isLocked && !event.repeat) {
    flying = !flying;
    verticalVelocity = 0;
    grounded = camera.position.y <= 2.01;
  }
  if (event.code === 'Space' && grounded && controls.isLocked && !flying) {
    verticalVelocity = 8;
    grounded = false;
  }
});
document.addEventListener('keyup', event => keys.delete(event.code));
window.addEventListener('blur', () => keys.clear());
controls.addEventListener('unlock', () => keys.clear());

function movePlayer(delta) {
  if (!controls.isLocked || !mapReady) return;

  const forwardInput = Number(keys.has('KeyW')) - Number(keys.has('KeyS'));
  const rightInput = Number(keys.has('KeyD')) - Number(keys.has('KeyA'));
  const verticalInput = Number(keys.has('Space')) - Number(keys.has('ControlLeft') || keys.has('ControlRight'));
  const sprinting = keys.has('ShiftLeft') || keys.has('ShiftRight');

  if (flying) {
    camera.getWorldDirection(flightDirection);
    rightDirection.set(1, 0, 0).applyQuaternion(camera.quaternion).normalize();
    direction.set(0, 0, 0);
    direction.addScaledVector(flightDirection, forwardInput);
    direction.addScaledVector(rightDirection, rightInput);
    direction.y += verticalInput;
    if (direction.lengthSq() > 0) direction.normalize();

    const step = direction.multiplyScalar((sprinting ? 100 : 35) * delta);
    const nextX = camera.position.x + step.x;
    const nextY = Math.max(2, camera.position.y + step.y);
    const nextZ = camera.position.z + step.z;
    if (!collidesInFlight(nextX, camera.position.y, camera.position.z)) camera.position.x = nextX;
    if (!collidesInFlight(camera.position.x, nextY, camera.position.z)) camera.position.y = nextY;
    if (!collidesInFlight(camera.position.x, camera.position.y, nextZ)) camera.position.z = nextZ;
    verticalVelocity = 0;
    grounded = camera.position.y <= 2.01;
    return;
  }

  direction.set(0, 0, 0);
  if (forwardInput || rightInput) {
    camera.getWorldDirection(forwardDirection);
    forwardDirection.y = 0;
    forwardDirection.normalize();
    rightDirection.crossVectors(forwardDirection, camera.up).normalize();
    direction.addScaledVector(forwardDirection, forwardInput);
    direction.addScaledVector(rightDirection, rightInput);
    direction.normalize();

    const step = (sprinting ? 11 : 5) * delta;
    const nextX = camera.position.x + direction.x * step;
    const nextZ = camera.position.z + direction.z * step;
    if (!collidesAt(nextX, camera.position.z)) camera.position.x = nextX;
    if (!collidesAt(camera.position.x, nextZ)) camera.position.z = nextZ;
  }

  verticalVelocity -= 20 * delta;
  camera.position.y += verticalVelocity * delta;
  if (camera.position.y <= 2) {
    camera.position.y = 2;
    verticalVelocity = 0;
    grounded = true;
  }
}

const startButton = document.querySelector('#start-button');
const loading = document.querySelector('#loading');
const coordinates = document.querySelector('#coordinates');
const mapStatus = document.querySelector('#map-status');

startButton.addEventListener('click', () => {
  if (mapReady) controls.lock();
});
controls.addEventListener('lock', () => document.body.classList.add('playing'));
controls.addEventListener('unlock', () => document.body.classList.remove('playing'));

function updateGeographicReadout() {
  const lat = KOLKATA_ORIGIN.latitude - camera.position.z / 111320;
  const lon = KOLKATA_ORIGIN.longitude + camera.position.x / (111320 * Math.cos(KOLKATA_ORIGIN.latitude * Math.PI / 180));
  coordinates.textContent = (flying ? 'FLIGHT' : 'WALK') +
    ' · ' + lat.toFixed(5) + '°N, ' + lon.toFixed(5) + '°E · ALT ' + camera.position.y.toFixed(0) + 'm';
  weatherUpdateClock += 1;
  if (weatherUpdateClock >= 120) {
    weatherUpdateClock = 0;
    updateWeatherForPosition(lat, lon);
  }
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

async function boot() {
  try {
    loading.textContent = 'LOADING REAL KOLKATA MAP DATA…';
    const result = await loadKolkataMap(scene, colliders, mergeGeometries, (message) => {
      loading.textContent = message;
      if (mapStatus) mapStatus.textContent = message;
    });
    indexColliders();
    mapReady = true;
    loading.style.display = 'none';
    startButton.disabled = false;
    startButton.textContent = 'ENTER KOLKATA';
    if (mapStatus) mapStatus.textContent = `OSM DATA · ${result.buildings} BUILDINGS · ${result.roads} ROAD SEGMENTS · ${result.places} PLACES`;
    startWeatherFeed(KOLKATA_ORIGIN.latitude, KOLKATA_ORIGIN.longitude);
  } catch (error) {
    console.error('Aether map load failed:', error);
    loading.textContent = 'MAP DATA COULD NOT LOAD — REFRESH TO RETRY';
    if (mapStatus) mapStatus.textContent = 'MAP DATA OFFLINE';
  }
}

const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const delta = Math.min(clock.getDelta(), 0.05);
  movePlayer(delta);
  updateGeographicReadout();
  renderer.render(scene, camera);
}
animate();
boot();
