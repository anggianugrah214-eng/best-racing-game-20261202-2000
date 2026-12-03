// Screenshot scenes behind ?shot=menu|race|finish. Each one plays the real race forward
// from a fresh grid for a fixed number of steps, the player car steered by the same AI
// that drives the rivals, so the frame is what a real race looks like and the same seed
// always gives the same frame.
import { STEP, TRACKS } from './config.js';
import { createRace, stepRace } from './race.js';
import { driveAI } from './ai.js';
import { SCREEN_MENU, SCREEN_RACE, SCREEN_RESULTS } from './hud.js';

const SAMPLE = STEP;

/** Run the race forward `seconds` with the AI driving every car, player included. */
function autoplay(race, seconds, renderer, audio) {
  const steps = Math.floor(seconds / SAMPLE);
  for (let i = 0; i < steps; i += 1) {
    const player = race.cars[0];
    const ctl = driveAI(
      { skill: 0.8, topFactor: 0.95, latAccel: 30, wobble: 0.4, linePhase: 1.3 },
      player,
      race.track,
      player.dist,
      SAMPLE,
      race.time,
    );
    stepRace(race, ctl, renderer, null);
    if (renderer) renderer.tick(SAMPLE);
  }
}

/**
 * Stage the named scene and return the screen to draw. The menu shows the track and car
 * picker; the race scene is mid-lap-2 with the field bunched; the finish scene is the
 * results table after a full race.
 */
export function stageShot(name, seed) {
  if (name === 'race') {
    const race = createRace(TRACKS[0], 1, seed);
    autoplay(race, 100, null, null);
    return { screen: SCREEN_RACE, race };
  }
  if (name === 'finish') {
    const race = createRace(TRACKS[0], 1, seed);
    autoplay(race, 400, null, null);
    return { screen: SCREEN_RESULTS, race };
  }
  return { screen: SCREEN_MENU, race: null };
}
