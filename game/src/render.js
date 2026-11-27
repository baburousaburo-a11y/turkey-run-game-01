// Gobble Dash — everything the eye sees, drawn on one canvas.
//
// A dusk farm scrolls past in parallax layers (sky, sun, clouds, hills, a
// barn, trees, fence, dirt track) while the turkey runs, the farmer chases,
// ovens glow and knives spin. The HUD shows score, distance to the forest
// gate, lives and how close the farmer is. Title, pause and end screens are
// panels over the same farm.
//
// The canvas is sized to the window; the game is drawn in a fixed 1280x720
// logical space, letterboxed, so a screenshot at 1280x720 shows it exactly.

import { FIELD, GOAL_METRES, TURKEY, PALETTE, FONT } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

/** Deterministic 0..1 value for an integer, for placing trees and clouds. */
function hash(n) {
  let value = (n * 2654435761) >>> 0;
  value ^= value >>> 15;
  value = Math.imul(value, 2246822519) >>> 0;
  value ^= value >>> 13;
  return value / 4294967296;
}

function roundRect(ctx, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

/** Build an ellipse path and fill it with the current fill style. */
function ellipse(ctx, x, y, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawHeart(ctx, x, y, size, filled) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 16, size / 16);
  ctx.beginPath();
  ctx.moveTo(0, 5);
  ctx.bezierCurveTo(-9, -3, -5, -10, 0, -5);
  ctx.bezierCurveTo(5, -10, 9, -3, 0, 5);
  ctx.closePath();
  ctx.fillStyle = filled ? '#ff5a6e' : 'rgba(253, 246, 227, 0.25)';
  ctx.fill();
  ctx.strokeStyle = '#7a1f2b';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
}

/** The turkey, drawn at its screen position. `phase` drives the legs. */
function drawTurkey(ctx, x, y, width, height, phase, ducking, blink) {
  if (blink) return;
  ctx.save();
  ctx.translate(x, y);
  const ground = height;
  const bodyY = ducking ? ground - 26 : ground - 44;
  const bodyRx = ducking ? 40 : 34;
  const bodyRy = ducking ? 20 : 28;

  // Tail fan behind the body.
  ctx.fillStyle = PALETTE.tail[0];
  for (let i = -2; i <= 2; i += 1) {
    ctx.save();
    ctx.translate(-bodyRx + 6, bodyY - 6);
    ctx.rotate(-0.5 + i * 0.32);
    ctx.fillStyle = PALETTE.tail[i + 2] ?? PALETTE.tail[0];
    ellipse(ctx, 0, -26, 9, 26);
    ctx.restore();
  }

  // Legs: two strides, alternating; tucked when airborne.
  const stride = Math.sin(phase) * 10;
  const stride2 = Math.sin(phase + Math.PI) * 10;
  ctx.strokeStyle = PALETTE.leg;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-8, bodyY + bodyRy - 4);
  ctx.lineTo(-8 + stride, ground);
  ctx.moveTo(10, bodyY + bodyRy - 4);
  ctx.lineTo(10 + stride2, ground);
  ctx.stroke();

  // Body.
  ctx.fillStyle = PALETTE.turkeyBody;
  ellipse(ctx, 0, bodyY, bodyRx, bodyRy);
  ctx.fillStyle = PALETTE.turkeyDark;
  ellipse(ctx, -6, bodyY + 8, bodyRx - 12, bodyRy - 12);

  // Wing.
  ctx.fillStyle = PALETTE.turkeyDark;
  ctx.save();
  ctx.translate(-4, bodyY - 2);
  ctx.rotate(ducking ? -0.5 : -0.25 + Math.sin(phase * 0.5) * 0.08);
  ellipse(ctx, 0, 0, 18, 10);
  ctx.restore();

  // Neck and head.
  const headX = bodyRx - 2;
  const headY = ducking ? bodyY - 22 : bodyY - 44;
  ctx.strokeStyle = PALETTE.turkeyBody;
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.moveTo(bodyRx - 12, bodyY - 10);
  ctx.quadraticCurveTo(headX + 2, bodyY - 26, headX, headY + 6);
  ctx.stroke();
  ctx.fillStyle = PALETTE.head;
  ellipse(ctx, headX, headY, 13, 12);
  // Beak.
  ctx.fillStyle = PALETTE.beak;
  ctx.beginPath();
  ctx.moveTo(headX + 10, headY - 2);
  ctx.lineTo(headX + 26, headY + 3);
  ctx.lineTo(headX + 10, headY + 7);
  ctx.closePath();
  ctx.fill();
  // Wattle.
  ctx.fillStyle = PALETTE.wattle;
  ellipse(ctx, headX + 12, headY + 10, 4, 7);
  // Eye, always looking ahead.
  ctx.fillStyle = '#1c1c22';
  ellipse(ctx, headX + 4, headY - 3, 2.6, 3.2);
  ctx.fillStyle = '#ffffff';
  ellipse(ctx, headX + 5, headY - 4, 1, 1.2);
  ctx.restore();
}

/** The farmer, chasing from the left. `armUp` raises the throwing arm. */
function drawFarmer(ctx, x, y, phase, armUp, windup) {
  ctx.save();
  ctx.translate(x, y);
  const stride = Math.sin(phase) * 12;
  // Legs in blue overalls.
  ctx.strokeStyle = PALETTE.farmerOveralls;
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-6, -52);
  ctx.lineTo(-6 + stride, 0);
  ctx.moveTo(8, -52);
  ctx.lineTo(8 - stride, 0);
  ctx.stroke();
  // Body: shirt and overalls.
  ctx.fillStyle = PALETTE.farmerShirt;
  roundRect(ctx, -22, -104, 46, 56, 10);
  ctx.fill();
  ctx.fillStyle = PALETTE.farmerOveralls;
  ctx.fillRect(-22, -78, 46, 30);
  ctx.fillStyle = '#d8c9a8';
  ctx.fillRect(-8, -104, 4, 26);
  ctx.fillRect(4, -104, 4, 26);
  // Back arm, pumping as he runs.
  ctx.strokeStyle = PALETTE.farmerShirt;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(-20, -96);
  ctx.lineTo(-32, -70 + Math.sin(phase) * 6);
  ctx.stroke();
  // Throwing arm: raised high while winding up, pumping otherwise.
  ctx.beginPath();
  if (armUp > 0) {
    ctx.moveTo(20, -96);
    ctx.lineTo(34, -132);
  } else {
    ctx.moveTo(20, -96);
    ctx.lineTo(34, -72 - Math.sin(phase) * 6);
  }
  ctx.stroke();
  // Head, beard and hat.
  ctx.fillStyle = PALETTE.farmerSkin;
  ellipse(ctx, 0, -118, 14, 14);
  ctx.fillStyle = '#e8e0d0';
  ellipse(ctx, 0, -106, 12, 7);
  ctx.fillStyle = '#1c1c22';
  ellipse(ctx, 6, -120, 2, 2.4);
  // Angry brow.
  ctx.strokeStyle = '#1c1c22';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(2, -126);
  ctx.lineTo(11, -123);
  ctx.stroke();
  // Straw hat.
  ctx.fillStyle = PALETTE.farmerHat;
  ellipse(ctx, 0, -130, 24, 6);
  ctx.beginPath();
  ctx.ellipse(0, -134, 13, 8, 0, Math.PI, 0);
  ctx.fill();
  // A knife in the raised hand while winding up.
  if (armUp > 0) {
    ctx.save();
    ctx.translate(34, -132);
    ctx.rotate(-0.6);
    ctx.fillStyle = PALETTE.knifeBlade;
    ctx.fillRect(-4, -26, 8, 22);
    ctx.fillStyle = PALETTE.knifeHandle;
    ctx.fillRect(-4, -4, 8, 10);
    ctx.restore();
    // Warning mark over the farmer's head.
    ctx.fillStyle = PALETTE.danger;
    ctx.font = `900 34px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('!', 0, -168);
  }
  void windup;
  ctx.restore();
}

function drawHay(ctx, x, groundY, width, height) {
  ctx.fillStyle = '#c9962e';
  roundRect(ctx, x, groundY - height, width, height, 12);
  ctx.fill();
  ctx.strokeStyle = '#8a6a1e';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x + 8, groundY - height + 12);
  ctx.lineTo(x + width - 8, groundY - height + 12);
  ctx.moveTo(x + 8, groundY - 16);
  ctx.lineTo(x + width - 8, groundY - 16);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(138, 106, 30, 0.6)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 5; i += 1) {
    const sx = x + 10 + i * ((width - 20) / 4);
    ctx.beginPath();
    ctx.moveTo(sx, groundY - height + 4);
    ctx.lineTo(sx + 4, groundY - 8);
    ctx.stroke();
  }
}

function drawFence(ctx, x, groundY, width, height) {
  ctx.fillStyle = PALETTE.fenceWood;
  ctx.fillRect(x + 2, groundY - height, 8, height);
  ctx.fillRect(x + width - 10, groundY - height, 8, height);
  ctx.fillRect(x - 6, groundY - height + 8, width + 12, 9);
  ctx.fillRect(x - 6, groundY - height + 42, width + 12, 9);
  ctx.fillStyle = '#7d5738';
  ctx.fillRect(x + 2, groundY - height - 6, 8, 8);
  ctx.fillRect(x + width - 10, groundY - height - 6, 8, 8);
}

function drawOven(ctx, x, groundY, width, height, time) {
  const top = groundY - height;
  // Heat shimmer glow behind the oven.
  const glow = ctx.createRadialGradient(
    x + width / 2, top + height / 2, 10,
    x + width / 2, top + height / 2, width,
  );
  glow.addColorStop(0, 'rgba(255, 122, 42, 0.4)');
  glow.addColorStop(1, 'rgba(255, 122, 42, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - 40, top - 40, width + 80, height + 80);
  // Chimney with a wisp of smoke.
  ctx.fillStyle = '#1c1c22';
  ctx.fillRect(x + width - 30, top - 26, 18, 28);
  ctx.fillStyle = 'rgba(220, 220, 220, 0.5)';
  const wisp = Math.sin(time * 2 + x) * 6;
  ellipse(ctx, x + width - 21 + wisp, top - 40, 8, 12);
  ellipse(ctx, x + width - 21 + wisp * 1.6, top - 62, 11, 15);
  // Iron body.
  ctx.fillStyle = PALETTE.ovenBody;
  roundRect(ctx, x, top, width, height, 8);
  ctx.fill();
  ctx.strokeStyle = '#454550';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Fire door, glowing.
  const flicker = 0.75 + Math.sin(time * 9 + x * 0.1) * 0.25;
  ctx.fillStyle = `rgba(255, ${Math.floor(90 + 60 * flicker)}, 42, ${0.55 + 0.45 * flicker})`;
  roundRect(ctx, x + 14, top + height - 46, width - 28, 32, 6);
  ctx.fill();
  ctx.fillStyle = '#1c1c22';
  ctx.fillRect(x + 14, top + height - 46, width - 28, 6);
  // "HOT" warning and a little turkey drumstick sign on the door.
  ctx.fillStyle = '#fdf6e3';
  ctx.font = `900 13px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('HOT OVEN', x + width / 2, top + 20);
  ctx.fillStyle = PALETTE.ovenGlow;
  ellipse(ctx, x + width / 2, top + 52, 16, 6);
  ctx.fillRect(x + width / 2 - 2, top + 52, 4, 22);
}

function drawKnife(ctx, x, y, spin) {
  ctx.save();
  ctx.translate(x + 23, y + 7);
  ctx.rotate(spin);
  ctx.fillStyle = PALETTE.knifeBlade;
  ctx.beginPath();
  ctx.moveTo(-22, -4);
  ctx.lineTo(14, -5);
  ctx.lineTo(22, 0);
  ctx.lineTo(14, 5);
  ctx.lineTo(-22, 4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.knifeHandle;
  roundRect(ctx, -30, -5, 12, 10, 3);
  ctx.fill();
  ctx.restore();
}

function drawCorn(ctx, x, y, size, bob) {
  const cy = y + Math.sin(bob) * 3;
  ctx.fillStyle = PALETTE.cornHusk;
  ctx.beginPath();
  ctx.moveTo(x + 2, cy + size * 0.7);
  ctx.lineTo(x - 6, cy + size + 8);
  ctx.lineTo(x + 8, cy + size + 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.corn;
  ellipse(ctx, x + size / 2, cy + size / 2, size * 0.42, size * 0.55);
  ctx.fill();
  ctx.fillStyle = '#d9a92e';
  for (let row = -1; row <= 1; row += 1) {
    for (let col = -1; col <= 1; col += 1) {
      ellipse(ctx, x + size / 2 + col * 5, cy + size / 2 + row * 7, 1.6, 2.2);
      ctx.fill();
    }
  }
}

function drawFeather(ctx, x, y, size, bob) {
  const cy = y + Math.sin(bob) * 5;
  ctx.save();
  ctx.translate(x + size / 2, cy + size / 2);
  ctx.rotate(Math.sin(bob * 0.5) * 0.3);
  ctx.fillStyle = PALETTE.feather;
  ellipse(ctx, 0, 0, size * 0.42, size * 0.2);
  ctx.fill();
  ctx.strokeStyle = '#b98a1e';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-size * 0.4, 0);
  ctx.lineTo(size * 0.5, 0);
  ctx.stroke();
  ctx.restore();
}

function drawGate(ctx, x, groundY, time) {
  // The forest gate: two pines and a "FOREST — FREEDOM" arch.
  ctx.fillStyle = PALETTE.treeDark;
  for (const side of [-1, 1]) {
    const tx = x + side * 90;
    ctx.beginPath();
    ctx.moveTo(tx, groundY - 190);
    ctx.lineTo(tx - 34, groundY - 110);
    ctx.lineTo(tx + 34, groundY - 110);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(tx, groundY - 150);
    ctx.lineTo(tx - 26, groundY - 84);
    ctx.lineTo(tx + 26, groundY - 84);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(tx - 5, groundY - 84, 10, 84);
  }
  ctx.fillStyle = '#3f6b34';
  roundRect(ctx, x - 90, groundY - 216, 180, 30, 10);
  ctx.fill();
  ctx.fillStyle = '#fdf6e3';
  ctx.font = `900 17px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('FOREST — FREEDOM', x, groundY - 194);
  const twinkle = 0.6 + Math.sin(time * 4) * 0.4;
  ctx.fillStyle = `rgba(255, 217, 122, ${twinkle})`;
  ellipse(ctx, x - 60, groundY - 200, 3, 3);
  ctx.fill();
  ellipse(ctx, x + 62, groundY - 200, 3, 3);
  ctx.fill();
}

function drawBackground(ctx, distancePx, time) {
  const { width, height, groundY } = FIELD;
  // Dusk sky.
  const sky = ctx.createLinearGradient(0, 0, 0, groundY);
  sky.addColorStop(0, PALETTE.skyTop);
  sky.addColorStop(0.55, PALETTE.skyMid);
  sky.addColorStop(1, PALETTE.skyLow);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, groundY + 2);

  // Low sun, sinking.
  ctx.fillStyle = PALETTE.sunGlow;
  ellipse(ctx, 1020, 430, 130, 130);
  ctx.fill();
  ctx.fillStyle = PALETTE.sun;
  ellipse(ctx, 1020, 430, 58, 58);
  ctx.fill();

  // Clouds drift slowly with the run.
  ctx.fillStyle = PALETTE.cloud;
  for (let i = 0; i < 6; i += 1) {
    const span = 420;
    const offset = (distancePx * 0.12) % span;
    const index = Math.floor(distancePx * 0.12 / span) + i;
    const cx = i * span - offset;
    const cy = 70 + hash(index) * 150;
    const cw = 90 + hash(index + 50) * 90;
    ellipse(ctx, cx, cy, cw / 2, 16);
    ctx.fill();
    ellipse(ctx, cx + cw * 0.25, cy - 10, cw / 3, 13);
    ctx.fill();
  }

  // Far hills.
  ctx.fillStyle = PALETTE.hillFar;
  ctx.beginPath();
  ctx.moveTo(0, groundY);
  for (let x = 0; x <= width; x += 16) {
    const worldX = x + distancePx * 0.25;
    ctx.lineTo(x, groundY - 90 - Math.sin(worldX * 0.004) * 46 - Math.sin(worldX * 0.0013) * 30);
  }
  ctx.lineTo(width, groundY);
  ctx.closePath();
  ctx.fill();

  // Near hill with the barn on it.
  ctx.fillStyle = PALETTE.hillNear;
  ctx.beginPath();
  ctx.moveTo(0, groundY);
  for (let x = 0; x <= width; x += 16) {
    const worldX = x + distancePx * 0.45;
    ctx.lineTo(x, groundY - 34 - Math.sin(worldX * 0.006 + 2) * 22);
  }
  ctx.lineTo(width, groundY);
  ctx.closePath();
  ctx.fill();

  // The barn, sliding by far behind the track.
  const barnSpan = 1500;
  const barnOffset = (distancePx * 0.45) % barnSpan;
  const barnX = 900 - barnOffset;
  ctx.fillStyle = PALETTE.barn;
  ctx.fillRect(barnX, groundY - 148, 170, 118);
  ctx.fillStyle = PALETTE.barnRoof;
  ctx.beginPath();
  ctx.moveTo(barnX - 12, groundY - 148);
  ctx.lineTo(barnX + 85, groundY - 196);
  ctx.lineTo(barnX + 182, groundY - 148);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#e8d9b0';
  ctx.lineWidth = 3;
  ctx.strokeRect(barnX + 62, groundY - 84, 46, 54);
  ctx.beginPath();
  ctx.moveTo(barnX + 62, groundY - 84);
  ctx.lineTo(barnX + 108, groundY - 30);
  ctx.moveTo(barnX + 108, groundY - 84);
  ctx.lineTo(barnX + 62, groundY - 30);
  ctx.stroke();

  // Trees in the middle distance.
  for (let i = 0; i < 7; i += 1) {
    const span = 260;
    const offset = (distancePx * 0.7) % span;
    const index = Math.floor(distancePx * 0.7 / span) + i;
    const tx = i * span - offset;
    const th = 70 + hash(index) * 70;
    ctx.fillStyle = hash(index + 9) > 0.5 ? PALETTE.tree : PALETTE.treeDark;
    ctx.beginPath();
    ctx.moveTo(tx, groundY - th - 46);
    ctx.lineTo(tx - th * 0.32, groundY - 30);
    ctx.lineTo(tx + th * 0.32, groundY - 30);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(tx - 4, groundY - 34, 8, 34);
  }

  // Ground: dirt track with a grassy edge, and a fence line behind it.
  ctx.fillStyle = PALETTE.ground;
  ctx.fillRect(0, groundY, width, height - groundY);
  ctx.fillStyle = PALETTE.dirt;
  ctx.fillRect(0, groundY + 26, width, height - groundY - 26);
  ctx.fillStyle = PALETTE.grass;
  ctx.fillRect(0, groundY, width, 12);
  ctx.fillStyle = PALETTE.grassDark;
  for (let i = 0; i < 40; i += 1) {
    const span = 90;
    const offset = distancePx % span;
    const index = Math.floor(distancePx / span) + i;
    const gx = i * span - offset;
    const gh = 6 + hash(index) * 10;
    ctx.beginPath();
    ctx.moveTo(gx, groundY + 12);
    ctx.lineTo(gx + 3, groundY + 12 - gh);
    ctx.lineTo(gx + 6, groundY + 12);
    ctx.closePath();
    ctx.fill();
  }
  // Fence posts and rails, scrolling with the world.
  ctx.fillStyle = PALETTE.fenceWood;
  for (let i = 0; i < 12; i += 1) {
    const span = 130;
    const offset = distancePx % span;
    const fx = i * span - offset;
    ctx.fillRect(fx, groundY - 44, 7, 44);
  }
  ctx.fillRect(0, groundY - 40, width, 5);
  ctx.fillRect(0, groundY - 22, width, 5);
  void time;
}

function drawHud(ctx, state) {
  const { width } = FIELD;
  const goal = Math.min(1, state.distanceM / GOAL_METRES);
  // Top bar.
  ctx.fillStyle = 'rgba(20, 14, 32, 0.55)';
  ctx.fillRect(0, 0, width, 64);
  ctx.fillStyle = PALETTE.text;
  ctx.textAlign = 'left';
  ctx.font = `900 26px ${FONT}`;
  ctx.fillText(`SCORE ${state.score}`, 20, 40);
  ctx.font = `700 20px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText(`${Math.floor(state.distanceM)} m`, 250, 39);
  // Progress to the forest gate.
  ctx.fillStyle = 'rgba(253, 246, 227, 0.25)';
  roundRect(ctx, 380, 22, 420, 18, 9);
  ctx.fill();
  ctx.fillStyle = PALETTE.good;
  roundRect(ctx, 380, 22, 420 * goal, 18, 9);
  ctx.fill();
  ctx.fillStyle = PALETTE.text;
  ctx.font = `700 15px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(`FOREST GATE ${Math.floor(state.distanceM)} / ${GOAL_METRES} m`, 590, 36);
  // Lives.
  for (let i = 0; i < 3; i += 1) {
    drawHeart(ctx, 880 + i * 34, 32, 24, i < state.lives);
  }
  // Farmer threat meter.
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.danger;
  ctx.font = `900 15px ${FONT}`;
  ctx.fillText('FARMER', 1000, 26);
  ctx.fillStyle = 'rgba(253, 246, 227, 0.25)';
  roundRect(ctx, 1000, 32, 180, 12, 6);
  ctx.fill();
  ctx.fillStyle = state.threat > 0.66 ? PALETTE.danger : PALETTE.sun;
  roundRect(ctx, 1000, 32, 180 * Math.min(1, state.threat), 12, 6);
  ctx.fill();
  // Best score, bottom right.
  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `700 15px ${FONT}`;
  ctx.fillText(`BEST ${state.best}`, width - 20, FIELD.height - 16);
}

function panel(ctx, x, y, width, height) {
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, x, y, width, height, 18);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 3;
  ctx.stroke();
}

function drawTitle(ctx, state) {
  const { width, height } = FIELD;
  panel(ctx, width / 2 - 400, 108, 800, 330);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.sun;
  ctx.font = `900 84px ${FONT}`;
  ctx.fillText('GOBBLE DASH', width / 2, 196);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `700 30px ${FONT}`;
  ctx.fillText("The turkey's great escape", width / 2, 244);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `400 20px ${FONT}`;
  ctx.fillText('Thanksgiving is coming. The farmer is coming faster.', width / 2, 282);
  ctx.fillText('Run 1500 m to the forest gate — jump the ovens, duck the knives.', width / 2, 312);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `700 22px ${FONT}`;
  ctx.fillText('SPACE / ↑ / CLICK — jump (twice for a double jump)', width / 2, 366);
  ctx.fillText('↓ / S — duck under a knife · P — pause · M — mute', width / 2, 396);
  if (state.best > 0) {
    ctx.fillStyle = PALETTE.sun;
    ctx.font = `900 22px ${FONT}`;
    ctx.fillText(`BEST SCORE ${state.best}`, width / 2, 428);
  }
  const pulse = 0.65 + Math.sin(state.time * 4) * 0.35;
  ctx.fillStyle = `rgba(253, 246, 227, ${pulse})`;
  ctx.font = `900 26px ${FONT}`;
  ctx.fillText('PRESS SPACE OR CLICK TO RUN', width / 2, height - 96);
}

function drawPaused(ctx) {
  const { width, height } = FIELD;
  ctx.fillStyle = 'rgba(20, 14, 32, 0.6)';
  ctx.fillRect(0, 0, width, height);
  panel(ctx, width / 2 - 260, height / 2 - 90, 520, 180);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.text;
  ctx.font = `900 48px ${FONT}`;
  ctx.fillText('PAUSED', width / 2, height / 2 - 12);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `400 20px ${FONT}`;
  ctx.fillText('Press P or Space to keep running', width / 2, height / 2 + 34);
}

function drawOver(ctx, state) {
  const { width, height } = FIELD;
  const escaped = state.escaped;
  panel(ctx, width / 2 - 380, 130, 760, 360);
  ctx.textAlign = 'center';
  ctx.fillStyle = escaped ? PALETTE.good : PALETTE.danger;
  ctx.font = `900 72px ${FONT}`;
  ctx.fillText(escaped ? 'ESCAPED!' : 'CAUGHT!', width / 2, 216);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `400 24px ${FONT}`;
  ctx.fillText(
    escaped
      ? 'You reached the forest gate. No Thanksgiving dinner today.'
      : 'The farmer got you. Thanksgiving dinner is served…',
    width / 2,
    264,
  );
  ctx.fillStyle = PALETTE.sun;
  ctx.font = `900 34px ${FONT}`;
  ctx.fillText(`SCORE ${state.score}`, width / 2, 326);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `400 20px ${FONT}`;
  ctx.fillText(
    `Ran ${Math.floor(state.distanceM)} m · Best ${Math.max(state.best, state.score)}`,
    width / 2,
    362,
  );
  ctx.fillText('Three hits and the farmer catches you — duck the knives!', width / 2, 392);
  const pulse = 0.65 + Math.sin(state.time * 4) * 0.35;
  ctx.fillStyle = `rgba(253, 246, 227, ${pulse})`;
  ctx.font = `900 24px ${FONT}`;
  ctx.fillText('PRESS SPACE OR CLICK TO RUN AGAIN', width / 2, height - 110);
}

/** Create the renderer for `canvas` and return its draw function. */
export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function fitCanvas() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.floor(canvas.clientWidth * dpr);
    const h = Math.floor(canvas.clientHeight * dpr);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
  }

  /** Paint one frame of `state` on `screen`. */
  function draw(world, screen) {
    fitCanvas();
    const state = world.state;
    const scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    const offsetX = (canvas.width - FIELD.width * scale) / 2;
    const offsetY = (canvas.height - FIELD.height * scale) / 2;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#11141b';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);

    drawBackground(ctx, state.distancePx, state.time);

    // The forest gate appears as the turkey nears 1500 m.
    const gateWorldX = GOAL_METRES * 50;
    const gateScreenX = TURKEY.x + (gateWorldX - state.distancePx);
    if (gateScreenX > -200 && gateScreenX < FIELD.width + 200) {
      drawGate(ctx, gateScreenX, FIELD.groundY, state.time);
    }

    // Pickups.
    for (const pickup of state.pickups) {
      if (pickup.taken) continue;
      if (pickup.kind === 'feather') drawFeather(ctx, pickup.x, pickup.y, pickup.size, pickup.bob);
      else drawCorn(ctx, pickup.x, pickup.y, pickup.size, pickup.bob);
    }

    // Obstacles.
    for (const obstacle of state.obstacles) {
      if (obstacle.kind === 'hay') drawHay(ctx, obstacle.x, FIELD.groundY, obstacle.width, obstacle.height);
      else if (obstacle.kind === 'fence') drawFence(ctx, obstacle.x, FIELD.groundY, obstacle.width, obstacle.height);
      else drawOven(ctx, obstacle.x, FIELD.groundY, obstacle.width, obstacle.height, state.time);
    }

    // Thrown knives, spinning.
    for (const knife of state.knives) drawKnife(ctx, knife.x, knife.y, knife.spin);

    // The farmer, chasing from the left.
    const farmerX = world.farmerScreenX();
    if (farmerX > -160) {
      drawFarmer(ctx, farmerX, FIELD.groundY, state.turkey.runPhase * 1.15, state.farmer.windup, state.farmer.windup);
    }

    // The turkey, blinking while invulnerable after a hit — but never
    // blinking on the end screen, where the run is frozen in time.
    const turkey = state.turkey;
    const blink = !state.over && turkey.invulnerable > 0 && Math.floor(state.time * 12) % 2 === 0;
    const height = turkey.ducking ? TURKEY.duckHeight : TURKEY.height;
    drawTurkey(ctx, turkey.x, turkey.y, TURKEY.width, height, turkey.runPhase, turkey.ducking, blink);

    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) drawHud(ctx, state);
    if (screen === SCREEN_TITLE) {
      drawHud(ctx, state);
      drawTitle(ctx, state);
    }
    if (screen === SCREEN_PAUSED) drawPaused(ctx);
    if (screen === SCREEN_OVER) {
      drawHud(ctx, state);
      drawOver(ctx, state);
    }
  }

  return { draw };
}
