// The Crimson skip. She reads the house, calls a shot (draw, guard,
// takeout or freeze), then searches a grid of angles, weights and curl
// directions through the real physics to find the delivery that leaves
// the best house — and adds a human wobble so she is beatable.

import { SHEET, clamp, dist, inHouse, speedForDistance } from './config.js';
import { houseState, scoreEnd, simulateThrow } from './physics-stones.js';

// How good is this final position for `team`? Counting stones dominate,
// then shot stone, then guards in front, then raw closeness. Leaving the
// opponent counting is heavily punished; blanking is mildly fine.
export function evaluate(stones, team) {
  const score = scoreEnd(stones);
  const state = houseState(stones);
  let value = 0;
  if (score.team === team) value += 100 + score.points * 46;
  else if (score.team !== -1) value -= 100 + score.points * 46;
  for (const s of stones) {
    if (!s.inPlay) continue;
    const d = dist(s.x, s.y, SHEET.teeX, SHEET.teeY);
    const mine = s.team === team;
    if (inHouse(s.x, s.y)) value += (mine ? 1 : -1) * Math.max(0, 34 - d * 0.22);
    else if (s.x > SHEET.farHogX && s.x < SHEET.teeX && Math.abs(s.y - SHEET.teeY) < 90) {
      value += mine ? 9 : -7; // a guard in front of the house
    }
  }
  if (state.shot && state.shot.team === team && state.shotDist < 40) value += 18;
  return value;
}

// Pick the call from the house state, the way a skip would talk it over:
// take out their shot stone if it is exposed, guard when ahead late,
// freeze onto theirs, otherwise draw to the button.
export function callShot(stones, team, stonesLeft, hasHammer) {
  const state = houseState(stones);
  const foe = 1 - team;
  const foeShot = state.shot && state.shot.team === foe ? state.shot : null;
  const myGuards = state.guards.filter((g) => g.team === team).length;
  if (foeShot && stonesLeft <= 6) {
    const blocked = state.guards.some(
      (g) => Math.abs(g.y - foeShot.y) < 34 && g.x < foeShot.x - 40,
    );
    if (!blocked) return { call: 'Takeout', target: { x: foeShot.x, y: foeShot.y } };
    return { call: 'Freeze', target: { x: foeShot.x - 34, y: foeShot.y } };
  }
  if (state.countingTeam === team && stonesLeft <= 4 && myGuards === 0 && !hasHammer) {
    return { call: 'Guard', target: { x: SHEET.teeX - 168, y: SHEET.teeY } };
  }
  if (state.countingTeam === team && myGuards === 0 && stonesLeft > 4) {
    return { call: 'Guard', target: { x: SHEET.teeX - 150, y: SHEET.teeY + 26 } };
  }
  return { call: 'Draw', target: { x: SHEET.teeX, y: SHEET.teeY } };
}

// Search deliveries toward the called target. The grid is coarse on
// purpose (the wobble afterwards matters more), and every candidate is
// judged by evaluate() on the simulated final house, so takeouts that
// roll out and draws that hide behind guards both price themselves in.
export function chooseThrow(stones, team, stonesLeft, hasHammer, rng) {
  const { call, target } = callShot(stones, team, stonesLeft, hasHammer);
  const baseAngle = Math.atan2(target.y - SHEET.hackY, target.x - SHEET.hackX);
  const travel = dist(SHEET.hackX, SHEET.hackY, target.x, target.y);
  let baseSpeed = speedForDistance(travel + 6);
  if (call === 'Takeout') baseSpeed = Math.max(baseSpeed + 118, 438);
  if (call === 'Freeze') baseSpeed += 26;
  if (call === 'Guard') baseSpeed = speedForDistance(travel);

  let best = null;
  for (const curl of [1, -1]) {
    for (let ai = -4; ai <= 4; ai++) {
      for (let si = -4; si <= 4; si++) {
        const angle = baseAngle + ai * 0.011 - curl * 0.028;
        const speed = baseSpeed + si * 13;
        const { world, thrown } = simulateThrow(stones, { team, angle, speed, curl });
        let value = evaluate(world, team);
        if (!thrown.inPlay) value -= 26; // rolling through is wasteful
        if (call === 'Guard' && thrown.inPlay && thrown.x > SHEET.farHogX && !inHouse(thrown.x, thrown.y)) value += 14;
        if (!best || value > best.value) best = { angle, speed, curl, value };
      }
    }
  }
  // Human wobble: a club skip, not a robot. Errors shrink a little when
  // the end is on the line (last stone, hammer in hand).
  const pressure = stonesLeft === 1 && hasHammer ? 0.55 : 1;
  const angle = best.angle + (rng() - 0.5) * 0.017 * pressure;
  const speed = clamp(best.speed + (rng() - 0.5) * 30 * pressure, 170, 540);
  const sweepPlan = rng() < 0.55; // she sweeps a bit over half her stones
  return { call, target, angle, speed, curl: best.curl, sweepPlan };
}

// The player's shot-call hints use the same reading: where to aim and
// what weight the meter wants for Draw / Guard / Takeout.
export function playerHint(stones, call) {
  const state = houseState(stones);
  const foeShot = state.shot && state.shot.team === 1 ? state.shot : null;
  if (call === 'Guard') {
    const target = { x: SHEET.teeX - 162, y: SHEET.teeY };
    return { target, speed: speedForDistance(dist(SHEET.hackX, SHEET.hackY, target.x, target.y)), text: 'Guard: park it in front of the house, hog-line weight plus a touch.' };
  }
  if (call === 'Takeout') {
    const target = foeShot ? { x: foeShot.x, y: foeShot.y } : { x: SHEET.teeX, y: SHEET.teeY };
    const speed = Math.max(speedForDistance(dist(SHEET.hackX, SHEET.hackY, target.x, target.y)) + 118, 438);
    return { target, speed, text: foeShot ? 'Takeout: firm weight, hit their shot stone square.' : 'Takeout: no target yet — firm weight through the house.' };
  }
  const target = { x: SHEET.teeX, y: SHEET.teeY };
  return { target, speed: speedForDistance(dist(SHEET.hackX, SHEET.hackY, target.x, target.y) + 6), text: 'Draw: button weight. Aim off for the curl, sweep to hold the line.' };
}
