// Staged, deterministic scenes for the screenshots: ?shot=match|goal|title|fulltime.
// Each one is the real game advanced with fixed steps from a set-up moment, then frozen.

import { PITCH } from './config.js';
import { createMatch } from './match.js';
import { makeCrowd } from './crowd.js';
import { shootAt, passTo, attackDir } from './players.js';
import { setActive } from './human.js';
import { run } from './tick.js';

function place(state, team, spots) {
  const squad = state.players.filter((p) => p.team === team);
  spots.forEach(([x, y], i) => {
    Object.assign(squad[i], { x, y, vx: 0, vy: 0, fx: attackDir(team), fy: 0 });
  });
  return squad;
}

function midMatch(seed, score, minuteShare) {
  const state = createMatch({ seed, humanTeam: 0, halfSeconds: 75 });
  state.phase = 'play'; state.half = 2; state.clock = minuteShare * state.halfSeconds;
  state.score = score.slice();
  state.stats[0] = { shots: 9, onTarget: 5, passes: 118, completed: 97, possession: 412, tackles: 7 };
  state.stats[1] = { shots: 6, onTarget: 3, passes: 94, completed: 71, possession: 338, tackles: 9 };
  state.scorers = [{ team: 0, name: 'Brack', minute: 12 }, { team: 1, name: 'Cinder', minute: 31 }, { team: 0, name: 'Tarn', minute: 52 }].slice(0, score[0] + score[1]);
  return state;
}

// The cover: a Gulls move ends in a rising shot from the edge of the box.
function stageMatch() {
  const state = midMatch(11, [2, 1], 0.42);
  const crowd = makeCrowd(5);
  const gulls = place(state, 0, [[-46, 1], [-14, -16], [-12, 15], [17, -12], [22, 11], [31, -4]]);
  place(state, 1, [[48.5, 0.5], [38, -7], [37, 6], [28, -14], [26, 4], [6, 2]]);
  gulls.forEach((p, i) => { if (i > 2) { p.vx = 6; p.vy = i === 3 ? 1.5 : -1; } });
  gulls[1].stamina = 0.82; gulls[3].stamina = 0.64; gulls[5].stamina = 0.58;
  state.players.filter((p) => p.team === 1).forEach((p, i) => { p.stamina = [1, 0.7, 0.75, 0.6, 0.66, 0.8][i]; });
  // Tarn plays it into Brack's run, Brack strikes first time.
  const ball = state.ball;
  Object.assign(ball, { x: gulls[4].x + 0.8, y: gulls[4].y });
  passTo(ball, gulls[4], gulls[5], false);
  state.passGuide = { x: gulls[5].x, y: gulls[5].y, t: 1 };
  setActive(state, gulls[5]);
  run(state, crowd, 0.42);
  Object.assign(ball, { x: gulls[5].x + 0.8, y: gulls[5].y, owner: null });
  shootAt(ball, gulls[5], -2.6, 0.92, 2.0);
  state.stats[0].shots++;
  gulls[5].charge = 0;
  crowd.excite[0] = 0.9;
  run(state, crowd, 0.3);
  return { state, crowd, mode: 'match' };
}

// A goal: the ball rippling the net, the banner up and the Gulls end on its feet.
function stageGoal() {
  const state = midMatch(23, [2, 1], 0.55);
  const crowd = makeCrowd(5);
  const gulls = place(state, 0, [[-46, 0], [-10, -14], [-8, 16], [26, -10], [33, 9], [36, 3]]);
  place(state, 1, [[47.5, -1.5], [41, -4], [40, 8], [30, -14], [28, 2], [10, 0]]);
  setActive(state, gulls[4]);
  // Oduya's strike is already past the keeper, rising into the top corner.
  const ball = state.ball;
  Object.assign(ball, { x: 44.5, y: 2.9, z: 1.3, vx: 24, vy: -0.5, vz: 1.2, owner: null, lastTouch: gulls[4], fresh: 0.5 });
  state.stats[0].shots++;
  state.players.find((p) => p.team === 1 && p.role === 'keeper').diveErr = -2.5;
  for (let i = 0; i < 300 && state.phase !== 'goal'; i++) run(state, crowd, 1 / 120);
  run(state, crowd, 0.55);
  return { state, crowd, mode: 'match' };
}

// The title screen over a CPU match in full flow.
function stageTitle() {
  const state = createMatch({ seed: 4, humanTeam: null, halfSeconds: 600 });
  const crowd = makeCrowd(5);
  run(state, crowd, 9);
  return { state, crowd, mode: 'title' };
}

// The final whistle: score, scorers and the stats table.
function stageFullTime() {
  const state = midMatch(31, [3, 2], 1);
  const crowd = makeCrowd(5);
  state.scorers = [
    { team: 0, name: 'Brack', minute: 12 }, { team: 1, name: 'Cinder', minute: 31 },
    { team: 0, name: 'Tarn', minute: 52 }, { team: 1, name: 'Lumo', minute: 66 }, { team: 0, name: 'Brack', minute: 84 },
  ];
  state.stats[0] = { shots: 14, onTarget: 7, passes: 196, completed: 158, possession: 702, tackles: 12 };
  state.stats[1] = { shots: 10, onTarget: 5, passes: 151, completed: 112, possession: 588, tackles: 15 };
  run(state, crowd, 1.5);
  state.phase = 'fulltime'; state.ball.owner = null; state.banner = null;
  crowd.roar[0] = 0.7;
  return { state, crowd, mode: 'fulltime' };
}

export function stageShot(name) {
  if (name === 'goal') return stageGoal();
  if (name === 'title') return stageTitle();
  if (name === 'fulltime') return stageFullTime();
  return stageMatch();
}

export const SHOT_GOAL_X = PITCH.length / 2;
