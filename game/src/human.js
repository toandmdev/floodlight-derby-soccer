// The player's own footballer: movement, sprint, pass, lofted through ball, charged shot,
// tackles, switching, and mouse passes and shots.

import { PITCH, KICK } from './config.js';
import { input } from './input.js';
import {
  runPlayer, carryBall, passTo, passToPoint, shootAt, tryTackle, attackDir, nearest,
} from './players.js';
import { bestPass } from './ai.js';

export function setActive(state, p) {
  if (state.active) state.active.human = false;
  state.active = p;
  if (p) p.human = true;
}

export function updateHuman(state, dt) {
  const team = state.humanTeam;
  if (team === null) return;
  const { ball, players } = state;
  // The ball carrier on our side is always the one we control.
  if (ball.owner && ball.owner.team === team && ball.owner !== state.active) setActive(state, ball.owner);
  if (input.wasPressed('switch') && !(ball.owner && ball.owner.team === team)) switchToBall(state);

  const p = state.active;
  if (!p) return;
  const move = input.moveVector();
  const sprint = input.isHeld('sprint');
  const hasBall = ball.owner === p;

  for (const click of input.takeClicks()) handleClick(state, p, click, hasBall);
  if (state.active !== p) return;

  runPlayer(p, move.x, move.y, sprint, dt, hasBall);
  if (ball.owner !== p) {
    if (input.wasPressed('pass')) tryTackle(ball, p, state.rng, state.events);
    p.charge = 0;
    return;
  }
  carryBall(ball, p);

  if (input.isHeld('shoot')) p.charge = Math.min(KICK.shotChargeTime, p.charge + dt);
  if (input.wasReleased('shoot') && p.charge > 0) {
    const power = Math.max(0.25, p.charge / KICK.shotChargeTime);
    shootAt(ball, p, aimFromInput(state, p, move), power, 0.4 + power * 1.4);
    state.events.push({ type: 'shot', player: p });
    return;
  }
  if (input.wasPressed('pass') || input.wasPressed('lob')) {
    const lofted = input.wasPressed('lob');
    const prefer = Math.hypot(move.x, move.y) ? move : { x: p.fx, y: p.fy };
    const choice = bestPass(state, p, prefer);
    if (!choice) return;
    let target;
    if (lofted) {
      // A through ball: dropped into the space ahead of the receiver.
      const dir = attackDir(p.team);
      const tx = choice.mate.x + dir * 7; const ty = choice.mate.y;
      passToPoint(ball, p, tx, ty, true);
      target = { tx, ty };
    } else target = passTo(ball, p, choice.mate, choice.lofted && Math.hypot(choice.mate.x - p.x, choice.mate.y - p.y) > 20);
    state.events.push({ type: 'pass', player: p, mate: choice.mate, target });
    setActive(state, choice.mate);
  }
}

// Aim with up/down while shooting; with no aim, go across the keeper.
function aimFromInput(state, p, move) {
  const edge = PITCH.goalWidth / 2 - 0.5;
  if (move.y) return Math.sign(move.y) * edge;
  const keeper = state.players.find((k) => k.team !== p.team && k.role === 'keeper');
  return keeper && keeper.y > 0 ? -edge * 0.8 : edge * 0.8;
}

function handleClick(state, p, click, hasBall) {
  const at = state.view.toWorld(click.x, click.y);
  const { ball } = state;
  if (hasBall && click.button === 0) {
    passToPoint(ball, p, at.x, at.y, Math.hypot(at.x - p.x, at.y - p.y) > 26);
    state.events.push({ type: 'pass', player: p, target: { tx: at.x, ty: at.y } });
    const mate = nearest(state.players.filter((m) => m !== p), at.x, at.y, p.team, true);
    if (mate) setActive(state, mate);
  } else if (hasBall && click.button === 2) {
    const edge = PITCH.goalWidth / 2 - 0.4;
    shootAt(ball, p, Math.max(-edge, Math.min(edge, at.y)), 0.85, 1.2);
    state.events.push({ type: 'shot', player: p });
  } else if (!hasBall) {
    const mate = nearest(state.players, at.x, at.y, p.team, true);
    if (mate) setActive(state, mate);
  }
}

function switchToBall(state) {
  const { ball, players } = state;
  const others = players.filter((m) => m.team === state.humanTeam && m !== state.active && m.role !== 'keeper');
  const mate = nearest(others, ball.x, ball.y);
  if (mate) setActive(state, mate);
}
