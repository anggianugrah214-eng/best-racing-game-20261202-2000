// The race: grid, countdown, laps, positions, timing and the finish. One step advances
// every car — the player by their input, the rivals by the AI — then sorts the field,
// crosses laps and hands out events the renderer and the sound can play.
import { CARS, LAPS, NITRO_PADS, RIVALS, STEP } from './config.js';
import { buildTrack, pointAt } from './track.js';
import { createRandom } from './random.js';
import { collideCars, createCar, stepCar } from './physics.js';
import { driveAI, makeDriver } from './ai.js';

export function createRace(trackDef, carIndex, seed) {
  const track = buildTrack(trackDef, seed);
  const carSpec = CARS[carIndex];
  const cars = [];
  const drivers = [];
  // Player first on the grid; rivals behind, shuffled by the seed.
  const random = createRandom(seed ^ 0x9e3779b9);
  const order = [...RIVALS];
  for (let i = order.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  cars.push(createCar(track, { ...carSpec, name: 'YOU' }, 0, true));
  order.forEach((rival, i) => {
    const spec = CARS[(i + carIndex + 1) % CARS.length];
    cars.push(createCar(track, { ...spec, name: rival.name, color: rival.color, dark: rival.dark }, i + 1, false));
    drivers.push(makeDriver(0.35 + (i % 5) * 0.14 + ((seed + i * 13) % 10) / 100));
  });
  // Nitro pads at fixed fractions of the lap.
  const pads = NITRO_PADS.map((p) => {
    const pt = pointAt(track, track.length * p.at);
    const x = pt.x - Math.sin(pt.angle) * p.off;
    const y = pt.y + Math.cos(pt.angle) * p.off;
    return { ...p, x, y, angle: pt.angle, taken: false, respawn: 0 };
  });
  return {
    track,
    cars,
    drivers,
    pads,
    carSpec,
    time: 0,
    countdown: 3.6,
    countdownLights: 0,
    positions: [...cars],
    started: false,
    over: false,
    banner: null,
    events: [],
    stepCount: 0,
  };
}

/** Sort the field: finished cars by finish time, the rest by race distance. */
export function sortPositions(race) {
  race.positions = [...race.cars].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.dist - a.dist;
  });
}

function crossLap(car, race) {
  const lapLen = race.track.length;
  const lap = Math.floor(car.dist / lapLen) + 1;
  if (lap > car.lap && !car.finished) {
    const t = race.time - car.lapStart;
    car.lapTimes.push(t);
    if (!car.bestLap || t < car.bestLap) car.bestLap = t;
    car.lapStart = race.time;
    car.lap = Math.min(lap, LAPS + 1);
    if (car.isPlayer) {
      race.banner = { text: lap <= LAPS ? `LAP ${lap}/${LAPS}` : 'FINISH!', life: 1.6 };
    }
    if (lap > LAPS) {
      car.finished = true;
      car.finishTime = race.time;
    }
  }
}

/**
 * Advance the race one fixed step. `playerCtl` is the player's input (ignored during
 * the countdown). Returns the events of the step for sound and particles.
 */
export function stepRace(race, playerCtl, renderer, audio) {
  race.events.length = 0;
  if (!race.started) {
    race.countdown -= STEP;
    const lights = Math.max(0, Math.min(3, Math.ceil(3.6 - race.countdown)));
    if (lights !== race.countdownLights) {
      race.countdownLights = lights;
      if (audio) audio.count(lights >= 3);
    }
    if (race.countdown <= 0) {
      race.started = true;
      race.countdownLights = 3;
      if (audio) audio.count(true);
    }
    return race.events;
  }
  race.time += STEP;
  race.stepCount += 1;
  const player = race.cars[0];
  for (const pad of race.pads) {
    if (pad.taken) {
      pad.respawn -= STEP;
      if (pad.respawn <= 0) pad.taken = false;
    }
  }
  race.cars.forEach((car, i) => {
    if (car.finished) {
      // A finished car coasts to a stop off the racing line.
      stepCar(car, { steer: 0, throttle: 0, brake: 0.4, drift: false, boost: false }, race.track, STEP, null);
      return;
    }
    const ctl = car.isPlayer ? playerCtl : driveAI(race.drivers[i - 1], car, race.track, player.dist, STEP, race.time);
    const wasDrifting = car.drifting;
    const ev = stepCar(car, ctl, race.track, STEP, race.pads);
    if (ev.pickedNitro) {
      race.events.push({ type: 'nitro', car });
      if (audio && car.isPlayer) audio.pickup();
    }
    if (ev.hitWall && car.isPlayer) race.events.push({ type: 'wall', car });
    if (car.drifting && !wasDrifting) race.events.push({ type: 'driftStart', car });
    if (car.drifting && renderer) {
      renderer.addSkid(car);
      if (Math.random() < 0.5) {
        renderer.burst(car.x - Math.cos(car.angle) * 2, car.y - Math.sin(car.angle) * 2, 'rgba(220,220,220,0.7)', 1, 3);
      }
    }
    if (car.scrape > 0.6 && renderer && Math.random() < 0.4) {
      renderer.burst(car.x, car.y, '#ffd94d', 2, 8);
    }
    crossLap(car, race);
  });
  // Car-to-car bumps, every pair.
  for (let i = 0; i < race.cars.length; i += 1) {
    for (let j = i + 1; j < race.cars.length; j += 1) {
      collideCars(race.cars[i], race.cars[j]);
    }
  }
  sortPositions(race);
  if (race.banner) {
    race.banner.life -= STEP * 0.7;
    if (race.banner.life <= 0) race.banner = null;
  }
  if (player.finished && !race.over) {
    race.over = true;
    race.events.push({ type: 'playerFinished' });
    if (audio) audio.finish();
  }
  // The race ends when everyone is home or 30 seconds after the player finished.
  if (race.over && race.cars.every((c) => c.finished || race.time - player.finishTime > 30)) {
    race.events.push({ type: 'allFinished' });
  }
  return race.events;
}
