// Draws a frame: stands and crowd, pitch, shadows, players in their kits, the ball with its
// height and trail, the goals, then the HUD and any screen on top.

import { PITCH, TEAMS } from './config.js';
import { drawPitch, drawGoals } from './pitch.js';
import { drawStands } from './crowd.js';

const HALF_L = PITCH.length / 2;
const HALF_W = PITCH.width / 2;

// Fits pitch and terraces to the canvas; world metres to screen pixels and back.
export function makeView(width, height) {
  const worldW = PITCH.length + 2 * 6.5;
  const worldH = PITCH.width + 2 * 8.2;
  const scale = Math.min(width / worldW, height / worldH);
  const ox = width / 2; const oy = height / 2 + scale * 1.2;
  return {
    width, height, scale,
    toScreen: (x, y) => [ox + x * scale, oy + y * scale],
    toWorld: (sx, sy) => ({ x: (sx - ox) / scale, y: (sy - oy) / scale }),
  };
}

export function drawWorld(ctx, view, state, crowd) {
  drawStands(ctx, view, crowd, state.time);
  drawPitch(ctx, view, state.time);
  drawPassGuide(ctx, view, state);
  for (const p of state.players) drawShadows(ctx, view, p);
  drawBallShadow(ctx, view, state.ball);
  const sorted = [...state.players].sort((a, b) => a.y - b.y);
  for (const p of sorted) drawPlayer(ctx, view, p, state);
  drawGoals(ctx, view, state.ball, state.time);
  drawBall(ctx, view, state.ball, state.time);
  drawVignette(ctx, view);
}

// Four soft shadows per player, one from each floodlight.
function drawShadows(ctx, view, p) {
  const s = view.scale * 1.5;
  const [px, py] = view.toScreen(p.x, p.y);
  ctx.fillStyle = 'rgba(0,0,0,0.10)';
  for (const [dx, dy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    ctx.beginPath();
    ctx.ellipse(px + dx * 0.45 * s, py + dy * 0.35 * s, 0.7 * s, 0.4 * s, Math.atan2(dy, dx), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath(); ctx.ellipse(px, py + 0.2 * s, 0.75 * s, 0.5 * s, 0, 0, Math.PI * 2); ctx.fill();
}

function drawPlayer(ctx, view, p, state) {
  const s = view.scale * 1.75;
  const kit = TEAMS[p.team];
  const [px, py0] = view.toScreen(p.x, p.y);
  const jump = p.celebrate && state.phase === 'goal' ? Math.abs(Math.sin(state.time * 9 + p.index)) * 0.5 * s : 0;
  const py = py0 - jump;
  const ang = Math.atan2(p.fy, p.fx);
  const keeper = p.role === 'keeper';
  ctx.save();
  ctx.translate(px, py);
  // Selection ring for the player you control.
  if (p.human) {
    ctx.strokeStyle = '#fff36b'; ctx.lineWidth = Math.max(2, 0.16 * s);
    ctx.beginPath(); ctx.ellipse(0, 0.3 * s, 1.25 * s, 0.95 * s, 0, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.rotate(ang);
  // Legs swing with the stride.
  const swing = Math.sin(p.stride) * 0.45 * s * Math.min(1, Math.hypot(p.vx, p.vy) / 3);
  ctx.fillStyle = '#1a1a1a';
  ctx.beginPath(); ctx.ellipse(swing, -0.32 * s, 0.32 * s, 0.17 * s, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(-swing, 0.32 * s, 0.32 * s, 0.17 * s, 0, 0, Math.PI * 2); ctx.fill();
  // Shoulders in the shirt, then a stripe, then the head.
  const diveStretch = p.diving ? 1.6 : 1;
  ctx.fillStyle = keeper ? kit.keeper : kit.shirt;
  ctx.beginPath(); ctx.ellipse(0, 0, 0.42 * s, 0.78 * s * diveStretch, 0, 0, Math.PI * 2); ctx.fill();
  if (!keeper) {
    ctx.fillStyle = kit.stripe;
    ctx.fillRect(-0.42 * s, -0.12 * s, 0.84 * s, 0.24 * s);
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.ellipse(0, 0, 0.42 * s, 0.78 * s * diveStretch, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = ['#e7b98f', '#b97d52', '#7a4b2c', '#f1d0b0', '#8e5a36', '#d29b6e'][(p.index + p.team * 2) % 6];
  ctx.beginPath(); ctx.arc(0.05 * s, 0, 0.3 * s, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2a1c12';
  ctx.beginPath(); ctx.arc(-0.06 * s, 0, 0.27 * s, Math.PI * 0.5, Math.PI * 1.5); ctx.fill();
  ctx.restore();
  // Shirt number, upright so it always reads.
  ctx.fillStyle = keeper ? '#1b1b1b' : kit.number;
  ctx.font = `800 ${Math.max(8, 0.62 * s)}px Verdana, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(p.number), px, py + 1.05 * s);
  if (p.human) drawMarker(ctx, view, p, px, py, s);
}

// A pointer, the name and a stamina bar over the controlled player.
function drawMarker(ctx, view, p, px, py, s) {
  const top = py - 1.6 * s;
  ctx.fillStyle = '#fff36b';
  ctx.beginPath(); ctx.moveTo(px - 0.4 * s, top - 0.55 * s); ctx.lineTo(px + 0.4 * s, top - 0.55 * s); ctx.lineTo(px, top); ctx.fill();
  ctx.font = `700 ${Math.max(9, 0.6 * s)}px Verdana, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
  ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,0.7)';
  ctx.strokeText(p.name, px, top - 0.7 * s);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(p.name, px, top - 0.7 * s);
  const w = 1.8 * s; const h = Math.max(3, 0.18 * s);
  const bx = px - w / 2; const by = py + 1.55 * s;
  ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(bx - 1, by - 1, w + 2, h + 2);
  ctx.fillStyle = p.stamina > 0.5 ? '#6be37a' : p.stamina > 0.25 ? '#f2c94c' : '#ff5b4a';
  ctx.fillRect(bx, by, w * p.stamina, h);
  if (p.charge > 0) {
    const share = Math.min(1, p.charge / 0.9);
    ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(bx - 1, by + h + 2, w + 2, h + 2);
    ctx.fillStyle = share > 0.85 ? '#ff6a3d' : '#ffd23f';
    ctx.fillRect(bx, by + h + 3, w * share, h);
  }
}

function drawBallShadow(ctx, view, ball) {
  const s = view.scale;
  const [bx, by] = view.toScreen(ball.x, ball.y);
  const spread = 1 + ball.z * 0.25;
  ctx.fillStyle = `rgba(0,0,0,${0.38 / spread})`;
  ctx.beginPath(); ctx.ellipse(bx + ball.z * 0.25 * s, by + ball.z * 0.15 * s, 0.5 * s * spread, 0.34 * s * spread, 0, 0, Math.PI * 2); ctx.fill();
}

// The ball rises toward the camera: drawn higher and larger with height, with a pace trail.
function drawBall(ctx, view, ball, time) {
  const s = view.scale;
  const lift = 0.55;
  if (ball.trail.length > 2 && !ball.owner) {
    for (let i = 1; i < ball.trail.length; i++) {
      const a = ball.trail[i - 1]; const b = ball.trail[i];
      const [ax, ay] = view.toScreen(a.x, a.y - a.z * lift);
      const [bx, by] = view.toScreen(b.x, b.y - b.z * lift);
      const k = i / ball.trail.length;
      ctx.strokeStyle = `rgba(255,255,240,${k * 0.5})`;
      ctx.lineWidth = Math.max(1, k * 0.7 * s * (1 + b.z * 0.12));
      ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
    }
  }
  const [bx, by] = view.toScreen(ball.x, ball.y - ball.z * lift);
  const r = Math.max(4.5, 0.5 * s * (1 + ball.z * 0.16));
  ctx.fillStyle = '#fdfdf8';
  ctx.beginPath(); ctx.arc(bx, by, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#1b1b1b'; ctx.lineWidth = 1; ctx.stroke();
  const roll = (ball.x + ball.y) * 2.2 + time * 0;
  ctx.fillStyle = '#1b1b1b';
  for (let i = 0; i < 3; i++) {
    const a = roll + (i * Math.PI * 2) / 3;
    ctx.beginPath(); ctx.arc(bx + Math.cos(a) * r * 0.5, by + Math.sin(a) * r * 0.5, r * 0.26, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.beginPath(); ctx.arc(bx - r * 0.35, by - r * 0.35, r * 0.25, 0, Math.PI * 2); ctx.fill();
}

// A dashed line to where the last pass is heading, so a move can be read.
function drawPassGuide(ctx, view, state) {
  const g = state.passGuide;
  if (!g || g.t <= 0 || state.ball.owner) return;
  const [ax, ay] = view.toScreen(state.ball.x, state.ball.y);
  const [bx, by] = view.toScreen(g.x, g.y);
  ctx.save();
  ctx.setLineDash([6, 6]);
  ctx.strokeStyle = `rgba(255,243,107,${Math.min(0.7, g.t)})`;
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath(); ctx.arc(bx, by, 0.9 * view.scale, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}

function drawVignette(ctx, view) {
  const g = ctx.createRadialGradient(view.width / 2, view.height / 2, view.height * 0.35, view.width / 2, view.height / 2, view.width * 0.7);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.45)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, view.width, view.height);
}

export const pitchBounds = { HALF_L, HALF_W };
