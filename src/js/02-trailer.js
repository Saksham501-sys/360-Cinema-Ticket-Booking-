/* ---------- the trailer, drawn frame by frame on a 2D canvas ---------- */
const Trailer = (() => {
  const W = 1024, H = 436;
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const g = canvas.getContext('2d');
  const probe = document.createElement('canvas');
  probe.width = 8; probe.height = 4;
  const pg = probe.getContext('2d', { willReadFrequently: true });
  const rand = makeRng('reelhaus');
  const motes = Array.from({ length: 150 }, () => ({ x: rand(), y: rand(), r: .0012 + rand() * .0038, v: .008 + rand() * .03, p: rand() * 7 }));
  const rain = Array.from({ length: 420 }, () => ({ x: rand(), y: rand(), s: .7 + rand() * .9, l: .03 + rand() * .06 }));
  const puffs = Array.from({ length: 46 }, () => ({ x: rand(), y: rand() * .46, r: .07 + rand() * .15, v: .004 + rand() * .012, a: .25 + rand() * .5 }));
  const BOLTS = [{ t: 1.9, x: .7 }, { t: 4.4, x: .28 }, { t: 4.75, x: .33 }, { t: 7.3, x: .55 }];
  const LOOP = 27;

  function ridge(c, w, h, base, amp, seed, colour, drift = 0) {
    c.fillStyle = colour;
    c.beginPath();
    c.moveTo(0, h);
    for (let i = 0; i <= 80; i++) {
      const u = i / 80 + drift;
      const n = Math.sin(u * 5.1 + seed) * .55 + Math.sin(u * 11.7 + seed * 2.3) * .28 + Math.sin(u * 29 + seed * 5) * .08;
      c.lineTo((i / 80) * w, h * (base - amp * n));
    }
    c.lineTo(w, h);
    c.fill();
  }

  function sky(c, w, h, stops) {
    const gr = c.createLinearGradient(0, 0, 0, h);
    stops.forEach(([p, col]) => gr.addColorStop(p, col));
    c.fillStyle = gr;
    c.fillRect(0, 0, w, h);
  }
  function sky2(c, x, y, w, h, top, bottom) {
    const gr = c.createLinearGradient(0, y, 0, y + h);
    gr.addColorStop(0, top); gr.addColorStop(1, bottom);
    c.fillStyle = gr; c.fillRect(x, y, w, h);
  }
  function blob(c, x, y, r, colour, a) {
    const gr = c.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, `rgba(${colour},${a})`);
    gr.addColorStop(1, `rgba(${colour},0)`);
    c.fillStyle = gr;
    c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  function drift(c, w, h, t, colour, alpha) {
    for (const m of motes) {
      const y = ((m.y - t * m.v) % 1 + 1) % 1;
      const x = m.x + Math.sin(t * .7 + m.p) * .012;
      blob(c, x * w, y * h, m.r * w * 3, colour, alpha * (.55 + .45 * Math.sin(t * 2.2 + m.p)));
    }
  }
  function ribbons(c, w, h, t, colours) {
    c.save();
    c.globalCompositeOperation = 'lighter';
    colours.forEach((colour, k) => {
      for (let i = 0; i <= 26; i++) {
        const u = i / 26;
        const y = h * (.34 + k * .17 + Math.sin(u * 5.2 + t * .55 + k * 2) * .13 + Math.sin(u * 11 - t * .8 + k) * .04);
        blob(c, u * w, y, h * .3, colour, .085);
      }
    });
    c.restore();
  }

  function midnight(c, w, h, t) {
    sky(c, w, h, [[0, '#04061a'], [.6, '#101a4a'], [1, '#07091f']]);
    ribbons(c, w, h, t, ['40,190,200', '80,100,255', '150,80,230']);
    drift(c, w, h, t, '190,220,255', .8);
  }
  function ember(c, w, h, t) {
    sky(c, w, h, [[0, '#160b24'], [.6, '#4a1f3c'], [1, '#1c0d18']]);
    ribbons(c, w, h, t + 7, ['255,150,60', '230,80,110', '255,200,110']);
    drift(c, w, h, t, '255,214,140', .9);
  }

  function drawRain(c, w, h, t, alpha) {
    c.strokeStyle = `rgba(184,204,240,${alpha})`;
    c.lineWidth = Math.max(1, w / 900);
    c.beginPath();
    for (const d of rain) {
      const y = ((d.y + t * d.s * 1.35) % 1.15) - .08;
      const x = ((d.x - t * d.s * .22) % 1 + 1) % 1;
      c.moveTo(x * w, y * h);
      c.lineTo((x - d.l * .22) * w, (y + d.l) * h);
    }
    c.stroke();
  }
  function bolt(c, w, h, x, seed) {
    const r = makeRng('bolt' + seed);
    const path = [[x * w, 0]];
    let px = x * w;
    for (let i = 1; i <= 14; i++) { px += (r() - .5) * w * .055; path.push([px, (i / 14) * h * .7]); }
    const stroke = (lw, col) => {
      c.strokeStyle = col; c.lineWidth = lw; c.lineJoin = 'round';
      c.beginPath(); path.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.stroke();
    };
    stroke(w / 60, 'rgba(120,160,255,.18)');
    stroke(w / 180, 'rgba(170,200,255,.55)');
    stroke(w / 520, '#fff');
    c.lineWidth = w / 700;
    c.beginPath();
    let [bx, by] = path[6];
    c.moveTo(bx, by);
    for (let i = 0; i < 5; i++) { bx += (r() - .3) * w * .045; by += h * .045; c.lineTo(bx, by); }
    c.strokeStyle = 'rgba(220,230,255,.8)'; c.stroke();
  }

  function storm(c, w, h, t) {
    sky(c, w, h, [[0, '#070b18'], [.45, '#1c2a4a'], [.75, '#4a5d7e'], [1, '#202a3c']]);
    for (const p of puffs) {
      const x = ((p.x + t * p.v) % 1.3) - .15;
      blob(c, x * w, p.y * h, p.r * w, p.y < .2 ? '6,9,20' : '70,86,122', p.a);
    }
    let flash = 0;
    for (const b of BOLTS) {
      const d = t - b.t;
      if (d >= 0 && d < .7) flash = Math.max(flash, Math.exp(-d * 6) * (d < .07 || d > .13 ? 1 : .35));
    }
    if (flash > .02) { c.fillStyle = `rgba(190,208,255,${flash * .5})`; c.fillRect(0, 0, w, h); }
    for (const b of BOLTS) { const d = t - b.t; if (d >= 0 && d < .28) bolt(c, w, h, b.x, b.t); }
    ridge(c, w, h, .72, .11, 1.3, '#1a2740', t * .002);
    ridge(c, w, h, .81, .09, 4.2, '#101a2c', t * .004);
    ridge(c, w, h, .92, .07, 2.4, '#070d18', t * .008);
    drawRain(c, w, h, t, .34);
  }

  function sunset(c, w, h, t, poster) {
    const horizon = h * (poster ? .56 : .64);
    sky(c, w, horizon, [[0, '#221652'], [.38, '#7a2a7c'], [.7, '#f0566b'], [1, '#ffc56e']]);
    const sx = w * (poster ? .5 : .63), sy = horizon - h * .09 + t * h * .006, sr = Math.min(w, h * 2) * .075;
    blob(c, sx, sy, sr * 5, '255,170,100', .75);
    c.fillStyle = '#fff0c4';
    c.beginPath(); c.arc(sx, sy, sr, 0, 7); c.fill();
    for (let i = 0; i < 7; i++) {
      const y = h * (.1 + i * .055), x = ((i * .317 + t * .006 * (1 + i % 3)) % 1.4) - .2;
      c.fillStyle = `rgba(80,24,90,${.22 + (i % 3) * .08})`;
      c.beginPath(); c.ellipse(x * w, y, w * (.1 + (i % 4) * .03), h * .011, 0, 0, 7); c.fill();
    }
    c.save(); c.beginPath(); c.rect(0, 0, w, horizon); c.clip();
    ridge(c, w, h, horizon / h - .035, .06, 7.1, '#7b2f6e');
    ridge(c, w, h, horizon / h + .012, .04, 3.3, '#431d55');
    c.restore();
    // river
    const wg = c.createLinearGradient(0, horizon, 0, h);
    wg.addColorStop(0, '#e8745f'); wg.addColorStop(.25, '#8c356d'); wg.addColorStop(1, '#170c2e');
    c.fillStyle = wg; c.fillRect(0, horizon, w, h - horizon);
    for (let i = 0; i < 40; i++) {
      const u = i / 40, y = horizon + u * u * (h - horizon) + 2;
      const half = sr * (.5 + u * 2.4) * (.6 + .4 * Math.sin(t * 2.2 + i * 1.7));
      c.fillStyle = `rgba(255,214,150,${.55 * (1 - u)})`;
      c.fillRect(sx - half + Math.sin(t + i) * sr * .35, y, half * 2, Math.max(1, h * .004));
    }
    // bridge
    const deck = h * (poster ? .69 : .76), ink = '#10071f';
    c.fillStyle = ink; c.strokeStyle = ink;
    c.fillRect(0, deck, w, h * .022);
    const span = w / (poster ? 2.2 : 4.2);
    for (let x = -span * .35; x < w; x += span) {
      c.lineWidth = h * .016;
      c.beginPath(); c.ellipse(x + span / 2, deck + h * .15, span * .47, h * .12, 0, Math.PI, 0); c.stroke();
      c.fillRect(x - w * .006, deck, w * .012, h - deck);
    }
    c.lineWidth = Math.max(1, h * .005);
    for (let x = 0; x <= w; x += w / (poster ? 26 : 70)) { c.beginPath(); c.moveTo(x, deck); c.lineTo(x, deck - h * .045); c.stroke(); }
    c.fillRect(0, deck - h * .048, w, h * .007);
    // the lone figure, umbrella closed at their side
    const fx = w * (poster ? .46 : .43), u = h * (poster ? .1 : .15), sway = Math.sin(t * 1.4) * u * .03;
    c.save(); c.translate(fx, deck);
    c.beginPath(); c.arc(sway * .4, -u * .9, u * .095, 0, 7); c.fill();
    c.beginPath();
    c.moveTo(-u * .09, -u * .8); c.quadraticCurveTo(0, -u * .86, u * .09, -u * .8);
    c.lineTo(u * .15 + sway, -u * .3); c.lineTo(u * .07, -u * .32); c.lineTo(u * .08, 0);
    c.lineTo(u * .025, 0); c.lineTo(0, -u * .3); c.lineTo(-u * .03, 0); c.lineTo(-u * .085, 0);
    c.lineTo(-u * .12, -u * .34); c.closePath(); c.fill();
    c.lineWidth = u * .03;
    c.beginPath(); c.moveTo(u * .1, -u * .55); c.lineTo(u * .26, -u * .03); c.stroke();
    c.restore();
    // birds
    c.lineWidth = Math.max(1, h * .004);
    for (let i = 0; i < 6; i++) {
      const bx = w * (.12 + i * .035 + t * .012), by = h * (.26 + Math.sin(i * 2.1) * .05 - t * .003);
      const flap = Math.sin(t * 6 + i) * h * .008, s = h * .02;
      c.beginPath(); c.moveTo(bx - s, by - flap); c.quadraticCurveTo(bx - s * .3, by - s * .35, bx, by);
      c.quadraticCurveTo(bx + s * .3, by - s * .35, bx + s, by - flap); c.stroke();
    }
  }

  /* shared small shapes */
  const stars = Array.from({ length: 190 }, () => ({ x: rand(), y: rand(), r: rand(), p: rand() * 6 }));
  function starfield(c, w, h, t, drift, depth = 1) {
    for (const s of stars) {
      const x = ((s.x - t * drift * (.3 + s.r)) % 1 + 1) % 1;
      c.fillStyle = `rgba(225,238,255,${.25 + .6 * s.r * (.7 + .3 * Math.sin(t * 2 + s.p))})`;
      const d = Math.max(1, (.6 + s.r * 1.8) * w / 1100);
      c.fillRect(x * w, s.y * h * depth, d, d);
    }
  }
  const dot = (c, x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
  const oval = (c, x, y, rx, ry, col, rot = 0) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, 7); c.fill(); };
  const poly = (c, pts, col) => { c.fillStyle = col; c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.closePath(); c.fill(); };

  /* ---- Paper Satellites ---- */
  function paperCraft(c, x, y, s, t) {
    c.save(); c.translate(x, y); c.rotate(-.18 + Math.sin(t * .7) * .08);
    poly(c, [[-s, 0], [s * .9, -s * .42], [s * .12, s * .05]], '#f3f7ff');
    poly(c, [[-s, 0], [s * .12, s * .05], [s * .55, s * .5]], '#a9bbe0');
    poly(c, [[s * .12, s * .05], [s * .9, -s * .42], [s * .55, s * .5]], '#cfdbf5');
    if (Math.sin(t * 5) > .2) { blob(c, s * .9, -s * .42, s * .5, '255,90,90', .9); dot(c, s * .9, -s * .42, s * .06, '#fff'); }
    c.restore();
  }
  function deepSpace(c, w, h, t, poster) {
    sky(c, w, h, [[0, '#030312'], [.55, '#10164a'], [1, '#1d0f3c']]);
    blob(c, w * .2, h * .75, w * .45, '120,60,220', .3);
    starfield(c, w, h, t, .006);
    const R = Math.min(w, h * 2) * (poster ? .34 : .2), px = w * (poster ? .6 : .72) - t * w * .004, py = h * (poster ? .34 : .5);
    const ring = (from, to) => {
      for (let i = 0; i < 4; i++) {
        c.strokeStyle = `rgba(150,215,255,${.7 - i * .14})`; c.lineWidth = R * .045;
        c.beginPath(); c.ellipse(px, py, R * (1.45 + i * .13), R * (.34 + i * .03), -.32, from, to); c.stroke();
      }
    };
    ring(Math.PI, Math.PI * 2);
    const gr = c.createRadialGradient(px - R * .4, py - R * .45, R * .1, px, py, R);
    gr.addColorStop(0, '#d8f4ff'); gr.addColorStop(.35, '#4f9fe0'); gr.addColorStop(1, '#14174d');
    dot(c, px, py, R, gr);
    ring(0, Math.PI);
    paperCraft(c, w * (poster ? .34 : .12 + t * .035), h * (poster ? .64 : .42 + Math.sin(t * .5) * .04), Math.min(w, h * 2) * (poster ? .15 : .06), t);
  }
  function orbit(c, w, h, t) {
    sky(c, w, h, [[0, '#01020a'], [.7, '#06204a'], [1, '#0b3c6e']]);
    starfield(c, w, h, t, .002, .7);
    for (let k = 0; k < 3; k++) {
      c.strokeStyle = `rgba(${k === 1 ? '160,120,255' : '70,255,200'},.16)`; c.lineWidth = h * (.07 - k * .015);
      c.beginPath();
      for (let x = 0; x <= w; x += w / 40) c.lineTo(x, h * (.34 + k * .07) + Math.sin(x / w * 7 + t * .6 + k * 2) * h * .06);
      c.stroke();
    }
    const R = w * 1.05, cy = h * .74 + R;
    blob(c, w * .5, h * .74, w * .5, '80,210,255', .55);
    const sy = h * (.8 - clamp(t / 9, 0, 1) * .13);
    blob(c, w * .5, sy, h * .55, '255,240,210', .85); dot(c, w * .5, sy, h * .05, '#fffdf2');
    const gr = c.createLinearGradient(0, h * .74, 0, h);
    gr.addColorStop(0, '#1867a8'); gr.addColorStop(.3, '#0a2a55'); gr.addColorStop(1, '#030a1c');
    dot(c, w * .5, cy, R, gr);
    c.strokeStyle = 'rgba(160,235,255,.9)'; c.lineWidth = h * .009; c.beginPath(); c.arc(w * .5, cy, R, Math.PI * 1.3, Math.PI * 1.7); c.stroke();
    // astronaut on a tether
    const x = w * .72 + Math.sin(t * .6) * w * .015, y = h * .34 + Math.cos(t * .5) * h * .03, u = h * .07;
    c.strokeStyle = 'rgba(220,235,255,.55)'; c.lineWidth = h * .004;
    c.beginPath(); c.moveTo(x, y); c.bezierCurveTo(x + w * .1, y + h * .1, x + w * .12, y - h * .12, w, h * .2); c.stroke();
    c.save(); c.translate(x, y); c.rotate(-.35 + Math.sin(t * .4) * .2);
    oval(c, 0, 0, u * .36, u * .56, '#dce6fa'); dot(c, 0, -u * .72, u * .3, '#eef4ff'); oval(c, -u * .04, -u * .74, u * .2, u * .17, '#1b2a55');
    c.strokeStyle = '#dce6fa'; c.lineWidth = u * .2; c.lineCap = 'round';
    [[-.25, -.2, -.8, .1], [.25, -.2, .7, -.55], [-.18, .4, -.4, 1.05], [.18, .4, .5, .95]].forEach(([a, b, d, e]) => { c.beginPath(); c.moveTo(a * u, b * u); c.lineTo(d * u, e * u); c.stroke(); });
    c.restore();
  }

  /* ---- Midnight Tuk ---- */
  const blocks = Array.from({ length: 26 }, (_, i) => ({ x: i / 24, w: .035 + rand() * .045, h: .2 + rand() * .42, hue: [320, 185, 48, 270][Math.floor(rand() * 4)], p: rand() * 9 }));
  function tukSide(c, x, y, u) {
    oval(c, x, y + u * .04, u * 1.1, u * .09, 'rgba(0,0,0,.55)');
    poly(c, [[x - u, y - u * .22], [x - u * .96, y - u * .66], [x + u * .35, y - u * .66], [x + u * .62, y - u * .5], [x + u * .98, y - u * .34], [x + u * .96, y - u * .2]], '#ffc21f');
    poly(c, [[x - u * .9, y - u * .66], [x - u * .82, y - u * 1.12], [x + u * .22, y - u * 1.16], [x + u * .6, y - u * .66]], '#1a0d22');
    poly(c, [[x - u * .8, y - u * .68], [x - u * .74, y - u * 1.02], [x - u * .2, y - u * 1.04], [x - u * .2, y - u * .68]], '#57d8e8');
    poly(c, [[x - u * .06, y - u * .68], [x - u * .06, y - u * 1.05], [x + u * .2, y - u * 1.05], [x + u * .46, y - u * .68]], '#57d8e8');
    dot(c, x + u * .18, y - u * .86, u * .09, '#12081c');
    for (const wx of [-.62, .68]) { dot(c, x + wx * u, y - u * .14, u * .2, '#08040c'); dot(c, x + wx * u, y - u * .14, u * .08, '#b9b2c8'); }
    dot(c, x + u * .96, y - u * .3, u * .06, '#fffbe0');
  }
  function neonCity(c, w, h, t, poster) {
    const road = h * (poster ? .66 : .74);
    sky(c, w, road, [[0, '#0b0418'], [.6, '#2c0b45'], [1, '#7a1668']]);
    for (const b of blocks) {
      const x = ((b.x - t * .012) % 1.04 + 1.04) % 1.04 - .02, top = road - b.h * h * (poster ? .8 : 1);
      c.fillStyle = '#0d0618'; c.fillRect(x * w, top, b.w * w, road - top);
      for (let r = 0; r < 9; r++) for (let q = 0; q < 3; q++) {
        if (Math.sin(b.p * 7 + r * 3.1 + q * 5.3) < .35) continue;
        c.fillStyle = `hsla(${b.hue},90%,70%,.75)`; c.fillRect((x + b.w * (.14 + q * .28)) * w, top + h * (.025 + r * .045), b.w * w * .13, h * .014);
      }
      if (b.p > 5) {
        const col = b.hue === 185 ? '60,240,255' : '255,60,180';
        blob(c, (x + b.w / 2) * w, top, b.w * w * 1.6, col, .45);
        c.fillStyle = `rgb(${col})`; c.fillRect(x * w, top, b.w * w, h * .012);
      }
    }
    sky2(c, 0, road, w, h - road, '#1c0a2c', '#05020a');
    for (let i = 0; i < 34; i++) {
      const x = ((i * .137 - t * .012) % 1 + 1) % 1, len = (.3 + (i % 5) * .14) * (h - road);
      c.fillStyle = `hsla(${[320, 185, 48][i % 3]},95%,62%,.22)`; c.fillRect(x * w + Math.sin(t * 3 + i) * w * .003, road, w * .008, len);
    }
    const u = Math.min(w, h * 2) * (poster ? .25 : .09);
    const x = poster ? w * .46 : ((t * .13) % 1.3 - .15) * w, y = road + (h - road) * (poster ? .42 : .5) + Math.sin(t * 17) * u * .015;
    const beam = c.createLinearGradient(x + u, 0, x + u * 4.5, 0);
    beam.addColorStop(0, 'rgba(255,246,200,.5)'); beam.addColorStop(1, 'rgba(255,246,200,0)');
    poly(c, [[x + u, y - u * .3], [x + u * 4.5, y - u * .75], [x + u * 4.5, y + u * .2]], beam);
    tukSide(c, x, y, u);
  }
  function chase(c, w, h, t) {
    const hz = h * .46, vx = w * (.5 + Math.sin(t * .5) * .05);
    sky(c, w, hz, [[0, '#08031a'], [1, '#4a1260']]);
    blob(c, vx, hz, w * .3, '255,80,160', .55);
    for (const b of blocks) {
      const x = b.x * w, top = hz - b.h * h * .55 * (.3 + Math.abs(b.x - .5) * 1.5);
      c.fillStyle = '#100620'; c.fillRect(x, top, b.w * w, hz - top);
      c.fillStyle = `hsla(${b.hue},90%,66%,.8)`; c.fillRect(x + b.w * w * .2, top + h * .02, b.w * w * .6, h * .008);
    }
    sky2(c, 0, hz, w, h - hz, '#241034', '#08040f');
    c.strokeStyle = 'rgba(60,240,255,.85)'; c.lineWidth = h * .008;
    [-.2, 1.2].forEach(e => { c.beginPath(); c.moveTo(vx, hz); c.lineTo(e * w, h); c.stroke(); });
    for (let i = 0; i < 7; i++) {
      const k = ((i / 7 + t * .75) % 1) ** 2, k2 = Math.min(1, k + .045);
      const at = q => hz + (h - hz) * q;
      poly(c, [[vx - w * .004 * k, at(k)], [vx + w * .004 * k, at(k)], [vx + w * .016 * k2, at(k2)], [vx - w * .016 * k2, at(k2)]], '#ffe27a');
      for (const side of [-1, 1]) {
        const lx = vx + side * w * .75 * k, ly = at(k);
        c.fillStyle = '#1a0c28'; c.fillRect(lx, ly - h * .5 * k, w * .006 * k + 1, h * .5 * k);
        blob(c, lx, ly - h * .5 * k, h * .14 * k + 3, side < 0 ? '255,70,180' : '80,230,255', .9);
      }
    }
    const red = Math.sin(t * 7) > 0;
    blob(c, w * .08, h, w * .3, red ? '255,40,60' : '40,90,255', .38);
    blob(c, w * .92, h, w * .3, red ? '40,90,255' : '255,40,60', .38);
    // the tuk, seen from behind
    const u = h * .14, x = w * .5 + Math.sin(t * 1.7) * w * .09, y = h * .9 + Math.sin(t * 19) * h * .003;
    c.save(); c.translate(x, y); c.rotate(Math.cos(t * 1.7) * .06);
    oval(c, 0, u * .04, u * .95, u * .1, 'rgba(0,0,0,.6)');
    for (const s of [-1, 1]) oval(c, s * u * .66, -u * .14, u * .14, u * .22, '#060309');
    poly(c, [[-u * .8, -u * .2], [-u * .76, -u * .86], [u * .76, -u * .86], [u * .8, -u * .2]], '#ffc21f');
    poly(c, [[-u * .76, -u * .86], [-u * .58, -u * 1.42], [u * .58, -u * 1.42], [u * .76, -u * .86]], '#1a0d22');
    c.fillStyle = '#57d8e8'; c.fillRect(-u * .4, -u * 1.26, u * .8, u * .3);
    for (const s of [-1, 1]) { blob(c, s * u * .6, -u * .46, u * .55, '255,50,50', .8); dot(c, s * u * .6, -u * .46, u * .08, '#ffd9d9'); }
    c.restore();
  }

  /* ---- Turtle Tide ---- */
  const bubbles = Array.from({ length: 46 }, () => ({ x: rand(), y: rand(), r: rand(), v: .03 + rand() * .07 }));
  function water(c, w, h, t, top, bottom) {
    sky(c, w, h, [[0, top], [1, bottom]]);
    for (let i = 0; i < 7; i++) {
      const x = w * (.08 + i * .15) + Math.sin(t * .5 + i) * w * .025;
      const gr = c.createLinearGradient(0, 0, 0, h * .85);
      gr.addColorStop(0, 'rgba(200,255,240,.2)'); gr.addColorStop(1, 'rgba(200,255,240,0)');
      poly(c, [[x, 0], [x + w * .035, 0], [x - w * .06, h * .85], [x - w * .16, h * .85]], gr);
    }
    for (const b of bubbles) {
      const y = 1 - ((1 - b.y + t * b.v) % 1.05);
      c.strokeStyle = 'rgba(220,255,250,.45)'; c.lineWidth = Math.max(1, w / 900);
      c.beginPath(); c.arc(b.x * w + Math.sin(t * 2 + b.r * 9) * w * .004, y * h, (.3 + b.r) * Math.min(w, h) * .013, 0, 7); c.stroke();
    }
  }
  function coral(c, x, y, len, ang, depth, t) {
    if (!depth) { dot(c, x, y, len * .28, c.strokeStyle); return; }
    const x2 = x + Math.sin(ang) * len, y2 = y - Math.cos(ang) * len;
    c.lineWidth = len * .22; c.lineCap = 'round';
    c.beginPath(); c.moveTo(x, y); c.lineTo(x2, y2); c.stroke();
    const sway = Math.sin(t + x * .02) * .05;
    coral(c, x2, y2, len * .72, ang - .5 + sway, depth - 1, t);
    coral(c, x2, y2, len * .72, ang + .45 + sway, depth - 1, t);
  }
  function seabed(c, w, h, t) {
    ridge(c, w, h, .93, .05, 3.9, '#04303c');
    ['#ff6f8e', '#ffa24a', '#c07bff', '#ff5f6d', '#ffd166'].forEach((col, i) => {
      c.strokeStyle = col; c.fillStyle = col;
      coral(c, w * (.06 + i * .22 + (i % 2) * .04), h * .97, Math.min(w, h * 2) * (.028 + (i % 3) * .008), 0, 4, t);
    });
    c.strokeStyle = '#1fbf8a'; c.lineWidth = Math.max(2, w * .006); c.lineCap = 'round';
    for (let i = 0; i < 16; i++) {
      const x = w * ((i * .0631 + .02) % 1);
      c.beginPath(); c.moveTo(x, h);
      for (let k = 1; k <= 6; k++) c.lineTo(x + Math.sin(t * 1.3 + i + k * .8) * w * .004 * k, h - k * h * (.022 + (i % 3) * .006));
      c.stroke();
    }
  }
  function fish(c, x, y, s, col, t, i) {
    const wag = Math.sin(t * 8 + i) * s * .2;
    oval(c, x, y, s, s * .5, col);
    poly(c, [[x - s * .75, y], [x - s * 1.55, y - s * .48 + wag], [x - s * 1.55, y + s * .48 + wag]], col);
    dot(c, x + s * .55, y - s * .1, s * .11, '#062028');
  }
  function turtleShape(c, x, y, u, t) {
    const flap = Math.sin(t * 2.2) * .38;
    c.save(); c.translate(x, y); c.rotate(-.1 + Math.sin(t * .8) * .06);
    for (const [fx, fy, rot, len] of [[.45, .12, .95 + flap, .85], [-.6, .2, 2.3 - flap * .6, .5], [.3, -.1, -1.1 - flap, .55]]) {
      c.save(); c.translate(fx * u, fy * u); c.rotate(rot); oval(c, len * u * .6, 0, len * u * .65, u * .15, '#3fae7c'); c.restore();
    }
    oval(c, u * 1.05, -u * .08, u * .3, u * .23, '#5ccf94'); dot(c, u * 1.16, -u * .14, u * .045, '#06251c');
    c.beginPath(); c.ellipse(0, 0, u * .85, u * .55, 0, Math.PI, 0); c.quadraticCurveTo(0, u * .3, -u * .85, 0); c.fillStyle = '#c9852f'; c.fill();
    c.strokeStyle = '#7a4616'; c.lineWidth = u * .045;
    for (const k of [-.4, 0, .4]) { c.beginPath(); c.moveTo(k * u - u * .16, -u * .02); c.lineTo(k * u - u * .09, -u * .34); c.lineTo(k * u + u * .09, -u * .34); c.lineTo(k * u + u * .16, -u * .02); c.stroke(); }
    c.restore();
  }
  function reef(c, w, h, t, poster) {
    water(c, w, h, t, '#1fc7c2', '#053a56');
    seabed(c, w, h, t);
    const s = Math.min(w, h * 2) * (poster ? .045 : .02);
    for (let i = 0; i < 22; i++) {
      const x = ((i * .043 + t * .05 + (i % 4) * .011) % 1.2 - .1) * w;
      const y = h * ((poster ? .12 : .24) + (i % 5) * .055 + Math.sin(t + i) * .018);
      fish(c, x, y, s, ['#ffd84d', '#ff8a3d', '#ff5f9e'][i % 3], t, i);
    }
    if (poster) turtleShape(c, w * .46, h * .47, w * .27, 1.1);
  }
  function deepTurtle(c, w, h, t) {
    water(c, w, h, t, '#0b6f95', '#02132e');
    for (let i = 0; i < 6; i++) {
      const x = w * (.1 + i * .17), y = h * (.3 + (i % 3) * .17) + Math.sin(t * 1.2 + i * 2) * h * .05, r = h * (.035 + (i % 2) * .02);
      blob(c, x, y, r * 3, i % 2 ? '255,120,220' : '140,200,255', .45);
      c.fillStyle = i % 2 ? '#ffa8e6' : '#b8e2ff'; c.beginPath(); c.arc(x, y, r, Math.PI, 0); c.fill();
      c.strokeStyle = c.fillStyle; c.lineWidth = h * .004;
      for (let k = -2; k <= 2; k++) { c.beginPath(); c.moveTo(x + k * r * .4, y); c.quadraticCurveTo(x + k * r * .4 + Math.sin(t * 3 + k) * r * .5, y + r, x + k * r * .4, y + r * 2.1); c.stroke(); }
    }
    turtleShape(c, w * (.14 + t * .065), h * (.56 - Math.sin(t * .45) * .1), h * .24, t);
    seabed(c, w, h, t);
  }

  /* ---- Mist Estate ---- */
  function fog(c, w, h, t, y, a, speed) {
    for (let i = 0; i < 7; i++) {
      const x = ((i * .21 + t * speed) % 1.4 - .2) * w;
      c.save(); c.translate(x, h * y + Math.sin(i * 3) * h * .03); c.scale(1, .22);
      blob(c, 0, 0, w * .2, '176,214,196', a); c.restore();
    }
  }
  function teaHills(c, w, h, t, poster) {
    sky(c, w, h, [[0, '#03100c'], [.55, '#17382e'], [1, '#2b5443']]);
    starfield(c, w, h, t, .001, .35);
    const mx = w * (poster ? .7 : .76), my = h * .22, mr = Math.min(w, h * 2) * (poster ? .09 : .042);
    blob(c, mx, my, mr * 5, '220,255,225', .4); dot(c, mx, my, mr, '#eefbe6');
    ridge(c, w, h, .6, .14, 2.2, '#173428'); fog(c, w, h, t, .6, .3, .012);
    ridge(c, w, h, .7, .09, 5.7, '#102a1f');
    const bx = w * (poster ? .42 : .34), by = h * .62, u = Math.min(w, h * 2) * (poster ? .2 : .08);
    poly(c, [[bx - u, by], [bx - u, by - u * .5], [bx + u, by - u * .5], [bx + u, by]], '#050d0a');
    poly(c, [[bx - u * 1.25, by - u * .46], [bx - u * .6, by - u * .95], [bx + u * .6, by - u * .95], [bx + u * 1.25, by - u * .46]], '#07130e');
    const flicker = .85 + .15 * Math.sin(t * 9) * Math.sin(t * 3.3);
    blob(c, bx + u * .45, by - u * .26, u * 1.1, '255,190,90', .55 * flicker);
    c.fillStyle = `rgba(255,214,130,${flicker})`; c.fillRect(bx + u * .33, by - u * .38, u * .24, u * .24);
    c.fillStyle = '#132a20'; c.fillRect(bx - u * .55, by - u * .36, u * .2, u * .22); c.fillRect(bx - u * .1, by - u * .36, u * .18, u * .36);
    ridge(c, w, h, .8, .08, 1.1, '#0b2117');
    c.strokeStyle = 'rgba(110,190,130,.3)'; c.lineWidth = Math.max(1, h * .006);
    for (let k = 0; k < 9; k++) {
      c.beginPath();
      for (let x = 0; x <= w; x += w / 60) c.lineTo(x, h * (.8 + k * .028) - Math.sin(x / w * 6 + 1 + k * .12) * h * (.05 - k * .003));
      c.stroke();
    }
    fog(c, w, h, t, .82, .26, .022);
  }
  const trunks = Array.from({ length: 24 }, () => ({ x: rand(), w: .008 + rand() * .022, d: rand() }));
  function lanternWalk(c, w, h, t) {
    sky(c, w, h, [[0, '#04100d'], [.7, '#1d3f33'], [1, '#0b1913']]);
    blob(c, w * .66, h * .3, w * .4, '150,220,180', .25);
    const layer = (far) => trunks.filter(k => (k.d < .5) === far).forEach(k => {
      const x = ((k.x - t * (far ? .006 : .016)) % 1 + 1) % 1 * w;
      poly(c, [[x, 0], [x + k.w * w * .7, 0], [x + k.w * w, h], [x - k.w * w * .25, h]], far ? '#122a22' : '#050d0a');
    });
    layer(true);
    fog(c, w, h, t, .66, .34, .018);
    const fx = w * (.3 + t * .028), fy = h * .9, u = h * .28;
    const lx = fx + u * .34 + Math.sin(t * 2.6) * u * .05, ly = fy - u * .4;
    blob(c, lx, ly, u * 1.7, '255,190,90', .55 + .08 * Math.sin(t * 8));
    dot(c, fx, fy - u * .9, u * .11, '#04090a');
    poly(c, [[fx - u * .11, fy - u * .8], [fx + u * .11, fy - u * .8], [fx + u * .2, fy - u * .24], [fx - u * .2, fy - u * .24]], '#04090a');
    c.strokeStyle = '#04090a'; c.lineWidth = u * .07; c.lineCap = 'round';
    const step = Math.sin(t * 2.6) * u * .12;
    [[-u * .07, step], [u * .07, -step]].forEach(([a, b]) => { c.beginPath(); c.moveTo(fx + a, fy - u * .26); c.lineTo(fx + a + b, fy); c.stroke(); });
    c.lineWidth = u * .045; c.beginPath(); c.moveTo(fx + u * .08, fy - u * .72); c.lineTo(lx, ly - u * .12); c.stroke();
    oval(c, lx, ly, u * .07, u * .1, '#ffe2a0');
    layer(false);
    for (let i = 0; i < 26; i++) {
      const x = ((i * .0397 + Math.sin(t * .4 + i) * .03) % 1) * w, y = h * (.35 + (i % 7) * .085 + Math.sin(t * .9 + i * 2) * .03);
      blob(c, x, y, h * .02, '210,255,140', .4 + .4 * Math.sin(t * 2.5 + i * 1.3));
    }
  }

  const SCENES = {
    potter: [midnight, ember], monsoon: [storm, sunset], satellites: [deepSpace, orbit],
    tuk: [neonCity, chase], turtle: [reef, deepTurtle], mist: [teaHills, lanternWalk],
  };

  function spaced(c, text, x, y, gap) {
    const widths = [...text].map(ch => c.measureText(ch).width);
    const total = widths.reduce((a, b) => a + b, 0) + gap * (text.length - 1);
    let px = x - total / 2;
    [...text].forEach((ch, i) => { c.fillText(ch, px, y); px += widths[i] + gap; });
  }
  function fitted(c, text, x, y, size, maxW, weight, gapEm) {
    const set = s => { c.font = `${weight} ${s}px Unbounded, Figtree, sans-serif`; };
    set(size);
    const wide = c.measureText(text).width + gapEm * size * (text.length - 1);
    if (wide > maxW) size *= maxW / wide;
    set(size);
    spaced(c, text, x, y, gapEm * size);
  }

  function potterTitle(c, w, h, t) {
    sky(c, w, h, [[0, '#04050c'], [.6, '#0d1030'], [1, '#160f2c']]);
    blob(c, w / 2, h * .5, w * .4, '110,120,255', .2);
    drift(c, w, h, t, '255,226,170', .45);
    const a = clamp((t - .35) / 1.4, 0, 1);
    c.save();
    c.textBaseline = 'middle'; c.textAlign = 'left';
    c.globalAlpha = a;
    c.fillStyle = '#fff4dc';
    c.shadowColor = 'rgba(255,190,110,.55)'; c.shadowBlur = w * .016;
    fitted(c, 'HARRY POTTER', w / 2, h * .42, h * .16, w * .8, 600, .1 + (1 - a) * .1);
    c.shadowBlur = 0;
    c.fillStyle = '#e9d9b8';
    fitted(c, "AND THE PHILOSOPHER'S STONE", w / 2, h * .59, h * .062, w * .7, 500, .16);
    c.globalAlpha = clamp((t - 1.6) / 1, 0, 1) * .85;
    c.fillStyle = '#b9c3ef';
    fitted(c, 'NOW SHOWING AT REELHAUS', w / 2, h * .78, h * .042, w * .55, 400, .45);
    c.restore();
  }

  function title(c, w, h, t, film) {
    if (film.id === 'potter') return potterTitle(c, w, h, t);
    sky(c, w, h, [[0, film.sky[0]], [.62, film.sky[1]], [1, film.sky[2]]]);
    blob(c, w / 2, h * .98, w * .42, film.glow, .34);
    if (film.id === 'monsoon') { ridge(c, w, h, .9, .05, 5.5, '#04040a'); drawRain(c, w, h, t, .13); }
    else if (film.id === 'turtle') water(c, w, h, t, 'rgba(10,111,116,.35)', 'rgba(2,36,51,.2)');
    else if (film.id === 'mist') fog(c, w, h, t, .85, .2, .016);
    else starfield(c, w, h, t, .006);
    const a = clamp((t - .35) / 1.4, 0, 1);
    c.save();
    c.textBaseline = 'middle'; c.textAlign = 'left';
    c.globalAlpha = a;
    const gr = c.createLinearGradient(0, h * .36, 0, h * .56);
    gr.addColorStop(0, film.ink[0]); gr.addColorStop(1, film.ink[1]);
    c.fillStyle = gr;
    c.shadowColor = `rgba(${film.glow},.6)`; c.shadowBlur = w * .018;
    fitted(c, film.title.toUpperCase(), w / 2, h * .46, h * .15, w * .86, 600, .12 + (1 - a) * .12);
    c.shadowBlur = 0;
    c.globalAlpha = clamp((t - 1.6) / 1, 0, 1) * .85;
    c.fillStyle = '#d5dbf5';
    fitted(c, film.tag, w / 2, h * .65, h * .048, w * .66, 400, .35);
    c.restore();
  }

  let film = FILMS[0], started = performance.now();
  function play(next, offset = 0) {
    film = next;
    started = performance.now() - offset * 1000;
    frame(performance.now());
  }
  function frame(now) {
    const t = Math.max(0, now - started) / 1000 % LOOP;
    const [first, second] = SCENES[film.id];
    const scenes = [[0, 9.5, first], [9.5, 19.5, second], [19.5, LOOP, title]];
    const [start, end, fn] = scenes.find(s => t < s[1]);
    const local = t - start;
    g.save();
    if (fn !== title) {
      const z = 1 + local * .006;
      g.translate(W / 2, H * .62); g.scale(z, z); g.translate(-W / 2, -H * .62);
      fn(g, W, H, local);
    } else title(g, W, H, local, film);
    g.restore();
    const fade = clamp(1 - Math.min(local, end - start - local) / .6, 0, 1);
    if (fade > 0) { g.fillStyle = `rgba(2,3,8,${fade})`; g.fillRect(0, 0, W, H); }
  }

  /* Average colour of the left and right thirds, used by the wall light bars. */
  function sample() {
    pg.drawImage(canvas, 0, 0, 8, 4);
    const d = pg.getImageData(0, 0, 8, 4).data;
    const avg = cols => {
      let r = 0, gg = 0, b = 0, n = 0;
      for (let y = 0; y < 4; y++) for (const x of cols) {
        const i = (y * 8 + x) * 4; r += d[i]; gg += d[i + 1]; b += d[i + 2]; n++;
      }
      return [r / n / 255, gg / n / 255, b / n / 255];
    };
    return [avg([0, 1, 2]), avg([3, 4]), avg([5, 6, 7])];
  }

  function potterPoster(c, w, h) {
    sky(c, w, h, [[0, '#04061a'], [.55, '#1a1d5c'], [1, '#0a0820']]);
    ribbons(c, w, h * .72, 2.4, ['40,190,200', '110,100,255', '255,170,90']);
    drift(c, w, h, 3, '255,230,180', .9);
    c.textBaseline = 'alphabetic'; c.textAlign = 'left';
    c.fillStyle = '#fff3dd';
    fitted(c, 'HARRY', w / 2, h * .72, h * .09, w * .84, 600, .08);
    fitted(c, 'POTTER', w / 2, h * .825, h * .09, w * .84, 600, .06);
    c.fillStyle = '#d9caa9';
    fitted(c, "AND THE PHILOSOPHER'S", w / 2, h * .9, h * .036, w * .86, 500, .06);
    fitted(c, 'STONE', w / 2, h * .95, h * .036, w * .86, 500, .12);
  }
  function poster(el, f) {
    const c = el.getContext('2d'), w = el.width, h = el.height;
    c.clearRect(0, 0, w, h);
    c.textBaseline = 'alphabetic'; c.textAlign = 'left';
    if (f.id === 'potter') return potterPoster(c, w, h);
    const [scene, at] = f.id === 'monsoon' ? [1, 1.2] : [0, 2.4];
    c.save();
    SCENES[f.id][scene](c, w, h, at, true);
    c.restore();
    const shade = c.createLinearGradient(0, h * .68, 0, h);
    shade.addColorStop(0, 'rgba(4,4,12,0)'); shade.addColorStop(1, 'rgba(4,4,12,.82)');
    c.fillStyle = shade; c.fillRect(0, h * .68, w, h * .32);
    c.textBaseline = 'alphabetic'; c.textAlign = 'left';
    c.fillStyle = f.ink[0];
    fitted(c, f.lines[0], w / 2, h * .855, h * .075, w * .84, 500, .12);
    fitted(c, f.lines[1], w / 2, h * .945, h * .09, w * .86, 600, .06);
  }

  return { canvas, play, frame, sample, poster };
})();
