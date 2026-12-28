// The always-on HUD: end, hammer, per-end and total score, stones left
// as pips, the three shot-call buttons, curl direction, the weight meter
// with its hint marker, sweep meter, message line and control hints.

import { ENDS, PHYS, SHOT_CALLS, STONES_PER_END, TEAMS, W, clamp, speedToWeight } from './config.js';
import { roundRect } from './render-sheet.js';

// Clickable regions, rebuilt each frame and read by the input handler.
export const buttons = [];

function panel(ctx, x, y, w, h, fill = 'rgba(38,24,14,0.88)') {
  ctx.save();
  ctx.fillStyle = fill;
  roundRect(ctx, x, y, w, h, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(242,166,59,0.55)'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.restore();
}

function hammerIcon(ctx, x, y, colour) {
  ctx.save();
  ctx.translate(x, y); ctx.rotate(-0.6);
  ctx.fillStyle = colour;
  roundRect(ctx, -3, -2, 6, 20, 2); ctx.fill();
  roundRect(ctx, -11, -11, 22, 10, 3); ctx.fill();
  ctx.restore();
}

// Top bar: match title left, scoreboard centre, end + hammer right.
export function drawTopHud(ctx, game) {
  buttons.length = 0;
  panel(ctx, 14, 10, 1252, 66);
  ctx.save();
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f4e9cf';
  ctx.font = 'bold 21px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText('LANTERN HOUSE CURLING CLUB', 30, 32);
  ctx.font = '13px Georgia, serif';
  ctx.fillStyle = 'rgba(244,233,207,0.8)';
  ctx.fillText('4 ends · 8 stones a side · 3 shot calls · 1 hammer', 30, 56);

  // Scoreboard grid: one column per end plus the total.
  const cols = Math.max(ENDS, game.end);
  const gx = 684, gy = 18, cw = 44, rh = 16;
  ctx.font = 'bold 12px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(244,233,207,0.75)';
  for (let e = 0; e < cols; e++) ctx.fillText(String(e + 1), gx + cw * e + cw / 2, gy + 6);
  ctx.fillText('TOT', gx + cw * cols + 26, gy + 6);
  for (let team = 0; team < 2; team++) {
    const y = gy + 16 + team * (rh + 4);
    ctx.fillStyle = TEAMS[team].body;
    ctx.beginPath(); ctx.arc(gx - 102, y + 7, 8, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = TEAMS[team].handle; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = '#f4e9cf';
    ctx.font = 'bold 12px Georgia, serif';
    ctx.textAlign = 'right';
    ctx.fillText(TEAMS[team].name, gx - 14, y + 8);
    ctx.textAlign = 'center';
    for (let e = 0; e < cols; e++) {
      const played = e < game.scores[team].length;
      ctx.fillStyle = e === game.end - 1 ? 'rgba(242,166,59,0.28)' : 'rgba(255,255,255,0.07)';
      roundRect(ctx, gx + cw * e + 3, y - 1, cw - 6, rh + 2, 4); ctx.fill();
      ctx.fillStyle = played ? '#fff6dd' : 'rgba(244,233,207,0.35)';
      ctx.font = 'bold 14px Georgia, serif';
      ctx.fillText(played ? String(game.scores[team][e]) : '·', gx + cw * e + cw / 2, y + 8);
    }
    ctx.fillStyle = '#f2a63b';
    ctx.font = 'bold 19px Georgia, serif';
    ctx.fillText(String(game.totals[team]), gx + cw * cols + 26, y + 8);
  }

  // End and hammer, right side.
  const rx = 1086;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f4e9cf';
  ctx.font = 'bold 19px Georgia, serif';
  const endLabel = game.end > ENDS ? `EXTRA END` : `END ${game.end} / ${ENDS}`;
  ctx.fillText(endLabel, rx, 30);
  hammerIcon(ctx, rx + 12, 56, '#f2a63b');
  ctx.font = '14px Georgia, serif';
  ctx.fillStyle = 'rgba(244,233,207,0.92)';
  ctx.fillText(`hammer: ${TEAMS[game.hammer].name}`, rx + 30, 57);
  ctx.restore();
}

// Stones-remaining pips under the top bar, one row per team.
export function drawPips(ctx, game) {
  ctx.save();
  ctx.fillStyle = 'rgba(38,24,14,0.88)';
  roundRect(ctx, 14, 79, 1252, 23, 8); ctx.fill();
  ctx.strokeStyle = 'rgba(242,166,59,0.4)'; ctx.lineWidth = 1; ctx.stroke();
  for (let team = 0; team < 2; team++) {
    const x0 = team === 0 ? 150 : W - 30 - STONES_PER_END * 23;
    ctx.font = 'bold 12px Georgia, serif';
    ctx.textAlign = team === 0 ? 'left' : 'right';
    ctx.fillStyle = 'rgba(255,246,221,0.92)';
    const label = team === 0 ? 'YOUR STONES' : 'CRIMSON STONES';
    ctx.fillText(label, team === 0 ? 30 : W - 30 - STONES_PER_END * 23 - 12, 93);
    for (let i = 0; i < STONES_PER_END; i++) {
      const left = i < game.stonesLeft[team];
      const x = x0 + i * 23 + 8;
      ctx.globalAlpha = left ? 1 : 0.22;
      ctx.fillStyle = TEAMS[team].body;
      ctx.beginPath(); ctx.arc(x, 90, 8, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = TEAMS[team].handle; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.arc(x, 90, 4.8, Math.PI, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }
  // Whose throw it is, centre strip.
  ctx.font = 'bold 15px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,246,221,0.95)';
  const turn = game.phase === 'aim' || game.phase === 'charging'
    ? 'YOUR THROW — aim with the mouse'
    : game.phase === 'sliding'
      ? (game.thrower === 0 ? 'YOUR STONE IS RUNNING — hold to sweep!' : 'CRIMSON STONE RUNNING…')
      : game.phase === 'ai' ? 'CRIMSON SKIP IS CALLING THE SHOT…' : '';
  if (turn) ctx.fillText(turn, W / 2, 93);
  ctx.restore();
}

// Bottom control deck: shot calls, curl toggle, weight meter, message.
export function drawControlDeck(ctx, game) {
  panel(ctx, 14, 640, 1252, 68);
  ctx.save();
  ctx.textBaseline = 'middle';
  // Shot-call buttons (the 3 shot calls).
  ctx.font = 'bold 12px Georgia, serif';
  ctx.fillStyle = 'rgba(244,233,207,0.75)';
  ctx.textAlign = 'left';
  ctx.fillText('SHOT CALL', 30, 656);
  SHOT_CALLS.forEach((call, i) => {
    const x = 30 + i * 118, y = 666, w = 108, h = 32;
    const active = game.shotCall === call;
    ctx.fillStyle = active ? '#f2a63b' : 'rgba(255,255,255,0.10)';
    roundRect(ctx, x, y, w, h, 8); ctx.fill();
    ctx.strokeStyle = active ? '#fff3c4' : 'rgba(244,233,207,0.4)';
    ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = active ? '#3c2617' : '#f4e9cf';
    ctx.font = 'bold 16px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${i + 1} ${call}`, x + w / 2, y + h / 2 + 1);
    buttons.push({ id: `call:${call}`, x, y, w, h });
  });

  // Curl direction toggle.
  const cx = 404;
  ctx.font = 'bold 12px Georgia, serif';
  ctx.fillStyle = 'rgba(244,233,207,0.75)';
  ctx.textAlign = 'left';
  ctx.fillText('CURL (A/D)', cx, 656);
  [['curl:-1', '◀ in-turn', -1], ['curl:1', 'out-turn ▶', 1]].forEach(([id, label, dir], i) => {
    const x = cx + i * 112, y = 666, w = 104, h = 32;
    const active = game.curl === dir;
    ctx.fillStyle = active ? '#17707c' : 'rgba(255,255,255,0.10)';
    roundRect(ctx, x, y, w, h, 8); ctx.fill();
    ctx.strokeStyle = active ? '#bfe8ec' : 'rgba(244,233,207,0.4)';
    ctx.stroke();
    ctx.fillStyle = '#f4e9cf';
    ctx.font = 'bold 14px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, x + w / 2, y + h / 2 + 1);
    buttons.push({ id, x, y, w, h });
  });

  // Weight meter with the shot-call hint marker and hog/draw/takeout zones.
  const mx = 656, mw = 330, my = 672, mh = 20;
  ctx.font = 'bold 12px Georgia, serif';
  ctx.fillStyle = 'rgba(244,233,207,0.75)';
  ctx.textAlign = 'left';
  ctx.fillText('WEIGHT — hold mouse / Space, release to throw', mx, 656);
  const grad = ctx.createLinearGradient(mx, 0, mx + mw, 0);
  grad.addColorStop(0, '#7fb069');
  grad.addColorStop(0.55, '#f2a63b');
  grad.addColorStop(1, '#b3352f');
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  roundRect(ctx, mx, my, mw, mh, 6); ctx.fill();
  ctx.fillStyle = grad;
  const fillW = clamp(game.weight, 0, 1) * mw;
  if (fillW > 2) { roundRect(ctx, mx, my, fillW, mh, 6); ctx.fill(); }
  ctx.strokeStyle = 'rgba(244,233,207,0.5)'; ctx.lineWidth = 1;
  roundRect(ctx, mx, my, mw, mh, 6); ctx.stroke();
  // Zone ticks: guard / draw / takeout reference weights.
  ctx.font = '10px Georgia, serif';
  ctx.textAlign = 'center';
  for (const [label, speed] of [['guard', 288], ['draw', 330], ['takeout', 448]]) {
    const x = mx + speedToWeight(speed) * mw;
    ctx.strokeStyle = 'rgba(255,246,221,0.85)';
    ctx.beginPath(); ctx.moveTo(x, my - 3); ctx.lineTo(x, my + mh + 3); ctx.stroke();
    ctx.fillStyle = 'rgba(244,233,207,0.85)';
    ctx.fillText(label, x, my + mh + 11);
  }
  if (game.hintSpeed) {
    const x = mx + speedToWeight(game.hintSpeed) * mw;
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath();
    ctx.moveTo(x, my - 9); ctx.lineTo(x - 6, my - 18); ctx.lineTo(x + 6, my - 18);
    ctx.closePath(); ctx.fill();
  }
  // Sweep meter while a stone runs.
  if (game.phase === 'sliding') {
    const sx = 1010, sw = 220;
    ctx.font = 'bold 12px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = game.sweeping ? '#f2a63b' : 'rgba(244,233,207,0.75)';
    ctx.fillText(game.sweeping ? 'SWEEPING! straighter + farther' : 'SWEEP: hold Space / mouse / S', sx, 656);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    roundRect(ctx, sx, my, sw, mh, 6); ctx.fill();
    ctx.fillStyle = game.sweeping ? '#f2a63b' : '#17707c';
    const level = game.sweeping ? 0.72 + Math.sin(game.time * 24) * 0.24 : 0.12;
    roundRect(ctx, sx, my, clamp(level, 0, 1) * sw, mh, 6); ctx.fill();
  } else {
    ctx.font = '13px Georgia, serif';
    ctx.fillStyle = 'rgba(244,233,207,0.85)';
    ctx.textAlign = 'left';
    ctx.fillText('H help · P pause · R restart · M mute', 1010, 682);
  }
  ctx.restore();
}

// Message ribbon just above the control deck.
export function drawMessage(ctx, game) {
  if (!game.message) return;
  ctx.save();
  ctx.font = 'bold 17px Georgia, serif';
  const w = Math.min(1120, ctx.measureText(game.message).width + 44);
  panel(ctx, (W - w) / 2, 600, w, 34, 'rgba(38,24,14,0.82)');
  ctx.fillStyle = '#fff6dd';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(game.message, W / 2, 618);
  ctx.restore();
}

export { panel, hammerIcon };
export const WEIGHT_ZONES = { guard: 288, draw: 330, takeout: 448, max: PHYS.maxThrow };
