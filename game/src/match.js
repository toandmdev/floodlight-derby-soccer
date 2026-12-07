// Match rules: kick-off, the clock and two halves, goals, throw-ins, corners, goal kicks,
// full time, and the stats the final whistle shows.

import { PITCH, MATCH, TEAMS } from './config.js';
import { makeBall, placeBall, stepBall } from './physics.js';
import { makePlayers, attackDir, settleBall, seek, nearest } from './players.js';
import { updateAI, shapeSpot } from './ai.js';
import { updateHuman, setActive } from './human.js';
import { makeRandom } from './random.js';

export function createMatch({ seed = 7, humanTeam = 0, halfSeconds = MATCH.halfRealSeconds } = {}) {
  const state = {
    phase: 'kickoff', timer: MATCH.kickoffDelay, time: 0, clock: 0, half: 1, halfSeconds,
    score: [0, 0], scorers: [], players: makePlayers(), ball: makeBall(), rng: makeRandom(seed),
    humanTeam, active: null, events: [], banner: null, restart: null, kickoffTeam: 0,
    lastPass: null, view: null,
    stats: [0, 1].map(() => ({ shots: 0, onTarget: 0, passes: 0, completed: 0, possession: 0, tackles: 0 })),
  };
  setupKickoff(state, 0);
  return state;
}

export function matchMinute(state) {
  const share = Math.min(1, state.clock / state.halfSeconds);
  const total = (state.half - 1) * MATCH.halfMinutes + share * MATCH.halfMinutes;
  const m = Math.floor(total); const s = Math.floor((total - m) * 60);
  return { minute: m, second: s, text: `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` };
}

function setupKickoff(state, team) {
  state.phase = 'kickoff'; state.timer = MATCH.kickoffDelay; state.kickoffTeam = team;
  placeBall(state.ball, 0, 0);
  for (const p of state.players) {
    const dir = attackDir(p.team);
    let x = Math.min(p.home.x * dir, -2) * dir;
    let y = p.home.y;
    if (p.team === team && p.role === 'striker') { x = -dir * 0.9; y = 0; }
    if (p.team !== team && Math.hypot(x, y) < PITCH.circleRadius + 0.5) x = -dir * (PITCH.circleRadius + 1);
    Object.assign(p, { x, y, vx: 0, vy: 0, fx: dir, fy: 0, celebrate: 0, stumble: 0 });
  }
  const human = state.humanTeam;
  if (human !== null) setActive(state, state.players.find((p) => p.team === human && p.role === 'striker'));
}

export function stepMatch(state, dt) {
  state.time += dt;
  if (state.banner) { state.banner.t -= dt; if (state.banner.t <= 0) state.banner = null; }
  switch (state.phase) {
    case 'kickoff': return stepKickoff(state, dt);
    case 'play': return stepPlay(state, dt);
    case 'restart': return stepRestart(state, dt);
    case 'goal': return stepGoal(state, dt);
    case 'halftime': return stepHalftime(state, dt);
    default: return undefined;
  }
}

function stepKickoff(state, dt) {
  state.timer -= dt;
  if (state.timer > 0) return;
  const taker = state.players.find((p) => p.team === state.kickoffTeam && p.role === 'striker');
  state.ball.owner = taker; state.ball.lastTouch = taker;
  state.phase = 'play';
  state.events.push({ type: 'whistle', long: false });
}

function stepPlay(state, dt) {
  const { ball, players } = state;
  state.clock += dt;
  if (ball.owner) state.stats[ball.owner.team].possession += dt;
  updateHuman(state, dt);
  updateAI(state, dt);
  settleBall(ball, players, state.events, state.rng);
  stepBall(ball, dt, state.events);
  for (const e of state.events) handleEvent(state, e);
  if (state.phase === 'play' && state.clock >= state.halfSeconds && !nearGoal(state)) endHalf(state);
}

const nearGoal = (state) => Math.abs(state.ball.x) > PITCH.length / 2 - PITCH.boxDepth && !state.ball.inNet;

function handleEvent(state, e) {
  const { ball, stats } = state;
  if (e.handled) return;
  e.handled = true;
  if (e.type === 'shot') {
    stats[e.player.team].shots++;
    state.lastShot = { team: e.player.team, at: state.time };
  } else if (e.type === 'pass') {
    stats[e.player.team].passes++;
    state.lastPass = { team: e.player.team, at: state.time };
    state.receiver = e.mate || null;
  } else if (e.type === 'control' || e.type === 'save') {
    if (state.lastPass && e.player.team === state.lastPass.team && state.time - state.lastPass.at < 4) stats[e.player.team].completed++;
    state.lastPass = null; state.receiver = null;
    if (e.type === 'save' && state.lastShot) { stats[state.lastShot.team].onTarget++; state.lastShot = null; }
  } else if (e.type === 'tackle' && e.won) {
    stats[e.player.team].tackles++;
  } else if (e.type === 'goal') {
    scoreGoal(state, e.end);
  } else if (e.type === 'byline' && state.phase === 'play') {
    const defending = e.end > 0 ? 1 : 0;
    if (ball.lastTouch && ball.lastTouch.team === defending) startRestart(state, 'corner', 1 - defending, e.end * (PITCH.length / 2 - 0.4), Math.sign(e.y || 1) * (PITCH.width / 2 - 0.4));
    else startRestart(state, 'goal kick', defending, e.end * (PITCH.length / 2 - PITCH.sixDepth), 0);
  } else if (e.type === 'touchline' && state.phase === 'play') {
    const team = ball.lastTouch ? 1 - ball.lastTouch.team : 0;
    const x = Math.max(-PITCH.length / 2 + 2, Math.min(PITCH.length / 2 - 2, e.x));
    startRestart(state, 'throw-in', team, x, e.side * (PITCH.width / 2 - 0.3));
  }
}

function scoreGoal(state, end) {
  const team = end > 0 ? 0 : 1;
  state.score[team]++;
  state.stats[team].onTarget++;
  const scorer = state.ball.lastTouch && state.ball.lastTouch.team === team ? state.ball.lastTouch : null;
  const minute = matchMinute(state).minute + 1;
  state.scorers.push({ team, name: scorer ? scorer.name : 'Own goal', minute });
  state.phase = 'goal'; state.timer = MATCH.goalPause; state.goalTeam = team;
  state.banner = { text: 'GOAL!', sub: `${scorer ? scorer.name : 'Own goal'} ${minute}'`, team, t: MATCH.goalPause };
  for (const p of state.players) p.celebrate = p.team === team ? 1 : 0;
}

function startRestart(state, kind, team, x, y) {
  const { ball, players } = state;
  placeBall(ball, x, y);
  const taker = kind === 'goal kick'
    ? players.find((p) => p.team === team && p.role === 'keeper')
    : nearest(players, x, y, team, true);
  state.phase = 'restart'; state.timer = MATCH.restartDelay + 0.6;
  state.restart = { kind, team, x, y, taker };
  state.banner = { text: kind.toUpperCase(), sub: TEAMS[team].name, team, t: 1.4 };
  if (state.humanTeam === team && kind !== 'goal kick') setActive(state, taker);
  state.events.push({ type: 'whistle', long: false });
}

function stepRestart(state, dt) {
  const { restart, players, ball } = state;
  state.timer -= dt;
  for (const p of players) {
    if (p === restart.taker) { seek(p, restart.x - Math.sign(restart.x || 1) * 0.3, restart.y - Math.sign(restart.y) * 0.3, true, dt); continue; }
    const s = p.role === 'keeper' ? { x: -attackDir(p.team) * (PITCH.length / 2 - 1.5), y: 0 } : shapeSpot(state, p);
    // Opponents give the taker room.
    if (p.team !== restart.team && Math.hypot(s.x - restart.x, s.y - restart.y) < 8) s.x -= attackDir(restart.team) * 6;
    seek(p, s.x, s.y, false, dt);
  }
  if (state.timer <= 0) {
    const t = restart.taker;
    // The taker stands just inside the line, facing into the pitch.
    const len = Math.hypot(restart.x, restart.y) || 1;
    t.fx = -restart.x / len; t.fy = -restart.y / len;
    t.x = restart.x + t.fx * 1.2; t.y = restart.y + t.fy * 1.2;
    t.vx = 0; t.vy = 0; t.thinkT = 0.25;
    ball.owner = t; ball.lastTouch = t;
    ball.x = t.x + t.fx * 0.75; ball.y = t.y + t.fy * 0.75;
    state.phase = 'play'; state.restart = null;
  }
}

function stepGoal(state, dt) {
  const { ball, players } = state;
  state.timer -= dt;
  stepBall(ball, dt, []);
  for (const p of players) {
    if (p.celebrate) {
      const cx = attackDir(p.team) * (PITCH.length / 2 - 6); const cy = (p.index % 2 ? 1 : -1) * (PITCH.width / 2 - 4);
      seek(p, cx, cy, true, dt);
    } else seek(p, p.x * 0.995, p.y, false, dt);
  }
  if (state.timer <= 0) setupKickoff(state, 1 - state.goalTeam);
}

function endHalf(state) {
  state.events.push({ type: 'whistle', long: true });
  if (state.half === 1) {
    state.phase = 'halftime'; state.timer = 2.6;
    state.banner = { text: 'HALF TIME', sub: `${TEAMS[0].short} ${state.score[0]} - ${state.score[1]} ${TEAMS[1].short}`, team: null, t: 2.6 };
  } else {
    state.phase = 'fulltime'; state.ball.owner = null;
    state.events.push({ type: 'fulltime' });
  }
}

function stepHalftime(state, dt) {
  state.timer -= dt;
  if (state.timer <= 0) { state.half = 2; state.clock = 0; setupKickoff(state, 1); }
}

export function possessionShare(state) {
  const a = state.stats[0].possession; const b = state.stats[1].possession;
  const total = a + b || 1;
  return [Math.round((a / total) * 100), 100 - Math.round((a / total) * 100)];
}
