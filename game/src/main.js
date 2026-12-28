// Lantern House Curling Club — match orchestration.
// 4 ends, 8 stones a side, 3 shot calls, 1 hammer. You skip the teal-and-
// amber Lantern stones against the Crimson AI skip under the club lanterns.

import {
  ENDS, H, PHYS, RULES_TEXT, SHEET, STONES_PER_END, TEAMS, W,
  clamp, makeRng, speedToWeight, weightToSpeed,
} from './config.js';
import {
  anyMoving, cloneStones, freeGuardViolation, hogViolation, houseState,
  makeStone, scoreEnd, simulateThrow, speedOf, stepWorld,
} from './physics-stones.js';
import { chooseThrow, playerHint } from './ai-skip.js';
import {
  drawBrushes, drawClubhouse, drawLanterns, drawSheet, drawStone, drawTrails, roundRect,
} from './render-sheet.js';
import {
  drawControlDeck, drawMessage, drawPips, drawTopHud, panel,
} from './hud-scoreboard.js';
import { ThrowInput } from './input-throw.js';
import { ClubAudio } from './audio-synth.js';
import { POSES, applyPose } from './shots-poses.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7) || 7;
const rng = makeRng(seed * 7919 + 13);
const audio = new ClubAudio();

const game = {
  phase: 'menu', // menu | aim | charging | sliding | ai | endBanner | over
  time: 0,
  end: 1,
  hammer: 0, // club courtesy: the visitor (you) throws last in end 1
  scores: [[], []],
  totals: [0, 0],
  stones: [],
  stonesLeft: [STONES_PER_END, STONES_PER_END],
  delivered: 0, // stones delivered this end (free-guard-zone clock)
  thrower: 1,
  thrownStone: null,
  snapshot: null,
  aim: { x: SHEET.teeX - 20, y: SHEET.teeY - 24 },
  curl: 1,
  weight: 0,
  charging: false,
  shotCall: 'Draw',
  hintSpeed: 330,
  hintText: '',
  sweeping: false,
  aiSweep: false,
  aiTimer: 0,
  aiPlan: null,
  trails: [],
  message: '',
  messageUntil: 0,
  banner: null,
  countingIds: new Set(),
  help: false,
  paused: false,
  poseFrozen: false,
  lastResult: null,
};

function say(text, seconds = 4.5) {
  game.message = text;
  game.messageUntil = game.time + seconds;
}

function newMatch() {
  game.end = 1;
  game.hammer = 0;
  game.scores = [[], []];
  game.totals = [0, 0];
  game.lastResult = null;
  startEnd();
  say('End 1 — you hold the hammer. Crimson throws first.', 5);
}

function startEnd() {
  game.stones = [];
  game.stonesLeft = [STONES_PER_END, STONES_PER_END];
  game.delivered = 0;
  game.trails = [];
  game.countingIds = new Set();
  game.banner = null;
  game.thrownStone = null;
  nextThrow();
}

// Non-hammer team throws first each end; teams then alternate stones.
function nextThrow() {
  const first = 1 - game.hammer;
  const thrownBy = [STONES_PER_END - game.stonesLeft[0], STONES_PER_END - game.stonesLeft[1]];
  if (game.stonesLeft[0] === 0 && game.stonesLeft[1] === 0) { finishEnd(); return; }
  game.thrower = thrownBy[first] <= thrownBy[1 - first] ? first : 1 - first;
  if (game.stonesLeft[game.thrower] === 0) game.thrower = 1 - game.thrower;
  game.weight = 0;
  game.charging = false;
  game.sweeping = false;
  if (game.thrower === 0) {
    game.phase = 'aim';
    applyShotCall(game.shotCall, false);
  } else {
    game.phase = 'ai';
    game.aiTimer = 1.15;
    game.aiPlan = null;
  }
}

function applyShotCall(call, announce = true) {
  game.shotCall = call;
  const hint = playerHint(game.stones, call);
  game.hintSpeed = hint.speed;
  game.hintText = hint.text;
  // Aim a little wide of the target to allow for the curl.
  game.aim = { x: hint.target.x, y: hint.target.y - game.curl * 34 };
  if (announce) { say(hint.text, 4); audio.ui(); }
}

function launch(team, angle, speed, curl) {
  game.snapshot = cloneStones(game.stones);
  const stone = makeStone(team, SHEET.hackX, SHEET.hackY);
  stone.number = STONES_PER_END - game.stonesLeft[team] + 1;
  stone.vx = Math.cos(angle) * speed;
  stone.vy = Math.sin(angle) * speed;
  stone.curl = curl;
  stone.thrown = true;
  game.stones.push(stone);
  game.thrownStone = stone;
  game.stonesLeft[team] -= 1;
  game.phase = 'sliding';
  game.charging = false;
  audio.release();
  return stone;
}

function playerThrow() {
  const angle = Math.atan2(game.aim.y - SHEET.hackY, game.aim.x - SHEET.hackX);
  const speed = weightToSpeed(Math.max(game.weight, 0.04));
  launch(0, angle, speed, game.curl);
  say(`Lantern ${game.shotCall.toLowerCase()} away — ${Math.round(speed)} weight. Sweep with Space!`, 3);
}

function aiThrow() {
  const plan = chooseThrow(
    game.stones, 1, game.stonesLeft[1], game.hammer === 1, rng,
  );
  game.aiPlan = plan;
  game.aiSweep = plan.sweepPlan;
  game.curl = plan.curl;
  launch(1, plan.angle, plan.speed, plan.curl);
  say(`Crimson skip calls ${plan.call.toLowerCase()}…`, 3);
}

// Once every stone rests: judge hog rule and free guard zone, then hand
// the sheet to the next thrower (or score the end).
function settleThrow() {
  const thrown = game.thrownStone;
  audio.setRumble(0);
  audio.setBrush(false);
  game.sweeping = false;
  if (thrown) thrown.thrown = false;

  const fgzGuard = game.snapshot
    ? freeGuardViolation(game.snapshot, game.stones, game.thrower, game.delivered)
    : null;
  if (fgzGuard) {
    game.stones = game.snapshot; // restore every stone, thrown one removed
    audio.denied();
    say('Free guard zone! That guard cannot be removed before the fifth stone — shot undone, thrown stone removed.', 6);
  } else if (thrown && hogViolation(thrown)) {
    thrown.inPlay = false;
    audio.denied();
    say('Hogged! The stone stopped short of the far hog line and is removed.', 5);
  } else {
    const state = houseState(game.stones);
    if (state.shot) {
      say(`${TEAMS[state.shot.team].name} holds shot stone. ${game.stonesLeft[0] + game.stonesLeft[1]} stones left in end ${game.end}.`, 3.4);
    }
  }
  game.delivered += 1;
  game.thrownStone = null;
  game.snapshot = null;
  game.aiSweep = false;
  nextThrow();
}

function finishEnd() {
  const result = scoreEnd(game.stones);
  game.scores[0].push(result.team === 0 ? result.points : 0);
  game.scores[1].push(result.team === 1 ? result.points : 0);
  game.totals[0] += result.team === 0 ? result.points : 0;
  game.totals[1] += result.team === 1 ? result.points : 0;
  game.countingIds = new Set(result.counting.map((s) => s.id));
  game.lastResult = result;
  audio.score(result.points, result.team === 0);

  const matchDone = game.end >= ENDS && game.totals[0] !== game.totals[1];
  const extra = game.end >= ENDS && game.totals[0] === game.totals[1];
  let title;
  const lines = [];
  if (result.team === -1) {
    title = `END ${game.end} — BLANK END`;
    lines.push('Nobody counts. A blank end keeps the hammer where it is.');
  } else {
    title = `END ${game.end} — ${TEAMS[result.team].name} SCORES ${result.points}`;
    lines.push(result.points >= 3
      ? 'A big end under the lanterns!'
      : 'Counting stones are ringed in amber.');
  }
  // Hammer: the team that lost the end throws last next end.
  if (result.team !== -1) game.hammer = 1 - result.team;
  lines.push(`Hammer next end: ${TEAMS[game.hammer].name}.`);
  lines.push(`Match score: LANTERN ${game.totals[0]} · CRIMSON ${game.totals[1]}`);
  if (extra) lines.push('Tied after 4 ends — one extra end decides it!');
  game.banner = { title, lines };
  game.phase = matchDone ? 'over' : 'endBanner';
  if (matchDone) {
    const win = game.totals[0] > game.totals[1];
    game.banner.title = win ? 'LANTERN WINS THE CLUB NIGHT!' : 'CRIMSON TAKES THE CLUB NIGHT';
    game.banner.lines.push(win
      ? 'The lanterns are lit for you, skip. Press R for a rematch.'
      : 'The Crimson skip bows to the house. Press R for a rematch.');
    audio.fanfare(win);
  }
  say('', 0);
}

function advanceFromBanner() {
  if (game.phase === 'over') { newMatch(); return; }
  if (game.phase !== 'endBanner') return;
  game.end += 1;
  startEnd();
  say(`End ${game.end} — ${TEAMS[game.hammer].name} holds the hammer.`, 4.5);
}

// ---- simulation step ---------------------------------------------------

function update(dt) {
  game.time += dt;
  if (game.message && game.time > game.messageUntil && !game.poseFrozen) game.message = '';
  for (const t of game.trails) t.life -= dt * 0.12;
  game.trails = game.trails.filter((t) => t.life > 0);
  if (game.paused || game.help || game.poseFrozen) return;

  if (game.phase === 'charging') {
    game.weight = clamp(game.weight + dt / PHYS.chargeTime, 0, 1);
  }

  if (game.phase === 'ai') {
    game.aiTimer -= dt;
    if (game.aiTimer <= 0) aiThrow();
  }

  if (game.phase === 'sliding') {
    const thrown = game.thrownStone;
    const wantSweep = game.thrower === 0
      ? input.sweeping
      : game.aiSweep && thrown && speedOf(thrown) > 70 && speedOf(thrown) < 205 && thrown.x < SHEET.teeX - 40;
    game.sweeping = Boolean(wantSweep && thrown && thrown.inPlay && speedOf(thrown) > 30);
    const events = [];
    const sub = 4;
    for (let i = 0; i < sub; i++) stepWorld(game.stones, dt / sub, game.sweeping, events);
    for (const e of events) if (e.type === 'hit') audio.click(e.power);
    if (thrown && thrown.inPlay) {
      audio.setRumble(clamp(speedOf(thrown) / 420, 0, 1));
      audio.setBrush(game.sweeping);
      if (game.sweeping) addBrushTrail(thrown);
      else if (speedOf(thrown) > 60) addStoneTrail(thrown);
    }
    if (!anyMoving(game.stones)) settleThrow();
  }
}

function addBrushTrail(stone) {
  const sp = speedOf(stone) || 1;
  const ux = stone.vx / sp, uy = stone.vy / sp;
  const px = -uy, py = ux;
  const scrub = Math.sin(game.time * 26) * 13;
  for (const side of [-1, 1]) {
    const bx = stone.x + ux * 30 + px * (side * 20 + scrub);
    const by = stone.y + uy * 30 + py * (side * 20 + scrub);
    game.trails.push({
      x1: bx - px * 14, y1: by - py * 14, x2: bx + px * 14, y2: by + py * 14,
      life: 1, width: 7,
    });
  }
  if (game.trails.length > 420) game.trails.splice(0, game.trails.length - 420);
}

function addStoneTrail(stone) {
  game.trails.push({
    x1: stone.x - stone.vx * 0.03, y1: stone.y - stone.vy * 0.03,
    x2: stone.x, y2: stone.y, life: 0.4, width: 9,
  });
  if (game.trails.length > 420) game.trails.splice(0, game.trails.length - 420);
}

// ---- drawing -----------------------------------------------------------

function drawAimPreview() {
  if (game.phase !== 'aim' && game.phase !== 'charging') return;
  const angle = Math.atan2(game.aim.y - SHEET.hackY, game.aim.x - SHEET.hackX);
  const speed = game.phase === 'charging'
    ? weightToSpeed(Math.max(game.weight, 0.04))
    : game.hintSpeed;
  const { path, thrown } = simulateThrow(game.stones, {
    team: 0, angle, speed, curl: game.curl,
  });
  ctx.save();
  // The skip's broom at the aim point.
  ctx.strokeStyle = '#f2a63b'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(game.aim.x, game.aim.y - 26); ctx.lineTo(game.aim.x, game.aim.y + 10);
  ctx.stroke();
  ctx.fillStyle = '#17707c';
  roundRect(ctx, game.aim.x - 13, game.aim.y + 8, 26, 10, 3); ctx.fill();
  // Predicted curl curve.
  ctx.strokeStyle = 'rgba(23,112,124,0.85)';
  ctx.lineWidth = 3;
  ctx.setLineDash([2, 9]);
  ctx.beginPath();
  path.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.stroke();
  ctx.setLineDash([]);
  // Ghost stone where the preview comes to rest.
  ctx.globalAlpha = 0.45;
  drawStone(ctx, { ...thrown, team: 0, number: 0 });
  ctx.globalAlpha = 1;
  ctx.strokeStyle = '#f2a63b'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(thrown.x, thrown.y, 22, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}

function drawHackStone() {
  if (game.phase !== 'aim' && game.phase !== 'charging' && game.phase !== 'ai') return;
  const team = game.phase === 'ai' ? 1 : 0;
  drawStone(ctx, {
    team, x: SHEET.hackX, y: SHEET.hackY, r: 16, spin: game.curl * 0.5,
    number: STONES_PER_END - game.stonesLeft[team] + 1,
  });
}

function drawBanner() {
  if (!game.banner) return;
  if (game.phase !== 'endBanner' && game.phase !== 'over') return;
  ctx.save();
  ctx.fillStyle = 'rgba(20,12,6,0.45)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, 340, 238, 600, 230, 'rgba(38,24,14,0.94)');
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f2a63b';
  ctx.font = 'bold 34px Georgia, serif';
  ctx.fillText(game.banner.title, W / 2, 300);
  ctx.fillStyle = '#f4e9cf';
  ctx.font = '18px Georgia, serif';
  game.banner.lines.forEach((line, i) => ctx.fillText(line, W / 2, 348 + i * 32));
  ctx.font = 'bold 16px Georgia, serif';
  ctx.fillStyle = '#fff3c4';
  ctx.fillText(game.phase === 'over' ? 'Press R or click for a rematch' : 'Click or press Enter for the next end', W / 2, 348 + game.banner.lines.length * 32 + 14);
  ctx.restore();
}

function drawMenu() {
  if (game.phase !== 'menu') return;
  ctx.save();
  ctx.fillStyle = 'rgba(20,12,6,0.52)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, 290, 150, 700, 420, 'rgba(38,24,14,0.95)');
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f2a63b';
  ctx.font = 'bold 42px Georgia, serif';
  ctx.fillText('LANTERN HOUSE', W / 2, 222);
  ctx.fillText('CURLING CLUB', W / 2, 268);
  ctx.fillStyle = '#f4e9cf';
  ctx.font = '19px Georgia, serif';
  ctx.fillText('4 ends · 8 stones a side · 3 shot calls · 1 hammer', W / 2, 308);
  ctx.font = '16px Georgia, serif';
  const lines = [
    'You skip the teal-and-amber Lantern stones against the Crimson skip.',
    'Aim with the mouse, pick Draw / Guard / Takeout (1/2/3), set the curl',
    'with A/D, then hold mouse or Space to charge the weight and release.',
    'While your stone runs, hold Space to sweep it farther and straighter.',
    'Closest stone to the button scores. Hog line and free guard zone',
    'rules are enforced — press H any time for the full club rules.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, W / 2, 348 + i * 27));
  ctx.fillStyle = '#f2a63b';
  roundRect(ctx, W / 2 - 150, 496, 300, 48, 10); ctx.fill();
  ctx.fillStyle = '#3c2617';
  ctx.font = 'bold 21px Georgia, serif';
  ctx.fillText('TAKE THE ICE — CLICK', W / 2, 527);
  ctx.restore();
}

function drawHelp() {
  if (!game.help) return;
  ctx.save();
  ctx.fillStyle = 'rgba(20,12,6,0.62)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, 240, 120, 800, 480, 'rgba(38,24,14,0.96)');
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f2a63b';
  ctx.font = 'bold 30px Georgia, serif';
  ctx.fillText('CLUB RULES & CONTROLS', W / 2, 172);
  ctx.fillStyle = '#f4e9cf';
  ctx.font = '16px Georgia, serif';
  RULES_TEXT.forEach((line, i) => ctx.fillText(line, W / 2, 212 + i * 25));
  const controls = [
    'Mouse aim · 1/2/3 or buttons: Draw / Guard / Takeout',
    'A/D or Q/E: curl direction · hold mouse/Space: charge, release: throw',
    'Hold Space / mouse / S while sliding: sweep · arrows nudge aim',
    'H help · P pause · R restart · M mute',
  ];
  ctx.fillStyle = '#fff3c4';
  controls.forEach((line, i) => ctx.fillText(line, W / 2, 212 + RULES_TEXT.length * 25 + 26 + i * 27));
  ctx.restore();
}

function draw() {
  drawClubhouse(ctx, game.time);
  drawSheet(ctx);
  drawLanterns(ctx, game.time);
  drawTrails(ctx, game.trails);
  drawAimPreview();
  for (const stone of game.stones) {
    if (stone.inPlay) drawStone(ctx, stone, { counting: game.countingIds.has(stone.id) });
  }
  drawHackStone();
  if (game.phase === 'sliding' && game.thrownStone?.inPlay) {
    drawBrushes(ctx, game.thrownStone, game.poseFrozen ? 0.42 : game.time, game.sweeping);
  }
  drawTopHud(ctx, game);
  drawPips(ctx, game);
  drawMessage(ctx, game);
  drawControlDeck(ctx, game);
  drawBanner();
  drawMenu();
  drawHelp();
  if (game.paused) {
    ctx.save();
    ctx.fillStyle = 'rgba(20,12,6,0.5)';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#fff6dd';
    ctx.font = 'bold 40px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED — press P to resume', W / 2, H / 2);
    ctx.restore();
  }
}

// ---- input wiring ------------------------------------------------------

const input = new ThrowInput(canvas, {
  onAim(x, y) {
    if (game.phase === 'aim' || game.phase === 'charging') {
      game.aim = { x: clamp(x, SHEET.hackX + 60, 1180), y: clamp(y, 120, 600) };
    }
  },
  onPress() {
    audio.ensure();
    if (game.phase === 'menu') { newMatch(); return; }
    if (game.phase === 'endBanner' || game.phase === 'over') { advanceFromBanner(); return; }
    if (game.phase === 'aim' && !game.paused && !game.help) {
      game.phase = 'charging';
      game.weight = 0;
      game.charging = true;
    }
  },
  onRelease() {
    if (game.phase === 'charging') playerThrow();
  },
  onCurl(dir) {
    if (game.phase !== 'aim' && game.phase !== 'charging') return;
    game.curl = dir;
    applyShotCall(game.shotCall, false);
    say(dir > 0 ? 'Out-turn: the stone curls right (down-sheet).' : 'In-turn: the stone curls left (up-sheet).', 2.4);
    audio.ui();
  },
  onButton(id) {
    audio.ensure();
    if (id.startsWith('call:')) {
      if (game.phase === 'aim' || game.phase === 'charging') applyShotCall(id.slice(5));
    } else if (id.startsWith('curl:')) {
      const dir = Number(id.slice(5));
      if (game.phase === 'aim' || game.phase === 'charging') {
        game.curl = dir;
        applyShotCall(game.shotCall, false);
        audio.ui();
      }
    }
  },
  onHelp() { game.help = !game.help; },
  onPause() { if (game.phase !== 'menu') game.paused = !game.paused; },
  onRestart() { game.paused = false; game.help = false; newMatch(); },
  onMute() { say(audio.toggleMute() ? 'Sound muted (M).' : 'Sound on (M).', 2); },
  onConfirm() {
    if (game.phase === 'menu') newMatch();
    else advanceFromBanner();
  },
});

// ---- boot, poses, test hooks ------------------------------------------

const pose = params.get('shot');
if (pose && POSES.includes(pose)) {
  applyPose(game, pose);
} else {
  // A dressed house behind the start screen, so the club looks alive.
  applyPose(game, 'cover');
  game.poseFrozen = false;
  game.phase = 'menu';
  game.banner = null;
  game.message = '';
  game.sweeping = false;
  game.thrownStone = null;
  game.stones = game.stones.filter((s) => !s.thrown);
  game.scores = [[], []];
  game.totals = [0, 0];
  game.end = 1;
  game.hammer = 0;
  game.stonesLeft = [STONES_PER_END, STONES_PER_END];
}

window.__curlingState = () => ({
  phase: game.phase,
  end: game.end,
  hammer: game.hammer,
  totals: [...game.totals],
  scores: game.scores.map((s) => [...s]),
  stonesLeft: [...game.stonesLeft],
  thrower: game.thrower,
  stonesInPlay: game.stones.filter((s) => s.inPlay).length,
  weight: game.weight,
  hintWeight: speedToWeight(game.hintSpeed),
  shotCall: game.shotCall,
  message: game.message,
});

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
window.__shotReady = true;
