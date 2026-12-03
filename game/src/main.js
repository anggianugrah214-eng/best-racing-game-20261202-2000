// Ember Rush GP: boot and the one loop. Input is read every frame, the race advances in
// fixed 1/60 s steps, and the renderer paints what is there. The game moves between five
// screens: menu, countdown, race, paused and results.
//
// ?seed=N fixes the rival order and decorations. ?shot=menu|race|finish (with &seed=N)
// stages that scene instead of running the loop, paints it and sets window.__shotReady
// for a screenshot.
import { BEST_KEY, CARS, STEP, TRACKS } from './config.js';
import { createRace, stepRace } from './race.js';
import { ACTION_BACK, ACTION_CONFIRM, ACTION_PAUSE, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer } from './render.js';
import { createHud, SCREEN_COUNTDOWN, SCREEN_MENU, SCREEN_PAUSED, SCREEN_RACE, SCREEN_RESULTS } from './hud.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const renderer = createRenderer(canvas);
const hud = createHud(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseFloat(window.localStorage.getItem(BEST_KEY) ?? '0') || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best lap then lasts this visit only.
  }
}

function announce(message) {
  status.textContent = message;
}

function runShot(name) {
  const staged = stageShot(name, seed);
  const race = staged.race;
  let state;
  if (staged.screen === SCREEN_MENU) {
    state = { trackIndex: 0, carIndex: 1, best: 0 };
    renderer.bake(createRace(TRACKS[0], 1, seed).track);
  } else {
    renderer.bake(race.track);
    state = race;
  }
  // Paint several frames so the camera settles on the player, then signal readiness.
  // The staged race shot runs the camera a little closer than the live
  // game's cruise zoom, so the player car reads at a glance.
  let painted = 0;
  function paint() {
    if (staged.screen !== SCREEN_MENU) {
      renderer.draw(state, { time: race.time, zoomBase: 1.6 });
    } else {
      renderer.draw(
        { cars: [{ x: 0, y: -330, angle: 0, speed: 0, spec: CARS[1], isPlayer: true }], pads: [] },
        { time: 0, zoomBase: 0.55 },
      );
    }
    hud.draw(staged.screen, state);
    painted += 1;
    if (painted < 30) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  input.attachMouse();
  let screen = SCREEN_MENU;
  let trackIndex = 0;
  let carIndex = 1;
  let best = readBest();
  let race = null;
  let accumulator = 0;
  let last = performance.now();
  let muted = false;

  function menuState() {
    return { trackIndex, carIndex, best };
  }

  function startRace() {
    race = createRace(TRACKS[trackIndex], carIndex, seed);
    renderer.bake(race.track);
    renderer.snap();
    screen = SCREEN_COUNTDOWN;
    accumulator = 0;
    announce(`${TRACKS[trackIndex].name}. ${CARS[carIndex].name}. Lights out in three…`);
  }

  function toMenu() {
    screen = SCREEN_MENU;
    audio.idle();
    announce('Menu. Pick a track and a car.');
  }

  function showResults() {
    screen = SCREEN_RESULTS;
    const player = race.cars[0];
    if (player.bestLap && (!best || player.bestLap < best)) {
      best = player.bestLap;
      saveBest(best);
    }
    audio.idle();
    announce(`Race over. You finished ${race.positions.indexOf(player) + 1} of 8.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (input.mouse.clicked) {
      input.mouse.clicked = false;
      const id = hud.click(input.mouse.x, input.mouse.y);
      if (id === 'start' && screen === SCREEN_MENU) {
        audio.unlock();
        startRace();
        return;
      }
      if (id === 'again' && screen === SCREEN_RESULTS) {
        startRace();
        return;
      }
      if (id === 'menu' && screen === SCREEN_RESULTS) {
        toMenu();
        return;
      }
      if (id && id.startsWith('track:') && screen === SCREEN_MENU) trackIndex = Number(id.slice(6));
      if (id && id.startsWith('car:') && screen === SCREEN_MENU) carIndex = Number(id.slice(4));
    }
    if (actions & ACTION_CONFIRM) {
      audio.unlock();
      if (screen === SCREEN_MENU) startRace();
      else if (screen === SCREEN_RESULTS) startRace();
      else if (screen === SCREEN_PAUSED) screen = SCREEN_RACE;
    } else if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_RACE) {
        screen = SCREEN_PAUSED;
        audio.idle();
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_RACE;
        announce('Racing.');
      }
    } else if (actions & ACTION_BACK) {
      if (screen === SCREEN_PAUSED || screen === SCREEN_RESULTS) toMenu();
    }
    // Arrow keys pick on the menu too.
    if (screen === SCREEN_MENU) {
      const d = input.drive();
      if (d.steer < 0) trackIndex = (trackIndex + TRACKS.length - 1) % TRACKS.length;
      else if (d.steer > 0) trackIndex = (trackIndex + 1) % TRACKS.length;
    }
  }

  function step() {
    if (screen === SCREEN_COUNTDOWN || screen === SCREEN_RACE) {
      const events = stepRace(race, screen === SCREEN_RACE ? input.drive() : { steer: 0, throttle: 0, brake: 0, drift: false, boost: false }, renderer, audio);
      const player = race.cars[0];
      if (screen === SCREEN_COUNTDOWN && race.started) {
        screen = SCREEN_RACE;
        announce('Go!');
      }
      for (const e of events) {
        if (e.type === 'allFinished') showResults();
      }
      audio.engine(
        Math.min(1, Math.abs(player.speed) / player.spec.topSpeed),
        player.drifting,
        player.scrape > 0.5,
      );
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_COUNTDOWN || screen === SCREEN_RACE) {
      while (accumulator >= STEP && (screen === SCREEN_COUNTDOWN || screen === SCREEN_RACE)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
      audio.idle();
    }
    renderer.tick(STEP);
    if (screen === SCREEN_MENU) {
      if (!race) {
        race = createRace(TRACKS[0], 1, seed);
        renderer.bake(race.track);
      }
      renderer.draw(
        { cars: [{ x: 0, y: -330, angle: 0, speed: 0, spec: CARS[1], isPlayer: true }], pads: [] },
        { time: now / 1000, zoomBase: 0.55 },
      );
      hud.draw(SCREEN_MENU, menuState());
    } else if (race) {
      renderer.draw(race, { time: now / 1000, zoomBase: 1.15 });
      hud.draw(screen, race);
    }
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_RACE) {
      screen = SCREEN_PAUSED;
      audio.idle();
    }
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'm' || e.key === 'M') muted = audio.toggleMute();
  });
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
