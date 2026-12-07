// The pitch: mowing stripes, every marking, the goals and nets, ad boards and floodlight pools.

import { PITCH, COLORS } from './config.js';

const HALF_L = PITCH.length / 2;
const HALF_W = PITCH.width / 2;

export function drawPitch(ctx, view, time) {
  const s = view.scale;
  const [x0, y0] = view.toScreen(-HALF_L - 3.5, -HALF_W - 3);
  const [x1, y1] = view.toScreen(HALF_L + 3.5, HALF_W + 3);
  // Grass with mowing stripes, the run-off included.
  ctx.fillStyle = COLORS.grassB;
  ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
  const stripes = 14;
  const stripeW = PITCH.length / stripes;
  for (let i = 0; i < stripes; i++) {
    if (i % 2) continue;
    const [sx] = view.toScreen(-HALF_L + i * stripeW, 0);
    ctx.fillStyle = COLORS.grassA;
    ctx.fillRect(sx, y0, stripeW * s, y1 - y0);
  }
  // Floodlight pools: brighter grass under each corner tower.
  for (const [cx, cy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const [px, py] = view.toScreen(cx * HALF_L * 0.7, cy * HALF_W * 0.6);
    const g = ctx.createRadialGradient(px, py, 0, px, py, 46 * s);
    g.addColorStop(0, 'rgba(255,255,225,0.10)');
    g.addColorStop(1, 'rgba(255,255,225,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
  }
  drawMarkings(ctx, view);
  drawAdBoards(ctx, view, time);
}

function drawMarkings(ctx, view) {
  const s = view.scale;
  ctx.strokeStyle = COLORS.line;
  ctx.lineWidth = Math.max(1.5, 0.14 * s);
  const rect = (x, y, w, h) => {
    const [sx, sy] = view.toScreen(x, y);
    ctx.strokeRect(sx, sy, w * s, h * s);
  };
  rect(-HALF_L, -HALF_W, PITCH.length, PITCH.width);
  line(ctx, view, 0, -HALF_W, 0, HALF_W);
  circle(ctx, view, 0, 0, PITCH.circleRadius, false);
  circle(ctx, view, 0, 0, 0.3, true);
  for (const end of [-1, 1]) {
    const gx = end * HALF_L;
    rect(end < 0 ? gx : gx - PITCH.boxDepth, -PITCH.boxWidth / 2, PITCH.boxDepth, PITCH.boxWidth);
    rect(end < 0 ? gx : gx - PITCH.sixDepth, -PITCH.sixWidth / 2, PITCH.sixDepth, PITCH.sixWidth);
    const spotX = gx - end * PITCH.spotDistance;
    circle(ctx, view, spotX, 0, 0.3, true);
    // The D: the part of the spot's circle outside the box.
    const [cx, cy] = view.toScreen(spotX, 0);
    const a = Math.acos((PITCH.boxDepth - PITCH.spotDistance) / PITCH.circleRadius);
    ctx.beginPath();
    if (end < 0) ctx.arc(cx, cy, PITCH.circleRadius * s, -a, a);
    else ctx.arc(cx, cy, PITCH.circleRadius * s, Math.PI - a, Math.PI + a);
    ctx.stroke();
    // Corner arcs.
    for (const side of [-1, 1]) {
      const [kx, ky] = view.toScreen(gx, side * HALF_W);
      ctx.beginPath();
      const start = end < 0 ? (side < 0 ? 0 : -Math.PI / 2) : (side < 0 ? Math.PI / 2 : Math.PI);
      ctx.arc(kx, ky, s, start, start + Math.PI / 2);
      ctx.stroke();
    }
  }
}

// Goals are drawn after the ball so a ball in the net sits behind the mesh.
export function drawGoals(ctx, view, ball, time) {
  const s = view.scale;
  for (const end of [-1, 1]) {
    const gx = end * HALF_L;
    const [ax, ay] = view.toScreen(gx, -PITCH.goalWidth / 2);
    const [bx, by] = view.toScreen(gx + end * PITCH.goalDepth, PITCH.goalWidth / 2);
    const left = Math.min(ax, bx); const w = Math.abs(bx - ax); const h = by - ay;
    const ripple = ball.inNet === end ? Math.sin(time * 18) * Math.max(0, 1 - (time % 3)) * 0.25 * s : 0;
    ctx.fillStyle = 'rgba(230,235,240,0.10)';
    ctx.fillRect(left, ay, w, h);
    ctx.strokeStyle = 'rgba(235,240,245,0.55)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    const step = 0.45 * s;
    for (let x = left; x <= left + w + 0.1; x += step) { ctx.moveTo(x + ripple, ay); ctx.lineTo(x - ripple, ay + h); }
    for (let y = ay; y <= ay + h + 0.1; y += step) { ctx.moveTo(left, y); ctx.lineTo(left + w, y + ripple); }
    ctx.stroke();
    // Frame: posts, crossbar seen from above, and the stanchions.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(3, 0.25 * s);
    ctx.beginPath();
    ctx.moveTo(ax, ay); ctx.lineTo(ax, by);
    ctx.stroke();
    ctx.lineWidth = Math.max(1.5, 0.1 * s);
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.beginPath();
    ctx.moveTo(ax, ay); ctx.lineTo(bx, ay); ctx.lineTo(bx, by); ctx.lineTo(ax, by);
    ctx.stroke();
    for (const py of [ay, by]) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(ax, py, Math.max(3, 0.22 * s), 0, Math.PI * 2); ctx.fill();
    }
  }
}

const BOARDS = ['FLOODLIGHT DERBY', 'KILNWORTH BRICK CO.', 'SALTMARSH FERRIES', 'NIGHT LEAGUE', 'PELL & SONS BAKERY', 'RIVERSIDE RADIO'];

function drawAdBoards(ctx, view, time) {
  const s = view.scale;
  const depth = 0.9 * s;
  ctx.font = `700 ${Math.max(8, 0.62 * s)}px "Trebuchet MS", Verdana, sans-serif`;
  ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
  const roll = Math.floor(time / 4);
  for (const side of [-1, 1]) {
    const [, by] = view.toScreen(0, side * (HALF_W + 2.6));
    const segments = 6;
    for (let i = 0; i < segments; i++) {
      const xa = -HALF_L + (i * PITCH.length) / segments;
      const [sx] = view.toScreen(xa, 0);
      const w = (PITCH.length / segments) * s - 3;
      const k = (i + roll + (side > 0 ? 3 : 0)) % BOARDS.length;
      ctx.fillStyle = k % 2 ? '#13283a' : '#2a1610';
      ctx.fillRect(sx + 1.5, by - depth / 2, w, depth);
      ctx.fillStyle = k % 2 ? '#7fe3d6' : '#ffb27a';
      ctx.fillText(BOARDS[k], sx + 1.5 + w / 2, by + 0.5);
    }
  }
}

function line(ctx, view, ax, ay, bx, by) {
  const [x1, y1] = view.toScreen(ax, ay); const [x2, y2] = view.toScreen(bx, by);
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
}

function circle(ctx, view, x, y, r, fill) {
  const [cx, cy] = view.toScreen(x, y);
  ctx.beginPath(); ctx.arc(cx, cy, r * view.scale, 0, Math.PI * 2);
  if (fill) { ctx.fillStyle = COLORS.line; ctx.fill(); } else ctx.stroke();
}
