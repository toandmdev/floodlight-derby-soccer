// One fixed simulation step shared by live play and the staged screenshot scenes.

import { stepMatch } from './match.js';
import { updateCrowd } from './crowd.js';

export const STEP = 1 / 120;

export function tick(state, crowd, dt = STEP) {
  stepMatch(state, dt);
  updateCrowd(crowd, state, dt);
  for (const e of state.events) {
    if (e.type === 'pass' && e.target) state.passGuide = { x: e.target.tx, y: e.target.ty, t: 1.3 };
  }
  if (state.passGuide) state.passGuide.t -= dt;
  const happened = state.events;
  state.events = [];
  return happened;
}

export function run(state, crowd, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i++) tick(state, crowd);
}
