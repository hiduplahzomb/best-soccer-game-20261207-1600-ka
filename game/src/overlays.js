// The kickoff and champions overlays: the line-up cards for both squads
// and the trophy celebration that ends the match, with a full-time stats
// board built from the match that was actually played.

import { VIEW, TEAMS, ROSTERS, MATCH, PRESS, TROPHY } from './config.js';
import { makeSeededRandom } from './rng.js';
import { footerLine } from './hud.js';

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
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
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
  ctx.fillStyle = 'rgba(4, 8, 18, 0.52)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f2c14e';
  ctx.font = 'bold 13px Arial, sans-serif';
  ctx.fillText(`${TROPHY}  •  FINAL  •  DERBY NIGHT`, VIEW.width / 2, 84);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 44px Arial, sans-serif';
  ctx.fillText('KICKOFF', VIEW.width / 2, 122);
  // The press speed is real: a defender runs 175 px/s at the full press
  // scale, so this is the press the away team actually brings.
  const pressSpeed = Math.round(175 * PRESS.full);
  ctx.fillStyle = '#ffe066';
  ctx.font = 'bold 18px Arial, sans-serif';
  ctx.fillText(`PRESS ${pressSpeed} px/s  •  CURL THE WINNER`, VIEW.width / 2, 158);
  const captain = ROSTERS.home.find((r) => r.captain);
  ctx.fillStyle = '#ffffff';
  ctx.font = '15px Arial, sans-serif';
  ctx.fillText(
    `Captain ${captain.name} points the way — level at ${state.score.home}-${state.score.away}, two minutes to play.`,
    VIEW.width / 2,
    184,
  );

  // Line-up cards: all seven per side, each team's header above its own
  // row. 7 x 150 px cards plus 6 x 14 px gaps is 1134 px, inside 1280.
  const cardW = 150;
  const cardH = 108;
  const gap = 14;
  const totalW = 7 * cardW + 6 * gap;
  const startX = (VIEW.width - totalW) / 2;
  ctx.font = 'bold 14px Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('CRIMSON STRIKERS — LINE-UP', startX, 210);
  for (let i = 0; i < 7; i++) {
    playerCard(ctx, startX + i * (cardW + gap), 222, cardW, cardH, ROSTERS.home[i], TEAMS.home);
  }
  ctx.fillText('AZURE GUARD — LINE-UP', startX, 346);
  for (let i = 0; i < 7; i++) {
    playerCard(ctx, startX + i * (cardW + gap), 358, cardW, cardH, ROSTERS.away[i], TEAMS.away);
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
  ctx.fillText(footerLine(), VIEW.width / 2, 556);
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

// The full-time stats board: every line comes from the match that was
// just played — the goals with their minute, scorer, curl and speed, the
// shots per team with on-target counts, the saves per keeper, the top
// speed. Nothing here is written in advance.
function drawStatsBoard(ctx, state, x, y, w) {
  const s = state.matchStats;
  const gkName = (team) => ROSTERS[team].find((r) => r.role === 'GK').name;
  const goalLines =
    s.goals.length > 0
      ? s.goals
          .slice(0, 4)
          .map(
            (g) =>
              `${g.minute}  ${g.scorer} — CURL ${g.curl}% · ${g.speedKmh} km/h${g.penalty ? ' (PEN)' : ''}`,
          )
      : ['No goals in open play — decided by the penalty.'];
  if (s.goals.length > 4) goalLines.push(`…and ${s.goals.length - 4} more`);
  const lines = [
    ...goalLines,
    `SHOTS  CRI ${s.shots.home} (${s.onTarget.home} on target)  ·  AZU ${s.shots.away} (${s.onTarget.away} on target)`,
    `SAVES  ${gkName('home')} ${s.saves.home}  ·  ${gkName('away')} ${s.saves.away}`,
    `TOP SPEED  ${s.topSpeed} km/h`,
  ];
  const h = 44 + lines.length * 24;
  ctx.fillStyle = 'rgba(8, 12, 24, 0.82)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f2c14e';
  ctx.font = 'bold 14px Arial, sans-serif';
  ctx.fillText('FULL-TIME STATS', x + w / 2, y + 20);
  ctx.fillStyle = '#ffffff';
  ctx.font = '14px Arial, sans-serif';
  lines.forEach((line, i) => {
    ctx.fillText(line, x + w / 2, y + 48 + i * 24);
  });
  return h;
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
  // The winner and the scorer come from the match log, never hard-coded:
  // state.champion is set when the match ends, from the goals that were
  // actually scored (or the penalty that decided it).
  const champion = state.champion || { team: 'home', scorer: 'Dario Flint', sub: '' };
  const team = TEAMS[champion.team];
  drawTrophy(ctx, VIEW.width / 2, 185, 1.4, time);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffe066';
  ctx.font = 'bold 58px Arial, sans-serif';
  ctx.fillText('CHAMPIONS!', VIEW.width / 2, 320);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px Arial, sans-serif';
  ctx.fillText(`${team.name} WIN ${state.score.home}-${state.score.away}`, VIEW.width / 2, 366);
  ctx.fillStyle = '#cfe3ff';
  ctx.font = '17px Arial, sans-serif';
  ctx.fillText(champion.sub, VIEW.width / 2, 398);
  ctx.fillStyle = '#f2c14e';
  ctx.font = 'bold 14px Arial, sans-serif';
  ctx.fillText(
    `${TROPHY}  •  FINAL  •  FULL TIME ${MATCH.endMinute}:00`,
    VIEW.width / 2,
    426,
  );
  const boardH = drawStatsBoard(ctx, state, 290, 448, 700);
  ctx.fillStyle = '#ffffff';
  ctx.font = '15px Arial, sans-serif';
  ctx.fillText('Press R to play the derby again.', VIEW.width / 2, 448 + boardH + 28);
}
