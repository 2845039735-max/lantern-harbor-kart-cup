// Lantern Harbor Kart Cup — shared constants, racers and item table.
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const SEG_LEN = 200;
export const ROAD_W = 2300;
export const CAM_H = 1180;
export const CAM_DEPTH = 0.86;
export const DRAW_SEGMENTS = 92;
export const TOTAL_LAPS = 3;
export const MAX_SPEED = 11800;
export const BOOST_SPEED = 15600;

export const RACERS = [
  { name: "YOU", color: "#ffcf3f", suit: "#1466c3", skill: 1.0 },
  { name: "MIRA", color: "#ff4f7b", suit: "#7b1e4d", skill: 0.985 },
  { name: "JUNIPER", color: "#37c978", suit: "#14532d", skill: 0.975 },
  { name: "OTTO", color: "#ff8a2a", suit: "#5b2a86", skill: 0.968 },
  { name: "PEARL", color: "#f4f6ff", suit: "#0e7c86", skill: 0.96 },
  { name: "BRUNO", color: "#8b5cf6", suit: "#2b1055", skill: 0.952 },
  { name: "SABLE", color: "#263238", suit: "#c62828", skill: 0.945 },
  { name: "WREN", color: "#29b6f6", suit: "#f9a825", skill: 0.938 },
];

// Original item set. Comeback weighting lives in items.js: racers further
// back draw stronger items, leaders mostly draw defence.
export const ITEMS = {
  comet: { label: "COMET BOOST", icon: "★", color: "#ffd23f", blurb: "Instant turbo flame" },
  bubble: { label: "BUBBLE SHIELD", icon: "◯", color: "#7ee7ff", blurb: "Blocks one hit" },
  seeker: { label: "SEEKER STAR", icon: "✦", color: "#ff7ad9", blurb: "Chases the kart ahead" },
  peel: { label: "SLIP PEEL", icon: "◐", color: "#b7e33f", blurb: "Drop it behind you" },
  triple: { label: "TRIPLE COMET", icon: "★★★", color: "#ffb03a", blurb: "Three turbo charges" },
};

export const TRACK_SECTIONS = [
  // [segments, curve, hill] — one lap of the harbour circuit.
  [26, 0, 0],      // start straight past the lantern arch
  [30, 2.2, 14],   // lighthouse sweep
  [22, 0, -10],    // pier straight (shortcut lane on the right)
  [34, -3.4, 22],  // cliff hairpin climb
  [20, 0, -18],    // market descent
  [30, 4.2, 8],    // harbour S-curves
  [24, -2.0, 26],  // bell-tower rise
  [28, 0, -24],    // final straight to the finish gantry
];

export function formatTime(seconds) {
  if (!isFinite(seconds) || seconds < 0) seconds = 0;
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  const cs = Math.floor((seconds * 100) % 100);
  return `${m}:${String(s).padStart(2, "0")}.${String(cs).padStart(2, "0")}`;
}

export function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
export function lerp(a, b, t) { return a + (b - a) * t; }
export function overlap(x1, w1, x2, w2, pct = 1) {
  const half = (w1 + w2) / 2 * pct;
  return Math.abs(x1 - x2) < half;
}
