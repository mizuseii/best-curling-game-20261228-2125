// Stone physics: pebbled-ice friction, curl that grows as a stone slows,
// elastic granite collisions, out-of-play removal, the hog rule and the
// free-guard-zone restore. Pure functions over plain stone objects so the
// aim preview and the AI skip can simulate the very same world.

import { PHYS, SHEET, STONE_R, dist, inFreeGuardZone, inHouse } from './config.js';

let nextId = 1;
export function makeStone(team, x, y) {
  return {
    id: nextId++, team, x, y, vx: 0, vy: 0, r: STONE_R,
    curl: 1, thrown: false, touched: false, inPlay: true,
    spin: 0, number: 0,
  };
}

export function cloneStones(stones) {
  return stones.map((s) => ({ ...s }));
}

export const speedOf = (s) => Math.hypot(s.vx, s.vy);
export const anyMoving = (stones) => stones.some((s) => s.inPlay && speedOf(s) > PHYS.stopSpeed);

// Advance the world one fixed step. `sweeping` applies to the thrown stone
// only (the brushes work in front of it); `events` collects collisions so
// the caller can play granite clicks at the right loudness.
export function stepWorld(stones, dt, sweeping, events) {
  for (const s of stones) {
    if (!s.inPlay) continue;
    const sp = speedOf(s);
    if (sp <= 0) continue;
    const ux = s.vx / sp, uy = s.vy / sp;
    // Curl: sideways acceleration perpendicular to travel. It is gentle at
    // delivery speed and bites late, which is why draws bend most near
    // the house. Sweeping mostly straightens it out.
    const late = Math.max(0, 1 - sp / 430);
    let curlA = PHYS.curlAccel * (0.25 + 0.95 * late * late) * s.curl;
    if (sweeping && s.thrown) curlA *= PHYS.sweepCurl;
    s.vx += -uy * curlA * dt;
    s.vy += ux * curlA * dt;
    // Friction along the direction of travel.
    let decel = PHYS.friction;
    if (sweeping && s.thrown) decel *= PHYS.sweepFriction;
    const nsp = Math.max(0, speedOf(s) - decel * dt);
    if (nsp <= PHYS.stopSpeed && sp < 26) { s.vx = 0; s.vy = 0; }
    else {
      const k = nsp / Math.max(0.0001, speedOf(s));
      s.vx *= k; s.vy *= k;
    }
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.spin += (s.curl * speedOf(s) * dt) / 90;
  }
  collide(stones, events);
  removeOutOfPlay(stones);
}

// Equal-mass elastic collisions with a touch of energy loss. Positional
// separation first so stones never overlap, then the normal impulse.
export function collide(stones, events) {
  for (let i = 0; i < stones.length; i++) {
    const a = stones[i];
    if (!a.inPlay) continue;
    for (let j = i + 1; j < stones.length; j++) {
      const b = stones[j];
      if (!b.inPlay) continue;
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = a.r + b.r;
      if (d >= min || d === 0) continue;
      const nx = dx / d, ny = dy / d;
      const overlap = (min - d) / 2;
      a.x -= nx * overlap; a.y -= ny * overlap;
      b.x += nx * overlap; b.y += ny * overlap;
      const rvx = b.vx - a.vx, rvy = b.vy - a.vy;
      const along = rvx * nx + rvy * ny;
      if (along >= 0) continue;
      const impulse = (-(1 + PHYS.restitution) * along) / 2;
      a.vx -= impulse * nx; a.vy -= impulse * ny;
      b.vx += impulse * nx; b.vy += impulse * ny;
      a.touched = true; b.touched = true;
      if (events) events.push({ type: 'hit', power: Math.min(1, Math.abs(along) / 320), x: a.x, y: a.y });
    }
  }
}

// Stones that cross a side line, pass the back line, or slide back behind
// the hack leave play. A stone still touching the line stays.
export function removeOutOfPlay(stones) {
  for (const s of stones) {
    if (!s.inPlay) continue;
    if (s.y - s.r < SHEET.top - 6 || s.y + s.r > SHEET.bottom + 6) s.inPlay = false;
    else if (s.x - s.r > SHEET.backX + 4) s.inPlay = false;
    else if (s.x + s.r < SHEET.left - 10) s.inPlay = false;
  }
}

// Simulate a throw on a cloned world until everything rests (or a time
// cap). Returns the final stones and the thrown stone's path — the aim
// preview draws the path, the AI scores the final position.
export function simulateThrow(stones, throwSpec, sweepingAt) {
  const world = cloneStones(stones);
  const thrown = makeStone(throwSpec.team, SHEET.hackX, SHEET.hackY);
  thrown.id = -1;
  thrown.vx = Math.cos(throwSpec.angle) * throwSpec.speed;
  thrown.vy = Math.sin(throwSpec.angle) * throwSpec.speed;
  thrown.curl = throwSpec.curl;
  thrown.thrown = true;
  world.push(thrown);
  const path = [{ x: thrown.x, y: thrown.y }];
  const dt = 1 / 120;
  for (let step = 0; step < 120 * 14; step++) {
    const sweeping = sweepingAt ? sweepingAt(step * dt, thrown) : false;
    stepWorld(world, dt, sweeping, null);
    if (step % 6 === 0) path.push({ x: thrown.x, y: thrown.y });
    if (!thrown.inPlay && !anyMoving(world)) break;
    if (step > 30 && !anyMoving(world)) break;
  }
  path.push({ x: thrown.x, y: thrown.y });
  return { world, thrown, path };
}

// Hog rule, judged once the thrown stone rests: short of the far hog line
// and never touched another stone means it never legally arrived.
export function hogViolation(thrown) {
  return thrown.inPlay && !thrown.touched && thrown.x + thrown.r < SHEET.farHogX;
}

// Free guard zone check. `before` is a snapshot from before the throw;
// if an opponent guard that sat in the zone has been removed from play
// before the fifth stone of the end, the shot is undone: every stone is
// restored and the thrown stone is taken away.
export function freeGuardViolation(before, after, thrownTeam, stonesDeliveredBefore) {
  if (stonesDeliveredBefore >= 4) return null;
  for (const old of before) {
    if (!old.inPlay || old.team === thrownTeam) continue;
    if (!inFreeGuardZone(old.x, old.y)) continue;
    const now = after.find((s) => s.id === old.id);
    if (now && !now.inPlay) return old;
  }
  return null;
}

// Scoring: stones touching the house, ranked by distance to the button.
// Only the team with the closest stone scores, one per stone that beats
// the opponent's best.
export function scoreEnd(stones) {
  const ranked = stones
    .filter((s) => s.inPlay && inHouse(s.x, s.y))
    .map((s) => ({ stone: s, d: dist(s.x, s.y, SHEET.teeX, SHEET.teeY) }))
    .sort((a, b) => a.d - b.d);
  if (ranked.length === 0) return { team: -1, points: 0, counting: [], ranked };
  const team = ranked[0].stone.team;
  const counting = [];
  for (const entry of ranked) {
    if (entry.stone.team !== team) break;
    counting.push(entry.stone);
  }
  return { team, points: counting.length, counting, ranked };
}

// A quick read of the house for messages and the AI: who is shot stone,
// how many each side has counting, and where the guards sit.
export function houseState(stones) {
  const score = scoreEnd(stones);
  const guards = stones.filter((s) => s.inPlay && inFreeGuardZone(s.x, s.y));
  return {
    shot: score.ranked[0]?.stone ?? null,
    shotDist: score.ranked[0]?.d ?? Infinity,
    countingTeam: score.team,
    counting: score.counting,
    guards,
    inHouse: score.ranked.map((e) => e.stone),
  };
}
