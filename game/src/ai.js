// The team brain: shape without the ball, pressing, support runs, carrier decisions and the keeper.

import { PITCH, AI, FORMATION } from './config.js';
import {
  attackDir, seek, runPlayer, carryBall, passTo, shootAt, tryTackle, chaser, nearest, inOwnBox, interceptPoint,
} from './players.js';

const HALF_L = PITCH.length / 2;
const HALF_W = PITCH.width / 2;

export function updateAI(state, dt) {
  const { players, ball } = state;
  const owner = ball.owner;
  const pressers = [[], []];
  for (let team = 0; team < 2; team++) {
    if (owner && owner.team !== team) pressers[team] = closestTo(players, owner, team, AI.pressers);
  }
  const chasers = [chaser(players, ball, 0), chaser(players, ball, 1)];

  for (const p of players) {
    if (p.human) continue;
    if (p.role === 'keeper') { keeperThink(state, p, dt); continue; }
    if (owner === p) { carrierThink(state, p, dt); continue; }
    if (owner && owner.team === p.team) { supportRun(state, p, dt); continue; }
    if (owner && pressers[p.team].includes(p)) { press(state, p, owner, dt, pressers[p.team][0] === p); continue; }
    const receiving = !owner && state.receiver === p;
    if ((receiving || (!owner && chasers[p.team] === p && state.receiver?.team !== p.team)) && !ball.inNet) {
      const at = interceptPoint(p, ball);
      seek(p, at.x, at.y, true, dt);
      continue;
    }
    holdShape(state, p, dt);
  }
}

function closestTo(players, target, team, count) {
  return players
    .filter((p) => p.team === team && p.role !== 'keeper')
    .map((p) => ({ p, d: Math.hypot(p.x - target.x, p.y - target.y) }))
    .sort((a, b) => a.d - b.d)
    .slice(0, count)
    .map((e) => e.p);
}

// Out of possession the team keeps its formation, slid toward the ball.
export function shapeSpot(state, p) {
  const dir = attackDir(p.team);
  const { ball } = state;
  const spot = FORMATION[p.index];
  const attacking = ball.owner ? ball.owner.team === p.team : false;
  const blockX = ball.x * 0.6 + dir * (attacking ? 12 : -5);
  let x = blockX + spot.x * dir * HALF_L * 0.55;
  const y = spot.y * HALF_W * 0.78 + ball.y * 0.28;
  // Back players never pass the halfway line by much; strikers stay onside-ish.
  if (p.role === 'back') x = dir > 0 ? Math.min(x, 6) : Math.max(x, -6);
  return { x: clampX(x), y: clampY(y) };
}

function holdShape(state, p, dt) {
  const s = shapeSpot(state, p);
  seek(p, s.x, s.y, Math.hypot(s.x - p.x, s.y - p.y) > 12, dt);
}

// With the ball: strikers run beyond, midfielders offer an angle, backs stay home.
function supportRun(state, p, dt) {
  const dir = attackDir(p.team);
  const carrier = state.ball.owner || state.ball;
  const spot = FORMATION[p.index];
  let x; let y;
  if (p.role === 'striker') {
    x = Math.min(HALF_L - 9, carrier.x * dir + 14) * dir;
    y = spot.y * 8 + (carrier.y > 0 ? -7 : 7);
  } else if (p.role === 'mid') {
    x = carrier.x + dir * 7;
    y = spot.y * HALF_W * 0.75 + Math.sin(state.time * 0.7 + p.index) * 4;
  } else {
    const s = shapeSpot(state, p); x = s.x; y = s.y;
  }
  seek(p, clampX(x), clampY(y), Math.abs(x - p.x) > 8, dt);
}

// The first presser goes for the ball, the second cuts the passing lane goal-side.
function press(state, p, carrier, dt, first) {
  const dir = attackDir(p.team);
  if (first && state.ball.owner === carrier) {
    seek(p, carrier.x - dir * 0.6, carrier.y, true, dt);
    p.thinkT = (p.thinkT || 0) - dt;
    if (p.thinkT <= 0) {
      p.thinkT = 0.5;
      if (state.rng.chance(0.3)) tryTackle(state.ball, p, state.rng, state.events);
    }
  } else {
    seek(p, carrier.x - dir * 7, carrier.y * 0.7, false, dt);
  }
}

function carrierThink(state, p, dt) {
  const { ball, players, rng } = state;
  const dir = attackDir(p.team);
  const goalX = dir * HALF_L;
  p.thinkT = (p.thinkT || 0) - dt;
  if (p.thinkT <= 0) {
    p.thinkT = AI.thinkEvery;
    const distGoal = Math.hypot(goalX - p.x, p.y);
    const foe = nearest(players, p.x, p.y, 1 - p.team);
    const pressure = foe ? Math.hypot(foe.x - p.x, foe.y - p.y) : 99;
    if (distGoal < AI.shootRange && Math.abs(p.y) < 18 && rng.chance(distGoal < 14 ? 0.7 : 0.25)) {
      const keeper = players.find((k) => k.team !== p.team && k.role === 'keeper');
      const side = keeper && keeper.y > 0 ? -1 : 1;
      const aimY = side * (PITCH.goalWidth / 2 - 0.6) + rng.range(-1.2, 1.2);
      shootAt(ball, p, aimY, rng.range(0.55, 1), rng.range(0.2, 1.8));
      state.events.push({ type: 'shot', player: p });
      return;
    }
    const squeezed = pressure < 2.2 || (pressure < AI.passPressure && rng.chance(0.3));
    if (squeezed || rng.chance(0.04)) {
      const choice = bestPass(state, p);
      if (choice && choice.score > (squeezed ? 0 : 8)) {
        const target = passTo(ball, p, choice.mate, choice.lofted);
        state.events.push({ type: 'pass', player: p, mate: choice.mate, target });
        return;
      }
    }
    // Dribble toward goal, bending away from the nearest defender.
    let ax = goalX - p.x; let ay = -p.y * 0.4;
    if (foe && pressure < 7) { ax += (p.x - foe.x) * 1.6; ay += (p.y - foe.y) * 2.4; }
    const len = Math.hypot(ax, ay) || 1;
    p.dribble = { x: ax / len, y: ay / len, sprint: p.stamina > 0.3 };
  }
  const d = p.dribble || { x: dir, y: 0, sprint: false };
  runPlayer(p, d.x, d.y, d.sprint, dt, true);
  carryBall(ball, p);
}

// Scores every teammate as a pass target: progress, an open lane and space around them.
export function bestPass(state, p, prefer) {
  const dir = attackDir(p.team);
  let best = null;
  for (const m of state.players) {
    if (m === p || m.team !== p.team) continue;
    const dist = Math.hypot(m.x - p.x, m.y - p.y);
    if (dist < 4 || dist > 42) continue;
    let lane = 99; let space = 99;
    for (const o of state.players) {
      if (o.team === p.team) continue;
      lane = Math.min(lane, segmentDistance(o.x, o.y, p.x, p.y, m.x, m.y));
      space = Math.min(space, Math.hypot(o.x - m.x, o.y - m.y));
    }
    const lofted = lane < 2.4 && dist > 13;
    let score = (m.x - p.x) * dir * 0.45 + Math.min(lane, 6) * 1.6 + Math.min(space, 9) * 0.8 - Math.abs(dist - 16) * 0.2;
    if (m.role === 'keeper') score -= 12;
    if (lane < 2.4 && !lofted) score -= 14;
    if (space < 2.5) score -= 8;
    if (prefer) {
      const along = ((m.x - p.x) * prefer.x + (m.y - p.y) * prefer.y) / dist;
      score += along * 14;
    }
    if (!best || score > best.score) best = { mate: m, score, lofted };
  }
  return best;
}

// The keeper holds a line between ball and goal, comes for loose balls and dives at shots.
function keeperThink(state, p, dt) {
  const { ball, players } = state;
  const dir = attackDir(p.team);
  const goalX = -dir * HALF_L;
  if (ball.owner === p) {
    p.holdT = (p.holdT || 0) + dt;
    runPlayer(p, 0, 0, false, dt, true);
    carryBall(ball, p);
    if (p.holdT > 0.9) {
      p.holdT = 0;
      const choice = bestPass(state, p);
      if (choice) {
        const target = passTo(ball, p, choice.mate, Math.hypot(choice.mate.x - p.x, choice.mate.y - p.y) > 22);
        state.events.push({ type: 'pass', player: p, mate: choice.mate, target });
      }
    }
    return;
  }
  // A shot heading for this goal: dive toward where it will cross.
  const towardGoal = ball.vx * -dir > 8 && !ball.owner;
  if (towardGoal && Math.abs(ball.x - goalX) < 30) {
    const t = Math.abs((goalX - ball.x) / ball.vx);
    const crossY = ball.y + ball.vy * t;
    if (Math.abs(crossY) < PITCH.goalWidth / 2 + 1.5) {
      const ty = Math.max(-PITCH.goalWidth / 2, Math.min(PITCH.goalWidth / 2, crossY));
      const err = p.diveErr ?? (p.diveErr = state.rng.range(-1.7, 1.7));
      const dy = ty + err - p.y;
      p.vy = Math.sign(dy) * Math.min(Math.abs(dy) / Math.max(t, 0.05), 7.5);
      p.vx = (goalX + dir * 1.0 - p.x) * 3;
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.diving = Math.abs(dy) > 1 ? Math.sign(dy) : 0;
      return;
    }
  }
  p.diveErr = undefined; p.diving = 0;
  const looseNear = !ball.owner && Math.abs(ball.x - goalX) < PITCH.boxDepth - 2 && Math.abs(ball.y) < PITCH.boxWidth / 2 - 4;
  const foe = nearest(players, ball.x, ball.y, 1 - p.team);
  const mine = Math.hypot(ball.x - p.x, ball.y - p.y);
  if (looseNear && (!foe || mine < Math.hypot(ball.x - foe.x, ball.y - foe.y) + 1)) {
    seek(p, ball.x, ball.y, true, dt);
    return;
  }
  const bx = ball.x - goalX; const by = ball.y;
  const len = Math.hypot(bx, by) || 1;
  const out = Math.min(4.5, 1 + len * 0.06);
  const home = !inOwnBox(p);
  seek(p, goalX + (bx / len) * out, (by / len) * out * 0.9, home, dt);
}

function segmentDistance(px, py, ax, ay, bx, by) {
  const dx = bx - ax; const dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
}

const clampX = (x) => Math.max(-HALF_L + 3, Math.min(HALF_L - 3, x));
const clampY = (y) => Math.max(-HALF_W + 2, Math.min(HALF_W - 2, y));
