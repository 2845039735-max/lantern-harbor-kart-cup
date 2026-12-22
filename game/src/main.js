// Lantern Harbor Kart Cup — race state, input, physics and item effects.
// Drive: WASD/arrows or mouse. Drift: SHIFT. Item: SPACE or click.
// Three laps against seven rivals; cross the finish first to win.
import { RACERS, TOTAL_LAPS, MAX_SPEED, BOOST_SPEED, SEG_LEN, clamp } from "./config.js";
import { buildTrack, segmentAt, itemBoxRows, boostPads, curvePush } from "./track.js";
import { makeRival, updateRival, rivalUsesItem } from "./karts.js";
import { drawItemForPosition, dropPeel, launchSeeker } from "./items.js";
import { SoundBank } from "./audio.js";
import { drawScene } from "./render.js";
import { drawHud } from "./hud.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const sound = new SoundBank();
const keys = new Set();
let mouseSteer = 0;
let mouseActive = false;

function freshState() {
  const track = buildTrack();
  return {
    track,
    boxes: itemBoxRows(track),
    pads: boostPads(track),
    peels: [],
    seekers: [],
    playerDef: RACERS[0],
    player: {
      progress: 0, lane: 0, speed: 0, steerVisual: 0,
      lap: 1, lapStart: 0, bestLap: null,
      item: null, itemCharges: 0, boost: 0, shield: 0, spin: 0,
      driftCharge: 0, driftDir: 0, slipstream: 0, finished: false,
    },
    rivals: RACERS.slice(1).map((def, i) => makeRival(def, i)),
    phase: "title", // title | countdown | race | finished
    countdown: 3.2,
    raceTime: 0,
    time: 0,
    skyShift: 0,
    position: 8,
    standings: [],
    finalPosition: null,
    roulette: 0,
    banner: null, bannerSub: null, bannerUntil: 0,
    seekerWarning: false,
    lastCountdownBeep: 4,
    shot: null,
  };
}

let state = freshState();
computeStandings();

function banner(text, sub, seconds = 2.4) {
  state.banner = text;
  state.bannerSub = sub;
  state.bannerUntil = state.time + seconds;
}

function computeStandings() {
  const entries = [
    { name: "YOU", color: state.playerDef.color, progress: state.player.progress, isPlayer: true, finished: state.player.finished },
    ...state.rivals.map((r) => ({ name: r.name, color: r.def.color, progress: r.progress, isPlayer: false, finished: r.finished })),
  ];
  entries.sort((a, b) => b.progress - a.progress);
  state.standings = entries;
  state.position = entries.findIndex((e) => e.isPlayer) + 1;
}

function startRace() {
  const shot = state.shot;
  state = freshState();
  state.shot = shot;
  state.phase = "countdown";
  state.countdown = 3.2;
  computeStandings();
  sound.ensure();
  sound.startEngine();
}

function useItem() {
  const p = state.player;
  if (state.phase !== "race" || !p.item || state.roulette > 0) return;
  const key = p.item;
  if (key === "comet" || key === "triple") {
    p.boost = Math.max(p.boost, 1.9);
    sound.boost();
    banner("★ COMET BOOST!", null, 1.1);
  } else if (key === "bubble") {
    p.shield = 9;
    sound.shieldPop();
    banner("◯ BUBBLE SHIELD UP", "Blocks one hit", 1.4);
  } else if (key === "seeker") {
    state.seekers.push(launchSeeker(p.progress, p.lane));
    sound.boost();
    banner("✦ SEEKER STAR AWAY!", "Hunting the kart ahead", 1.4);
  } else if (key === "peel") {
    state.peels.push(dropPeel(p.progress - 500, p.lane, "player"));
    sound.pickup();
    banner("◐ SLIP PEEL DROPPED", null, 1.1);
  }
  p.itemCharges -= 1;
  if (p.itemCharges <= 0) p.item = null;
}

function hitPlayer(source) {
  const p = state.player;
  if (p.shield > 0) {
    p.shield = 0;
    sound.shieldPop();
    banner("◯ SHIELD BLOCKED IT!", source, 1.6);
    return;
  }
  if (p.spin > 0) return;
  p.spin = 1.15;
  p.speed *= 0.32;
  p.driftCharge = 0;
  sound.hit();
  banner("💫 SPUN OUT!", source, 1.6);
}

function updatePlayer(dt) {
  const p = state.player;
  const seg = segmentAt(state.track, p.progress % state.track.length);
  const speedRatio = p.speed / MAX_SPEED;
  let steer = 0;
  if (keys.has("arrowleft") || keys.has("a")) steer -= 1;
  if (keys.has("arrowright") || keys.has("d")) steer += 1;
  if (steer === 0 && mouseActive) steer = mouseSteer;
  p.steerVisual += clamp(steer - p.steerVisual, -dt * 7, dt * 7);

  const drifting = (keys.has("shift")) && steer !== 0 && p.speed > MAX_SPEED * 0.42 && p.spin <= 0;
  if (drifting) {
    if (p.driftDir === 0) p.driftDir = steer;
    const before = p.driftCharge;
    p.driftCharge = Math.min(2.4, p.driftCharge + dt);
    if ((before < 0.75 && p.driftCharge >= 0.75) || (before < 1.5 && p.driftCharge >= 1.5)) {
      sound.driftTier(p.driftCharge > 1.5 ? 2 : 1);
    }
    p.lane += p.driftDir * dt * 0.85;
  } else {
    if (p.driftCharge >= 0.75 && state.phase === "race") {
      p.boost = Math.max(p.boost, p.driftCharge > 1.5 ? 1.7 : 1.0);
      sound.boost();
      banner(p.driftCharge > 1.5 ? "★★ PINK DRIFT BOOST!" : "★ DRIFT BOOST!", null, 1.1);
    }
    p.driftCharge = 0;
    p.driftDir = 0;
    p.lane += steer * dt * (2.05 - speedRatio * 0.75);
  }
  // Corners push the kart wide; steering against them is the racing line.
  p.lane -= curvePush(seg.curve, speedRatio) * dt * 0.16;
  p.lane = clamp(p.lane, -1.85, 1.85);
  state.skyShift = clamp(state.skyShift + seg.curve * speedRatio * dt * 14, -160, 160);

  const offRoad = Math.abs(p.lane) > 1.02;
  let top = p.boost > 0 ? BOOST_SPEED : MAX_SPEED;
  if (offRoad && p.boost <= 0) top = MAX_SPEED * 0.46;
  if (p.spin > 0) { p.spin -= dt; top = MAX_SPEED * 0.25; }
  if (p.boost > 0) p.boost -= dt;
  if (p.shield > 0) p.shield -= dt;

  const throttle = keys.has("arrowup") || keys.has("w") || mouseActive;
  const brake = keys.has("arrowdown") || keys.has("s");
  if (state.phase === "race") {
    if (throttle) p.speed += (p.boost > 0 ? 9500 : 6800) * dt;
    else p.speed -= 2600 * dt;
    if (brake) p.speed -= 10500 * dt;
    p.speed -= p.speed * 0.16 * dt;
    p.speed = clamp(p.speed, brake ? -2600 : 0, top + 900);
    if (p.speed > top) p.speed = Math.max(top, p.speed - 5200 * dt);
    p.progress += p.speed * dt;
  }
  sound.setEngine(clamp(p.speed / BOOST_SPEED, 0, 1), p.boost > 0);
}

function checkPickupsAndHazards() {
  const p = state.player;
  const lapZ = ((p.progress % state.track.length) + state.track.length) % state.track.length;
  const segIndex = Math.floor(lapZ / SEG_LEN);
  // Item boxes.
  if (!p.item && state.roulette <= 0) {
    for (const row of state.boxes) {
      if (Math.abs(row.seg - segIndex) > 1) continue;
      row.lanes.forEach((lane, i) => {
        if (row.taken.has(i) || Math.abs(p.lane - lane) > 0.30) return;
        row.taken.add(i);
        state.roulette = 0.95;
        sound.pickup();
        setTimeout(() => { if (!state.player.item) row.taken.delete(i); }, 9000);
      });
    }
  }
  // Boost pads, including the narrow pier shortcut lane.
  for (const pad of state.pads) {
    if (pad.seg === segIndex && Math.abs(p.lane - pad.lane) < 0.34 && p.speed > 2500) {
      if (p.boost < 1.1) {
        p.boost = pad.shortcut ? 1.9 : 1.4;
        sound.boost();
        banner(pad.shortcut ? "» PIER SHORTCUT BOOST!" : "» BOOST PAD!", pad.shortcut ? "The risky lane pays off" : null, 1.3);
      }
    }
  }
  // Peels.
  state.peels = state.peels.filter((peel) => {
    const rel = p.progress - peel.progress;
    if (peel.owner !== "player" && Math.abs(rel) < 320 && Math.abs(p.lane - peel.lane) < 0.34) {
      hitPlayer("A slip peel on the racing line");
      return false;
    }
    return Math.abs(rel) < state.track.length * 0.6;
  });
  // Kart-to-kart bumps and slipstream.
  let slip = false;
  for (const rival of state.rivals) {
    const rel = rival.progress - p.progress;
    if (Math.abs(rel) < 430 && Math.abs(rival.lane - p.lane) < 0.40) {
      p.speed = Math.min(p.speed, rival.speed + 900);
      p.lane += (p.lane < rival.lane ? -1 : 1) * 0.045;
      rival.lane += (rival.lane < p.lane ? -1 : 1) * 0.03;
    }
    if (rel > 900 && rel < 2900 && Math.abs(rival.lane - p.lane) < 0.30 && p.speed > MAX_SPEED * 0.55) slip = true;
  }
  if (slip && p.boost <= 0) {
    p.slipstream += 1 / 60;
    if (p.slipstream > 1.25) {
      p.slipstream = 0;
      p.boost = 1.25;
      sound.boost();
      banner("≈ SLIPSTREAM BOOST!", null, 1.2);
    }
  } else {
    p.slipstream = Math.max(0, p.slipstream - 1 / 40);
  }
}

function updateSeekers(dt) {
  const p = state.player;
  state.seekers = state.seekers.filter((seeker) => {
    seeker.life -= dt;
    seeker.progress += seeker.speed * dt;
    // Home toward the nearest rival ahead of the seeker.
    let target = null;
    for (const rival of state.rivals) {
      if (rival.progress > seeker.progress - 200 && (!target || rival.progress < target.progress)) target = rival;
    }
    if (target) {
      seeker.lane += clamp(target.lane - seeker.lane, -dt * 1.6, dt * 1.6);
      if (Math.abs(target.progress - seeker.progress) < 420 && Math.abs(target.lane - seeker.lane) < 0.45) {
        if (target.shield > 0) { target.shield = 0; banner(`◯ ${target.name} BLOCKED THE SEEKER`, null, 1.5); }
        else { target.spin = 1.3; banner(`✦ SEEKER HIT ${target.name}!`, "They spin exactly once", 1.7); }
        sound.hit();
        return false;
      }
    }
    return seeker.life > 0 && seeker.progress - p.progress < 60000;
  });
}

function update(dt) {
  state.time += dt;
  if (state.phase === "countdown") {
    state.countdown -= dt;
    const beep = Math.ceil(state.countdown);
    if (beep !== state.lastCountdownBeep && beep >= 0 && beep <= 3) {
      state.lastCountdownBeep = beep;
      sound.countdown(beep === 0);
    }
    updatePlayer(dt);
    if (state.countdown <= 0) {
      state.phase = "race";
      state.raceTime = 0;
      state.player.lapStart = 0;
      banner("GO!", "First to the finish after 3 laps wins", 1.6);
    }
    computeStandings();
    return;
  }
  if (state.phase !== "race") { updatePlayer(0); return; }
  state.raceTime += dt;
  if (state.roulette > 0) {
    state.roulette -= dt;
    if (state.roulette <= 0) {
      computeStandings();
      const key = drawItemForPosition(state.position, 8);
      state.player.item = key;
      state.player.itemCharges = key === "triple" ? 3 : 1;
      sound.itemReady();
    }
  }
  updatePlayer(dt);
  for (const rival of state.rivals) {
    const wantsItem = updateRival(rival, dt, state.player.progress, state.raceTime, state.track.length, TOTAL_LAPS);
    if (wantsItem && !rival.finished) {
      const used = rivalUsesItem(rival);
      if (used === "peel") state.peels.push(dropPeel(rival.progress - 500, rival.lane, rival.name));
    }
    // Rivals also collect from item rows (visual only: boxes refresh).
    void rival;
  }
  checkPickupsAndHazards();
  updateSeekers(dt);
  // Lap counting and finish.
  const p = state.player;
  const lapNow = Math.floor(p.progress / state.track.length) + 1;
  if (lapNow > p.lap && p.progress < TOTAL_LAPS * state.track.length) {
    const lapTime = state.raceTime - p.lapStart;
    if (!p.bestLap || lapTime < p.bestLap) p.bestLap = lapTime;
    p.lapStart = state.raceTime;
    p.lap = lapNow;
    for (const row of state.boxes) row.taken.clear();
    sound.lap();
    banner(lapNow === TOTAL_LAPS ? "🏁 FINAL LAP!" : `LAP ${lapNow}/${TOTAL_LAPS}`, `Last lap ${lapTime.toFixed(1)}s`, 2.0);
  }
  if (p.progress >= TOTAL_LAPS * state.track.length && !p.finished) {
    p.finished = true;
    const lapTime = state.raceTime - p.lapStart;
    if (!p.bestLap || lapTime < p.bestLap) p.bestLap = lapTime;
    computeStandings();
    state.finalPosition = state.position;
    state.phase = "finished";
    sound.fanfare();
    sound.stopEngine();
  }
  computeStandings();
}

// ---- Screenshot poses: deterministic race moments for the dossier ----
function applyShot(name) {
  state.shot = name;
  const L = state.track.length;
  const p = state.player;
  state.phase = "race";
  state.time = 12.34;
  const place = (offsets) => {
    state.rivals.forEach((rival, i) => {
      rival.progress = p.progress + offsets[i];
      rival.lane = [-0.45, 0.42, -0.15, 0.62, -0.68, 0.18, 0.80][i];
      rival.speed = MAX_SPEED * 0.9;
    });
  };
  if (name === "grid") {
    p.progress = 0; p.lane = 0; p.speed = 5200; p.lap = 1;
    state.raceTime = 0.4;
    place([1250, 1850, 2550, 3250, 4050, 4900, 5800]);
    banner("GO! — 8 KARTS ON THE GRID", "3 laps · items on · first to the finish wins", 99);
  } else if (name === "race") {
    p.progress = L + L * 0.438; p.lane = -0.18; p.speed = 12400; p.lap = 2;
    p.boost = 1.2; p.driftCharge = 1.7; p.item = "comet"; p.itemCharges = 1; p.bestLap = 58.42;
    state.raceTime = 83.17;
    place([5200, 2600, -1800, -3400, -5600, -8200, -11500]);
    banner("LAP 2/3 — DRIFT BOOST!", "Item boxes ahead: drive through ★", 99);
  } else if (name === "item") {
    p.progress = 2 * L + L * 0.205; p.lane = 0.55; p.speed = 13100; p.lap = 3;
    p.shield = 6; p.item = "seeker"; p.itemCharges = 1; p.bestLap = 56.08; p.slipstream = 0.9;
    state.raceTime = 141.63;
    place([3600, -2600, -4800, -7200, -9800, -12900, -16400]);
    state.peels.push(dropPeel(p.progress + 3400, -0.3, "MIRA"));
    banner("FINAL LAP — PIER SHORTCUT »", "Bubble shield up · seeker star ready", 99);
  } else if (name === "finish") {
    p.progress = TOTAL_LAPS * L - 2100; p.lane = 0.05; p.speed = 12800; p.lap = 3;
    p.boost = 1.4; p.item = "bubble"; p.itemCharges = 1; p.bestLap = 55.71;
    state.raceTime = 174.28;
    place([-2900, -4600, -6800, -9300, -12400, -15800, -19700]);
    banner("🏁 FINISH — YOU'RE FIRST!", "Crossing the line ahead of all 7 rivals", 99);
  }
  computeStandings();
}

const shotParam = window.__SHOT__ || new URLSearchParams(location.search).get("shot");
if (shotParam) applyShot(shotParam);

window.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) event.preventDefault();
  if (key === "shift") keys.add("shift");
  else keys.add(key);
  sound.ensure();
  if (key === "enter" && (state.phase === "title" || state.phase === "finished")) startRace();
  if (key === "r" && state.phase !== "title") startRace();
  if (key === " ") useItem();
  if (key === "m") banner(sound.toggleMute() ? "🔇 MUTED" : "🔊 SOUND ON", null, 1.2);
});
window.addEventListener("keyup", (event) => {
  keys.delete(event.key.toLowerCase());
  if (event.key === "Shift") keys.delete("shift");
});
canvas.addEventListener("mousemove", (event) => {
  const rect = canvas.getBoundingClientRect();
  const nx = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  mouseSteer = clamp(nx * 1.6, -1, 1);
  mouseActive = Math.abs(nx) > 0.08;
});
canvas.addEventListener("mouseleave", () => { mouseActive = false; mouseSteer = 0; });
canvas.addEventListener("click", () => {
  sound.ensure();
  if (state.phase === "title" || state.phase === "finished") startRace();
  else useItem();
});

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!state.shot) update(dt);
  drawScene(ctx, state);
  drawHud(ctx, state);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Exposed for local play-testing in the console.
window.__kartCup = { get state() { return state; }, startRace, useItem };
