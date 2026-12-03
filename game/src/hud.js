// The interface: menus, the race HUD (lap, position, speed, time, nitro, minimap),
// countdown lights and the results table. Everything is drawn on the canvas so the
// screenshots show exactly what a player sees.
import { CARS, LAPS, TRACKS } from './config.js';

export const SCREEN_MENU = 'menu';
export const SCREEN_COUNTDOWN = 'countdown';
export const SCREEN_RACE = 'race';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_RESULTS = 'results';

function fmtTime(t) {
  if (!Number.isFinite(t) || t <= 0) return '--:--.---';
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${m}:${s.toFixed(3).padStart(6, '0')}`;
}

function ordinal(n) {
  if (n === 1) return '1st';
  if (n === 2) return '2nd';
  if (n === 3) return '3rd';
  return `${n}th`;
}

export function createHud(canvas) {
  const ctx = canvas.getContext('2d');
  let W = 0;
  let H = 0;
  const buttons = [];

  function sync() {
    W = canvas.clientWidth;
    H = canvas.clientHeight;
  }
  window.addEventListener('resize', sync);
  sync();

  function text(str, x, y, size, color, align = 'left', weight = 800) {
    ctx.font = `${weight} ${size}px "Arial Black", Arial, sans-serif`;
    ctx.textAlign = align;
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
  }

  function panel(x, y, w, h, fill = 'rgba(10,14,24,0.72)') {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  function button(id, x, y, w, h, label, active, disabled) {
    buttons.push({ id, x, y, w, h, disabled });
    ctx.fillStyle = disabled ? 'rgba(120,120,120,0.35)' : active ? '#ffcf3d' : 'rgba(255,255,255,0.12)';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 10);
    ctx.fill();
    ctx.strokeStyle = active ? '#ffcf3d' : 'rgba(255,255,255,0.25)';
    ctx.lineWidth = active ? 2.5 : 1.5;
    ctx.stroke();
    text(label, x + w / 2, y + h / 2 + 7, 18, active ? '#1a1200' : '#ffffff', 'center');
    return { id, x, y, w, h };
  }

  function click(mx, my) {
    for (let i = buttons.length - 1; i >= 0; i -= 1) {
      const b = buttons[i];
      if (!b.disabled && mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h) return b.id;
    }
    return null;
  }

  function drawMinimap(track, cars, x, y, size) {
    const b = track.bounds;
    const s = size / Math.max(b.maxX - b.minX, b.maxY - b.minY);
    const ox = x + (size - (b.maxX - b.minX) * s) / 2;
    const oy = y + (size - (b.maxY - b.minY) * s) / 2;
    panel(x - 10, y - 10, size + 20, size + 20);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    for (let i = 0; i < track.count; i += 4) {
      const px = ox + (track.xs[i] - b.minX) * s;
      const py = oy + (track.ys[i] - b.minY) * s;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();
    for (const car of cars) {
      ctx.fillStyle = car.isPlayer ? '#ffffff' : car.spec.color;
      ctx.beginPath();
      ctx.arc(ox + (car.x - b.minX) * s, oy + (car.y - b.minY) * s, car.isPlayer ? 4.5 : 3.2, 0, Math.PI * 2);
      ctx.fill();
      if (car.isPlayer) {
        ctx.strokeStyle = '#111';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }
  }

  function drawMenu(state) {
    buttons.length = 0;
    ctx.fillStyle = 'rgba(8,10,18,0.55)';
    ctx.fillRect(0, 0, W, H);
    text('EMBER RUSH GP', W / 2, 108, 64, '#ffcf3d', 'center');
    text('Three tracks. Eight cars. One finish line.', W / 2, 146, 20, '#ffffff', 'center', 600);
    text('CHOOSE YOUR TRACK', 70, 200, 15, '#9fb2d8', 'left', 700);
    TRACKS.forEach((t, i) => {
      const x = 70 + i * 300;
      const active = state.trackIndex === i;
      panel(x, 214, 280, 118, active ? 'rgba(255,207,61,0.16)' : 'rgba(10,14,24,0.72)');
      if (active) {
        ctx.strokeStyle = '#ffcf3d';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(x, 214, 280, 118, 12);
        ctx.stroke();
      }
      // A thumbnail of the track's shape, clipped to its card so the
      // outline never spills over the label above it.
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(x, 214, 280, 118, 12);
      ctx.clip();
      ctx.strokeStyle = t.asphaltEdge;
      ctx.lineWidth = 9;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      const b = { minX: -560, maxX: 560, minY: -380, maxY: 380 };
      const s = 0.2;
      t.points.forEach((p, j) => {
        const px = x + 140 + p[0] * s;
        const py = 258 + p[1] * s;
        if (j === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.closePath();
      ctx.stroke();
      ctx.strokeStyle = t.curbA;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
      text(t.name, x + 140, 306, 19, '#ffffff', 'center');
      text(t.tag, x + 140, 326, 12, '#c8d2e8', 'center', 600);
      buttons.push({ id: `track:${i}`, x, y: 214, w: 280, h: 118 });
    });
    text('CHOOSE YOUR CAR', 70, 384, 15, '#9fb2d8', 'left', 700);
    CARS.forEach((c, i) => {
      const x = 70 + i * 300;
      const active = state.carIndex === i;
      panel(x, 398, 280, 108, active ? 'rgba(255,207,61,0.16)' : 'rgba(10,14,24,0.72)');
      if (active) {
        ctx.strokeStyle = '#ffcf3d';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(x, 398, 280, 108, 12);
        ctx.stroke();
      }
      // A top-down car silhouette in its colour.
      ctx.save();
      ctx.translate(x + 52, 452);
      ctx.fillStyle = c.dark;
      ctx.beginPath();
      ctx.roundRect(-26, -11, 52, 22, 7);
      ctx.fill();
      ctx.fillStyle = c.color;
      ctx.beginPath();
      ctx.roundRect(-25, -10, 50, 20, 6);
      ctx.fill();
      ctx.fillStyle = '#1b2430';
      ctx.beginPath();
      ctx.roundRect(-4, -7, 16, 14, 4);
      ctx.fill();
      ctx.restore();
      text(c.name, x + 96, 440, 20, '#ffffff', 'left');
      text(c.tag, x + 96, 464, 12, '#c8d2e8', 'left', 600);
      text(`Top ${Math.round(c.topSpeed * 3.6)} km/h · ${c.accel >= 30 ? 'Quick launch' : c.topSpeed >= 66 ? 'Fastest' : 'Balanced'}`, x + 96, 486, 12, '#9fb2d8', 'left', 600);
      buttons.push({ id: `car:${i}`, x, y: 398, w: 280, h: 108 });
    });
    button('start', W / 2 - 150, 544, 300, 56, 'START RACE  ▶', true);
    text('Arrows / WASD drive · Space drift · Shift nitro · P pause · M mute', W / 2, 636, 15, '#c8d2e8', 'center', 600);
    text('Best lap on this track: ' + fmtTime(state.best), W / 2, 664, 15, '#9fb2d8', 'center', 600);
  }

  function drawRaceHud(state) {
    buttons.length = 0;
    const player = state.cars[0];
    const pos = state.positions.indexOf(player) + 1;
    // Top-left: lap and position.
    panel(18, 16, 210, 86);
    text(`LAP ${Math.min(player.lap, LAPS)}/${LAPS}`, 34, 52, 26, '#ffffff');
    text(ordinal(pos), 34, 86, 30, pos === 1 ? '#ffcf3d' : '#ffffff');
    text('of 8', 118, 86, 16, '#c8d2e8', 'left', 600);
    // Top-centre: race time and last lap.
    panel(W / 2 - 130, 16, 260, 86);
    text(fmtTime(state.time), W / 2, 52, 26, '#ffffff', 'center');
    const last = player.lapTimes[player.lapTimes.length - 1];
    text(last ? `Last lap ${fmtTime(last)}` : 'Lap 1 — go!', W / 2, 86, 15, '#c8d2e8', 'center', 600);
    // Bottom-right: speed and nitro.
    panel(W - 228, H - 108, 210, 90);
    text(`${Math.round(Math.abs(player.speed) * 3.6)}`, W - 118, H - 52, 44, '#ffffff', 'center');
    text('km/h', W - 118, H - 30, 13, '#c8d2e8', 'center', 600);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.roundRect(W - 212, H - 24, 178, 10, 5);
    ctx.fill();
    ctx.fillStyle = player.nitro > 0.25 ? '#ff9a3d' : '#ff5d5d';
    ctx.beginPath();
    ctx.roundRect(W - 212, H - 24, 178 * player.nitro, 10, 5);
    ctx.fill();
    text('NITRO — SHIFT', W - 212, H - 32, 11, '#c8d2e8', 'left', 700);
    // Minimap bottom-left.
    drawMinimap(state.track, state.cars, 28, H - 168, 140);
    // Banners.
    if (player.lap === LAPS && !player.finished) {
      text('FINAL LAP', W / 2, 150, 30, '#ffcf3d', 'center');
    }
    if (player.wrongWay > 1) {
      text('⚠ WRONG WAY', W / 2, 190, 28, '#ff5d5d', 'center');
    }
    if (player.offRoad) {
      text('OFF TRACK — SLOW', W / 2, H - 140, 18, '#ffb84d', 'center');
    }
    if (state.banner) {
      ctx.globalAlpha = Math.max(0, state.banner.life);
      text(state.banner.text, W / 2, 230, 34, '#ffffff', 'center');
      ctx.globalAlpha = 1;
    }
  }

  function drawCountdown(state) {
    drawRaceHud(state);
    const lights = state.countdownLights;
    const cx = W / 2;
    const cy = H / 2 - 40;
    panel(cx - 150, cy - 60, 300, 120);
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.arc(cx - 80 + i * 80, cy, 26, 0, Math.PI * 2);
      ctx.fillStyle = i < lights ? '#ff3b30' : 'rgba(255,255,255,0.15)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    text(lights >= 3 ? 'GET READY…' : 'LIGHTS OUT SOON', cx, cy + 92, 18, '#ffffff', 'center', 700);
  }

  function drawResults(state) {
    buttons.length = 0;
    ctx.fillStyle = 'rgba(8,10,18,0.72)';
    ctx.fillRect(0, 0, W, H);
    const player = state.cars[0];
    const pos = state.positions.indexOf(player) + 1;
    text(pos === 1 ? '🏆 YOU WIN THE RACE' : `RACE OVER — YOU FINISHED ${ordinal(pos).toUpperCase()}`, W / 2, 96, 40, pos === 1 ? '#ffcf3d' : '#ffffff', 'center');
    text(`${state.track.def.name} · ${state.carSpec.name} · ${LAPS} laps`, W / 2, 132, 18, '#c8d2e8', 'center', 600);
    panel(W / 2 - 330, 164, 660, 330);
    text('POS', W / 2 - 300, 200, 14, '#9fb2d8', 'left', 700);
    text('DRIVER', W / 2 - 230, 200, 14, '#9fb2d8', 'left', 700);
    text('BEST LAP', W / 2 + 60, 200, 14, '#9fb2d8', 'left', 700);
    text('TOTAL', W / 2 + 200, 200, 14, '#9fb2d8', 'left', 700);
    state.positions.forEach((car, i) => {
      const y = 232 + i * 34;
      const mine = car.isPlayer;
      if (mine) {
        ctx.fillStyle = 'rgba(255,207,61,0.16)';
        ctx.beginPath();
        ctx.roundRect(W / 2 - 318, y - 24, 636, 32, 8);
        ctx.fill();
      }
      text(ordinal(i + 1), W / 2 - 300, y, 17, mine ? '#ffcf3d' : '#ffffff');
      ctx.fillStyle = car.spec.color;
      ctx.beginPath();
      ctx.arc(W / 2 - 238, y - 6, 7, 0, Math.PI * 2);
      ctx.fill();
      text(car.name + (mine ? '  (YOU)' : ''), W / 2 - 222, y, 17, mine ? '#ffcf3d' : '#ffffff');
      text(fmtTime(car.bestLap), W / 2 + 60, y, 17, '#ffffff');
      text(car.finished ? fmtTime(car.finishTime) : '—', W / 2 + 200, y, 17, '#ffffff');
    });
    button('again', W / 2 - 320, 524, 300, 56, 'RACE AGAIN', true);
    button('menu', W / 2 + 20, 524, 300, 56, 'CHANGE TRACK / CAR', false);
    text('Press Enter to race again', W / 2, 620, 15, '#c8d2e8', 'center', 600);
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(8,10,18,0.6)';
    ctx.fillRect(0, 0, W, H);
    text('PAUSED', W / 2, H / 2 - 10, 52, '#ffffff', 'center');
    text('Press P to resume · Esc for the menu', W / 2, H / 2 + 34, 18, '#c8d2e8', 'center', 600);
  }

  return {
    click,
    draw(screen, state) {
      sync();
      if (screen === SCREEN_MENU) drawMenu(state);
      else if (screen === SCREEN_COUNTDOWN) drawCountdown(state);
      else if (screen === SCREEN_RACE) drawRaceHud(state);
      else if (screen === SCREEN_RESULTS) drawResults(state);
      else if (screen === SCREEN_PAUSED) {
        drawRaceHud(state);
        drawPaused();
      }
    },
  };
}
