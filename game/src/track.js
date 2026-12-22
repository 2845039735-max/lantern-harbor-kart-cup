// The harbour circuit: segment list, curves, hills, roadside dressing,
// item-box rows, boost pads and the pier shortcut lane.
import { SEG_LEN, TRACK_SECTIONS, clamp } from "./config.js";

export function buildTrack() {
  const segments = [];
  let y = 0;
  const addSegment = (curve, hillStep) => {
    const n = segments.length;
    segments.push({
      index: n,
      curve,
      p1: { world: { x: 0, y, z: n * SEG_LEN }, camera: {}, screen: {} },
      p2: { world: { x: 0, y: y + hillStep, z: (n + 1) * SEG_LEN }, camera: {}, screen: {} },
      sprites: [],
      cars: [],
      color: Math.floor(n / 3) % 2,
      fog: 0,
      clip: 0,
      looped: false,
    });
    y += hillStep;
  };
  for (const [count, curve, hill] of TRACK_SECTIONS) {
    const enter = Math.floor(count * 0.35);
    const leave = Math.floor(count * 0.35);
    const hold = count - enter - leave;
    for (let i = 0; i < enter; i++) addSegment(curve * (i / enter), hill / count);
    for (let i = 0; i < hold; i++) addSegment(curve, hill / count);
    for (let i = 0; i < leave; i++) addSegment(curve * (1 - i / leave), hill / count);
  }
  // Close the loop vertically so the finish meets the start.
  const total = segments.length;
  const drift = y / total;
  let yy = 0;
  for (const seg of segments) {
    seg.p1.world.y = yy;
    yy += (seg.p2.world.y - seg.p1.world.y) - drift;
    seg.p2.world.y = yy;
  }
  decorate(segments);
  return { segments, length: total * SEG_LEN, count: total };
}

function decorate(segments) {
  const n = segments.length;
  for (let i = 0; i < n; i++) {
    const seg = segments[i];
    // Lantern posts alternate sides; palms and harbour crates fill gaps.
    if (i % 6 === 0) seg.sprites.push({ kind: "lantern", offset: -1.55 });
    if (i % 6 === 3) seg.sprites.push({ kind: "lantern", offset: 1.55 });
    if (i % 11 === 5) seg.sprites.push({ kind: "palm", offset: i % 22 < 11 ? -2.4 : 2.4 });
    if (i % 17 === 9) seg.sprites.push({ kind: "crate", offset: 1.9 });
    if (i % 23 === 14) seg.sprites.push({ kind: "stall", offset: -2.2 });
    if (i % 31 === 20) seg.sprites.push({ kind: "sign", offset: 2.0 });
  }
  // Start / finish gantry and the lighthouse viewpoint.
  segments[2].sprites.push({ kind: "gantry", offset: 0 });
  segments[Math.floor(n * 0.18)].sprites.push({ kind: "lighthouse", offset: -4.2 });
  segments[Math.floor(n * 0.62)].sprites.push({ kind: "tower", offset: 3.6 });
}

export function segmentAt(track, z) {
  const idx = Math.floor(z / SEG_LEN) % track.count;
  return track.segments[(idx + track.count) % track.count];
}

// Item boxes sit in readable rows across the road, a few times per lap.
export function itemBoxRows(track) {
  const rows = [];
  for (const frac of [0.10, 0.30, 0.50, 0.70, 0.88]) {
    const seg = Math.floor(track.count * frac);
    rows.push({ seg, lanes: [-0.62, -0.21, 0.21, 0.62], taken: new Set() });
  }
  return rows;
}

// Boost pads: the pier shortcut (right lane, narrow) plus two racing-line pads.
export function boostPads(track) {
  const pads = [];
  const pier = Math.floor(track.count * 0.235);
  for (let i = 0; i < 5; i++) pads.push({ seg: pier + i * 2, lane: 0.78, shortcut: true });
  pads.push({ seg: Math.floor(track.count * 0.55), lane: -0.35, shortcut: false });
  pads.push({ seg: Math.floor(track.count * 0.80), lane: 0.30, shortcut: false });
  return pads;
}

export function projectPoint(point, cameraX, cameraY, cameraZ, width, height, roadW, camDepth) {
  const dz = point.world.z - cameraZ;
  point.camera.x = point.world.x - cameraX;
  point.camera.y = point.world.y - cameraY;
  point.camera.z = dz;
  const scale = camDepth / Math.max(1, dz);
  point.screen.scale = scale;
  point.screen.x = Math.round(width / 2 + scale * point.camera.x * width / 2);
  point.screen.y = Math.round(height / 2 - scale * point.camera.y * height / 2);
  point.screen.w = Math.round(scale * roadW * width / 2);
}

export function curvePush(curve, speedRatio) {
  // Centrifugal push the driver must steer against in fast corners.
  return curve * speedRatio * speedRatio * 0.62;
}

export function laneToWorld(lane, roadW) { return clamp(lane, -1.4, 1.4) * roadW; }
