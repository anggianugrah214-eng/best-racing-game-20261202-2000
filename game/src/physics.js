// Car physics: one step of arcade driving. A car has a heading and a velocity split into
// forward speed and sideways slide; steering turns the heading, grip pulls the slide back
// in, and drifting (handbrake) trades grip for angle. Off the road the car drags and loses
// top speed; past the barrier it is pushed back with a scrape.
import { CAR, STEP } from './config.js';
import { nearestOnTrack } from './track.js';

/** Create a car at the start line, `slot` back from the front of the grid. */
export function createCar(track, spec, slot, isPlayer) {
  const start = trackStart(track);
  const back = 9 + slot * 8;
  const side = slot % 2 === 0 ? -3.4 : 3.4;
  const x = start.x - Math.cos(start.angle) * back - Math.sin(start.angle) * side;
  const y = start.y - Math.sin(start.angle) * back + Math.cos(start.angle) * side;
  return {
    spec,
    isPlayer,
    name: spec.name,
    x,
    y,
    angle: start.angle,
    speed: 0,
    slide: 0,
    dist: -back,
    prevProgress: 0,
    lap: 1,
    finished: false,
    finishTime: 0,
    lapTimes: [],
    lapStart: 0,
    bestLap: 0,
    wrongWay: 0,
    offRoad: false,
    drifting: false,
    nitro: 1,
    boosting: false,
    scrape: 0,
    hint: 0,
    lateral: side,
    progress: 0,
    skid: [],
  };
}

export function trackStart(track) {
  return { x: track.xs[0], y: track.ys[0], angle: track.angle[0] };
}

/**
 * Drive one car one fixed step. `ctl` is {steer:-1..1, throttle:0..1, brake:0..1,
 * drift:boolean, boost:boolean}. Returns events: {hitWall, pickedNitro}.
 */
export function stepCar(car, ctl, track, dt, pads) {
  const spec = car.spec;
  const events = { hitWall: false, pickedNitro: false };
  const near = nearestOnTrack(track, car.x, car.y, car.hint);
  car.hint = near.index;
  car.lateral = near.lateral;
  car.progress = near.dist;
  car.offRoad = Math.abs(near.lateral) > track.halfWidth;

  // Forward speed: throttle, brake, drag, and the off-road penalty.
  const top = spec.topSpeed * (car.offRoad ? CAR.offRoadTop : 1) * (car.boosting ? 1.35 : 1);
  const boosting = ctl.boost && car.nitro > 0.05 && car.speed > 8;
  car.boosting = boosting;
  if (boosting) car.nitro = Math.max(0, car.nitro - dt * 0.45);
  else car.nitro = Math.min(1, car.nitro + dt * 0.02);
  if (ctl.throttle > 0) car.speed += spec.accel * ctl.throttle * dt * (boosting ? 1.5 : 1);
  if (ctl.brake > 0) car.speed -= spec.brake * ctl.brake * dt;
  car.speed -= car.speed * (car.offRoad ? CAR.offRoadDrag : 0.12) * dt;
  if (car.speed > top) car.speed = Math.max(top, car.speed - 60 * dt);
  if (car.speed < 0) car.speed = Math.min(0, car.speed + 40 * dt);

  // Steering: sharper at low speed, looser at the top end; drift lets the tail out.
  const speedFactor = 1 / (1 + Math.max(0, car.speed) * 0.022);
  car.drifting = ctl.drift && car.speed > 12;
  const steerRate = CAR.steerRate * spec.steer * speedFactor * (car.drifting ? 1.7 : 1);
  car.angle += ctl.steer * steerRate * dt * (car.speed >= 0 ? 1 : -1) * Math.min(1, Math.abs(car.speed) / 6 + 0.15);

  // Slide: steering at speed builds sideways velocity; grip bleeds it away.
  const grip = (car.drifting ? CAR.driftGrip : CAR.grip) * spec.grip * (car.offRoad ? 0.55 : 1);
  car.slide += ctl.steer * car.speed * 0.9 * dt;
  car.slide -= car.slide * Math.min(1, grip * dt);

  // Move: forward along the heading, plus the slide sideways.
  const fx = Math.cos(car.angle);
  const fy = Math.sin(car.angle);
  car.x += (fx * car.speed - fy * car.slide) * dt;
  car.y += (fy * car.speed + fx * car.slide) * dt;

  // Barriers: past the edge the road pushes the car back and scrubs speed.
  const limit = track.halfWidth + 1.6;
  if (Math.abs(car.lateral) > limit) {
    const push = (Math.abs(car.lateral) - limit) * 3;
    const nx = -Math.sin(track.angle[near.index]) * Math.sign(car.lateral);
    const ny = Math.cos(track.angle[near.index]) * Math.sign(car.lateral);
    car.x -= nx * push * dt * 8;
    car.y -= ny * push * dt * 8;
    if (car.speed > 14) {
      car.speed -= 26 * dt;
      car.scrape = 1;
      events.hitWall = true;
    }
  }
  car.scrape = Math.max(0, car.scrape - dt * 3);

  // Nitro pads: driving over one refills the meter.
  if (pads) {
    for (const pad of pads) {
      if (!pad.taken && Math.hypot(car.x - pad.x, car.y - pad.y) < 6) {
        pad.taken = true;
        pad.respawn = 6;
        car.nitro = 1;
        events.pickedNitro = true;
      }
    }
  }

  // Race distance: forward progress along the lap, wrapped, so laps count.
  let delta = near.dist - car.prevProgress;
  const half = track.length / 2;
  if (delta < -half) delta += track.length;
  else if (delta > half) delta -= track.length;
  if (Math.abs(delta) < 40) {
    car.dist += delta;
    if (delta < -0.05 && car.speed > 6) car.wrongWay += dt;
    else car.wrongWay = Math.max(0, car.wrongWay - dt * 2);
  }
  car.prevProgress = near.dist;
  return events;
}

/** Two cars bumping: push them apart and trade a little speed. */
export function collideCars(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  const min = 4.4;
  if (d >= min || d === 0) return;
  const push = (min - d) / 2;
  const nx = dx / d;
  const ny = dy / d;
  a.x -= nx * push;
  a.y -= ny * push;
  b.x += nx * push;
  b.y += ny * push;
  const avg = (a.speed + b.speed) / 2;
  a.speed = avg * 0.985;
  b.speed = avg * 0.985;
}
