// Item roulette with comeback weighting, plus dropped peels and the
// seeker star that hunts the kart ahead. Items read before they hit:
// big floating boxes, a named HUD slot, and a warning arrow for seekers.
import { ITEMS } from "./config.js";

export function drawItemForPosition(position, fieldSize) {
  // Leaders draw defence; the back of the field draws comebacks.
  const back = (position - 1) / Math.max(1, fieldSize - 1); // 0 leader, 1 last
  const table = [
    ["peel", 26 - back * 14],
    ["bubble", 30 - back * 16],
    ["comet", 22 + back * 18],
    ["seeker", 12 + back * 26],
    ["triple", 4 + back * 22],
  ];
  let total = 0;
  for (const [, w] of table) total += w;
  let roll = Math.random() * total;
  for (const [key, w] of table) {
    roll -= w;
    if (roll <= 0) return key;
  }
  return "comet";
}

export function itemLabel(key) { return key ? ITEMS[key].label : "NO ITEM"; }

// A peel dropped on the racing line; spin whoever crosses it.
export function dropPeel(progress, lane, owner) {
  return { progress, lane, owner, born: performance.now() / 1000 };
}

// Seeker star: travels forward from its owner toward the kart ahead.
export function launchSeeker(ownerProgress, ownerLane) {
  return { progress: ownerProgress + 400, lane: ownerLane, speed: 17500, life: 6 };
}

export function drawItemBox(ctx, x, y, size, t, taken) {
  if (taken) return;
  const bob = Math.sin(t * 3.2 + x * 0.01) * size * 0.08;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.rotate(Math.sin(t * 2.1) * 0.14);
  const grad = ctx.createLinearGradient(-size / 2, -size / 2, size / 2, size / 2);
  grad.addColorStop(0, "#fff3b0"); grad.addColorStop(0.5, "#ffb03a"); grad.addColorStop(1, "#ff5d8f");
  ctx.fillStyle = grad;
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = Math.max(2, size * 0.06);
  const r = size * 0.18;
  ctx.beginPath();
  ctx.roundRect(-size / 2, -size / 2, size, size, r);
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#ffffff";
  ctx.font = `900 ${size * 0.62}px system-ui, sans-serif`;
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText("★", 0, size * 0.03);
  ctx.restore();
}

export function drawPeel(ctx, x, y, size) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = "#d7e94a";
  for (const a of [-0.9, -0.3, 0.3, 0.9]) {
    ctx.save(); ctx.rotate(a);
    ctx.beginPath();
    ctx.ellipse(0, -size * 0.32, size * 0.16, size * 0.36, 0, 0, Math.PI * 2);
    ctx.fill(); ctx.restore();
  }
  ctx.fillStyle = "#8a6d1f";
  ctx.beginPath(); ctx.arc(0, 0, size * 0.14, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

export function drawSeeker(ctx, x, y, size, t) {
  ctx.save();
  ctx.translate(x, y + Math.sin(t * 9) * size * 0.1);
  ctx.rotate(t * 6);
  ctx.fillStyle = "#ff7ad9";
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = Math.max(2, size * 0.07);
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? size * 0.55 : size * 0.24;
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const px = Math.cos(a) * r, py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
}
