// Title screen (pick a side and match length over a live CPU match) and the full-time report.

import { TEAMS } from './config.js';
import { possessionShare } from './match.js';

const FONT = 'Verdana, "Trebuchet MS", sans-serif';
export const LENGTHS = [{ label: '4 min', half: 120 }, { label: '6 min', half: 180 }, { label: '10 min', half: 300 }];

function panel(ctx, x, y, w, h, r = 12) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

export function drawTitle(ctx, view, menu, time) {
  const u = Math.max(0.8, view.height / 720);
  ctx.fillStyle = 'rgba(5,8,14,0.62)';
  ctx.fillRect(0, 0, view.width, view.height);
  const cx = view.width / 2;
  // Logo: the name over a floodlit ball.
  ctx.save();
  const g = ctx.createRadialGradient(cx, 150 * u, 0, cx, 150 * u, 260 * u);
  g.addColorStop(0, 'rgba(255,248,200,0.30)'); g.addColorStop(1, 'rgba(255,248,200,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, view.width, 360 * u);
  ctx.restore();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `900 ${76 * u}px ${FONT}`;
  ctx.fillStyle = '#0b0f19';
  ctx.fillText('FLOODLIGHT DERBY', cx + 4 * u, 124 * u);
  const grad = ctx.createLinearGradient(0, 90 * u, 0, 160 * u);
  grad.addColorStop(0, '#fff7c2'); grad.addColorStop(1, '#ffb347');
  ctx.fillStyle = grad;
  ctx.fillText('FLOODLIGHT DERBY', cx, 120 * u);
  ctx.font = `600 ${18 * u}px ${FONT}`;
  ctx.fillStyle = '#cfe3ff';
  ctx.fillText('six-a-side under the lights  -  pass, press, shoot', cx, 172 * u);

  // Side picker.
  const cardW = 300 * u; const cardH = 120 * u; const gap = 40 * u; const top = 218 * u;
  [0, 1].forEach((team) => {
    const x = cx + (team === 0 ? -cardW - gap / 2 : gap / 2);
    const chosen = menu.team === team;
    ctx.fillStyle = chosen ? 'rgba(20,30,50,0.95)' : 'rgba(20,30,50,0.6)';
    panel(ctx, x, top, cardW, cardH); ctx.fill();
    ctx.lineWidth = chosen ? 4 * u : 1.5 * u;
    ctx.strokeStyle = chosen ? '#fff36b' : 'rgba(255,255,255,0.2)';
    ctx.stroke();
    ctx.fillStyle = TEAMS[team].shirt; ctx.fillRect(x + 20 * u, top + 24 * u, 48 * u, 70 * u);
    ctx.fillStyle = TEAMS[team].stripe; ctx.fillRect(x + 20 * u, top + 52 * u, 48 * u, 14 * u);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff'; ctx.font = `800 ${19 * u}px ${FONT}`;
    ctx.fillText(TEAMS[team].name, x + 84 * u, top + 44 * u);
    ctx.fillStyle = '#9fb0cc'; ctx.font = `600 ${12 * u}px ${FONT}`;
    ctx.fillText(team === 0 ? 'Quick, short passing' : 'Strong, direct running', x + 84 * u, top + 68 * u);
    ctx.fillStyle = chosen ? '#fff36b' : '#6f7e99';
    ctx.font = `700 ${12 * u}px ${FONT}`;
    ctx.fillText(chosen ? 'YOU' : 'CPU', x + 84 * u, top + 92 * u);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#e8eef9'; ctx.font = `700 ${15 * u}px ${FONT}`;
  ctx.fillText(`Match length:  < ${LENGTHS[menu.length].label} >     (Left/Right side, Up/Down length)`, cx, top + cardH + 34 * u);

  // Controls card.
  const rows = [
    ['WASD / Arrows', 'run'], ['Shift', 'sprint (uses stamina)'], ['Space', 'pass  /  tackle'],
    ['E', 'lofted through ball'], ['hold F, release', 'shot: longer hold, more power and lift'],
    ['Q', 'switch player'], ['Mouse', 'click: pass to a spot, right-click: shoot'],
  ];
  const cw = 560 * u; const ch = 36 * u + rows.length * 22 * u; const cy = top + cardH + 58 * u;
  ctx.fillStyle = 'rgba(10,14,24,0.85)';
  panel(ctx, cx - cw / 2, cy, cw, ch); ctx.fill();
  ctx.font = `700 ${13 * u}px ${FONT}`;
  rows.forEach(([k, v], i) => {
    const ry = cy + 26 * u + i * 22 * u;
    ctx.textAlign = 'right'; ctx.fillStyle = '#fff36b'; ctx.fillText(k, cx - 20 * u, ry);
    ctx.textAlign = 'left'; ctx.fillStyle = '#dbe4f3'; ctx.fillText(v, cx, ry);
  });
  const blink = 0.8 + 0.2 * Math.sin(time * 4);
  ctx.textAlign = 'center';
  ctx.fillStyle = `rgba(255,243,107,${blink})`;
  ctx.font = `800 ${22 * u}px ${FONT}`;
  ctx.fillText('PRESS ENTER TO KICK OFF', cx, cy + ch + 34 * u);
}

export function drawFullTime(ctx, view, state) {
  const u = Math.max(0.8, view.height / 720);
  ctx.fillStyle = 'rgba(5,8,14,0.66)';
  ctx.fillRect(0, 0, view.width, view.height);
  const w = 640 * u; const h = 520 * u; const x = view.width / 2 - w / 2; const y = 84 * u;
  ctx.fillStyle = 'rgba(14,20,34,0.96)';
  panel(ctx, x, y, w, h); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 2; ctx.stroke();
  const winner = state.score[0] === state.score[1] ? null : state.score[0] > state.score[1] ? 0 : 1;
  ctx.fillStyle = winner === null ? '#8ea0c0' : TEAMS[winner].shirt;
  ctx.fillRect(x, y, w, 8 * u);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff'; ctx.font = `900 ${32 * u}px ${FONT}`;
  ctx.fillText('FULL TIME', view.width / 2, y + 44 * u);
  ctx.font = `600 ${14 * u}px ${FONT}`; ctx.fillStyle = '#aab8d2';
  const verdict = winner === null ? 'Honours even under the lights' : `${TEAMS[winner].name} win the derby`;
  ctx.fillText(verdict, view.width / 2, y + 74 * u);
  // Big score line.
  ctx.font = `800 ${22 * u}px ${FONT}`;
  ctx.textAlign = 'right'; ctx.fillStyle = TEAMS[0].shirt; ctx.fillText(TEAMS[0].name, view.width / 2 - 70 * u, y + 124 * u);
  ctx.textAlign = 'left'; ctx.fillStyle = TEAMS[1].shirt; ctx.fillText(TEAMS[1].name, view.width / 2 + 70 * u, y + 124 * u);
  ctx.textAlign = 'center'; ctx.fillStyle = '#ffffff'; ctx.font = `900 ${44 * u}px ${FONT}`;
  ctx.fillText(`${state.score[0]} - ${state.score[1]}`, view.width / 2, y + 124 * u);
  // Scorers under each side.
  ctx.font = `600 ${12 * u}px ${FONT}`; ctx.fillStyle = '#d6deec';
  [0, 1].forEach((team) => {
    const list = state.scorers.filter((g) => g.team === team);
    list.slice(0, 4).forEach((g, i) => {
      ctx.textAlign = team === 0 ? 'right' : 'left';
      ctx.fillText(`${g.name} ${g.minute}'`, view.width / 2 + (team === 0 ? -70 : 70) * u, y + 156 * u + i * 18 * u);
    });
  });
  // Stats table with a split bar per row.
  const [pa, pb] = possessionShare(state);
  const acc = (t) => (state.stats[t].passes ? Math.round((state.stats[t].completed / state.stats[t].passes) * 100) : 0);
  const rows = [
    ['Possession', `${pa}%`, `${pb}%`, pa, pb],
    ['Shots', state.stats[0].shots, state.stats[1].shots],
    ['On target', state.stats[0].onTarget, state.stats[1].onTarget],
    ['Passes', state.stats[0].passes, state.stats[1].passes],
    ['Pass accuracy', `${acc(0)}%`, `${acc(1)}%`, acc(0), acc(1)],
    ['Tackles won', state.stats[0].tackles, state.stats[1].tackles],
  ];
  const ty = y + 238 * u;
  rows.forEach(([label, a, b, na, nb], i) => {
    const ry = ty + i * 38 * u;
    const va = na ?? Number(a); const vb = nb ?? Number(b);
    ctx.textAlign = 'center'; ctx.fillStyle = '#9fb0cc'; ctx.font = `700 ${12 * u}px ${FONT}`;
    ctx.fillText(label.toUpperCase(), view.width / 2, ry);
    ctx.fillStyle = '#ffffff'; ctx.font = `800 ${16 * u}px ${FONT}`;
    ctx.textAlign = 'left'; ctx.fillText(String(a), x + 40 * u, ry + 8 * u);
    ctx.textAlign = 'right'; ctx.fillText(String(b), x + w - 40 * u, ry + 8 * u);
    const barW = w - 200 * u; const bx = x + 100 * u; const total = va + vb || 1;
    ctx.fillStyle = TEAMS[0].shirt; ctx.fillRect(bx, ry + 12 * u, (barW * va) / total, 6 * u);
    ctx.fillStyle = TEAMS[1].shirt; ctx.fillRect(bx + (barW * va) / total, ry + 12 * u, (barW * vb) / total, 6 * u);
  });
  ctx.textAlign = 'center'; ctx.fillStyle = '#fff36b'; ctx.font = `800 ${16 * u}px ${FONT}`;
  ctx.fillText('ENTER  rematch      ESC  title screen', view.width / 2, y + h - 26 * u);
}
