// The terraces: rows of fans in their club colours who lean in as the ball nears a goal,
// jump and wave scarves when it crosses the line, and fire camera flashes.

import { PITCH, TEAMS, COLORS } from './config.js';
import { makeRandom } from './random.js';

const HALF_L = PITCH.length / 2;
const HALF_W = PITCH.width / 2;

export function makeCrowd(seed = 3) {
  const rng = makeRandom(seed);
  const fans = [];
  const spacing = 1.15;
  // Long stands along both touchlines, end stands behind each goal.
  const addBlock = (x0, x1, y0, y1) => {
    for (let y = y0; y < y1; y += spacing) {
      for (let x = x0; x < x1; x += spacing) {
        if (rng.chance(0.08)) continue; // an empty seat here and there
        const team = (x + rng.range(-14, 14)) < 0 ? 0 : 1;
        fans.push({
          x: x + rng.range(-0.2, 0.2), y: y + rng.range(-0.15, 0.15), team,
          color: rng.pick(TEAMS[team].fans), skin: rng.pick(['#f0c9a0', '#d9a074', '#a86c45', '#6e4529', '#f5d7b8']),
          phase: rng.range(0, Math.PI * 2), keen: rng.range(0.5, 1.2), scarf: rng.chance(0.6),
        });
      }
    }
  };
  const edgeX = HALF_L + 3.6; const edgeY = HALF_W + 3.4;
  addBlock(-edgeX, edgeX, -edgeY - PITCH.standDepth, -edgeY);
  addBlock(-edgeX, edgeX, edgeY, edgeY + PITCH.standDepth);
  addBlock(-edgeX - PITCH.standDepth, -edgeX, -edgeY, edgeY);
  addBlock(edgeX, edgeX + PITCH.standDepth, -edgeY, edgeY);
  return { fans, excite: [0.2, 0.2], roar: [0, 0], flashes: [], rng };
}

// Excitement follows the ball toward each goal; a goal sets the scorers' fans roaring.
export function updateCrowd(crowd, state, dt) {
  const { ball } = state;
  const near = Math.max(0, (Math.abs(ball.x) - HALF_L * 0.45) / (HALF_L * 0.55));
  const attacking = ball.x > 0 ? 0 : 1;
  for (let t = 0; t < 2; t++) {
    const target = 0.15 + (t === attacking ? near * 0.7 : near * 0.15);
    crowd.excite[t] += (target - crowd.excite[t]) * Math.min(1, dt * 2);
    crowd.roar[t] = Math.max(0, crowd.roar[t] - dt * 0.25);
  }
  for (const e of state.events) {
    if (e.type === 'goal') crowd.roar[e.end > 0 ? 0 : 1] = 1;
    if (e.type === 'post' || e.type === 'save') crowd.roar[ball.x > 0 ? 0 : 1] = Math.max(crowd.roar[ball.x > 0 ? 0 : 1], 0.45);
  }
  const flashRate = (crowd.roar[0] + crowd.roar[1]) * 40 + 0.6;
  if (crowd.rng.chance(flashRate * dt)) {
    const f = crowd.rng.pick(crowd.fans);
    crowd.flashes.push({ x: f.x, y: f.y, t: 0.18 });
  }
  crowd.flashes = crowd.flashes.filter((f) => (f.t -= dt) > 0);
}

// How loud the ground is, 0..1, for the crowd sound.
export const crowdNoise = (crowd) => Math.min(1, Math.max(crowd.excite[0], crowd.excite[1]) * 0.6 + Math.max(crowd.roar[0], crowd.roar[1]));

export function drawStands(ctx, view, crowd, time) {
  const s = view.scale;
  ctx.fillStyle = COLORS.night;
  ctx.fillRect(0, 0, view.width, view.height);
  // Concrete terraces with step lines.
  const edgeX = HALF_L + 3.4; const edgeY = HALF_W + 3.2; const d = PITCH.standDepth + 0.6;
  const blocks = [
    [-edgeX - d, -edgeY - d, 2 * (edgeX + d), d],
    [-edgeX - d, edgeY, 2 * (edgeX + d), d],
    [-edgeX - d, -edgeY, d, 2 * edgeY],
    [edgeX, -edgeY, d, 2 * edgeY],
  ];
  blocks.forEach(([x, y, w, h], i) => {
    const [sx, sy] = view.toScreen(x, y);
    ctx.fillStyle = i % 2 ? COLORS.standA : COLORS.standB;
    ctx.fillRect(sx, sy, w * s, h * s);
  });
  ctx.strokeStyle = 'rgba(255,255,255,0.04)';
  ctx.lineWidth = 1;
  for (let k = 0; k < d; k += 1.15) {
    for (const y of [-edgeY - k, edgeY + k]) {
      const [ax, ay] = view.toScreen(-edgeX - d, y); const [bx] = view.toScreen(edgeX + d, y);
      ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, ay); ctx.stroke();
    }
  }
  const r = Math.max(1.6, 0.34 * s);
  for (const f of crowd.fans) {
    const mood = crowd.excite[f.team] * 0.5 + crowd.roar[f.team] * 1.4;
    const hop = Math.max(0, Math.sin(time * (5 + f.keen * 4) + f.phase)) * mood * f.keen * 0.55 * s;
    const [fx, fy] = view.toScreen(f.x, f.y);
    ctx.fillStyle = f.color;
    ctx.beginPath(); ctx.ellipse(fx, fy - hop + r * 0.7, r * 1.25, r * 0.85, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = f.skin;
    ctx.beginPath(); ctx.arc(fx, fy - hop, r * 0.72, 0, Math.PI * 2); ctx.fill();
    if (f.scarf && crowd.roar[f.team] > 0.3) {
      // Scarves held high, swinging in time.
      const sway = Math.sin(time * 7 + f.phase) * r;
      ctx.strokeStyle = TEAMS[f.team].shirt; ctx.lineWidth = Math.max(2, r * 0.9);
      ctx.beginPath(); ctx.moveTo(fx - r * 1.8, fy - hop - r * 1.5 + sway); ctx.lineTo(fx + r * 1.8, fy - hop - r * 2.2 - sway); ctx.stroke();
      ctx.strokeStyle = TEAMS[f.team].stripe; ctx.lineWidth = Math.max(1, r * 0.3);
      ctx.beginPath(); ctx.moveTo(fx - r * 0.4, fy - hop - r * 1.7); ctx.lineTo(fx + r * 0.4, fy - hop - r * 1.9); ctx.stroke();
    }
  }
  for (const fl of crowd.flashes) {
    const [fx, fy] = view.toScreen(fl.x, fl.y);
    const g = ctx.createRadialGradient(fx, fy, 0, fx, fy, r * 5);
    g.addColorStop(0, `rgba(255,255,255,${fl.t * 5})`); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(fx - r * 5, fy - r * 5, r * 10, r * 10);
  }
  drawFloodlights(ctx, view);
}

function drawFloodlights(ctx, view) {
  const s = view.scale;
  for (const [cx, cy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const [px, py] = view.toScreen(cx * (HALF_L + 8), cy * (HALF_W + 7.5));
    const g = ctx.createRadialGradient(px, py, 0, px, py, 7 * s);
    g.addColorStop(0, 'rgba(255,252,220,0.95)'); g.addColorStop(0.15, 'rgba(255,250,210,0.45)'); g.addColorStop(1, 'rgba(255,250,210,0)');
    ctx.fillStyle = g; ctx.fillRect(px - 7 * s, py - 7 * s, 14 * s, 14 * s);
    ctx.fillStyle = '#fffbe6';
    ctx.fillRect(px - 1.1 * s, py - 0.5 * s, 2.2 * s, 1 * s);
  }
}
