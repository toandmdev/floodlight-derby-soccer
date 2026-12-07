// The scoreboard, match clock, possession strip, event banners and the controls hint.

import { TEAMS } from './config.js';
import { matchMinute, possessionShare } from './match.js';

const FONT = 'Verdana, "Trebuchet MS", sans-serif';

export function drawHud(ctx, view, state, opts = {}) {
  drawScoreboard(ctx, view, state);
  if (state.banner) drawBanner(ctx, view, state.banner, state.time);
  if (opts.hint) drawHint(ctx, view);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

// Top-centre board: crest blocks, names, score, clock and which half.
export function drawScoreboard(ctx, view, state) {
  const u = Math.max(0.8, view.height / 720);
  const w = 420 * u; const h = 40 * u;
  const x = view.width / 2 - w / 2; const y = 8 * u;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 12 * u;
  ctx.fillStyle = '#0d1220';
  roundRect(ctx, x, y, w, h, 8 * u); ctx.fill();
  ctx.restore();
  const crest = (team, cx) => {
    ctx.fillStyle = TEAMS[team].shirt;
    roundRect(ctx, cx, y + 6 * u, 26 * u, h - 12 * u, 4 * u); ctx.fill();
    ctx.fillStyle = TEAMS[team].stripe;
    ctx.fillRect(cx, y + h / 2 - 2.5 * u, 26 * u, 5 * u);
  };
  crest(0, x + 8 * u);
  crest(1, x + w - 34 * u - 92 * u);
  ctx.textBaseline = 'middle';
  ctx.font = `700 ${17 * u}px ${FONT}`;
  ctx.fillStyle = '#e9eef7';
  ctx.textAlign = 'left';
  ctx.fillText(TEAMS[0].short, x + 42 * u, y + h / 2 + 1);
  ctx.textAlign = 'right';
  ctx.fillText(TEAMS[1].short, x + w - 134 * u, y + h / 2 + 1);
  // Score in a bright centre box.
  const sx = x + 100 * u; const sw = 92 * u;
  ctx.fillStyle = '#f4f1e6';
  roundRect(ctx, sx, y + 5 * u, sw, h - 10 * u, 5 * u); ctx.fill();
  ctx.fillStyle = '#0d1220';
  ctx.font = `800 ${22 * u}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(`${state.score[0]} - ${state.score[1]}`, sx + sw / 2, y + h / 2 + 1);
  // Clock panel.
  const cx = x + w - 92 * u;
  ctx.fillStyle = '#1d2a44';
  roundRect(ctx, cx, y + 5 * u, 84 * u, h - 10 * u, 5 * u); ctx.fill();
  ctx.fillStyle = '#9ff0c8';
  ctx.font = `700 ${17 * u}px ${FONT}`;
  const clock = state.phase === 'fulltime' ? 'FT' : matchMinute(state).text;
  ctx.fillText(clock, cx + 42 * u, y + h / 2 + 1);
  // Under the board: the half and possession.
  const half = state.phase === 'fulltime' ? 'FULL TIME' : state.phase === 'halftime' ? 'HALF TIME' : state.half === 1 ? '1ST HALF' : '2ND HALF';
  const [pa, pb] = possessionShare(state);
  const by = y + h + 4 * u; const bw = 250 * u; const bx = view.width / 2 - bw / 2;
  ctx.fillStyle = 'rgba(13,18,32,0.88)';
  roundRect(ctx, bx, by, bw, 18 * u, 4 * u); ctx.fill();
  ctx.font = `700 ${10 * u}px ${FONT}`;
  ctx.fillStyle = '#c7d2e6';
  ctx.textAlign = 'left'; ctx.fillText(half, bx + 8 * u, by + 9.5 * u);
  const barX = bx + 96 * u; const barW = bw - 104 * u;
  ctx.fillStyle = TEAMS[0].shirt; ctx.fillRect(barX, by + 6 * u, (barW * pa) / 100, 6 * u);
  ctx.fillStyle = TEAMS[1].shirt; ctx.fillRect(barX + (barW * pa) / 100, by + 6 * u, (barW * pb) / 100, 6 * u);
  ctx.fillStyle = '#0d1220'; ctx.font = `700 ${8 * u}px ${FONT}`;
  ctx.textAlign = 'left'; ctx.fillText(`${pa}%`, barX + 2 * u, by + 9.5 * u);
  ctx.textAlign = 'right'; ctx.fillText(`${pb}%`, barX + barW - 2 * u, by + 9.5 * u);
}

// Goals get a big sweeping banner in the scorers' colours; restarts a small tag.
function drawBanner(ctx, view, banner, time) {
  const u = Math.max(0.8, view.height / 720);
  const big = banner.text === 'GOAL!' || banner.text === 'HALF TIME';
  const color = banner.team === null ? '#203050' : TEAMS[banner.team].shirt;
  if (big) {
    // Lower third, so the net and the celebration stay in view.
    const h = 112 * u; const y = view.height - h - 70 * u;
    const slide = Math.min(1, (3.2 - banner.t) * 4);
    ctx.save();
    ctx.globalAlpha = Math.min(1, banner.t * 2);
    ctx.fillStyle = 'rgba(8,10,18,0.78)';
    ctx.fillRect(0, y, view.width * slide, h);
    ctx.fillStyle = color;
    ctx.fillRect(0, y, view.width * slide, 8 * u);
    ctx.fillRect(view.width * (1 - slide), y + h - 8 * u, view.width * slide, 8 * u);
    const pulse = 1 + Math.sin(time * 10) * 0.03;
    ctx.translate(view.width / 2, y + h * 0.42);
    ctx.scale(pulse, pulse);
    ctx.font = `900 ${64 * u}px ${FONT}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(banner.text, 0, 0);
    ctx.font = `700 ${20 * u}px ${FONT}`;
    ctx.fillStyle = color;
    ctx.fillText(banner.sub, 0, 48 * u);
    ctx.restore();
  } else {
    const w = 260 * u; const h = 44 * u; const x = view.width / 2 - w / 2; const y = view.height - h - 16 * u;
    ctx.fillStyle = 'rgba(8,10,18,0.85)';
    roundRect(ctx, x, y, w, h, 6 * u); ctx.fill();
    ctx.fillStyle = color; ctx.fillRect(x, y, 6 * u, h);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff'; ctx.font = `800 ${16 * u}px ${FONT}`;
    ctx.fillText(banner.text, x + w / 2, y + 15 * u);
    ctx.fillStyle = '#b8c3d9'; ctx.font = `600 ${11 * u}px ${FONT}`;
    ctx.fillText(banner.sub, x + w / 2, y + 31 * u);
  }
}

function drawHint(ctx, view) {
  const u = Math.max(0.8, view.height / 720);
  ctx.font = `600 ${10.5 * u}px ${FONT}`;
  ctx.textAlign = 'right'; ctx.textBaseline = 'bottom';
  ctx.fillStyle = 'rgba(7,10,16,0.85)';
  ctx.fillRect(0, view.height - 20 * u, view.width, 20 * u);
  ctx.fillStyle = 'rgba(220,228,240,0.8)';
  ctx.fillText('WASD/arrows move  Shift sprint  Space pass/tackle  E through ball  hold F shoot  Q switch  click pass  right-click shoot', view.width - 10 * u, view.height - 6 * u);
}
