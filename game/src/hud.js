// The broadcast HUD: scoreboard and clock, the CURL SHOT banner and meter,
// stamina and telemetry, the event feed, and the content footer. Everything
// a viewer needs to read the match in three seconds lives here.

import { VIEW, TEAMS, MATCH, ROSTERS } from './config.js';
import { formatClock, shotDistanceMetres } from './rng.js';

// The footer line, counted from the code itself: 7 players a side, 14
// named players in the rosters, the match window, the curl range.
export function footerLine() {
  const total = ROSTERS.home.length + ROSTERS.away.length;
  return (
    `${ROSTERS.home.length} v ${ROSTERS.away.length}  •  ${total} NAMED PLAYERS  •  ` +
    `${MATCH.startMinute}:00 → ${MATCH.endMinute}:00  •  CURL 0-100%`
  );
}

function panel(ctx, x, y, w, h, fill = 'rgba(8, 12, 24, 0.82)') {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

export function drawScoreboard(ctx, state) {
  const w = 420;
  const x = (VIEW.width - w) / 2;
  const y = 8;
  panel(ctx, x, y, w, 52);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f2c14e';
  ctx.font = 'bold 11px Arial, sans-serif';
  ctx.fillText('FLOODLIGHT CUP  •  FINAL  •  DERBY NIGHT', VIEW.width / 2, y + 11);
  ctx.fillStyle = TEAMS.home.shirt;
  ctx.fillRect(x + 14, y + 24, 18, 18);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 15px Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('CRI', x + 38, y + 34);
  ctx.textAlign = 'center';
  ctx.font = 'bold 28px Arial, sans-serif';
  ctx.fillText(`${state.score.home} - ${state.score.away}`, VIEW.width / 2 - 30, y + 34);
  ctx.fillStyle = TEAMS.away.shirt;
  ctx.fillRect(x + w - 118, y + 24, 18, 18);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 15px Arial, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('AZU', x + w - 124, y + 34);
  // The clock: white text on a gold chip at the panel's right end.
  ctx.fillStyle = '#f2c14e';
  ctx.beginPath();
  ctx.roundRect(x + w - 92, y + 22, 78, 24, 6);
  ctx.fill();
  ctx.fillStyle = '#101418';
  ctx.font = 'bold 16px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(formatClock(state.clockSeconds), x + w - 53, y + 35);
}

export function drawCurlBanner(ctx, state) {
  const x = 16;
  const y = 74;
  const w = 330;
  panel(ctx, x, y, w, 86, 'rgba(8, 12, 24, 0.78)');
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffe066';
  ctx.font = 'bold 16px Arial, sans-serif';
  ctx.fillText('HOLD SPACE — CURL SHOT', x + 14, y + 18);
  ctx.fillStyle = '#ffffff';
  ctx.font = '13px Arial, sans-serif';
  ctx.fillText('Release to bend the ball. Big curl = big risk.', x + 14, y + 38);
  // CURL meter with a live percent.
  const pct = Math.round(state.charge * 100);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath();
  ctx.roundRect(x + 14, y + 54, w - 28, 14, 7);
  ctx.fill();
  const grad = ctx.createLinearGradient(x + 14, 0, x + w - 14, 0);
  grad.addColorStop(0, '#7fb069');
  grad.addColorStop(0.6, '#f2c14e');
  grad.addColorStop(1, '#ff5d5d');
  ctx.fillStyle = grad;
  if (pct > 0) {
    ctx.beginPath();
    ctx.roundRect(x + 14, y + 54, (w - 28) * state.charge, 14, 7);
    ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 18px Arial, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`CURL ${pct}%`, x + w - 14, y + 63);
  ctx.textAlign = 'left';
  ctx.fillStyle = pct > 70 ? '#ff8a8a' : '#cfe3ff';
  ctx.font = '12px Arial, sans-serif';
  ctx.fillText(
    pct > 70 ? 'Keeper reads it — risky!' : pct > 30 ? 'Bending nicely…' : 'Straight is safe, easy to save.',
    x + 14,
    y + 78,
  );
}

export function drawTelemetry(ctx, state) {
  const x = 16;
  const y = VIEW.height - 118;
  panel(ctx, x, y, 330, 56, 'rgba(8, 12, 24, 0.78)');
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px Arial, sans-serif';
  const dist = shotDistanceMetres(state.ball.x, 1140, 1140);
  ctx.fillText(`BALL ${state.ball.speedKmh} km/h`, x + 14, y + 16);
  ctx.fillText(`SHOT ${dist} m`, x + 150, y + 16);
  // Accuracy counts only shots that ended in a goal or a save — a shot
  // still flying, or one that went wide, is not on target.
  const taken = state.matchStats.shots.home;
  const onTarget = state.matchStats.onTarget.home;
  const acc = taken > 0 ? Math.round((onTarget / taken) * 100) : 100;
  ctx.fillText(`ACCURACY ${acc}%`, x + 240, y + 16);
  // Stamina bar.
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath();
  ctx.roundRect(x + 14, y + 34, 200, 10, 5);
  ctx.fill();
  ctx.fillStyle = state.stamina > 30 ? '#7fb069' : '#ff5d5d';
  ctx.beginPath();
  ctx.roundRect(x + 14, y + 34, 200 * (state.stamina / MATCH.staminaMax), 10, 5);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px Arial, sans-serif';
  ctx.fillText(`STAMINA ${Math.round(state.stamina)}`, x + 224, y + 39);
}

export function drawEventFeed(ctx, state) {
  const x = VIEW.width - 346;
  const y = VIEW.height - 148;
  panel(ctx, x, y, 330, 86, 'rgba(8, 12, 24, 0.78)');
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f2c14e';
  ctx.font = 'bold 12px Arial, sans-serif';
  ctx.fillText('MATCH FEED', x + 14, y + 14);
  ctx.fillStyle = '#ffffff';
  ctx.font = '12px Arial, sans-serif';
  const feed = state.feed.slice(-4);
  feed.forEach((line, i) => {
    ctx.fillText(line, x + 14, y + 32 + i * 15);
  });
}

// For 1.5 s after a shot is released, a banner under the scoreboard shows
// what it was: the curl that was charged and the speed it left at.
export function drawLastShotBanner(ctx, state) {
  if (!state.lastShot || state.time - state.lastShotAt > 1.5) return;
  const w = 420;
  const x = (VIEW.width - w) / 2;
  const y = 66;
  panel(ctx, x, y, w, 30, 'rgba(8, 12, 24, 0.85)');
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffe066';
  ctx.font = 'bold 15px Arial, sans-serif';
  ctx.fillText(
    `LAST SHOT · CURL ${Math.round(state.lastShot.curl * 100)}% · ${state.lastShot.speedKmh} km/h`,
    VIEW.width / 2,
    y + 16,
  );
}

export function drawFooter(ctx) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = 'bold 12px Arial, sans-serif';
  ctx.fillText(footerLine(), VIEW.width / 2, VIEW.height - 14);
}

export function drawControlsHint(ctx) {
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '12px Arial, sans-serif';
  ctx.fillText('WASD move  •  SPACE hold = curl shot (W/S aim)  •  SHIFT sprint  •  X tackle / pass  •  P pause', VIEW.width - 16, 74);
}

export function drawGoalBanner(ctx, state) {
  if (!state.goalBanner) return;
  const alpha = Math.min(1, state.goalBanner.t * 4);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 54px Arial, sans-serif';
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillText(state.goalBanner.text, VIEW.width / 2 + 3, 300 + 3);
  const grad = ctx.createLinearGradient(0, 270, 0, 330);
  grad.addColorStop(0, '#ffe066');
  grad.addColorStop(1, '#f2c14e');
  ctx.fillStyle = grad;
  ctx.fillText(state.goalBanner.text, VIEW.width / 2, 300);
  ctx.font = 'bold 20px Arial, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(state.goalBanner.sub, VIEW.width / 2, 344);
  ctx.restore();
}

export function drawPauseOverlay(ctx) {
  ctx.fillStyle = 'rgba(4, 8, 18, 0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 40px Arial, sans-serif';
  ctx.fillText('PAUSED', VIEW.width / 2, VIEW.height / 2 - 10);
  ctx.font = '16px Arial, sans-serif';
  ctx.fillText('Press P to resume — the derby waits for no one.', VIEW.width / 2, VIEW.height / 2 + 30);
}
