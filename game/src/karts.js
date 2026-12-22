// Kart drawing (rear chase view) and rival AI: racing lines, rubber-band
// pace, item use and spin-outs. Every kart reads by colour at a glance.
import { MAX_SPEED, clamp } from "./config.js";

export function makeRival(def, gridSlot) {
  return {
    def,
    name: def.name,
    // Grid: two columns, staggered rows ahead of the player.
    progress: 900 + gridSlot * 620,
    lane: gridSlot % 2 === 0 ? -0.42 : 0.42,
    laneTarget: gridSlot % 2 === 0 ? -0.42 : 0.42,
    speed: 0,
    spin: 0,
    shield: 0,
    boost: 0,
    finished: false,
    finishTime: null,
    wobble: Math.random() * Math.PI * 2,
    itemTimer: 6 + Math.random() * 9,
  };
}

export function updateRival(rival, dt, playerProgress, raceTime, trackLength, totalLaps) {
  if (rival.finished) { rival.speed = Math.max(0, rival.speed - 4000 * dt); }
  const gap = rival.progress - playerProgress;
  // Gentle rubber-banding keeps the pack in sight without teleporting.
  let pace = MAX_SPEED * rival.def.skill;
  if (gap > 26000) pace *= 0.94;
  if (gap < -26000) pace *= 1.045;
  if (rival.boost > 0) { rival.boost -= dt; pace *= 1.32; }
  if (rival.spin > 0) { rival.spin -= dt; pace *= 0.22; }
  if (rival.shield > 0) rival.shield -= dt;
  rival.speed += clamp(pace - rival.speed, -9000 * dt, 5200 * dt);
  rival.progress += rival.speed * dt;
  rival.wobble += dt * 0.7;
  // Racing line: drift toward a slowly moving target lane, avoid edges.
  rival.laneTarget = clamp(Math.sin(rival.wobble) * 0.62, -0.78, 0.78);
  rival.lane += clamp(rival.laneTarget - rival.lane, -dt * 0.55, dt * 0.55);
  rival.itemTimer -= dt;
  if (!rival.finished && rival.progress >= totalLaps * trackLength) {
    rival.finished = true;
    rival.finishTime = raceTime;
  }
  return rival.itemTimer <= 0;
}

export function rivalUsesItem(rival) {
  rival.itemTimer = 7 + Math.random() * 10;
  const roll = Math.random();
  if (roll < 0.45) { rival.boost = 1.6; return "boost"; }
  if (roll < 0.7) { rival.shield = 6; return "shield"; }
  return "peel";
}

// Rear-view kart: wide rear tyres, seat, driver helmet, exhaust flames.
// scale ~1 at the player's own kart size on a 1280x720 canvas.
export function drawKart(ctx, x, y, scale, def, opts = {}) {
  const w = 230 * scale;
  const h = 150 * scale;
  const tilt = opts.tilt || 0;
  const spinAngle = opts.spin ? Math.sin(opts.spin * 22) * 0.9 : 0;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt * 0.06 + spinAngle);
  // Shadow
  ctx.fillStyle = "rgba(10,16,40,0.35)";
  ctx.beginPath(); ctx.ellipse(0, 4 * scale, w * 0.56, h * 0.13, 0, 0, Math.PI * 2); ctx.fill();
  // Boost flames
  if (opts.boosting) {
    for (const side of [-1, 1]) {
      const fx = side * w * 0.20;
      const flame = (46 + Math.random() * 34) * scale;
      const grad = ctx.createLinearGradient(fx, 0, fx, flame);
      grad.addColorStop(0, "#fff6c9"); grad.addColorStop(0.4, "#ffb03a"); grad.addColorStop(1, "rgba(255,70,40,0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(fx - 13 * scale, -h * 0.10);
      ctx.lineTo(fx + 13 * scale, -h * 0.10);
      ctx.lineTo(fx, flame);
      ctx.closePath(); ctx.fill();
    }
  }
  // Rear tyres
  for (const side of [-1, 1]) {
    const tx = side * w * 0.42;
    ctx.fillStyle = "#15181f";
    roundRect(ctx, tx - w * 0.13, -h * 0.52, w * 0.26, h * 0.52, 14 * scale); ctx.fill();
    ctx.fillStyle = "#2c313c";
    roundRect(ctx, tx - w * 0.09, -h * 0.47, w * 0.18, h * 0.42, 10 * scale); ctx.fill();
    ctx.fillStyle = "#cfd6e4";
    ctx.beginPath(); ctx.arc(tx, -h * 0.26, w * 0.055, 0, Math.PI * 2); ctx.fill();
  }
  // Chassis and rear wing
  ctx.fillStyle = def.color;
  roundRect(ctx, -w * 0.40, -h * 0.62, w * 0.80, h * 0.42, 18 * scale); ctx.fill();
  ctx.fillStyle = "rgba(0,0,0,0.18)";
  roundRect(ctx, -w * 0.40, -h * 0.34, w * 0.80, h * 0.14, 10 * scale); ctx.fill();
  ctx.fillStyle = def.suit;
  roundRect(ctx, -w * 0.46, -h * 0.86, w * 0.92, h * 0.13, 8 * scale); ctx.fill();
  ctx.fillRect(-w * 0.30, -h * 0.78, w * 0.07, h * 0.22);
  ctx.fillRect(w * 0.23, -h * 0.78, w * 0.07, h * 0.22);
  // Exhausts
  ctx.fillStyle = "#9aa4b5";
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.arc(side * w * 0.20, -h * 0.13, w * 0.045, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#39404d";
    ctx.beginPath(); ctx.arc(side * w * 0.20, -h * 0.13, w * 0.028, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#9aa4b5";
  }
  // Seat, driver torso, arms to the wheel
  ctx.fillStyle = "#20242e";
  roundRect(ctx, -w * 0.24, -h * 0.98, w * 0.48, h * 0.52, 16 * scale); ctx.fill();
  ctx.fillStyle = def.suit;
  roundRect(ctx, -w * 0.19, -h * 0.94, w * 0.38, h * 0.40, 14 * scale); ctx.fill();
  ctx.strokeStyle = def.suit;
  ctx.lineWidth = 13 * scale; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(-w * 0.17, -h * 0.82); ctx.lineTo(-w * 0.30, -h * 0.62); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(w * 0.17, -h * 0.82); ctx.lineTo(w * 0.30, -h * 0.62); ctx.stroke();
  // Helmet with stripe and visor hint
  ctx.fillStyle = def.color;
  ctx.beginPath(); ctx.arc(0, -h * 1.08, w * 0.175, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath(); ctx.arc(0, -h * 1.08, w * 0.175, Math.PI * 1.15, Math.PI * 1.85); ctx.fill();
  ctx.fillStyle = def.suit;
  ctx.fillRect(-w * 0.035, -h * 1.255, w * 0.07, h * 0.30);
  // Number roundel on the back
  ctx.fillStyle = "#ffffff";
  ctx.beginPath(); ctx.arc(0, -h * 0.72, w * 0.085, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#18202e";
  ctx.font = `900 ${Math.max(9, 30 * scale)}px system-ui, sans-serif`;
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(String(opts.number ?? 8), 0, -h * 0.71);
  // Bubble shield
  if (opts.shield) {
    ctx.strokeStyle = "rgba(126,231,255,0.9)";
    ctx.lineWidth = 4 * scale;
    ctx.fillStyle = "rgba(126,231,255,0.14)";
    ctx.beginPath(); ctx.ellipse(0, -h * 0.62, w * 0.62, h * 0.78, 0, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}

export function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}
