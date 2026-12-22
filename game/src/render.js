// Chase-view rendering: sunset harbour sky, pseudo-3D road with curves
// and hills, roadside lanterns, item boxes, boost pads and every kart
// in frame by colour. The player kart anchors the bottom centre.
import { VIEW_W, VIEW_H, SEG_LEN, ROAD_W, CAM_H, CAM_DEPTH, DRAW_SEGMENTS, clamp } from "./config.js";
import { segmentAt, projectPoint } from "./track.js";
import { drawKart } from "./karts.js";
import { drawItemBox, drawPeel, drawSeeker } from "./items.js";

export function drawScene(ctx, state) {
  drawSky(ctx, state);
  const { track, player } = state;
  const position = player.progress % track.length;
  const base = segmentAt(track, position);
  const basePct = (position % SEG_LEN) / SEG_LEN;
  const playerSeg = segmentAt(track, position + CAM_H * CAM_DEPTH * 2.2);
  const playerPct = ((position + CAM_H * CAM_DEPTH * 2.2) % SEG_LEN) / SEG_LEN;
  const playerY = playerSeg.p1.world.y + (playerSeg.p2.world.y - playerSeg.p1.world.y) * playerPct;
  const cameraX = player.lane * ROAD_W * 0.68;
  const cameraY = CAM_H + playerY;
  const cameraZ = position;

  let maxY = VIEW_H;
  let x = 0;
  let dx = -(base.curve * basePct);
  const drawn = [];
  for (let n = 0; n < DRAW_SEGMENTS; n++) {
    const seg = track.segments[(base.index + n) % track.count];
    seg.looped = seg.index < base.index;
    seg.fog = Math.pow(n / DRAW_SEGMENTS, 2) * 0.85;
    seg.clip = maxY;
    const loopZ = seg.looped ? track.length : 0;
    projectPoint(seg.p1, cameraX - x, cameraY, cameraZ - loopZ, VIEW_W, VIEW_H, ROAD_W, CAM_DEPTH);
    projectPoint(seg.p2, cameraX - x - dx, cameraY, cameraZ - loopZ, VIEW_W, VIEW_H, ROAD_W, CAM_DEPTH);
    x += dx;
    dx += seg.curve;
    if (seg.p1.camera.z <= CAM_DEPTH || seg.p2.screen.y >= seg.p1.screen.y || seg.p2.screen.y >= maxY) {
      continue;
    }
    drawSegment(ctx, seg, state);
    drawn.push(seg);
    maxY = seg.p1.screen.y;
  }
  // Sprites, boxes, hazards and karts, far to near.
  for (let i = drawn.length - 1; i >= 0; i--) {
    drawSegmentObjects(ctx, drawn[i], state, position);
  }
  drawRivals(ctx, state, position, drawn);
  drawSeekers(ctx, state, position, drawn);
  // The player's own kart, big in the chase view.
  const px = VIEW_W / 2 + player.lane * 150 + player.steerVisual * 26;
  const bob = Math.sin(state.time * 22) * (player.speed > 400 ? 2.2 : 0.6);
  drawKart(ctx, px, VIEW_H - 26 + bob, 1.12, state.playerDef, {
    tilt: player.steerVisual + player.driftDir * 0.55,
    boosting: player.boost > 0,
    shield: player.shield > 0,
    spin: player.spin > 0 ? player.spin : 0,
    number: 8,
  });
  if (player.driftCharge > 0.05) drawDriftSparks(ctx, px, VIEW_H - 40, player.driftCharge, state.time);
  if (player.boost > 0) drawSpeedLines(ctx, state.time);
}

function polygon(ctx, x1, y1, x2, y2, x3, y3, x4, y4, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4);
  ctx.closePath(); ctx.fill();
}

function drawSegment(ctx, seg, state) {
  const p1 = seg.p1.screen, p2 = seg.p2.screen;
  const alt = seg.color === 0;
  // Ground: harbour grass / sand bands.
  ctx.fillStyle = alt ? "#1d7a5f" : "#1a6f57";
  ctx.fillRect(0, p2.y, VIEW_W, p1.y - p2.y);
  // Rumble strips with clear road edges.
  const r1 = p1.w * 0.14, r2 = p2.w * 0.14;
  polygon(ctx, p1.x - p1.w - r1, p1.y, p1.x - p1.w, p1.y, p2.x - p2.w, p2.y, p2.x - p2.w - r2, p2.y, alt ? "#e63950" : "#f4f6ff");
  polygon(ctx, p1.x + p1.w + r1, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x + p2.w + r2, p2.y, alt ? "#e63950" : "#f4f6ff");
  // Asphalt.
  polygon(ctx, p1.x - p1.w, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x - p2.w, p2.y, alt ? "#3d4457" : "#394052");
  // Lane dashes.
  if (alt) {
    for (const lane of [-0.34, 0.34]) {
      const w1 = Math.max(1, p1.w * 0.018), w2 = Math.max(1, p2.w * 0.018);
      polygon(ctx,
        p1.x + lane * p1.w - w1, p1.y, p1.x + lane * p1.w + w1, p1.y,
        p2.x + lane * p2.w + w2, p2.y, p2.x + lane * p2.w - w2, p2.y, "#ffe9a8");
    }
  }
  // Finish line: chequered band across the whole road.
  if (seg.index === 0 || seg.index === 1) drawFinishBand(ctx, p1, p2, seg.index);
  // Boost pads (the pier shortcut lane glows cyan).
  for (const pad of state.pads) {
    if (pad.seg !== seg.index) continue;
    const c1 = p1.x + pad.lane * p1.w, c2 = p2.x + pad.lane * p2.w;
    const w1 = p1.w * 0.30, w2 = p2.w * 0.30;
    polygon(ctx, c1 - w1, p1.y, c1 + w1, p1.y, c2 + w2, p2.y, c2 - w2, p2.y,
      pad.shortcut ? "rgba(64,224,255,0.85)" : "rgba(255,176,58,0.9)");
    ctx.fillStyle = "#ffffff";
    ctx.font = `900 ${clamp(p1.w * 0.055, 8, 26)}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    if (p1.w > 110 && p1.w < 430) ctx.fillText(pad.shortcut ? "PIER SHORTCUT »" : "BOOST »", c1, p1.y - 4);
  }
  // Fog toward the horizon.
  if (seg.fog > 0.02) {
    ctx.fillStyle = `rgba(255,170,120,${seg.fog * 0.55})`;
    ctx.fillRect(0, p2.y, VIEW_W, p1.y - p2.y);
  }
}

function drawFinishBand(ctx, p1, p2, row) {
  const cols = 10;
  for (let c = 0; c < cols; c++) {
    const t1 = -1 + (c / cols) * 2, t2 = -1 + ((c + 1) / cols) * 2;
    polygon(ctx,
      p1.x + t1 * p1.w, p1.y, p1.x + t2 * p1.w, p1.y,
      p2.x + t2 * p2.w, p2.y, p2.x + t1 * p2.w, p2.y,
      (c + row) % 2 === 0 ? "#10131c" : "#ffffff");
  }
}

function segScreenAt(seg, pct) {
  const a = seg.p1.screen, b = seg.p2.screen;
  return {
    x: a.x + (b.x - a.x) * pct,
    y: a.y + (b.y - a.y) * pct,
    w: a.w + (b.w - a.w) * pct,
  };
}

function findDrawn(drawn, segIndex) {
  for (const seg of drawn) if (seg.index === segIndex) return seg;
  return null;
}

function drawSegmentObjects(ctx, seg, state, position) {
  const p = seg.p1.screen;
  if (p.w < 4) return;
  for (const sprite of seg.sprites) {
    const sx = p.x + sprite.offset * p.w;
    drawSprite(ctx, sprite.kind, sx, p.y, p.w, state.time);
  }
  // Item boxes on this segment.
  for (const row of state.boxes) {
    if (row.seg !== seg.index) continue;
    row.lanes.forEach((lane, i) => {
      if (row.taken.has(i)) return;
      const bx = p.x + lane * p.w;
      drawItemBox(ctx, bx, p.y - p.w * 0.13, clamp(p.w * 0.17, 5, 78), state.time, false);
    });
  }
  // Dropped peels near this segment.
  for (const peel of state.peels) {
    const rel = ((peel.progress - state.player.progress) % state.track.length + state.track.length) % state.track.length;
    const peelSeg = Math.floor((peel.progress % state.track.length) / SEG_LEN);
    if (peelSeg !== seg.index || rel > DRAW_SEGMENTS * SEG_LEN) continue;
    drawPeel(ctx, p.x + peel.lane * p.w, p.y, clamp(p.w * 0.20, 4, 80));
  }
}

function drawRivals(ctx, state, position, drawn) {
  const sorted = [...state.rivals].sort((a, b) => b.progress - a.progress);
  for (const rival of sorted) {
    const rel = rival.progress - state.player.progress;
    if (rel < -700 || rel > DRAW_SEGMENTS * SEG_LEN * 0.92) continue;
    const z = ((rival.progress % state.track.length) + state.track.length) % state.track.length;
    const seg = findDrawn(drawn, Math.floor(z / SEG_LEN));
    if (!seg) continue;
    const pct = (z % SEG_LEN) / SEG_LEN;
    const s = segScreenAt(seg, pct);
    const kx = s.x + rival.lane * s.w;
    const scale = clamp(s.w / 1080, 0.03, 0.92);
    if (s.y > VIEW_H + 60) continue;
    drawKart(ctx, kx, s.y, scale, rival.def, {
      tilt: Math.sin(rival.wobble) * 0.4,
      boosting: rival.boost > 0,
      shield: rival.shield > 0,
      spin: rival.spin > 0 ? rival.spin : 0,
      number: state.rivals.indexOf(rival) + 1,
    });
    if (scale > 0.22) {
      ctx.fillStyle = "rgba(8,12,28,0.72)";
      const label = rival.name;
      ctx.font = `800 ${Math.max(11, 17 * scale)}px system-ui, sans-serif`;
      const tw = ctx.measureText(label).width + 14;
      ctx.beginPath();
      ctx.roundRect(kx - tw / 2, s.y - 205 * scale, tw, 24 * scale + 6, 7);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(label, kx, s.y - 205 * scale + (24 * scale + 6) / 2);
    }
  }
}

function drawSeekers(ctx, state, position, drawn) {
  for (const seeker of state.seekers) {
    const z = ((seeker.progress % state.track.length) + state.track.length) % state.track.length;
    const seg = findDrawn(drawn, Math.floor(z / SEG_LEN));
    if (!seg) continue;
    const s = segScreenAt(seg, (z % SEG_LEN) / SEG_LEN);
    drawSeeker(ctx, s.x + seeker.lane * s.w, s.y - s.w * 0.22, clamp(s.w * 0.3, 8, 110), state.time);
  }
}

function drawSprite(ctx, kind, x, y, roadW, t) {
  const u = roadW / 900; // sprite unit
  if (u < 0.012) return;
  ctx.save();
  ctx.translate(x, y);
  if (kind === "lantern") {
    ctx.strokeStyle = "#2b2135"; ctx.lineWidth = Math.max(1, 7 * u);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -300 * u); ctx.stroke();
    const glow = ctx.createRadialGradient(0, -322 * u, 2, 0, -322 * u, 90 * u);
    glow.addColorStop(0, "rgba(255,214,120,0.95)"); glow.addColorStop(1, "rgba(255,160,60,0)");
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(0, -322 * u, 90 * u, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ffdf8e";
    ctx.beginPath(); ctx.ellipse(0, -322 * u, 34 * u, 44 * u, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#c0392b"; ctx.lineWidth = Math.max(1, 4 * u);
    ctx.beginPath(); ctx.ellipse(0, -322 * u, 34 * u, 44 * u, 0, 0, Math.PI * 2); ctx.stroke();
  } else if (kind === "palm") {
    ctx.strokeStyle = "#6d4c2f"; ctx.lineWidth = Math.max(1, 16 * u); ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(30 * u, -220 * u, 70 * u, -380 * u); ctx.stroke();
    ctx.strokeStyle = "#1e9e6a"; ctx.lineWidth = Math.max(1, 13 * u);
    for (let i = 0; i < 6; i++) {
      const a = -0.3 - i * 0.5;
      ctx.beginPath();
      ctx.moveTo(70 * u, -380 * u);
      ctx.quadraticCurveTo(70 * u + Math.cos(a) * 150 * u, -380 * u + Math.sin(a) * 110 * u - 40 * u,
        70 * u + Math.cos(a) * 240 * u, -380 * u + Math.sin(a) * 150 * u + 70 * u);
      ctx.stroke();
    }
  } else if (kind === "crate") {
    ctx.fillStyle = "#a9743c";
    ctx.fillRect(-70 * u, -120 * u, 140 * u, 120 * u);
    ctx.fillStyle = "#c98d4e";
    ctx.fillRect(-55 * u, -215 * u, 110 * u, 95 * u);
    ctx.strokeStyle = "#6d4c2f"; ctx.lineWidth = Math.max(1, 6 * u);
    ctx.strokeRect(-70 * u, -120 * u, 140 * u, 120 * u);
    ctx.strokeRect(-55 * u, -215 * u, 110 * u, 95 * u);
  } else if (kind === "stall") {
    ctx.fillStyle = "#7a4a2b"; ctx.fillRect(-110 * u, -150 * u, 220 * u, 150 * u);
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = i % 2 ? "#f4f6ff" : "#e63950";
      ctx.beginPath();
      ctx.moveTo(-140 * u + i * 56 * u, -150 * u);
      ctx.lineTo(-112 * u + i * 56 * u, -245 * u);
      ctx.lineTo(-84 * u + i * 56 * u, -245 * u);
      ctx.lineTo(-56 * u + i * 56 * u, -150 * u);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = "#ffd23f";
    for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc((-70 + i * 46) * u, -95 * u, 20 * u, 0, Math.PI * 2); ctx.fill(); }
  } else if (kind === "sign") {
    ctx.strokeStyle = "#2b2135"; ctx.lineWidth = Math.max(1, 9 * u);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -260 * u); ctx.stroke();
    ctx.fillStyle = "#1466c3";
    ctx.beginPath(); ctx.roundRect(-105 * u, -360 * u, 210 * u, 105 * u, 14 * u); ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.font = `900 ${Math.max(8, 52 * u)}px system-ui, sans-serif`;
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText("KART CUP", 0, -307 * u);
  } else if (kind === "gantry") {
    const gw = roadW * 1.28;
    ctx.fillStyle = "#232946";
    ctx.fillRect(-gw, -roadW * 0.62, roadW * 0.07, roadW * 0.62);
    ctx.fillRect(gw - roadW * 0.07, -roadW * 0.62, roadW * 0.07, roadW * 0.62);
    ctx.fillRect(-gw, -roadW * 0.78, gw * 2, roadW * 0.17);
    for (let i = 0; i < 16; i++) {
      ctx.fillStyle = i % 2 ? "#10131c" : "#ffffff";
      ctx.fillRect(-gw + (i * gw * 2) / 16, -roadW * 0.78, (gw * 2) / 16, roadW * 0.055);
    }
    ctx.fillStyle = "#ffd23f";
    ctx.font = `900 ${Math.max(10, roadW * 0.085)}px system-ui, sans-serif`;
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText("★ LANTERN HARBOR KART CUP ★", 0, -roadW * 0.685);
  } else if (kind === "lighthouse") {
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 ? "#e63950" : "#f4f6ff";
      const w0 = (150 - i * 13) * u;
      ctx.fillRect(-w0 / 2, -(i + 1) * 150 * u, w0, 150 * u);
    }
    ctx.fillStyle = "#232946"; ctx.fillRect(-62 * u, -985 * u, 124 * u, 85 * u);
    const beam = ctx.createRadialGradient(0, -942 * u, 4, 0, -942 * u, 260 * u);
    beam.addColorStop(0, "rgba(255,240,180,0.95)"); beam.addColorStop(1, "rgba(255,240,180,0)");
    ctx.fillStyle = beam;
    ctx.beginPath(); ctx.arc(0, -942 * u, 260 * u, 0, Math.PI * 2); ctx.fill();
  } else if (kind === "tower") {
    ctx.fillStyle = "#8d6e63"; ctx.fillRect(-95 * u, -620 * u, 190 * u, 620 * u);
    ctx.fillStyle = "#5d4037";
    ctx.beginPath(); ctx.moveTo(-130 * u, -620 * u); ctx.lineTo(0, -830 * u); ctx.lineTo(130 * u, -620 * u); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#ffe9a8";
    ctx.beginPath(); ctx.arc(0, -500 * u, 58 * u, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#232946"; ctx.lineWidth = Math.max(1, 7 * u);
    ctx.beginPath(); ctx.moveTo(0, -500 * u); ctx.lineTo(0, -545 * u);
    ctx.moveTo(0, -500 * u); ctx.lineTo(34 * u, -482 * u); ctx.stroke();
  }
  ctx.restore();
}

function drawSky(ctx, state) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H * 0.62);
  grad.addColorStop(0, "#2b2a6e");
  grad.addColorStop(0.45, "#7b3f8c");
  grad.addColorStop(0.78, "#e85d75");
  grad.addColorStop(1, "#ffb36b");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Sun low over the harbour, drifting against steering for parallax.
  const sunX = VIEW_W * 0.72 - state.player.lane * 40 - state.skyShift;
  const sun = ctx.createRadialGradient(sunX, 300, 10, sunX, 300, 240);
  sun.addColorStop(0, "rgba(255,246,201,1)");
  sun.addColorStop(0.25, "rgba(255,205,110,0.9)");
  sun.addColorStop(1, "rgba(255,150,80,0)");
  ctx.fillStyle = sun;
  ctx.fillRect(sunX - 260, 40, 520, 520);
  ctx.fillStyle = "#fff3c4";
  ctx.beginPath(); ctx.arc(sunX, 300, 62, 0, Math.PI * 2); ctx.fill();
  // Clouds
  ctx.fillStyle = "rgba(255,220,230,0.75)";
  for (const [cx, cy, s] of [[180, 110, 1], [520, 70, 0.7], [1010, 130, 1.15], [760, 180, 0.55]]) {
    const ox = cx - state.skyShift * 0.4;
    for (const [dx, dy, r] of [[0, 0, 46], [52, 8, 36], [-54, 10, 34], [8, -22, 34]]) {
      ctx.beginPath(); ctx.ellipse(ox + dx * s, cy + dy * s, r * s * 1.5, r * s * 0.62, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Mountain silhouettes and harbour water band.
  ctx.fillStyle = "#3a2d63";
  ctx.beginPath();
  ctx.moveTo(0, 392);
  const peaks = [0, 300, 150, 470, 250, 640, 190, 830, 290, 1030, 210, 1280];
  for (let i = 0; i < peaks.length; i += 2) ctx.lineTo(peaks[i], peaks[i + 1] + 90);
  ctx.lineTo(VIEW_W, 392); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#274b73";
  ctx.fillRect(0, 388, VIEW_W, 26);
  ctx.fillStyle = "rgba(255,220,160,0.55)";
  for (let i = 0; i < 26; i++) {
    const wx = (i * 173 + Math.sin(state.time * 1.4 + i) * 14) % VIEW_W;
    ctx.fillRect(wx, 394 + (i % 4) * 5, 34, 3);
  }
  // String of festival lanterns across the top.
  for (let i = 0; i <= 14; i++) {
    const lx = (i / 14) * VIEW_W;
    const ly = 26 + Math.sin((i / 14) * Math.PI) * 34;
    ctx.strokeStyle = "rgba(20,16,40,0.8)"; ctx.lineWidth = 2;
    if (i > 0) {
      const px = ((i - 1) / 14) * VIEW_W;
      const py = 26 + Math.sin(((i - 1) / 14) * Math.PI) * 34;
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(lx, ly); ctx.stroke();
    }
    ctx.fillStyle = ["#ff5d8f", "#ffd23f", "#37c978", "#29b6f6"][i % 4];
    ctx.beginPath(); ctx.ellipse(lx, ly + 16, 13, 17, 0, 0, Math.PI * 2); ctx.fill();
  }
}

function drawDriftSparks(ctx, x, y, charge, t) {
  const colors = ["#7ee7ff", "#ffd23f", "#ff7ad9"];
  const tier = charge > 1.5 ? 2 : charge > 0.75 ? 1 : 0;
  ctx.fillStyle = colors[tier];
  for (let i = 0; i < 22; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const sx = x + side * (92 + Math.random() * 46);
    const sy = y - Math.random() * 26;
    ctx.beginPath(); ctx.arc(sx, sy, 2.5 + Math.random() * 3.5, 0, Math.PI * 2); ctx.fill();
  }
  void t;
}

function drawSpeedLines(ctx, t) {
  ctx.strokeStyle = "rgba(255,255,255,0.5)";
  ctx.lineWidth = 3;
  for (let i = 0; i < 14; i++) {
    const side = i % 2 === 0 ? 0 : VIEW_W;
    const y = 90 + ((i * 97 + t * 900) % 520);
    const len = 60 + (i % 4) * 34;
    ctx.beginPath();
    ctx.moveTo(side, y);
    ctx.lineTo(side + (side === 0 ? len : -len), y + 14);
    ctx.stroke();
  }
}
