// Ball flight: height, spin-free drag, bounces, posts, crossbar and the net.
// Reports goals and the ball leaving play as events for the match rules.

import { PITCH, PHYS } from './config.js';

export function makeBall() {
  return { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, owner: null, lastTouch: null, trail: [], inNet: 0, spin: 0 };
}

export function placeBall(ball, x, y) {
  Object.assign(ball, { x, y, z: 0, vx: 0, vy: 0, vz: 0, owner: null, inNet: 0 });
  ball.trail.length = 0;
}

// Sends the ball off a foot: speed along the ground and lift upward.
export function kickBall(ball, player, dirX, dirY, speed, lift) {
  const len = Math.hypot(dirX, dirY) || 1;
  ball.owner = null;
  ball.lastTouch = player;
  ball.vx = (dirX / len) * speed;
  ball.vy = (dirY / len) * speed;
  ball.vz = lift;
  ball.z = Math.max(ball.z, 0.05);
  ball.fresh = 0.15; // nobody can trap it in the instant it leaves the boot
}

export function ballSpeed(ball) {
  return Math.hypot(ball.vx, ball.vy);
}

const HALF_L = PITCH.length / 2;
const HALF_W = PITCH.width / 2;
const HALF_GOAL = PITCH.goalWidth / 2;

export function stepBall(ball, dt, events) {
  if (ball.owner) {
    // A ball dribbled over a line is out of play too.
    if (Math.abs(ball.y) > HALF_W + PHYS.ballRadius) {
      events.push({ type: 'touchline', x: ball.x, side: Math.sign(ball.y) });
      ball.owner = null;
    } else if (Math.abs(ball.x) > HALF_L + PHYS.ballRadius) {
      events.push({ type: 'byline', end: Math.sign(ball.x), y: ball.y });
      ball.owner = null;
    }
    recordTrail(ball);
    return;
  }
  const prevX = ball.x;
  ball.fresh = Math.max(0, (ball.fresh || 0) - dt);

  if (ball.z > 0 || ball.vz > 0) {
    ball.vz -= PHYS.gravity * dt;
    const drag = Math.exp(-PHYS.airDrag * dt);
    ball.vx *= drag; ball.vy *= drag;
  } else {
    const drag = Math.exp(-PHYS.rollDrag * dt);
    ball.vx *= drag; ball.vy *= drag;
    if (ballSpeed(ball) < 0.15) { ball.vx = 0; ball.vy = 0; }
  }
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;
  if (ball.z < 0) {
    ball.z = 0;
    if (ball.vz < -1.2) {
      ball.vz = -ball.vz * PHYS.bounce;
      ball.vx *= PHYS.bounceGrip; ball.vy *= PHYS.bounceGrip;
      events.push({ type: 'bounce', strength: Math.min(1, ball.vz / 6) });
    } else ball.vz = 0;
  }

  if (ball.inNet) { holdInNet(ball); recordTrail(ball); return; }

  // Crossing a goal line: post, crossbar, goal or a ball out of play.
  const side = Math.sign(ball.x);
  if (Math.abs(prevX) <= HALF_L && Math.abs(ball.x) > HALF_L) {
    const offPost = Math.abs(Math.abs(ball.y) - HALF_GOAL);
    if (offPost < 0.28 && ball.z < PITCH.goalHeight) {
      ball.x = side * (HALF_L - 0.05);
      ball.vx = -ball.vx * 0.55;
      ball.vy += (Math.abs(ball.y) > HALF_GOAL ? 1 : -1) * Math.sign(ball.y || 1) * 2;
      events.push({ type: 'post' });
    } else if (Math.abs(ball.y) < HALF_GOAL && Math.abs(ball.z - PITCH.goalHeight) < 0.2) {
      ball.x = side * (HALF_L - 0.05);
      ball.vx = -ball.vx * 0.45; ball.vz = -Math.abs(ball.vz) * 0.6;
      events.push({ type: 'post' });
    } else if (Math.abs(ball.y) < HALF_GOAL && ball.z < PITCH.goalHeight) {
      ball.inNet = side;
      events.push({ type: 'goal', end: side });
    } else {
      events.push({ type: 'byline', end: side, y: ball.y });
    }
  } else if (Math.abs(ball.y) > HALF_W + PHYS.ballRadius) {
    events.push({ type: 'touchline', x: ball.x, side: Math.sign(ball.y) });
  }
  recordTrail(ball);
}

// The net catches the ball and lets it sag back.
function holdInNet(ball) {
  const back = HALF_L + PITCH.goalDepth - 0.3;
  if (Math.abs(ball.x) > back) { ball.x = ball.inNet * back; ball.vx *= -0.15; }
  if (Math.abs(ball.y) > HALF_GOAL - 0.2) { ball.y = Math.sign(ball.y) * (HALF_GOAL - 0.2); ball.vy *= -0.2; }
  if (ball.z > PITCH.goalHeight - 0.2) { ball.z = PITCH.goalHeight - 0.2; ball.vz = 0; }
}

function recordTrail(ball) {
  ball.trail.push({ x: ball.x, y: ball.y, z: ball.z });
  if (ball.trail.length > 16) ball.trail.shift();
}

// Where a moving ball will be after t seconds on the ground, for players running onto it.
export function predictBall(ball, t) {
  if (ball.owner) return { x: ball.x, y: ball.y };
  const k = ball.z > 0.3 ? PHYS.airDrag : PHYS.rollDrag;
  const f = (1 - Math.exp(-k * t)) / k;
  return { x: ball.x + ball.vx * f, y: ball.y + ball.vy * f };
}
