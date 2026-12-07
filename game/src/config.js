// Floodlight Derby: every tunable number of the game in one place.
// World units are metres; x runs along the pitch (goal to goal), y across it.

export const PITCH = {
  length: 100,        // goal line to goal line
  width: 64,          // touchline to touchline
  goalWidth: 7.32,
  goalHeight: 2.44,
  goalDepth: 2.2,
  boxDepth: 16.5,
  boxWidth: 40.3,
  sixDepth: 5.5,
  sixWidth: 18.3,
  circleRadius: 9.15,
  spotDistance: 11,
  standDepth: 7,      // the crowd's terraces around the pitch
};

export const MATCH = {
  halfRealSeconds: 75,    // real seconds per half
  halfMinutes: 45,        // what the clock shows per half
  kickoffDelay: 1.4,
  restartDelay: 0.9,
  goalPause: 3.2,
};

export const PHYS = {
  gravity: 9.81,
  rollDrag: 0.55,      // per second, ball on the grass
  airDrag: 0.08,       // per second, ball in the air
  bounce: 0.48,        // vertical energy kept on a bounce
  bounceGrip: 0.82,    // horizontal speed kept on a bounce
  ballRadius: 0.22,
  controlRange: 0.95,  // how close a foot must be to take the ball
  dribbleLead: 0.75,   // how far ahead of the feet a dribbled ball sits
};

export const PLAYER = {
  radius: 0.75,
  jog: 6.4,
  sprint: 8.9,
  dribblePenalty: 0.88,
  accel: 26,
  staminaDrain: 0.16,  // per second of sprinting
  staminaRegen: 0.07,  // per second of walking or standing
  tiredSpeed: 0.72,    // top speed share at zero stamina
  tackleRange: 1.5,
  tackleCooldown: 0.9,
};

export const KICK = {
  passMin: 11, passMax: 23,
  lobLift: 0.55,         // vertical share of a lofted pass
  shotMin: 20, shotMax: 33,
  shotChargeTime: 0.9,   // seconds of holding for a full-power shot
  shotLiftMax: 7.5,      // vertical speed of a full-power shot
};

export const TEAMS = [
  {
    id: 'gulls', name: 'Saltmarsh Gulls', short: 'SAL',
    shirt: '#22b8a7', stripe: '#f3efe2', shorts: '#0f3d4c', number: '#08262f',
    keeper: '#f2cf3a', fans: ['#22b8a7', '#f3efe2', '#0f3d4c'],
    squad: ['Pell', 'Marram', 'Oduya', 'Fenwick', 'Tarn', 'Brack'],
  },
  {
    id: 'foxes', name: 'Kilnworth Foxes', short: 'KIL',
    shirt: '#ea6a2f', stripe: '#2b1a12', shorts: '#f3efe2', number: '#2b1a12',
    keeper: '#8a6cf0', fans: ['#ea6a2f', '#2b1a12', '#ffd9a8'],
    squad: ['Voss', 'Ashby', 'Quill', 'Renner', 'Lumo', 'Cinder'],
  },
];

// Six a side. Home spots as shares of the half: x from own goal line (-1) to halfway (0)
// to the far goal (+1), y from one touchline (-1) to the other (+1).
export const FORMATION = [
  { role: 'keeper', x: -0.96, y: 0 },
  { role: 'back', x: -0.62, y: -0.42 },
  { role: 'back', x: -0.62, y: 0.42 },
  { role: 'mid', x: -0.22, y: -0.30 },
  { role: 'mid', x: -0.18, y: 0.32 },
  { role: 'striker', x: 0.12, y: 0.0 },
];

export const AI = {
  pressers: 2,           // players who close down the ball carrier
  shootRange: 27,
  passPressure: 3.6,     // an opponent this close makes the carrier look for a pass
  thinkEvery: 0.18,      // seconds between a carrier's decisions
  keeperReach: 2.6,
};

export const COLORS = {
  grassA: '#2f8a3e', grassB: '#2a7d38', line: 'rgba(250,250,240,0.92)',
  standA: '#1b2230', standB: '#222b3b', roof: '#0c1018', night: '#070a10',
};
