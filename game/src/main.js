// Floodlight Derby: boots the canvas, runs the title screen, the match and full time on a fixed
// step, and freezes a staged scene when the page is opened with ?shot=<name>.

import { attachInput, input } from './input.js';
import { createMatch } from './match.js';
import { makeCrowd, crowdNoise } from './crowd.js';
import { makeView, drawWorld } from './render.js';
import { drawHud } from './hud.js';
import { drawTitle, drawFullTime, LENGTHS } from './screens.js';
import { startAudio, playEvents, setCrowdLevel, toggleMute } from './audio.js';
import { tick, STEP } from './tick.js';
import { stageShot } from './shots.js';
import { TEAMS } from './config.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const params = new URLSearchParams(location.search);
const shot = params.get('shot');

let view = null;
const menu = { team: 0, length: 0 };
let app = shot ? stageShot(shot) : attract();
let paused = false;

function attract() {
  return { state: createMatch({ seed: 4, humanTeam: null, halfSeconds: 600 }), crowd: makeCrowd(5), mode: 'title' };
}

function kickOff() {
  const seed = (Date.now() % 100000) | 0;
  app = { state: createMatch({ seed, humanTeam: menu.team, halfSeconds: LENGTHS[menu.length].half / 2 }), crowd: app.crowd, mode: 'match' };
  app.state.view = view;
  announce(`Kick-off. You are ${TEAMS[menu.team].name}.`);
}

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = canvas.clientWidth; const h = canvas.clientHeight;
  canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  view = makeView(w, h);
  app.state.view = view;
}

function announce(text) { if (status) status.textContent = text; }

function handleMenus() {
  if (input.wasPressed('mute')) toggleMute();
  if (app.mode === 'title') {
    if (input.wasPressed('left')) menu.team = 0;
    if (input.wasPressed('right')) menu.team = 1;
    if (input.wasPressed('up')) menu.length = (menu.length + 1) % LENGTHS.length;
    if (input.wasPressed('down')) menu.length = (menu.length + LENGTHS.length - 1) % LENGTHS.length;
    if (input.wasPressed('start')) { startAudio(); kickOff(); }
    input.takeClicks();
  } else if (app.mode === 'match') {
    if (input.wasPressed('pause')) paused = !paused;
    if (app.state.phase === 'fulltime') {
      app.mode = 'fulltime';
      announce(`Full time: ${TEAMS[0].short} ${app.state.score[0]}, ${TEAMS[1].short} ${app.state.score[1]}.`);
    }
  } else if (app.mode === 'fulltime') {
    if (input.wasPressed('start')) kickOff();
    else if (input.wasPressed('pause')) { app = attract(); app.state.view = view; }
    input.takeClicks();
  }
}

let last = performance.now();
let acc = 0;

function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  handleMenus();
  if (!paused && app.mode !== 'fulltime') {
    acc += dt;
    while (acc >= STEP) {
      const happened = tick(app.state, app.crowd);
      if (app.mode === 'match') {
        playEvents(happened);
        for (const e of happened) if (e.type === 'goal') announce(`Goal! ${app.state.score[0]} to ${app.state.score[1]}.`);
      }
      input.endFrame();
      acc -= STEP;
    }
    if (app.mode === 'title' && app.state.phase === 'fulltime') { app = attract(); app.state.view = view; }
    setCrowdLevel(app.mode === 'match' ? crowdNoise(app.crowd) : 0.1);
  } else {
    input.endFrame();
  }
  draw();
  requestAnimationFrame(frame);
}

function draw() {
  const { state, crowd } = app;
  drawWorld(ctx, view, state, crowd);
  if (app.mode === 'title') drawTitle(ctx, view, menu, state.time);
  else {
    drawHud(ctx, view, state, { hint: app.mode === 'match' && !shot });
    if (app.mode === 'fulltime') drawFullTime(ctx, view, state);
    if (paused) {
      ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(0, 0, view.width, view.height);
      ctx.fillStyle = '#fff'; ctx.font = '800 40px Verdana, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('PAUSED  (P to resume)', view.width / 2, view.height / 2);
    }
  }
}

attachInput(canvas);
window.addEventListener('resize', resize);
window.addEventListener('keydown', () => startAudio(), { once: true });
resize();
if (shot) {
  // A staged screenshot: draw the frozen scene, redrawing only on resize.
  draw();
  window.addEventListener('resize', draw);
  document.body.dataset.ready = 'true';
} else {
  announce('Floodlight Derby. Left or right picks your side, Enter kicks off.');
  requestAnimationFrame(frame);
}
