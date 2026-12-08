// Every pixel the game draws: the night stadium, the striped pitch, the
// players, the ball, the broadcast HUD and the celebration overlays. All art
// is procedural — gradients and shapes only, no image files anywhere.

import { PITCH, VIEW, TEAMS, MATCH, COMPETITION_FACTS } from './config.js';
import { makeSeededRandom, clamp, formatClock } from './rng.js';

// Pitch-space is 1140 x 450; project() slants it into the broadcast view.
const FIELD_W = 1140;
const FIELD_H = 450;

export function project(x, y) {
  const fy = clamp(y / FIELD_H, 0, 1);
  const left = PITCH.leftX + PITCH.topInset * (1 - fy);
  const right = PITCH.rightX - PITCH.topInset * (1 - fy);
  const sx = left + (x / FIELD_W) * (right - left);
  const sy = PITCH.topY + fy * (PITCH.bottomY - PITCH.topY);
  const scale = 0.72 + fy * 0.45;
  return { sx, sy, scale };
}

export function projectInverse(sx, sy) {
  const fy = clamp((sy - PITCH.topY) / (PITCH.bottomY - PITCH.topY), 0, 1);
  const left = PITCH.leftX + PITCH.topInset * (1 - fy);
  const right = PITCH.rightX - PITCH.topInset * (1 - fy);
  const x = ((sx - left) / (right - left)) * FIELD_W;
  const y = fy * FIELD_H;
  return { x, y };
}

// --- deterministic crowd --------------------------------------------------
const crowdRandom = makeSeededRandom(20261207);
const CROWD = [];
for (let i = 0; i < 2600; i++) {
  CROWD.push({
    x: crowdRandom(),
    y: crowdRandom(),
    color: ['#e8e4d8', '#d21f2b', '#1d5fd6', '#f2c14e', '#7fb069', '#e07a5f'][Math.floor(crowdRandom() * 6)],
    size: 1.5 + crowdRandom() * 2.2,
    bounce: crowdRandom() * Math.PI * 2,
  });
}
const CONFETTI = [];
{
  const r = makeSeededRandom(777);
  for (let i = 0; i < 240; i++) {
    CONFETTI.push({
      x: r() * VIEW.width,
      y: r() * VIEW.height,
      color: ['#f2c14e', '#d21f2b', '#ffffff', '#1d5fd6'][Math.floor(r() * 4)],
      w: 4 + r() * 6,
      h: 3 + r() * 4,
      speed: 30 + r() * 60,
      sway: r() * Math.PI * 2,
    });
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function floodlightTower(ctx, x, y, glow) {
  ctx.save();
  ctx.strokeStyle = '#3a3f4a';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(x, y + 90);
  ctx.lineTo(x, y);
  ctx.stroke();
  const g = ctx.createRadialGradient(x, y, 4, x, y, glow);
  g.addColorStop(0, 'rgba(255, 236, 170, 0.95)');
  g.addColorStop(0.35, 'rgba(255, 214, 110, 0.45)');
  g.addColorStop(1, 'rgba(255, 214, 110, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, glow, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.fillRect(x - 26, y - 8, 52, 14);
  ctx.restore();
}

export function drawStadium(ctx, time, excitement) {
  // Night sky.
  const sky = ctx.createLinearGradient(0, 0, 0, 210);
  sky.addColorStop(0, '#0b1026');
  sky.addColorStop(0.6, '#18224a');
  sky.addColorStop(1, '#2a2f55');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW.width, 210);

  // Warm floodlight glow washing the whole bowl.
  const wash = ctx.createRadialGradient(640, 120, 40, 640, 120, 700);
  wash.addColorStop(0, 'rgba(255, 220, 130, 0.28)');
  wash.addColorStop(1, 'rgba(255, 220, 130, 0)');
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, VIEW.width, 220);

  // Stands: three packed tiers behind the pitch.
  for (let tier = 0; tier < 3; tier++) {
    const y0 = 62 + tier * 44;
    const grad = ctx.createLinearGradient(0, y0, 0, y0 + 44);
    grad.addColorStop(0, tier === 0 ? '#232a4d' : tier === 1 ? '#1d2340' : '#171c33');
    grad.addColorStop(1, '#10142a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, y0, VIEW.width, 44);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(0, y0, VIEW.width, 2);
  }
  // The crowd: thousands of dots, bouncing harder when the game excites them.
  const bounceAmp = 1 + excitement * 5;
  for (const fan of CROWD) {
    const bob = Math.sin(time * 6 + fan.bounce) * bounceAmp * (excitement > 0.4 ? 1 : 0.15);
    ctx.fillStyle = fan.color;
    ctx.globalAlpha = 0.85;
    ctx.fillRect(fan.x * VIEW.width, 66 + fan.y * 122 + bob, fan.size, fan.size);
  }
  ctx.globalAlpha = 1;

  floodlightTower(ctx, 90, 46, 150);
  floodlightTower(ctx, 1190, 46, 150);

  // Advertising boards along the near touchline. They sit below the HUD
  // panels (which end at y=658) and above the footer text (y≈706), so
  // every board's label stays fully visible inside the frame.
  const ads = [
    ['FLOODLIGHT CUP', '#d21f2b'],
    ['CURL SHOT • HOLD SPACE', '#f2c14e'],
    ['CRIMSON STRIKERS', '#1d5fd6'],
    ['DERBY NIGHT', '#7fb069'],
  ];
  let ax = 60;
  for (const [text, color] of ads) {
    ctx.fillStyle = color;
    ctx.fillRect(ax, 668, 260, 24);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 15px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, ax + 130, 680);
    ax += 275;
  }
}

export function drawPitch(ctx) {
  // Mown stripes, alternating light and dark green.
  for (let i = 0; i < 12; i++) {
    const x0 = (i / 12) * FIELD_W;
    const x1 = ((i + 1) / 12) * FIELD_W;
    const a = project(x0, 0);
    const b = project(x1, 0);
    const c = project(x1, FIELD_H);
    const d = project(x0, FIELD_H);
    ctx.fillStyle = i % 2 === 0 ? '#2f9e44' : '#2a8c3c';
    ctx.beginPath();
    ctx.moveTo(a.sx, a.sy);
    ctx.lineTo(b.sx, b.sy);
    ctx.lineTo(c.sx, c.sy);
    ctx.lineTo(d.sx, d.sy);
    ctx.closePath();
    ctx.fill();
  }
  // A soft golden pool of floodlight in the middle of the pitch.
  const pool = ctx.createRadialGradient(640, 415, 30, 640, 415, 480);
  pool.addColorStop(0, 'rgba(255, 226, 140, 0.16)');
  pool.addColorStop(1, 'rgba(255, 226, 140, 0)');
  ctx.fillStyle = pool;
  ctx.fillRect(0, PITCH.topY, VIEW.width, PITCH.bottomY - PITCH.topY);

  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 3;
  const line = (x1, y1, x2, y2) => {
    const a = project(x1, y1);
    const b = project(x2, y2);
    ctx.beginPath();
    ctx.moveTo(a.sx, a.sy);
    ctx.lineTo(b.sx, b.sy);
    ctx.stroke();
  };
  // Boundary, halfway line, centre circle.
  line(0, 0, FIELD_W, 0);
  line(FIELD_W, 0, FIELD_W, FIELD_H);
  line(FIELD_W, FIELD_H, 0, FIELD_H);
  line(0, FIELD_H, 0, 0);
  line(FIELD_W / 2, 0, FIELD_W / 2, FIELD_H);
  const centre = project(FIELD_W / 2, FIELD_H / 2);
  ctx.beginPath();
  ctx.ellipse(centre.sx, centre.sy, 92, 46, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath();
  ctx.arc(centre.sx, centre.sy, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes and six-yard boxes at both ends.
  for (const side of [0, FIELD_W]) {
    const dir = side === 0 ? 1 : -1;
    line(side, 90, side + dir * 150, 90);
    line(side + dir * 150, 90, side + dir * 150, FIELD_H - 90);
    line(side + dir * 150, FIELD_H - 90, side, FIELD_H - 90);
    line(side, 165, side + dir * 60, 165);
    line(side + dir * 60, 165, side + dir * 60, FIELD_H - 165);
    line(side + dir * 60, FIELD_H - 165, side, FIELD_H - 165);
    // Penalty spot.
    const spot = project(side + dir * 105, FIELD_H / 2);
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath();
    ctx.arc(spot.sx, spot.sy, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  drawGoal(ctx, 0, -1);
  drawGoal(ctx, FIELD_W, 1);
}

function drawGoal(ctx, fieldX, dir) {
  // A goal frame with depth: posts, crossbar and a net that fades back.
  const top = project(fieldX, 150);
  const bottom = project(fieldX, FIELD_H - 150);
  const depth = 26 * dir;
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 5; i++) {
    const y = top.sy + ((bottom.sy - top.sy) * i) / 4;
    ctx.beginPath();
    ctx.moveTo(top.sx, y);
    ctx.lineTo(top.sx + depth, y - 8);
    ctx.stroke();
  }
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(top.sx, top.sy);
  ctx.lineTo(top.sx + depth, top.sy - 10);
  ctx.lineTo(bottom.sx + depth, bottom.sy - 10);
  ctx.lineTo(bottom.sx, bottom.sy);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(top.sx, top.sy);
  ctx.lineTo(bottom.sx, bottom.sy);
  ctx.stroke();
  // Net mesh.
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(top.sx + depth, top.sy - 10);
  ctx.lineTo(bottom.sx + depth, bottom.sy - 10);
  ctx.moveTo(top.sx, top.sy);
  ctx.lineTo(top.sx + depth, top.sy - 10);
  ctx.moveTo(bottom.sx, bottom.sy);
  ctx.lineTo(bottom.sx + depth, bottom.sy - 10);
  ctx.stroke();
}

export function drawPlayer(ctx, player, isControlled, labelDY = 0, showLabel = true) {
  const p = project(player.x, player.y);
  const s = p.scale;
  const team = TEAMS[player.team];
  const diving = player.diving > 0;

  // Ellipse shadow on the grass.
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath();
  ctx.ellipse(p.sx, p.sy + 4 * s, 16 * s, 5 * s, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(p.sx, p.sy);
  if (diving) ctx.rotate(player.diveDir * 1.15);
  if (isControlled) {
    ctx.strokeStyle = '#ffe066';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, -14 * s, 22 * s, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Legs.
  ctx.fillStyle = '#101418';
  const legSwing = Math.sin(player.x * 0.05 + player.y * 0.03) * 3 * s;
  ctx.fillRect(-7 * s, -2 * s, 5 * s, 12 * s + legSwing);
  ctx.fillRect(2 * s, -2 * s, 5 * s, 12 * s - legSwing);
  // Shirt.
  ctx.fillStyle = player.role === 'GK' ? '#f2c14e' : team.shirt;
  roundRect(ctx, -11 * s, -26 * s, 22 * s, 26 * s, 6 * s);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fillRect(-11 * s, -26 * s, 22 * s, 4 * s);
  // Shorts.
  ctx.fillStyle = player.role === 'GK' ? '#222' : team.shorts;
  ctx.fillRect(-10 * s, -2 * s, 20 * s, 6 * s);
  // Head.
  ctx.fillStyle = team.skinTones[player.number % team.skinTones.length];
  ctx.beginPath();
  ctx.arc(0, -33 * s, 8 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#20160c';
  ctx.beginPath();
  ctx.arc(0, -36 * s, 8 * s, Math.PI, Math.PI * 2);
  ctx.fill();
  // Shirt number, big enough to read.
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold ${Math.round(13 * s)}px Arial, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(player.number), 0, -13 * s);
  ctx.restore();

  // Name tag for the captain and the striker, and for the controlled player.
  // labelDY is the de-collision nudge from the match loop (0 normally);
  // showLabel is false while the champions overlay owns the middle of the
  // frame, so no tag can land on its headline or subtitle.
  if (showLabel && (player.captain || player.striker || isControlled)) {
    ctx.font = 'bold 12px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillText(player.name.toUpperCase(), p.sx + 1, p.sy - 46 * s + 1 + labelDY);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(player.name.toUpperCase(), p.sx, p.sy - 46 * s + labelDY);
  }
}

export function drawBall(ctx, ball) {
  // Golden trail so a fast ball reads at speed.
  for (const t of ball.trail) {
    const tp = project(t.x, t.y);
    ctx.fillStyle = `rgba(242, 193, 78, ${t.a * 0.5})`;
    ctx.beginPath();
    ctx.arc(tp.sx, tp.sy, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  const p = project(ball.x, ball.y);
  const s = p.scale;
  const lift = ball.z * s;
  // Shadow stays on the grass; the ball rises above it.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(p.sx, p.sy + 3 * s, 9 * s, 3.5 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  const bx = p.sx;
  const by = p.sy - lift;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(bx, by, 9 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#222';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = '#222';
  ctx.beginPath();
  ctx.arc(bx, by, 3 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(bx - 5 * s, by - 4 * s, 1.6 * s, 0, Math.PI * 2);
  ctx.arc(bx + 5 * s, by - 3 * s, 1.6 * s, 0, Math.PI * 2);
  ctx.arc(bx + 4 * s, by + 5 * s, 1.6 * s, 0, Math.PI * 2);
  ctx.arc(bx - 4 * s, by + 5 * s, 1.6 * s, 0, Math.PI * 2);
  ctx.fill();
}

// The predicted curl arc while the shot button is held: a dashed curve that
// bends toward the corner, so the risk is visible before the release.
export function drawCurlArc(ctx, ball, charge, aimY) {
  if (charge <= 0.02) return;
  const p0 = project(ball.x, ball.y);
  const goal = project(FIELD_W, aimY);
  const bend = charge * 90 * (aimY < ball.y ? -1 : 1);
  const midX = (p0.sx + goal.sx) / 2;
  const midY = (p0.sy + goal.sy) / 2 + bend;
  ctx.save();
  // A soft gold halo under the arc so the bend still reads at thumbnail
  // size; the dashed core on top keeps the risk colour (gold, red past 70%).
  ctx.strokeStyle = 'rgba(255, 214, 102, 0.45)';
  ctx.lineWidth = 9;
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.moveTo(p0.sx, p0.sy - ball.z);
  ctx.quadraticCurveTo(midX, midY, goal.sx, goal.sy - 30);
  ctx.stroke();
  ctx.strokeStyle = charge > 0.7 ? '#ff5d5d' : '#ffe066';
  ctx.lineWidth = 5;
  ctx.setLineDash([10, 8]);
  ctx.beginPath();
  ctx.moveTo(p0.sx, p0.sy - ball.z);
  ctx.quadraticCurveTo(midX, midY, goal.sx, goal.sy - 30);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = charge > 0.7 ? '#ff5d5d' : '#ffe066';
  ctx.beginPath();
  ctx.arc(goal.sx, goal.sy - 30, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
