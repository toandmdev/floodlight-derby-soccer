// The twelve players: running, stamina, taking the ball, dribbling, passing, shooting, tackling.

import { PITCH, PHYS, PLAYER, KICK, TEAMS, FORMATION } from './config.js';
import { kickBall, predictBall } from './physics.js';

export const attackDir = (team) => (team === 0 ? 1 : -1);

export function makePlayers() {
  const players = [];
  for (let team = 0; team < 2; team++) {
    FORMATION.forEach((spot, i) => {
      const dir = attackDir(team);
      const x = spot.x * dir * (PITCH.length / 2);
      const y = spot.y * (PITCH.width / 2) * 0.9;
      players.push({
        team, index: i, number: i === 0 ? 1 : [0, 4, 5, 8, 10, 9][i],
        name: TEAMS[team].squad[i], role: spot.role,
        home: { x, y }, x, y, vx: 0, vy: 0, fx: dir, fy: 0,
        stamina: 1, sprinting: false, touchCd: 0, tackleCd: 0, stumble: 0,
        charge: 0, human: false, stride: 0, celebrate: 0,
      });
    });
  }
  return players;
}

// Steers a player toward a wanted velocity, spending or saving stamina.
export function runPlayer(p, wantX, wantY, sprint, dt, hasBall) {
  if (p.stumble > 0) { p.stumble -= dt; wantX = 0; wantY = 0; sprint = false; }
  const tired = PLAYER.tiredSpeed + (1 - PLAYER.tiredSpeed) * Math.min(1, p.stamina * 1.6);
  let top = (sprint && p.stamina > 0.03 ? PLAYER.sprint : PLAYER.jog) * tired;
  if (hasBall) top *= PLAYER.dribblePenalty;
  const len = Math.hypot(wantX, wantY);
  const tx = len > 1 ? (wantX / len) * top : wantX * top;
  const ty = len > 1 ? (wantY / len) * top : wantY * top;
  const dvx = tx - p.vx; const dvy = ty - p.vy;
  const dv = Math.hypot(dvx, dvy);
  const step = PLAYER.accel * dt;
  if (dv <= step) { p.vx = tx; p.vy = ty; } else { p.vx += (dvx / dv) * step; p.vy += (dvy / dv) * step; }
  p.x += p.vx * dt; p.y += p.vy * dt;
  const speed = Math.hypot(p.vx, p.vy);
  if (speed > 0.4) { p.fx = p.vx / speed; p.fy = p.vy / speed; }
  p.sprinting = sprint && speed > PLAYER.jog * 0.9;
  if (p.sprinting) p.stamina = Math.max(0, p.stamina - PLAYER.staminaDrain * dt);
  else p.stamina = Math.min(1, p.stamina + PLAYER.staminaRegen * dt * (speed < 3 ? 1.6 : 1));
  p.stride += speed * dt * 2.2;
  p.touchCd = Math.max(0, p.touchCd - dt);
  p.tackleCd = Math.max(0, p.tackleCd - dt);
  p.charge = p.charge > 0 ? p.charge : 0;
  // Keep everyone near the field of play.
  p.x = Math.max(-PITCH.length / 2 - 2, Math.min(PITCH.length / 2 + 2, p.x));
  p.y = Math.max(-PITCH.width / 2 - 1.5, Math.min(PITCH.width / 2 + 1.5, p.y));
}

// Runs toward a point, easing off when close.
export function seek(p, tx, ty, sprint, dt, hasBall = false) {
  const dx = tx - p.x; const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  const ease = Math.min(1, d / 2.2);
  runPlayer(p, d ? (dx / d) * ease : 0, d ? (dy / d) * ease : 0, sprint && d > 4, dt, hasBall);
}

// A free ball close to someone's feet becomes theirs; the keeper can also claim high balls in the box.
export function settleBall(ball, players, events, rng) {
  if (ball.owner || ball.inNet || ball.fresh > 0) return;
  let best = null; let bestD = Infinity;
  for (const p of players) {
    if (p.touchCd > 0 || p.stumble > 0) continue;
    const d = Math.hypot(p.x - ball.x, p.y - ball.y);
    const keeperClaim = p.role === 'keeper' && inOwnBox(p) && ball.z < PITCH.goalHeight + 0.2;
    const reach = keeperClaim ? PHYS.controlRange + 0.9 : PHYS.controlRange;
    if (d > reach) continue;
    if (!keeperClaim && ball.z > 1.1) continue;
    if (d < bestD) { bestD = d; best = p; }
  }
  if (!best) return;
  const fast = Math.hypot(ball.vx, ball.vy) > 26 && best.role !== 'keeper';
  if (fast && ball.lastTouch && ball.lastTouch.team !== best.team) {
    // A hard shot only deflects off an outfield player.
    ball.vx *= -0.35; ball.vy *= 0.35; ball.vz = Math.abs(ball.vz) * 0.4 + 1;
    ball.lastTouch = best; best.touchCd = 0.35;
    events.push({ type: 'deflect' });
    return;
  }
  const pace = Math.hypot(ball.vx, ball.vy);
  const save = best.role === 'keeper' && ball.lastTouch && ball.lastTouch.team !== best.team && pace > 14;
  if (save && rng) {
    // Hard shots at full stretch beat the keeper or are only parried.
    const stretch = Math.min(1, bestD / 1.85) * 0.5 + Math.min(1, (pace - 14) / 16) * 0.5;
    const roll = rng.next();
    if (roll < stretch * 0.55) { best.touchCd = 0.6; return; }
    if (roll < stretch * 0.95) {
      ball.vx *= -0.3; ball.vy = (ball.vy || 1) * -0.4 + Math.sign(ball.y || 1) * 5; ball.vz = 2.5;
      ball.lastTouch = best; best.touchCd = 0.5;
      events.push({ type: 'save', player: best, parry: true });
      return;
    }
  }
  ball.owner = best; ball.lastTouch = best; ball.z = 0; ball.vz = 0;
  best.thinkT = 0.35; best.holdT = 0; // a first touch to settle it
  events.push({ type: save ? 'save' : 'control', player: best });
}

export function inOwnBox(p) {
  const goalX = -attackDir(p.team) * PITCH.length / 2;
  return Math.abs(p.x - goalX) < PITCH.boxDepth && Math.abs(p.y) < PITCH.boxWidth / 2;
}

// The ball rolls just ahead of the carrier's feet.
export function carryBall(ball, p) {
  const lead = PHYS.dribbleLead + Math.min(0.5, Math.hypot(p.vx, p.vy) * 0.04);
  ball.x = p.x + p.fx * lead; ball.y = p.y + p.fy * lead; ball.z = 0;
  ball.vx = p.vx; ball.vy = p.vy; ball.vz = 0;
}

// A ground pass (or a lofted one) weighted to meet a teammate's run.
export function passTo(ball, p, mate, lofted) {
  let tx = mate.x; let ty = mate.y;
  const dist0 = Math.hypot(tx - p.x, ty - p.y);
  const speed = lofted
    ? Math.min(KICK.passMax, 9 + dist0 * 0.42)
    : Math.max(KICK.passMin, Math.min(KICK.passMax, 7 + dist0 * 0.55));
  const travel = dist0 / (speed * 0.8);
  tx += mate.vx * travel * 0.85; ty += mate.vy * travel * 0.85;
  if (lofted) lob(ball, p, tx, ty);
  else kickBall(ball, p, tx - p.x, ty - p.y, speed, 0.6);
  p.touchCd = 0.3;
  return { tx, ty };
}

// A lofted ball timed to come down at (tx, ty): hang time grows with distance.
function lob(ball, p, tx, ty) {
  const dist = Math.hypot(tx - p.x, ty - p.y);
  const hang = 0.55 + dist * 0.035;
  const flat = (dist * 0.9) / hang;
  kickBall(ball, p, tx - p.x, ty - p.y, Math.min(KICK.passMax + 6, flat), (9.81 * hang) / 2);
}

// A pass to a point on the pitch (the mouse's pass), weighted to stop near it.
export function passToPoint(ball, p, tx, ty, lofted) {
  const dist = Math.hypot(tx - p.x, ty - p.y);
  if (lofted) lob(ball, p, tx, ty);
  else kickBall(ball, p, tx - p.x, ty - p.y, Math.max(KICK.passMin, Math.min(KICK.passMax, 6 + dist * 0.5)), 0.5);
  p.touchCd = 0.3;
}

// A shot at a point inside the goal mouth; power 0..1 decides pace and how much it rises.
export function shootAt(ball, p, aimY, power, aimHeight = 0.5) {
  const goalX = attackDir(p.team) * PITCH.length / 2;
  const speed = KICK.shotMin + (KICK.shotMax - KICK.shotMin) * power;
  const dist = Math.hypot(goalX - p.x, aimY - p.y);
  // Rise just enough to arrive at the wanted height, plus a little extra with power.
  const t = dist / (speed * 0.95);
  let lift = (aimHeight * 2.2 + 0.5 * 9.81 * t * t) / Math.max(t, 0.1);
  lift = Math.min(KICK.shotLiftMax, lift + power * power * 1.4);
  kickBall(ball, p, goalX - p.x, aimY - p.y, speed, lift);
  p.touchCd = 0.4; p.charge = 0;
}

// A lunge at the carrier: wins the ball more often from the front and with fresh legs.
export function tryTackle(ball, tackler, rng, events) {
  const carrier = ball.owner;
  if (!carrier || carrier.team === tackler.team || tackler.tackleCd > 0) return false;
  const d = Math.hypot(carrier.x - tackler.x, carrier.y - tackler.y);
  if (d > PLAYER.tackleRange) return false;
  tackler.tackleCd = PLAYER.tackleCooldown;
  const facing = -(carrier.fx * (tackler.x - carrier.x) + carrier.fy * (tackler.y - carrier.y)) / (d || 1);
  const odds = 0.3 + 0.25 * Math.max(0, -facing) + 0.25 * (tackler.stamina - carrier.stamina);
  if (rng.chance(odds)) {
    ball.owner = null; ball.lastTouch = tackler;
    ball.vx = tackler.fx * 6 + (rng.next() - 0.5) * 3; ball.vy = tackler.fy * 6 + (rng.next() - 0.5) * 3; ball.vz = 0.5;
    carrier.touchCd = 0.6; carrier.stumble = 0.35;
    events.push({ type: 'tackle', won: true, player: tackler });
    return true;
  }
  tackler.stumble = 0.5;
  events.push({ type: 'tackle', won: false, player: tackler });
  return false;
}

// The first point on the ball's path this player can reach in time.
export function interceptPoint(p, ball) {
  for (let t = 0; t <= 3; t += 0.1) {
    const at = predictBall(ball, t);
    const d = Math.hypot(at.x - p.x, at.y - p.y) - PHYS.controlRange;
    if (d <= PLAYER.sprint * 0.85 * t) return at;
  }
  return predictBall(ball, 3);
}

// Who will reach the moving ball first, by sampling where it is going.
export function chaser(players, ball, team) {
  let best = null; let bestT = Infinity;
  for (const p of players) {
    if (p.team !== team || p.role === 'keeper') continue;
    for (let t = 0; t <= 2.4; t += 0.3) {
      const at = predictBall(ball, t);
      const d = Math.hypot(at.x - p.x, at.y - p.y) - PHYS.controlRange;
      if (d <= PLAYER.jog * t + 0.5) { if (t < bestT) { bestT = t; best = p; } break; }
    }
  }
  if (best) return best;
  return nearest(players, ball.x, ball.y, team, true);
}

export function nearest(players, x, y, team, outfieldOnly = false) {
  let best = null; let bestD = Infinity;
  for (const p of players) {
    if (team !== undefined && p.team !== team) continue;
    if (outfieldOnly && p.role === 'keeper') continue;
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}
