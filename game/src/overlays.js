// The kickoff and champions overlays: the tactical starting-XI cards and
// the trophy celebration that ends the match.

import { VIEW, TEAMS, ROSTERS, COMPETITION_FACTS } from './config.js';
import { makeSeededRandom } from './rng.js';

const confettiRandom = makeSeededRandom(4242);
const CONFETTI = [];
for (let i = 0; i < 220; i++) {
  CONFETTI.push({
    x: confettiRandom(),
    y: confettiRandom(),
    color: ['#f2c14e', '#d21f2b', '#ffffff', '#1d5fd6'][Math.floor(confettiRandom() * 4)],
    w: 4 + confettiRandom() * 7,
    h: 3 + confettiRandom() * 5,
    speed: 26 + confettiRandom() * 55,
    sway: confettiRandom() * Math.PI * 2,
    phase: confettiRandom() * 10,
  });
}

function playerCard(ctx, x, y, w, h, entry, team) {
  ctx.fillStyle = 'rgba(255,255,255,0.96)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.fillStyle = team.shirt;
  ctx.beginPath();
  ctx.roundRect(x, y, w, 30, [8, 8, 0, 0]);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 15px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${entry.number}  •  ${entry.role}`, x + w / 2, y + 16);
  // A simple portrait: head and shoulders in the team shirt.
  ctx.fillStyle = team.skinTones[entry.number % team.skinTones.length];
  ctx.beginPath();
  ctx.arc(x + w / 2, y + 48, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = team.shirt;
  ctx.beginPath();
  ctx.arc(x + w / 2, y + 74, 13, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#101418';
  ctx.font = 'bold 12px Arial, sans-serif';
  ctx.fillText(entry.name.toUpperCase(), x + w / 2, y + h - 12);
  if (entry.captain) {
    ctx.fillStyle = '#f2c14e';
    ctx.font = 'bold 10px Arial, sans-serif';
    ctx.fillText('CAPTAIN', x + w / 2, y + h - 26);
  }
  if (entry.striker) {
    ctx.fillStyle = '#d21f2b';
    ctx.font = 'bold 10px Arial, sans-serif';
    ctx.fillText('STRIKER', x + w / 2, y + h - 26);
  }
}

export function drawKickoffOverlay(ctx, state) {
  ctx.fillStyle = 'rgba(4, 8, 18, 0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f2c14e';
  ctx.font = 'bold 13px Arial, sans-serif';
  ctx.fillText('FLOODLIGHT CUP  •  FINAL  •  DERBY NIGHT', VIEW.width / 2, 84);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 44px Arial, sans-serif';
  ctx.fillText('KICKOFF', VIEW.width / 2, 122);
  ctx.fillStyle = '#ffe066';
  ctx.font = 'bold 18px Arial, sans-serif';
  ctx.fillText('TACTIC: HIGH PRESS  •  WING OVERLOADS  •  CURL THE WINNER', VIEW.width / 2, 158);
  ctx.fillStyle = '#ffffff';
  ctx.font = '15px Arial, sans-serif';
  ctx.fillText('Captain Marco Vela points the way — one goal wins the cup.', VIEW.width / 2, 184);

  // Starting XI cards: five pictured cards per side.
  const cardW = 150;
  const cardH = 108;
  const gap = 14;
  const totalW = 5 * cardW + 4 * gap;
  const startX = (VIEW.width - totalW) / 2;
  ctx.font = 'bold 14px Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('CRIMSON STRIKERS — STARTING XI', startX, 216);
  ctx.textAlign = 'right';
  ctx.fillText('AZURE GUARD — STARTING XI', startX + totalW, 216);
  for (let i = 0; i < 5; i++) {
    playerCard(ctx, startX + i * (cardW + gap), 228, cardW, cardH, ROSTERS.home[i], TEAMS.home);
    playerCard(ctx, startX + i * (cardW + gap), 352, cardW, cardH, ROSTERS.away[i], TEAMS.away);
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 17px Arial, sans-serif';
  ctx.fillText('Press SPACE to kick off — hold it to charge a CURL SHOT.', VIEW.width / 2, 500);
  ctx.fillStyle = '#cfe3ff';
  ctx.font = '14px Arial, sans-serif';
  ctx.fillText('WASD move  •  SHIFT sprint  •  X tackle / pass  •  P pause', VIEW.width / 2, 526);
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.font = 'bold 12px Arial, sans-serif';
  ctx.fillText(
    `${COMPETITION_FACTS.teams} TEAMS  •  ${COMPETITION_FACTS.stadiums} STADIUMS  •  ${COMPETITION_FACTS.players} NAMED PLAYERS  •  ${COMPETITION_FACTS.mode}`,
    VIEW.width / 2,
    556,
  );
}

function drawTrophy(ctx, x, y, s, time) {
  const bob = Math.sin(time * 2) * 6;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.scale(s, s);
  const gold = ctx.createLinearGradient(-40, -70, 40, 70);
  gold.addColorStop(0, '#fff3b0');
  gold.addColorStop(0.5, '#f2c14e');
  gold.addColorStop(1, '#c8920a');
  ctx.fillStyle = gold;
  // Cup body.
  ctx.beginPath();
  ctx.moveTo(-34, -58);
  ctx.quadraticCurveTo(-34, 6, 0, 6);
  ctx.quadraticCurveTo(34, 6, 34, -58);
  ctx.closePath();
  ctx.fill();
  // Handles.
  ctx.strokeStyle = gold;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(-40, -38, 16, Math.PI * 0.5, Math.PI * 1.5);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(40, -38, 16, Math.PI * 1.5, Math.PI * 0.5);
  ctx.stroke();
  // Stem and base.
  ctx.fillStyle = gold;
  ctx.fillRect(-6, 6, 12, 26);
  ctx.beginPath();
  ctx.roundRect(-30, 32, 60, 14, 5);
  ctx.fill();
  // A star on the cup.
  ctx.fillStyle = '#fff8d6';
  ctx.beginPath();
  ctx.arc(0, -30, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawChampionsOverlay(ctx, state, time) {
  // Falling gold confetti over the whole frame.
  for (const c of CONFETTI) {
    const y = ((c.y * VIEW.height + time * c.speed) % (VIEW.height + 40)) - 20;
    const x = c.x * VIEW.width + Math.sin(time * 2 + c.sway) * 24;
    ctx.fillStyle = c.color;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.sin(time * 3 + c.phase) * 0.8);
    ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
    ctx.restore();
  }
  ctx.fillStyle = 'rgba(4, 8, 18, 0.45)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  drawTrophy(ctx, VIEW.width / 2, 210, 1.6, time);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffe066';
  ctx.font = 'bold 58px Arial, sans-serif';
  ctx.fillText('CHAMPIONS!', VIEW.width / 2, 360);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px Arial, sans-serif';
  ctx.fillText(
    `CRIMSON STRIKERS WIN ${state.score.home}-${state.score.away}`,
    VIEW.width / 2,
    408,
  );
  ctx.fillStyle = '#cfe3ff';
  ctx.font = '17px Arial, sans-serif';
  ctx.fillText('Dario Flint curls the winner in the 89th minute — the derby is ours.', VIEW.width / 2, 442);
  ctx.fillStyle = '#f2c14e';
  ctx.font = 'bold 14px Arial, sans-serif';
  ctx.fillText('FLOODLIGHT CUP  •  FINAL  •  FULL TIME 90:00', VIEW.width / 2, 474);
  ctx.fillStyle = '#ffffff';
  ctx.font = '15px Arial, sans-serif';
  ctx.fillText('Press R to play the derby again.', VIEW.width / 2, 512);
}
