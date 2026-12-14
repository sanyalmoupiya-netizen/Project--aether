import * as THREE from 'https://esm.sh/three@0.182.0';
import { PointerLockControls } from 'https://esm.sh/three@0.182.0/examples/jsm/controls/PointerLockControls.js';

// 1. Scene, camera and renderer
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9bb8b4);
scene.fog = new THREE.Fog(0x9bb8b4, 75, 260);

const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 500);
camera.position.set(0, 2, 0);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
document.querySelector('#app').prepend(renderer.domElement);

const controls = new PointerLockControls(camera, document.body);

// 2. Lighting
const hemiLight = new THREE.HemisphereLight(0xd9eced, 0x53634d, 1.7);
scene.add(hemiLight);
const sun = new THREE.DirectionalLight(0xffe2b8, 2.4);
sun.position.set(-55, 85, 35);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.left = -100;
sun.shadow.camera.right = 100;
sun.shadow.camera.top = 100;
sun.shadow.camera.bottom = -100;
scene.add(sun);

// 3. Seeded random numbers: the town layout stays the same on every reload.
let seed = 731;
function random() {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
}

// 4. Ground and street grid
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(500, 500),
  new THREE.MeshStandardMaterial({ color: 0x71836d, roughness: 1 })
);
ground.rotation.x = -Math.PI / 2;
ground.position.y = -0.08;
ground.receiveShadow = true;
scene.add(ground);

const roadMaterial = new THREE.MeshStandardMaterial({ color: 0x343d40, roughness: 0.95 });
const roadMarkMaterial = new THREE.MeshBasicMaterial({ color: 0xc5bda2 });

function addRoad(x, z, width, depth) {
  const road = new THREE.Mesh(new THREE.BoxGeometry(width, 0.08, depth), roadMaterial);
  road.position.set(x, 0, z);
  road.receiveShadow = true;
  scene.add(road);
}

for (let p = -120; p <= 120; p += 40) {
  addRoad(p, 0, 9, 260);
  addRoad(0, p, 260, 9);
  for (let n = -120; n <= 120; n += 40) {
    const dashA = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.025, 3), roadMarkMaterial);
    dashA.position.set(p, 0.052, n + 7);
    scene.add(dashA);
    const dashB = new THREE.Mesh(new THREE.BoxGeometry(3, 0.025, 0.22), roadMarkMaterial);
    dashB.position.set(n + 7, 0.052, p);
    scene.add(dashB);
  }
}

// 5. Procedural buildings and trees
const buildingMaterials = [0xb7a995, 0x9dada7, 0xc1b8a5, 0x8e9d9a, 0xc5a98b]
  .map(color => new THREE.MeshStandardMaterial({ color, roughness: 0.88 }));
const windowMaterial = new THREE.MeshStandardMaterial({ color: 0x344c54, roughness: 0.35, metalness: 0.15 });
const colliders = [];

function addBuilding(x, z) {
  const width = 7 + random() * 7;
  const depth = 7 + random() * 7;
  const height = 5 + random() * 19;
  const material = buildingMaterials[Math.floor(random() * buildingMaterials.length)];

  const building = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material);
  building.position.set(x, height / 2, z);
  building.castShadow = true;
  building.receiveShadow = true;
  scene.add(building);

  const facade = new THREE.Mesh(new THREE.BoxGeometry(width * 0.66, height * 0.72, 0.12), windowMaterial);
  facade.position.set(x, height * 0.55, z + depth / 2 + 0.07);
  scene.add(facade);

  colliders.push({
    minX: x - width / 2 - 0.7, maxX: x + width / 2 + 0.7,
    minZ: z - depth / 2 - 0.7, maxZ: z + depth / 2 + 0.7
  });
}

function addTree(x, z) {
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.25, 0.35, 2.4, 6),
    new THREE.MeshStandardMaterial({ color: 0x594535 })
  );
  trunk.position.set(x, 1.2, z);
  trunk.castShadow = true;
  scene.add(trunk);

  const crown = new THREE.Mesh(
    new THREE.IcosahedronGeometry(1.7 + random(), 1),
    new THREE.MeshStandardMaterial({ color: 0x496c50, roughness: 1 })
  );
  crown.position.set(x, 3.2, z);
  crown.castShadow = true;
  scene.add(crown);
}

for (let blockX = -3; blockX <= 3; blockX++) {
  for (let blockZ = -3; blockZ <= 3; blockZ++) {
    const centerX = blockX * 40;
    const centerZ = blockZ * 40;
    for (let i = 0; i < 3; i++) {
      addBuilding(centerX + (random() - 0.5) * 23, centerZ + (random() - 0.5) * 23);
    }
    if (random() > 0.25) {
      addTree(centerX - 14, centerZ - 13);
      addTree(centerX + 14, centerZ + 13);
    }
  }
}

// 6. Player movement and simple collision against building rectangles
const keys = new Set();
const direction = new THREE.Vector3();
const forwardDirection = new THREE.Vector3();
const rightDirection = new THREE.Vector3();
const playerRadius = 0.65;
let verticalVelocity = 0;
let grounded = true;

// Listen on document so keyboard input is received consistently while pointer lock is active.
document.addEventListener('keydown', event => {
  if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'ShiftLeft', 'ShiftRight'].includes(event.code)) {
    if (controls.isLocked) event.preventDefault();
    keys.add(event.code);
  }

  if (event.code === 'Space' && grounded && controls.isLocked) {
    verticalVelocity = 8;
    grounded = false;
  }
});

document.addEventListener('keyup', event => keys.delete(event.code));
window.addEventListener('blur', () => keys.clear());
controls.addEventListener('unlock', () => keys.clear());

function collidesAt(x, z) {
  return colliders.some(box =>
    x + playerRadius > box.minX && x - playerRadius < box.maxX &&
    z + playerRadius > box.minZ && z - playerRadius < box.maxZ
  );
}

// Ensure the player never starts inside a building collider. The procedural
// building layout can otherwise accidentally surround the initial spawn point.
if (collidesAt(camera.position.x, camera.position.z)) {
  let foundSpawn = false;
  for (let radius = 0; radius <= 240 && !foundSpawn; radius += 2) {
    for (const sign of [1, -1]) {
      const candidateZ = sign * radius;
      if (!collidesAt(0, candidateZ)) {
        camera.position.set(0, 2, candidateZ);
        foundSpawn = true;
        break;
      }
    }
  }
  if (!foundSpawn) camera.position.set(0, 2, 0);
}

function movePlayer(delta) {
  if (!controls.isLocked) return;

  // Build movement directions from the camera's actual world orientation.
  // This keeps WASD aligned with where the player is looking.
  const forwardInput = Number(keys.has('KeyW')) - Number(keys.has('KeyS'));
  const rightInput = Number(keys.has('KeyD')) - Number(keys.has('KeyA'));

  direction.set(0, 0, 0);
  if (forwardInput !== 0 || rightInput !== 0) {
    camera.getWorldDirection(forwardDirection);
    forwardDirection.y = 0;
    forwardDirection.normalize();

    rightDirection.crossVectors(forwardDirection, camera.up).normalize();

    direction.addScaledVector(forwardDirection, forwardInput);
    direction.addScaledVector(rightDirection, rightInput);
    direction.normalize();

    const sprinting = keys.has('ShiftLeft') || keys.has('ShiftRight');
    const speed = sprinting ? 13 : 7;
    const stepX = direction.x * speed * delta;
    const stepZ = direction.z * speed * delta;

    // Resolve each axis separately so the player can slide along building walls.
    // If the player somehow starts inside a collider, allow movement out instead
    // of trapping them permanently at the spawn point.
    const alreadyInsideCollider = collidesAt(camera.position.x, camera.position.z);
    const nextX = camera.position.x + stepX;
    const nextZ = camera.position.z + stepZ;

    if (alreadyInsideCollider || !collidesAt(nextX, camera.position.z)) {
      camera.position.x = nextX;
    }
    if (alreadyInsideCollider || !collidesAt(camera.position.x, nextZ)) {
      camera.position.z = nextZ;
    }
  }

  // Simple jump and gravity.
  verticalVelocity -= 20 * delta;
  camera.position.y += verticalVelocity * delta;
  if (camera.position.y <= 2) {
    camera.position.y = 2;
    verticalVelocity = 0;
    grounded = true;
  }
}

// 7. Start screen, resize and animation loop
const startButton = document.querySelector('#start-button');
const loading = document.querySelector('#loading');
const coordinates = document.querySelector('#coordinates');

startButton.addEventListener('click', () => controls.lock());
controls.addEventListener('lock', () => document.body.classList.add('playing'));
controls.addEventListener('unlock', () => document.body.classList.remove('playing'));
loading.style.display = 'none';

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const delta = Math.min(clock.getDelta(), 0.05);
  movePlayer(delta);

  const elapsed = clock.elapsedTime;
  sun.position.x = Math.cos(elapsed * 0.025) * 70;
  sun.position.z = Math.sin(elapsed * 0.025) * 70;

  coordinates.textContent = 'X ' + camera.position.x.toFixed(1) + ' · Z ' + camera.position.z.toFixed(1);
  renderer.render(scene, camera);
}
animate();
