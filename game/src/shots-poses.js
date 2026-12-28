// Deterministic screenshot poses (?shot=cover|aim|sweep|score&seed=7).
// Each pose builds a real mid-match position with the game's own stone
// objects, so the cover shows exactly what a player sees: both teams in
// the house, guards in the free guard zone, brush trails on the ice and
// the full scoreboard HUD.

import { SHEET } from './config.js';
import { makeStone } from './physics-stones.js';

function stone(team, x, y, number) {
  const s = makeStone(team, x, y);
  s.number = number;
  s.spin = (x * 0.7 + y) % (Math.PI * 2);
  return s;
}

// A believable end-3 house: Lantern shot stone on the button, Crimson
// biting the 4-foot, stones scattered through the rings, a guard each in
// the free guard zone.
export function houseStones() {
  return [
    stone(0, SHEET.teeX - 8, SHEET.teeY + 10, 5),   // Lantern, shot stone
    stone(1, SHEET.teeX + 34, SHEET.teeY - 26, 4),  // Crimson in the 4 ft
    stone(0, SHEET.teeX - 58, SHEET.teeY - 44, 3),  // Lantern in the 8 ft
    stone(1, SHEET.teeX + 72, SHEET.teeY + 38, 3),  // Crimson in the 12 ft
    stone(0, SHEET.teeX + 18, SHEET.teeY + 84, 2),  // Lantern deep in the 8
    stone(1, SHEET.teeX - 96, SHEET.teeY + 30, 2),  // Crimson edge of 12
    stone(0, SHEET.teeX - 164, SHEET.teeY - 12, 4), // Lantern guard (FGZ)
    stone(1, SHEET.teeX - 196, SHEET.teeY + 58, 5), // Crimson guard (FGZ)
  ];
}

// Pale brush strokes curving down the sheet toward the house, as if the
// sweepers have just worked a draw in.
export function brushTrails() {
  const trails = [];
  for (let i = 0; i < 46; i++) {
    const t = i / 46;
    const x = 430 + t * 300;
    const y = SHEET.teeY + 72 - t * 52 + Math.sin(t * 9) * 7;
    trails.push({ x1: x, y1: y - 13, x2: x + 16, y2: y + 13, life: 0.35 + t * 0.6, width: 7 });
    trails.push({ x1: x, y1: y + 15, x2: x + 16, y2: y + 41, life: 0.3 + t * 0.55, width: 7 });
  }
  return trails;
}

export function applyPose(game, pose) {
  game.scores = [[2, 0], [0, 1]];
  game.totals = [2, 1];
  game.end = 3;
  game.hammer = 0;
  game.stonesLeft = [3, 3];
  game.delivered = 10;
  game.stones = houseStones();
  game.trails = brushTrails();
  game.shotCall = 'Draw';
  game.curl = 1;
  game.aim = { x: SHEET.teeX - 26, y: SHEET.teeY - 30 };
  game.weight = 0.46;
  game.hintSpeed = 330;
  game.message = '';

  if (pose === 'cover' || pose === 'sweep') {
    // A Lantern stone running down the sheet with the brushes down.
    const running = stone(0, pose === 'cover' ? 724 : 756, SHEET.teeY + (pose === 'cover' ? 26 : 44), 6);
    running.vx = 210; running.vy = -14;
    running.thrown = true; running.curl = 1;
    game.stones.push(running);
    game.thrownStone = running;
    game.thrower = 0;
    game.phase = 'sliding';
    game.sweeping = true;
    game.stonesLeft = [2, 3];
    game.message = pose === 'cover'
      ? 'End 3 — Lantern drawing to the button, brushes down!'
      : 'SWEEP! Hold Space to carry it farther and straighter.';
  } else if (pose === 'aim') {
    game.aim = { x: SHEET.teeX - 6, y: SHEET.teeY - 80 };
    game.phase = 'aim';
    game.thrower = 0;
    game.weight = 0.44;
    game.message = 'Draw call: aim off for the curl, hold to charge the weight.';
  } else if (pose === 'score') {
    game.phase = 'endBanner';
    game.banner = {
      title: 'END 3 — LANTERN SCORES 2',
      lines: [
        'Shot stone on the button, second stone in the 8-foot.',
        'Crimson takes the hammer into end 4.',
        'Match score: LANTERN 4 · CRIMSON 1',
      ],
    };
    game.scores = [[2, 0, 2], [0, 1, 0]];
    game.totals = [4, 1];
    game.stonesLeft = [0, 0];
    game.countingIds = new Set(game.stones.slice(0, 1).concat(game.stones[2]).map((s) => s.id));
    game.message = 'Counting stones are ringed in amber.';
  }
  game.poseFrozen = true;
  return game;
}

export const POSES = ['cover', 'aim', 'sweep', 'score'];
