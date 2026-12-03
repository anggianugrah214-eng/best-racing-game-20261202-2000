// The AI driver: look down the road, brake early for the bend, and keep the field close.
// Each rival has its own skill, and rubber-banding pulls a distant car back toward the
// player so the race stays a race for all three laps.
import { cornerSpeed, indexAt, pointAt } from './track.js';

/** Skill 0..1: top speed, braking nerve and racing line wobble. */
export function makeDriver(skill) {
  return {
    skill,
    topFactor: 0.86 + skill * 0.12,
    latAccel: 20 + skill * 12,
    wobble: (1 - skill) * 2.2,
    linePhase: Math.random() * Math.PI * 2,
  };
}

/**
 * Drive `car` for one step. Returns the same control shape physics.stepCar takes.
 * `playerDist` is the player's race distance, for the rubber band.
 */
export function driveAI(driver, car, track, playerDist, dt, time) {
  const spec = car.spec;
  const ahead = Math.max(18, car.speed * 0.55);
  const look = pointAt(track, car.progress + ahead);
  const far = pointAt(track, car.progress + ahead * 2.2);
  // Racing line: drift toward the inside of the coming bend, with a personal wobble.
  const bend = track.curve[look.index];
  const targetOff = Math.max(-3.4, Math.min(3.4, -bend * 900 + Math.sin(time * 0.7 + driver.linePhase) * driver.wobble));
  const tx = look.x - Math.sin(look.angle) * targetOff;
  const ty = look.y + Math.cos(look.angle) * targetOff;
  const dx = tx - car.x;
  const dy = ty - car.y;
  const want = Math.atan2(dy, dx);
  let steer = want - car.angle;
  while (steer > Math.PI) steer -= 2 * Math.PI;
  while (steer < -Math.PI) steer += 2 * Math.PI;
  steer = Math.max(-1, Math.min(1, steer * 2.2));

  // Corner speed: the slowest bend in the lookahead window sets the target.
  let target = spec.topSpeed * driver.topFactor;
  const i0 = indexAt(track, car.progress + 6);
  const i1 = indexAt(track, car.progress + ahead * 1.6);
  let i = i0;
  for (let k = 0; k < 40; k += 1) {
    const cs = cornerSpeed(track, i, driver.latAccel);
    if (cs < target) target = cs;
    if (i === i1) break;
    i = (i + 1) % track.count;
  }
  // Rubber band: a rival far behind the player finds a little more pace, one far ahead
  // eases off, so the field stays close without ever looking handed the race.
  const gap = playerDist - car.dist;
  if (gap > 60) target *= 1.07;
  else if (gap > 140) target *= 1.12;
  else if (gap < -140) target *= 0.94;
  else if (gap < -260) target *= 0.9;

  const throttle = car.speed < target ? 1 : 0;
  const brake = car.speed > target + 3 ? 1 : 0;
  const drift = Math.abs(steer) > 0.85 && car.speed > 26 && driver.skill > 0.55;
  const boost = car.nitro > 0.6 && Math.abs(track.curve[far.index]) < 0.004 && car.speed > 20;
  return { steer, throttle, brake, drift, boost };
}
