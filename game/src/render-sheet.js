// Drawing the club rink: wooden clubhouse frame, hanging lanterns,
// banners, pebbled ice, the house rings, lines and labels, brush trails,
// stones with granite shading and handles, and the sweepers' brushes.

import { H, RINGS, SHEET, TEAMS, W, clamp, makeRng } from './config.js';

// Pebble texture and lantern positions are seeded once so the ice never
// shimmers between frames.
const pebbleRng = makeRng(20261228);
const PEBBLES = Array.from({ length: 2600 }, () => ({
  x: SHEET.left + pebbleRng() * (SHEET.right - SHEET.left),
  y: SHEET.top + pebbleRng() * (SHEET.bottom - SHEET.top),
  r: 0.6 + pebbleRng() * 1.5,
  a: 0.05 + pebbleRng() * 0.16,
}));
const LANTERNS = [262, 478, 694, 910, 1146].map((x, i) => ({ x, sway: i * 1.7 }));

export function drawClubhouse(ctx, time) {
  // Warm wooden walls around the sheet.
  const wall = ctx.createLinearGradient(0, 0, 0, H);
  wall.addColorStop(0, '#4a2f1d');
  wall.addColorStop(0.5, '#5d3b24');
  wall.addColorStop(1, '#3c2617');
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, W, H);
  // Planks.
  ctx.strokeStyle = 'rgba(0,0,0,0.22)';
  ctx.lineWidth = 1;
  for (let x = 0; x < W; x += 46) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
  }
  for (let y = 0; y < H; y += 46) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
  }
}

// Hanging lanterns over the top edge of the ice, glow spilling down.
// Drawn after the sheet so the lamps hang in front of the ice edge.
export function drawLanterns(ctx, time) {
  for (const lantern of LANTERNS) {
    const sway = Math.sin(time * 0.7 + lantern.sway) * 3;
    const x = lantern.x + sway;
    const glow = ctx.createRadialGradient(x, 132, 4, x, 132, 150);
    glow.addColorStop(0, 'rgba(255,190,90,0.32)');
    glow.addColorStop(1, 'rgba(255,190,90,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x - 150, 60, 300, 240);
    ctx.strokeStyle = '#2a1a0e'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(lantern.x, 96); ctx.lineTo(x, 116); ctx.stroke();
    ctx.fillStyle = '#2a1a0e';
    roundRect(ctx, x - 11, 116, 22, 7, 2); ctx.fill();
    const lamp = ctx.createRadialGradient(x, 134, 2, x, 134, 16);
    lamp.addColorStop(0, '#fff3c4');
    lamp.addColorStop(0.6, '#ffb84d');
    lamp.addColorStop(1, '#e07f1f');
    ctx.fillStyle = lamp;
    roundRect(ctx, x - 10, 123, 20, 24, 6); ctx.fill();
    ctx.strokeStyle = 'rgba(42,26,14,0.85)'; ctx.lineWidth = 1.5;
    roundRect(ctx, x - 10, 123, 20, 24, 6); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - 10, 135); ctx.lineTo(x + 10, 135); ctx.stroke();
  }
}

export function drawSheet(ctx) {
  const { left, right, top, bottom } = SHEET;
  // Ice with a cool centre and warmer edges under the lanterns.
  const ice = ctx.createLinearGradient(left, top, right, bottom);
  ice.addColorStop(0, '#dfeef0');
  ice.addColorStop(0.45, '#f2f7f4');
  ice.addColorStop(1, '#e3eef2');
  ctx.fillStyle = ice;
  roundRect(ctx, left - 14, top - 14, right - left + 28, bottom - top + 28, 18);
  ctx.fill();
  ctx.strokeStyle = '#8a5a33'; ctx.lineWidth = 5; ctx.stroke();
  ctx.save();
  roundRect(ctx, left - 14, top - 14, right - left + 28, bottom - top + 28, 18);
  ctx.clip();
  // Pebble.
  for (const p of PEBBLES) {
    ctx.fillStyle = `rgba(120,160,175,${p.a})`;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  // Free guard zone tint, hog line to tee outside the house.
  ctx.fillStyle = 'rgba(242,166,59,0.10)';
  ctx.fillRect(SHEET.farHogX, top, SHEET.teeX - SHEET.farHogX, bottom - top);
  // House rings, outside in.
  for (const ring of RINGS) {
    ctx.fillStyle = ring.fill;
    ctx.beginPath();
    ctx.arc(SHEET.teeX, SHEET.teeY, ring.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(40,60,70,0.35)'; ctx.lineWidth = 1.5; ctx.stroke();
  }
  // Centre line and tee line.
  ctx.strokeStyle = 'rgba(39,65,86,0.55)'; ctx.lineWidth = 2;
  ctx.setLineDash([10, 8]);
  ctx.beginPath(); ctx.moveTo(left, SHEET.centerY); ctx.lineTo(right, SHEET.centerY); ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = 'rgba(39,65,86,0.8)';
  ctx.beginPath(); ctx.moveTo(SHEET.teeX, top); ctx.lineTo(SHEET.teeX, bottom); ctx.stroke();
  // Hog lines, wide and red, the way they are painted.
  for (const x of [SHEET.nearHogX, SHEET.farHogX]) {
    ctx.fillStyle = 'rgba(179,53,47,0.85)';
    ctx.fillRect(x - 5, top, 10, bottom - top);
  }
  // Back line.
  ctx.fillStyle = 'rgba(39,65,86,0.8)';
  ctx.fillRect(SHEET.backX - 2, top, 4, bottom - top);
  // Side lines.
  ctx.strokeStyle = 'rgba(39,65,86,0.65)'; ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(left, top); ctx.lineTo(right, top);
  ctx.moveTo(left, bottom); ctx.lineTo(right, bottom);
  ctx.stroke();
  // Painted club crest at centre ice, under the pebble sheen.
  ctx.save();
  ctx.globalAlpha = 0.16;
  ctx.strokeStyle = '#17707c'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(618, SHEET.centerY, 92, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = '#b3352f'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(618, SHEET.centerY, 74, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#274156';
  ctx.font = 'bold 25px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('LANTERN', 618, SHEET.centerY - 8);
  ctx.fillText('HOUSE', 618, SHEET.centerY + 22);
  ctx.font = 'bold 13px Georgia, serif';
  ctx.fillText('EST. 1897', 618, SHEET.centerY + 46);
  ctx.restore();
  // Spare-stone racks in the near corners, both colours racked and ready.
  for (const [team, y] of [[0, SHEET.top + 34], [1, SHEET.bottom - 34]]) {
    for (let i = 0; i < 4; i++) {
      drawStone(ctx, {
        team, x: 116 + i * 36, y, r: 15, spin: i * 1.3 + team, number: 0,
      });
    }
  }
  // The hack: two rubber footholds.
  ctx.fillStyle = '#33302c';
  roundRect(ctx, SHEET.hackX - 26, SHEET.hackY - 30, 16, 24, 4); ctx.fill();
  roundRect(ctx, SHEET.hackX - 26, SHEET.hackY + 6, 16, 24, 4); ctx.fill();
  ctx.restore();
  drawSheetLabels(ctx);
}

function drawSheetLabels(ctx) {
  ctx.save();
  ctx.font = 'bold 13px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(39,65,86,0.75)';
  ctx.fillText('HACK', SHEET.hackX + 118, SHEET.bottom - 16);
  ctx.fillText('HOG LINE', SHEET.nearHogX, SHEET.top + 20);
  ctx.fillText('HOG LINE', SHEET.farHogX, SHEET.top + 20);
  ctx.fillText('FREE GUARD ZONE', (SHEET.farHogX + SHEET.teeX) / 2, SHEET.bottom - 16);
  ctx.fillText('TEE', SHEET.teeX, SHEET.top + 20);
  ctx.fillText('BACK', SHEET.backX, SHEET.bottom - 16);
  ctx.font = 'bold 12px Georgia, serif';
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.fillText('12 ft', SHEET.teeX, SHEET.teeY - RINGS[0].r + 16);
  ctx.fillStyle = 'rgba(39,65,86,0.8)';
  ctx.fillText('8 ft', SHEET.teeX, SHEET.teeY - RINGS[1].r + 15);
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.fillText('4 ft', SHEET.teeX, SHEET.teeY - RINGS[2].r + 14);
  ctx.restore();
}

// Brush marks left on the ice: short pale strokes that fade over time.
export function drawTrails(ctx, trails) {
  ctx.save();
  ctx.lineCap = 'round';
  for (const t of trails) {
    ctx.strokeStyle = `rgba(70,130,150,${clamp(t.life, 0, 1) * 0.5})`;
    ctx.lineWidth = t.width;
    ctx.beginPath(); ctx.moveTo(t.x1, t.y1); ctx.lineTo(t.x2, t.y2); ctx.stroke();
  }
  ctx.restore();
}

export function drawStone(ctx, stone, opts = {}) {
  const team = TEAMS[stone.team];
  ctx.save();
  // Shadow.
  ctx.fillStyle = 'rgba(30,50,60,0.28)';
  ctx.beginPath();
  ctx.ellipse(stone.x + 3, stone.y + 5, stone.r, stone.r * 0.92, 0, 0, Math.PI * 2);
  ctx.fill();
  // Granite body with a polished running band.
  const body = ctx.createRadialGradient(
    stone.x - 5, stone.y - 6, 3, stone.x, stone.y, stone.r,
  );
  body.addColorStop(0, '#fdfdf8');
  body.addColorStop(0.45, '#cfd6d2');
  body.addColorStop(0.8, '#9fb0ac');
  body.addColorStop(1, '#74867f');
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.arc(stone.x, stone.y, stone.r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(50,70,70,0.55)'; ctx.lineWidth = 1.2; ctx.stroke();
  // Team-coloured top disc.
  const disc = ctx.createRadialGradient(
    stone.x - 4, stone.y - 5, 2, stone.x, stone.y, stone.r * 0.78,
  );
  disc.addColorStop(0, team.body);
  disc.addColorStop(1, team.bodyDark);
  ctx.fillStyle = disc;
  ctx.beginPath(); ctx.arc(stone.x, stone.y, stone.r * 0.78, 0, Math.PI * 2); ctx.fill();
  // Handle: a gooseneck arc that rotates as the stone curls.
  ctx.translate(stone.x, stone.y);
  ctx.rotate(stone.spin || 0);
  ctx.strokeStyle = team.handleDark; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(0, 1, 8.5, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
  ctx.strokeStyle = team.handle; ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.arc(0, 0, 8.5, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
  ctx.fillStyle = team.handle;
  ctx.beginPath(); ctx.arc(0, 0, 3.2, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  if (opts.counting) {
    ctx.save();
    ctx.strokeStyle = '#f2a63b'; ctx.lineWidth = 3;
    ctx.setLineDash([6, 5]);
    ctx.beginPath(); ctx.arc(stone.x, stone.y, stone.r + 6, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
  if (stone.number) {
    ctx.save();
    ctx.font = 'bold 10px Georgia, serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.fillText(String(stone.number), stone.x, stone.y + stone.r - 5);
    ctx.restore();
  }
}

// Two sweepers' brushes working the ice just ahead of a sliding stone.
export function drawBrushes(ctx, stone, time, active) {
  if (!stone) return;
  const sp = Math.hypot(stone.vx, stone.vy);
  const ux = sp > 1 ? stone.vx / sp : 1;
  const uy = sp > 1 ? stone.vy / sp : 0;
  const px = -uy, py = ux;
  ctx.save();
  for (const side of [-1, 1]) {
    const scrub = active ? Math.sin(time * 26 + side * 2.2) * 13 : 0;
    const bx = stone.x + ux * 30 + px * (side * 20 + scrub);
    const by = stone.y + uy * 30 + py * (side * 20 + scrub);
    // Handle angled back toward an unseen sweeper.
    ctx.strokeStyle = '#8a5a33'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(bx - ux * 54 - px * side * 16, by - uy * 54 - py * side * 16);
    ctx.lineTo(bx, by);
    ctx.stroke();
    // Brush head.
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(Math.atan2(uy, ux));
    ctx.fillStyle = side < 0 ? '#17707c' : '#b3352f';
    roundRect(ctx, -6, -17, 12, 34, 4); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = -14; i <= 14; i += 4) ctx.fillRect(4, i, 5, 2);
    ctx.restore();
    if (active) {
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      for (let i = 0; i < 4; i++) {
        const fx = bx + ux * (8 + i * 7) + px * (Math.sin(time * 30 + i * 2) * 10);
        const fy = by + uy * (8 + i * 7) + py * (Math.sin(time * 30 + i * 2) * 10);
        ctx.beginPath(); ctx.arc(fx, fy, 2.4, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
  ctx.restore();
}

export function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}
