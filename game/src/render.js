// The renderer: a pre-baked terrain canvas (ground, road, curbs, start line, decorations)
// painted once per track, then each frame the camera view of it, skid marks, nitro pads,
// cars, particles and speed lines. The camera follows the player and pulls back as speed
// rises, so speed is visible in the frame.

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let W = 0;
  let H = 0;
  let terrain = null;
  let terrainScale = 1;
  let terrainOX = 0;
  let terrainOY = 0;
  let trackRef = null;
  let cam = { x: 0, y: 0, zoom: 1 };
  const skids = [];
  const particles = [];

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    W = canvas.clientWidth;
    H = canvas.clientHeight;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener('resize', resize);
  resize();

  /** Bake the whole track's terrain once: ground, speckle, road, curbs, dashes, line. */
  function bake(track) {
    trackRef = track;
    const b = track.bounds;
    const scale = 1.6;
    terrainScale = scale;
    terrainOX = -b.minX * scale;
    terrainOY = -b.minY * scale;
    terrain = document.createElement('canvas');
    terrain.width = Math.ceil((b.maxX - b.minX) * scale);
    terrain.height = Math.ceil((b.maxY - b.minY) * scale);
    const g = terrain.getContext('2d');
    g.fillStyle = track.def.ground;
    g.fillRect(0, 0, terrain.width, terrain.height);
    // Ground speckle, two tones, deterministic by position.
    for (let i = 0; i < 2600; i += 1) {
      const x = ((i * 7919) % terrain.width) / 1;
      const y = ((i * 104729) % terrain.height) / 1;
      g.fillStyle = i % 3 === 0 ? track.def.groundDark : track.def.ground;
      g.globalAlpha = 0.25;
      g.fillRect(x, y, 3, 3);
    }
    g.globalAlpha = 1;
    const px = (x) => (x - b.minX) * scale;
    const py = (y) => (y - b.minY) * scale;
    // Decorations first, so the road paints over any that stray too close.
    for (const d of track.decor) {
      drawDecor(g, track.def.decor, px(d.x), py(d.y), d.s * scale, d.r, track.def);
    }
    // Road: wide edge stroke, asphalt stroke, centre dashes.
    const trace = () => {
      g.beginPath();
      g.moveTo(px(track.xs[0]), py(track.ys[0]));
      for (let i = 1; i < track.count; i += 1) g.lineTo(px(track.xs[i]), py(track.ys[i]));
      g.closePath();
    };
    g.lineJoin = 'round';
    g.lineCap = 'round';
    trace();
    g.strokeStyle = track.def.asphaltEdge;
    g.lineWidth = (track.def.width + 4) * scale;
    g.stroke();
    trace();
    g.strokeStyle = track.def.asphalt;
    g.lineWidth = track.def.width * scale;
    g.stroke();
    // Curbs: short red/white dashes along both edges.
    for (let side = -1; side <= 1; side += 2) {
      for (let i = 0; i < track.count; i += 8) {
        const j = (i + 4) % track.count;
        const a = track.angle[i];
        const nx = -Math.sin(a) * side;
        const ny = Math.cos(a) * side;
        const w2 = track.def.width / 2;
        g.strokeStyle = (Math.floor(i / 8) % 2 === 0 ? track.def.curbA : track.def.curbB);
        g.lineWidth = 1.6 * scale;
        g.beginPath();
        g.moveTo(px(track.xs[i] + nx * w2), py(track.ys[i] + ny * w2));
        g.lineTo(px(track.xs[j] + nx * w2), py(track.ys[j] + ny * w2));
        g.stroke();
      }
    }
    // Centre dashes.
    g.strokeStyle = track.def.line;
    g.lineWidth = 0.7 * scale;
    g.setLineDash([7 * scale, 9 * scale]);
    trace();
    g.stroke();
    g.setLineDash([]);
    // Start/finish: a checkered band across the road at sample 0.
    const a0 = track.angle[0];
    const nx = -Math.sin(a0);
    const ny = Math.cos(a0);
    const w2 = track.def.width / 2;
    const rows = 2;
    const cols = 8;
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        g.fillStyle = (r + c) % 2 === 0 ? '#111111' : '#f5f0e6';
        const lat = -w2 + (c + 0.5) * (track.def.width / cols);
        const along = (r - 0.5) * 2.2;
        const cx = track.xs[0] + Math.cos(a0) * along + nx * lat;
        const cy = track.ys[0] + Math.sin(a0) * along + ny * lat;
        g.save();
        g.translate(px(cx), py(cy));
        g.rotate(a0);
        g.fillRect(-1.2 * scale, -(track.def.width / cols / 2) * scale, 2.4 * scale, (track.def.width / cols) * scale);
        g.restore();
      }
    }
  }

  function drawDecor(g, kind, x, y, s, r, def) {
    g.save();
    g.translate(x, y);
    g.rotate(r);
    if (kind === 'pine') {
      g.fillStyle = '#1d4d22';
      g.beginPath();
      g.moveTo(0, -14 * s);
      g.lineTo(10 * s, 8 * s);
      g.lineTo(-10 * s, 8 * s);
      g.closePath();
      g.fill();
      g.fillStyle = '#2e7d32';
      g.beginPath();
      g.moveTo(0, -20 * s);
      g.lineTo(7 * s, 0);
      g.lineTo(-7 * s, 0);
      g.closePath();
      g.fill();
      g.fillStyle = '#6b4a2f';
      g.fillRect(-1.5 * s, 8 * s, 3 * s, 5 * s);
    } else if (kind === 'cactus') {
      g.strokeStyle = '#2f7d3a';
      g.lineWidth = 4 * s;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(0, 10 * s);
      g.lineTo(0, -10 * s);
      g.moveTo(0, 0);
      g.lineTo(-8 * s, 0);
      g.lineTo(-8 * s, -6 * s);
      g.moveTo(0, -4 * s);
      g.lineTo(8 * s, -4 * s);
      g.lineTo(8 * s, -10 * s);
      g.stroke();
    } else {
      // Harbour lamp: pole and a warm glow.
      g.strokeStyle = '#3a4152';
      g.lineWidth = 2.5 * s;
      g.beginPath();
      g.moveTo(0, 8 * s);
      g.lineTo(0, -8 * s);
      g.stroke();
      g.fillStyle = '#ffd94d';
      g.beginPath();
      g.arc(0, -9 * s, 3.2 * s, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = 'rgba(255, 217, 77, 0.18)';
      g.beginPath();
      g.arc(0, -9 * s, 9 * s, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
  }

  function addSkid(car) {
    if (skids.length > 420) skids.splice(0, 60);
    const a = car.angle;
    for (const side of [-0.9, 0.9]) {
      skids.push({
        x: car.x - Math.cos(a) * 1.8 - Math.sin(a) * side,
        y: car.y - Math.sin(a) * 1.8 + Math.cos(a) * side,
        a,
        life: 1,
      });
    }
  }

  function burst(x, y, color, n, speed) {
    for (let i = 0; i < n; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.4 + Math.random() * 0.8);
      particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, color, size: 1.5 + Math.random() * 2.5 });
    }
    if (particles.length > 500) particles.splice(0, particles.length - 500);
  }

  function drawCar(g, car, isPlayer) {
    const spec = car.spec;
    g.save();
    g.translate(car.x, car.y);
    g.rotate(car.angle);
    g.shadowColor = 'rgba(0,0,0,0.45)';
    g.shadowBlur = 6;
    g.shadowOffsetY = 3;
    // Body: a long nose, a cockpit, a rear wing — one silhouette per car colour.
    g.fillStyle = spec.dark;
    roundRect(g, -2.4, -1.25, 4.8, 2.5, 0.7);
    g.fill();
    g.fillStyle = spec.color;
    roundRect(g, -2.3, -1.15, 4.6, 2.3, 0.6);
    g.fill();
    g.shadowColor = 'transparent';
    g.fillStyle = '#1b2430';
    roundRect(g, -0.4, -0.8, 1.5, 1.6, 0.5);
    g.fill();
    g.fillStyle = spec.dark;
    g.fillRect(-2.5, -1.35, 0.5, 2.7);
    g.fillStyle = '#fff7c0';
    g.fillRect(2.15, -0.85, 0.25, 0.5);
    g.fillRect(2.15, 0.35, 0.25, 0.5);
    g.fillStyle = '#ff3b30';
    g.fillRect(-2.45, -0.85, 0.2, 0.5);
    g.fillRect(-2.45, 0.35, 0.2, 0.5);
    if (car.boosting) {
      g.fillStyle = '#ff9a3d';
      g.beginPath();
      g.moveTo(-2.6, -0.7);
      g.lineTo(-4.2 - Math.random() * 2, 0);
      g.lineTo(-2.6, 0.7);
      g.closePath();
      g.fill();
    }
    g.restore();
    if (isPlayer) {
      g.save();
      g.strokeStyle = '#ffffff';
      g.lineWidth = 0.35;
      g.beginPath();
      g.arc(car.x, car.y, 4.2, 0, Math.PI * 2);
      g.stroke();
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.moveTo(car.x, car.y - 7.5);
      g.lineTo(car.x - 1.6, car.y - 4.6);
      g.lineTo(car.x + 1.6, car.y - 4.6);
      g.closePath();
      g.fill();
      g.restore();
    }
  }

  function roundRect(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  }

  return {
    bake,
    resize,
    get width() {
      return W;
    },
    get height() {
      return H;
    },
    addSkid,
    burst,
    /** Paint the world for one frame. `view` carries camera focus and overlays. */
    draw(state, view) {
      const track = trackRef;
      const player = state.cars[0];
      const speed01 = Math.min(1, Math.abs(player.speed) / player.spec.topSpeed);
      const zoom = (view.zoomBase || 1.15) * (1 - speed01 * 0.22);
      cam.x += (player.x - cam.x) * 0.12;
      cam.y += (player.y - cam.y) * 0.12;
      cam.zoom += (zoom - cam.zoom) * 0.06;
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = track.def.groundDark;
      ctx.fillRect(0, 0, W, H);
      ctx.save();
      ctx.translate(W / 2, H / 2);
      const scale = cam.zoom * 2.2;
      ctx.scale(scale, scale);
      ctx.translate(-cam.x, -cam.y);
      // Terrain.
      ctx.drawImage(
        terrain,
        track.bounds.minX,
        track.bounds.minY,
        track.bounds.maxX - track.bounds.minX,
        track.bounds.maxY - track.bounds.minY,
      );
      // Skid marks fade over a few seconds.
      ctx.strokeStyle = 'rgba(20,20,24,0.55)';
      ctx.lineWidth = 0.5;
      ctx.lineCap = 'round';
      for (const s of skids) {
        ctx.globalAlpha = s.life * 0.55;
        ctx.beginPath();
        ctx.moveTo(s.x - Math.cos(s.a) * 1.2, s.y - Math.sin(s.a) * 1.2);
        ctx.lineTo(s.x + Math.cos(s.a) * 1.2, s.y + Math.sin(s.a) * 1.2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      // Nitro pads: glowing chevrons on the road.
      for (const pad of state.pads) {
        if (pad.taken) continue;
        const pulse = 0.7 + Math.sin(view.time * 5 + pad.at) * 0.3;
        ctx.save();
        ctx.translate(pad.x, pad.y);
        ctx.rotate(pad.angle);
        ctx.globalAlpha = pulse;
        ctx.fillStyle = '#ff9a3d';
        ctx.beginPath();
        ctx.moveTo(1.6, -2.2);
        ctx.lineTo(3.4, 0);
        ctx.lineTo(1.6, 2.2);
        ctx.lineTo(0.2, 0);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ffe08a';
        ctx.beginPath();
        ctx.moveTo(0.2, -2.2);
        ctx.lineTo(2, 0);
        ctx.lineTo(0.2, 2.2);
        ctx.lineTo(-1.2, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      ctx.globalAlpha = 1;
      // Cars, furthest first so the player draws on top when overlapped.
      const order = [...state.cars].sort((a, b) => (a.isPlayer ? 1 : 0) - (b.isPlayer ? 1 : 0));
      for (const car of order) drawCar(ctx, car, car.isPlayer);
      // Particles: smoke, sparks, nitro.
      for (const p of particles) {
        ctx.globalAlpha = Math.max(0, p.life) * 0.8;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (0.6 + (1 - p.life) * 1.6), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.restore();
      // Speed lines at the screen edges when flat out.
      if (speed01 > 0.75) {
        ctx.strokeStyle = `rgba(255,255,255,${(speed01 - 0.75) * 1.4})`;
        ctx.lineWidth = 2;
        for (let i = 0; i < 10; i += 1) {
          const y = ((i * 137 + view.time * 900) % (H + 80)) - 40;
          const x = i % 2 === 0 ? 8 : W - 8;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + (i % 2 === 0 ? 26 : -26), y + 14);
          ctx.stroke();
        }
      }
    },
    /** Advance skid and particle life. */
    tick(dt) {
      for (let i = skids.length - 1; i >= 0; i -= 1) {
        skids[i].life -= dt * 0.12;
        if (skids[i].life <= 0) skids.splice(i, 1);
      }
      for (let i = particles.length - 1; i >= 0; i -= 1) {
        const p = particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 1 - 2.4 * dt;
        p.vy *= 1 - 2.4 * dt;
        p.life -= dt * 1.6;
        if (p.life <= 0) particles.splice(i, 1);
      }
    },
    snap() {
      cam.x = 0;
      cam.y = 0;
      cam.zoom = 1;
    },
  };
}
