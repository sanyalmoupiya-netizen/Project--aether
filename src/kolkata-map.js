import * as THREE from 'https://esm.sh/three@0.182.0';

export const KOLKATA_ORIGIN = { latitude: 22.5448, longitude: 88.3426, label: 'Victoria Memorial, Kolkata' };

// First real-data coverage: central Kolkata. This is intentionally a bounded
// first tile, not a claim that all of Greater Kolkata has been loaded.
const BBOX = { south: 22.52, west: 88.30, north: 22.59, east: 88.40 };
const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter'
];

const roadStyles = {
  motorway: { width: 11, color: 0x555b60 }, trunk: { width: 9, color: 0x62686b },
  primary: { width: 7, color: 0x777a76 }, secondary: { width: 5.5, color: 0x898b83 },
  tertiary: { width: 4, color: 0x99998e }, residential: { width: 3.2, color: 0xa5a395 },
  unclassified: { width: 2.8, color: 0xa5a395 }, service: { width: 1.8, color: 0xaaa99d },
  living_street: { width: 2.5, color: 0xaaa99d }, pedestrian: { width: 2.2, color: 0xb6b4a8 },
  footway: { width: 1.1, color: 0xb8b6aa }, path: { width: 1, color: 0xb8b6aa },
  cycleway: { width: 1.5, color: 0x9aa99a }, steps: { width: 1, color: 0xb8b6aa }
};

const buildingMaterial = new THREE.MeshStandardMaterial({ color: 0xb7ad9d, roughness: 0.9 });
const waterMaterial = new THREE.MeshStandardMaterial({ color: 0x4d91a5, roughness: 0.55, metalness: 0.05 });
const poiColors = {
  shop: 0xf2c66d, mall: 0xeaa64b, restaurant: 0xe58b62, cafe: 0xd99ac2,
  hospital: 0xe46d70, school: 0x80b5e5, tourism: 0x8dd0b0, leisure: 0x9dc98a,
  transport: 0xa8a8ed, other: 0xe9e7d9
};

function toLocal(lat, lon) {
  const x = (lon - KOLKATA_ORIGIN.longitude) * 111320 * Math.cos(KOLKATA_ORIGIN.latitude * Math.PI / 180);
  const north = (lat - KOLKATA_ORIGIN.latitude) * 111320;
  return { x, z: -north, shapeY: north };
}

function featureCenter(element) {
  if (element.center) return { lat: element.center.lat, lon: element.center.lon };
  if (element.lat !== undefined) return { lat: element.lat, lon: element.lon };
  if (!element.geometry?.length) return null;
  const sum = element.geometry.reduce((acc, p) => ({ lat: acc.lat + p.lat, lon: acc.lon + p.lon }), { lat: 0, lon: 0 });
  return { lat: sum.lat / element.geometry.length, lon: sum.lon / element.geometry.length };
}

function getBuildingHeight(tags) {
  const explicit = Number.parseFloat(tags.height);
  if (Number.isFinite(explicit) && explicit > 0 && explicit < 300) return explicit;
  const levels = Number.parseFloat(tags['building:levels']);
  if (Number.isFinite(levels) && levels > 0 && levels < 100) return levels * 3.2;
  // Missing height is visibly an estimate, not a surveyed measurement.
  return 8;
}

function addRoadSegment(target, points, width) {
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i], b = points[i + 1];
    const dx = b.x - a.x, dz = b.z - a.z;
    const length = Math.hypot(dx, dz);
    if (length < 0.5) continue;
    const px = -dz / length * width / 2;
    const pz = dx / length * width / 2;
    const base = target.positions.length / 3;
    target.positions.push(
      a.x + px, 0.045, a.z + pz, a.x - px, 0.045, a.z - pz,
      b.x + px, 0.045, b.z + pz, b.x - px, 0.045, b.z - pz
    );
    target.indices.push(base, base + 1, base + 2, base + 2, base + 1, base + 3);
  }
}

function makeRibbon(batch, material) {
  if (!batch.positions.length) return null;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(batch.positions, 3));
  geometry.setIndex(batch.indices);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.receiveShadow = true;
  return mesh;
}

function poiKind(tags) {
  if (tags.shop) return 'shop';
  if (tags.amenity === 'restaurant' || tags.amenity === 'fast_food') return 'restaurant';
  if (tags.amenity === 'cafe') return 'cafe';
  if (tags.amenity === 'hospital' || tags.amenity === 'clinic') return 'hospital';
  if (tags.amenity === 'school' || tags.amenity === 'college' || tags.amenity === 'university') return 'school';
  if (tags.tourism) return 'tourism';
  if (tags.leisure) return 'leisure';
  if (tags.railway || tags.public_transport) return 'transport';
  if (tags.amenity) return 'other';
  return 'other';
}

function addPlace(scene, element) {
  const center = featureCenter(element);
  if (!center) return false;
  const local = toLocal(center.lat, center.lon);
  const tags = element.tags || {};
  const kind = poiKind(tags);
  const color = tags.shop === 'mall' ? poiColors.mall : poiColors[kind] || poiColors.other;
  const marker = new THREE.Mesh(
    new THREE.SphereGeometry(2.2, 8, 6),
    new THREE.MeshBasicMaterial({ color })
  );
  marker.position.set(local.x, 3, local.z);
  marker.userData.placeName = tags.name || tags.brand || tags.shop || tags.amenity || tags.tourism || 'Unnamed mapped place';
  marker.userData.placeType = tags.shop ? `Shop: ${tags.shop}` : tags.amenity || tags.tourism || tags.leisure || 'Place';
  marker.userData.lat = center.lat;
  marker.userData.lon = center.lon;
  scene.add(marker);
  return true;
}

export async function loadKolkataMap(scene, colliders, mergeGeometries, onStatus = () => {}) {
  const box = `${BBOX.south},${BBOX.west},${BBOX.north},${BBOX.east}`;
  // Keep each Overpass response small enough to avoid gateway failures on the
  // full central-Kolkata tile. Each layer can succeed independently.
  const layers = [
    { name: 'BUILDINGS', query: `[out:json][timeout:35];way["building"](${box});out geom;` },
    { name: 'ROADS', query: `[out:json][timeout:35];way["highway"](${box});out geom;` },
    { name: 'WATERWAYS', query: `[out:json][timeout:35];way["waterway"](${box});out geom;` },
    { name: 'PLACES', query: `[out:json][timeout:35];(nwr["shop"](${box});nwr["amenity"](${box});nwr["tourism"](${box});nwr["leisure"](${box});nwr["railway"](${box});nwr["public_transport"](${box}););out center;` }
  ];

  async function requestOverpass(query) {
    let lastError;
    for (const endpoint of OVERPASS_ENDPOINTS) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 40000);
      try {
        const response = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8', 'Accept': 'application/json' },
          body: new URLSearchParams({ data: query }),
          signal: controller.signal
        });
        const body = await response.text();
        if (!response.ok) throw new Error(`Overpass HTTP ${response.status}: ${body.slice(0, 120).replace(/\\s+/g, ' ')}`);
        const trimmed = body.trim();
        if (!trimmed || trimmed.startsWith('<') || trimmed.startsWith('<?xml')) {
          throw new Error('Overpass returned an HTML/XML error page instead of JSON');
        }
        let parsed;
        try {
          parsed = JSON.parse(trimmed);
        } catch {
          throw new Error(`Overpass returned invalid JSON: ${trimmed.slice(0, 120).replace(/\\s+/g, ' ')}`);
        }
        if (!parsed || !Array.isArray(parsed.elements)) {
          throw new Error('Overpass response did not contain an elements array');
        }
        return parsed;
      } catch (error) {
        lastError = error.name === 'AbortError' ? new Error('Overpass request timed out') : error;
      } finally {
        clearTimeout(timeout);
      }
    }
    throw lastError || new Error('All Overpass endpoints failed');
  }

  const data = { elements: [], osm3s: null };
  const failedLayers = [];
  let successfulLayers = 0;
  for (const layer of layers) {
    onStatus(`FETCHING KOLKATA ${layer.name}…`);
    try {
      const result = await requestOverpass(layer.query);
      data.elements.push(...result.elements);
      data.osm3s ||= result.osm3s || null;
      successfulLayers++;
    } catch (error) {
      console.warn(`Aether: ${layer.name.toLowerCase()} layer unavailable:`, error);
      failedLayers.push(layer.name.toLowerCase());
    }
  }

  if (successfulLayers === 0) {
    throw new Error('All OpenStreetMap layers failed. Overpass may be temporarily unavailable; please retry in a minute.');
  }
  if (failedLayers.length) {
    onStatus(`PARTIAL MAP DATA · UNAVAILABLE: ${failedLayers.join(', ').toUpperCase()}`);
  }

  onStatus('BUILDING REAL STREET AND BUILDING GEOMETRY…');
  const buildingGeometries = [];
  const roadBatches = new Map();
  const waterBatches = { positions: [], indices: [] };
  const seenPlaces = new Set();
  let buildingCount = 0, roadCount = 0, placeCount = 0;

  for (const element of data.elements) {
    const tags = element.tags || {};
    const geometry = element.geometry;

    if (tags.building && geometry?.length >= 4) {
      const points = geometry.map(p => toLocal(p.lat, p.lon));
      const shape = new THREE.Shape();
      shape.moveTo(points[0].x, points[0].shapeY);
      for (let i = 1; i < points.length; i++) shape.lineTo(points[i].x, points[i].shapeY);
      shape.closePath();
      const height = getBuildingHeight(tags);
      try {
        const geo = new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false, curveSegments: 1 });
        geo.rotateX(-Math.PI / 2);
        buildingGeometries.push(geo);
        const xs = points.map(p => p.x), zs = points.map(p => p.z);
        colliders.push({
          minX: Math.min(...xs) - 0.5, maxX: Math.max(...xs) + 0.5,
          minZ: Math.min(...zs) - 0.5, maxZ: Math.max(...zs) + 0.5,
          minY: 0, maxY: height
        });
        buildingCount++;
      } catch (error) {
        console.warn('Skipped an invalid building footprint:', element.id, error);
      }
    }

    if (tags.highway && geometry?.length >= 2) {
      const style = roadStyles[tags.highway] || roadStyles.unclassified;
      const key = String(style.color);
      if (!roadBatches.has(key)) roadBatches.set(key, { style, batch: { positions: [], indices: [] } });
      addRoadSegment(roadBatches.get(key).batch, geometry.map(p => toLocal(p.lat, p.lon)), style.width);
      roadCount++;
    }

    if (tags.waterway && geometry?.length >= 2) {
      addRoadSegment(waterBatches, geometry.map(p => toLocal(p.lat, p.lon)), tags.waterway === 'river' ? 18 : 5);
    }

    const isPlace = tags.shop || tags.amenity || tags.tourism || tags.leisure || tags.railway || tags.public_transport;
    if (isPlace) {
      const key = `${element.type}/${element.id}`;
      if (!seenPlaces.has(key)) {
        seenPlaces.add(key);
        if (addPlace(scene, element)) placeCount++;
      }
    }
  }

  onStatus('FINALISING KOLKATA 3D SCENE…');
  if (buildingGeometries.length) {
    const merged = mergeGeometries(buildingGeometries, false);
    for (const geo of buildingGeometries) geo.dispose();
    if (merged) {
      const buildings = new THREE.Mesh(merged, buildingMaterial);
      buildings.receiveShadow = true;
      scene.add(buildings);
    }
  }

  for (const { style, batch } of roadBatches.values()) {
    const mesh = makeRibbon(batch, new THREE.MeshStandardMaterial({ color: style.color, roughness: 0.95 }));
    if (mesh) scene.add(mesh);
  }
  const water = makeRibbon(waterBatches, waterMaterial);
  if (water) scene.add(water);

  const timestamp = data.osm3s?.timestamp_osm_base || 'timestamp unavailable';
  onStatus(`MAP READY · OSM DATA ${timestamp}${failedLayers.length ? ` · PARTIAL: ${failedLayers.join(', ').toUpperCase()}` : ''}`);
  return { buildings: buildingCount, roads: roadCount, places: placeCount, timestamp };
}
