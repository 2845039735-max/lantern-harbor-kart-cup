// HUD readable at a glance when shrunk: lap counter, position, timer,
// speedometer, item slot, standings tower, minimap and race banners.
import { VIEW_W, VIEW_H, TOTAL_LAPS, ITEMS, formatTime, clamp } from "./config.js";
import { roundRect } from "./karts.js";

function panel(ctx, x, y, w, h, fill = "rgba(10,14,34,0.78)") {
  ctx.fillStyle = fill;
  roundRect(ctx, x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.35)";
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 14); ctx.stroke();
}

export function drawHud(ctx, state) {
  const p = state.player;
  // Lap counter + position, top left, huge.
  panel(ctx, 22, 22, 300, 118);
  ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#ffd23f";
  ctx.font = "900 52px system-ui, sans-serif";
  ctx.fillText(`LAP ${Math.min(p.lap, TOTAL_LAPS)}/${TOTAL_LAPS}`, 40, 78);
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 40px system-ui, sans-serif";
  ctx.fillText(`POS ${state.position}/8`, 40, 126);
  // Timer + best lap, top centre.
  panel(ctx, VIEW_W / 2 - 150, 22, 300, 84);
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 42px ui-monospace, monospace";
  ctx.fillText(formatTime(state.raceTime), VIEW_W / 2, 68);
  ctx.fillStyle = "#9fd8ff";
  ctx.font = "700 21px system-ui, sans-serif";
  ctx.fillText(p.bestLap ? `BEST LAP ${formatTime(p.bestLap)}` : "3 LAPS · 8 KARTS · ITEMS ON", VIEW_W / 2, 96);
  // Item slot, top right.
  panel(ctx, VIEW_W - 322, 22, 300, 118);
  ctx.fillStyle = "#9fd8ff";
  ctx.font = "800 20px system-ui, sans-serif";
  ctx.fillText("ITEM  [SPACE / CLICK]", VIEW_W - 172, 50);
  if (state.roulette > 0) {
    const keys = Object.keys(ITEMS);
    const key = keys[Math.floor(state.time * 14) % keys.length];
    drawItemSlot(ctx, key, VIEW_W - 172, 96, true);
  } else if (p.item) {
    drawItemSlot(ctx, p.item, VIEW_W - 172, 96, false);
    if (p.itemCharges > 1) {
      ctx.fillStyle = "#ffd23f";
      ctx.font = "900 30px system-ui, sans-serif";
      ctx.fillText(`×${p.itemCharges}`, VIEW_W - 62, 106);
    }
  } else {
    ctx.fillStyle = "rgba(255,255,255,0.55)";
    ctx.font = "900 30px system-ui, sans-serif";
    ctx.fillText("drive through ★", VIEW_W - 172, 104);
  }
  // Speedometer, bottom right.
  const kmh = Math.round((p.speed / 11800) * 148);
  panel(ctx, VIEW_W - 282, VIEW_H - 132, 260, 110);
  ctx.textAlign = "center";
  ctx.fillStyle = p.boost > 0 ? "#ffb03a" : "#ffffff";
  ctx.font = "900 62px system-ui, sans-serif";
  ctx.fillText(String(kmh), VIEW_W - 172, VIEW_H - 62);
  ctx.fillStyle = "#9fd8ff";
  ctx.font = "800 22px system-ui, sans-serif";
  ctx.fillText(p.boost > 0 ? "km/h  BOOST!" : "km/h", VIEW_W - 172, VIEW_H - 34);
  // Drift charge meter, bottom left.
  panel(ctx, 22, VIEW_H - 132, 300, 110);
  ctx.textAlign = "left";
  ctx.fillStyle = "#9fd8ff";
  ctx.font = "800 21px system-ui, sans-serif";
  ctx.fillText("DRIFT BOOST  [SHIFT + ◀▶]", 40, VIEW_H - 96);
  const charge = clamp(p.driftCharge / 2.2, 0, 1);
  ctx.fillStyle = "rgba(255,255,255,0.18)";
  roundRect(ctx, 40, VIEW_H - 82, 264, 26, 13); ctx.fill();
  ctx.fillStyle = p.driftCharge > 1.5 ? "#ff7ad9" : p.driftCharge > 0.75 ? "#ffd23f" : "#7ee7ff";
  if (charge > 0) { roundRect(ctx, 40, VIEW_H - 82, 264 * charge, 26, 13); ctx.fill(); }
  ctx.fillStyle = "#ffffff";
  ctx.font = "800 20px system-ui, sans-serif";
  ctx.fillText(p.shield > 0 ? "◯ BUBBLE SHIELD UP" : p.slipstream > 0.4 ? "≈ SLIPSTREAM CHARGING" : "WASD / ◀▲▼▶ drive · mouse steers", 40, VIEW_H - 34);
  drawStandings(ctx, state);
  drawMinimap(ctx, state);
  if (state.banner && state.bannerUntil > state.time) drawBanner(ctx, state.banner, state.bannerSub);
  if (state.phase === "countdown") drawCountdown(ctx, state);
  if (state.phase === "title") drawTitle(ctx, state);
  if (state.phase === "finished") drawResults(ctx, state);
  if (state.seekerWarning) {
    ctx.fillStyle = "rgba(255,60,90,0.92)";
    ctx.font = "900 34px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("⚠ SEEKER STAR BEHIND YOU ⚠", VIEW_W / 2, 150);
  }
}

function drawItemSlot(ctx, key, cx, cy, spinning) {
  const item = ITEMS[key];
  ctx.fillStyle = item.color;
  ctx.beginPath(); ctx.arc(cx - 112, cy - 12, 25, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#18202e";
  ctx.font = "900 30px system-ui, sans-serif";
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(item.icon, cx - 112, cy - 11);
  ctx.fillStyle = spinning ? "#ffd23f" : "#ffffff";
  ctx.font = "900 25px system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText(item.label, cx - 78, cy - 12);
  ctx.textBaseline = "alphabetic";
}

function drawStandings(ctx, state) {
  const order = state.standings;
  panel(ctx, 22, 158, 196, 34 + order.length * 30);
  ctx.textAlign = "left";
  ctx.fillStyle = "#9fd8ff";
  ctx.font = "800 18px system-ui, sans-serif";
  ctx.fillText("STANDINGS", 38, 184);
  order.forEach((entry, i) => {
    const y = 212 + i * 30;
    ctx.fillStyle = entry.color;
    ctx.beginPath(); ctx.arc(48, y - 6, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = entry.isPlayer ? "#ffd23f" : "#ffffff";
    ctx.font = `${entry.isPlayer ? "900" : "700"} 21px system-ui, sans-serif`;
    ctx.fillText(`${i + 1}. ${entry.name}`, 66, y);
  });
}

function drawMinimap(ctx, state) {
  const cx = VIEW_W - 128, cy = 262, rx = 88, ry = 66;
  panel(ctx, cx - 108, cy - 92, 216, 184, "rgba(10,14,34,0.62)");
  ctx.strokeStyle = "rgba(255,255,255,0.85)";
  ctx.lineWidth = 7;
  ctx.beginPath();
  for (let i = 0; i <= 60; i++) {
    const a = (i / 60) * Math.PI * 2;
    const wob = 1 + Math.sin(a * 3) * 0.16;
    const px = cx + Math.cos(a) * rx * wob * 0.82;
    const py = cy + Math.sin(a) * ry * wob;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath(); ctx.stroke();
  const dot = (progress, color, r) => {
    const frac = ((progress % state.track.length) + state.track.length) % state.track.length / state.track.length;
    const a = frac * Math.PI * 2 - Math.PI / 2;
    const wob = 1 + Math.sin(a * 3) * 0.16;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * rx * wob * 0.82, cy + Math.sin(a) * ry * wob, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#10131c"; ctx.lineWidth = 2; ctx.stroke();
  };
  for (const rival of state.rivals) dot(rival.progress, rival.def.color, 7);
  dot(state.player.progress, "#ffd23f", 10);
  ctx.fillStyle = "#9fd8ff";
  ctx.font = "800 17px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("HARBOR CIRCUIT", cx, cy + 84);
}

function drawBanner(ctx, text, sub) {
  ctx.textAlign = "center";
  ctx.fillStyle = "rgba(10,14,34,0.72)";
  roundRect(ctx, VIEW_W / 2 - 340, 196, 680, sub ? 118 : 88, 18); ctx.fill();
  ctx.fillStyle = "#ffd23f";
  let bannerSize = 54;
  ctx.font = `900 ${bannerSize}px system-ui, sans-serif`;
  while (ctx.measureText(text).width > 640 && bannerSize > 30) {
    bannerSize -= 3;
    ctx.font = `900 ${bannerSize}px system-ui, sans-serif`;
  }
  ctx.fillText(text, VIEW_W / 2, 258);
  if (sub) {
    ctx.fillStyle = "#ffffff";
    ctx.font = "700 26px system-ui, sans-serif";
    ctx.fillText(sub, VIEW_W / 2, 296);
  }
}

function drawCountdown(ctx, state) {
  const n = Math.ceil(state.countdown);
  const label = state.countdown <= 0.15 ? "GO!" : String(Math.min(3, Math.max(1, n)));
  ctx.textAlign = "center";
  ctx.fillStyle = "rgba(10,14,34,0.55)";
  ctx.beginPath(); ctx.arc(VIEW_W / 2, 300, 104, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = label === "GO!" ? "#37c978" : "#ffd23f";
  ctx.font = "900 96px system-ui, sans-serif";
  ctx.fillText(label, VIEW_W / 2, 334);
  ctx.fillStyle = "#ffffff";
  ctx.font = "800 27px system-ui, sans-serif";
  ctx.fillText("8 karts on the grid · hold W / ▲ to launch", VIEW_W / 2, 448);
}

function drawTitle(ctx, state) {
  ctx.fillStyle = "rgba(8,10,30,0.42)";
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffd23f";
  ctx.font = "900 84px system-ui, sans-serif";
  ctx.fillText("LANTERN HARBOR", VIEW_W / 2, 208);
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 84px system-ui, sans-serif";
  ctx.fillText("KART CUP", VIEW_W / 2, 296);
  ctx.font = "700 30px system-ui, sans-serif";
  ctx.fillStyle = "#cfe9ff";
  ctx.fillText("3 laps · 8 karts · item boxes · drift boost · pier shortcut", VIEW_W / 2, 352);
  panel(ctx, VIEW_W / 2 - 330, 392, 660, 150);
  ctx.fillStyle = "#ffffff";
  ctx.font = "700 27px system-ui, sans-serif";
  ctx.fillText("WASD / arrows drive · mouse steers, click uses item", VIEW_W / 2, 442);
  ctx.fillText("SHIFT drift · SPACE item · M mute · R restart", VIEW_W / 2, 482);
  ctx.fillStyle = "#37c978";
  ctx.font = "900 36px system-ui, sans-serif";
  if (Math.floor(state.time * 2) % 2 === 0) ctx.fillText("PRESS ENTER OR CLICK TO RACE", VIEW_W / 2, 592);
}

function drawResults(ctx, state) {
  ctx.fillStyle = "rgba(8,10,30,0.55)";
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = "center";
  const pos = state.finalPosition;
  ctx.fillStyle = pos === 1 ? "#ffd23f" : "#ffffff";
  ctx.font = "900 92px system-ui, sans-serif";
  ctx.fillText(pos === 1 ? "🏆 YOU WIN!" : `FINISHED ${pos}${["st", "nd", "rd"][pos - 1] || "th"}`, VIEW_W / 2, 210);
  ctx.font = "800 34px system-ui, sans-serif";
  ctx.fillStyle = "#cfe9ff";
  ctx.fillText(`Crossed the finish ${pos === 1 ? "FIRST" : ""} · time ${formatTime(state.raceTime)} · best lap ${formatTime(state.player.bestLap || state.raceTime)}`, VIEW_W / 2, 268);
  panel(ctx, VIEW_W / 2 - 280, 308, 560, 44 + state.standings.length * 40);
  state.standings.forEach((entry, i) => {
    const y = 356 + i * 40;
    ctx.fillStyle = entry.color;
    ctx.beginPath(); ctx.arc(VIEW_W / 2 - 210, y - 8, 12, 0, Math.PI * 2); ctx.fill();
    ctx.textAlign = "left";
    ctx.fillStyle = entry.isPlayer ? "#ffd23f" : "#ffffff";
    ctx.font = `${entry.isPlayer ? "900" : "700"} 30px system-ui, sans-serif`;
    ctx.fillText(`${i + 1}. ${entry.name}${entry.isPlayer ? "  ← YOU" : ""}`, VIEW_W / 2 - 182, y);
    ctx.textAlign = "center";
  });
  ctx.fillStyle = "#37c978";
  ctx.font = "900 34px system-ui, sans-serif";
  ctx.fillText("PRESS R OR ENTER TO RACE AGAIN", VIEW_W / 2, 690);
}
