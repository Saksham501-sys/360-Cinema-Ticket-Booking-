/* ---------- camera: drifting overview, seat views, flights between them ---------- */
const Rig = (() => {
  const camera = new THREE.PerspectiveCamera(40, 1, .12, 220);
  const HOME = V3(0, 2.6, 13);
  const SCREEN_AIM = V3(0, 4.5, .6);
  const state = {
    mode: 'hall', seat: null,
    az: 0, el: 0, zoom: 1, pan: V3(),
    yaw: 0, pitch: 0, quiet: 0, drift: 1, clock: 0,
  };
  const view = { w: 1, h: 1, free: { l: 0, t: 0, r: 1, b: 1 } };
  const fit = { el: .45, dist: 30, px: 0, py: 0, f: 1 };
  const makePose = () => ({ pos: V3(), look: V3(), fov: 40, px: 0, py: 0 });
  const goal = makePose(), now = makePose(), from = makePose();
  let flight = null;

  const corners = [];
  const edge = HALL.centre / 2 + HALL.aisle + HALL.side + .15;
  const sx = SCREEN.R * Math.sin(SCREEN.arc / 2 / SCREEN.R), sz = SCREEN.R * (1 - Math.cos(SCREEN.arc / 2 / SCREEN.R));
  [-1, 1].forEach(s => {
    corners.push(V3(s * sx, SCREEN.y - .2, sz), V3(s * sx, SCREEN.y + SCREEN.h + .3, sz));
    corners.push(V3(s * edge, 0, rowFront(0) - .2), V3(s * edge, rowY(0) + 1.2, rowZ(0)));
    corners.push(V3(s * 3.5, SCREEN.y + SCREEN.h + .3, sz * .2));
    corners.push(V3(s * edge, rowY(11), rowZ(11) + .7), V3(s * edge, rowY(11) + 1.3, rowZ(11) + .4));
  });

  const probe = new THREE.PerspectiveCamera();
  const tmp = V3();
  function bounds(dist, el, f) {
    probe.position.set(0, Math.sin(el), Math.cos(el)).multiplyScalar(dist).add(HOME);
    probe.lookAt(HOME);
    probe.updateMatrixWorld();
    const b = { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity };
    for (const p of corners) {
      tmp.copy(p).applyMatrix4(probe.matrixWorldInverse);
      const z = Math.max(.5, -tmp.z), x = tmp.x * f / z, y = -tmp.y * f / z;
      b.x0 = Math.min(b.x0, x); b.x1 = Math.max(b.x1, x); b.y0 = Math.min(b.y0, y); b.y1 = Math.max(b.y1, y);
    }
    return b;
  }

  /* Fit the whole hall into the part of the window the panels leave free. */
  function resize(w, h, free) {
    view.w = w; view.h = h; view.free = free;
    const fw = Math.max(120, free.r - free.l), fh = Math.max(120, free.b - free.t);
    fit.el = clamp(.64 + (fh / fw - .8) * .34, .6, .94);
    fit.f = (h / 2) / Math.tan(THREE.MathUtils.degToRad(20));
    let lo = 8, hi = 140;
    for (let i = 0; i < 24; i++) {
      const mid = (lo + hi) / 2, b = bounds(mid, fit.el, fit.f);
      if (b.x1 - b.x0 > fw || b.y1 - b.y0 > fh) lo = mid; else hi = mid;
    }
    fit.dist = hi;
    const b = bounds(hi, fit.el, fit.f);
    fit.px = (free.l + free.r) / 2 - (b.x0 + b.x1) / 2;
    fit.py = (free.t + free.b) / 2 - (b.y0 + b.y1) / 2;
    camera.aspect = w / h;
  }

  function seatFov(w, h, freeW) {
    const f = (Math.max(freeW, w * .7) / 2) / Math.tan(THREE.MathUtils.degToRad(38));
    return clamp(THREE.MathUtils.radToDeg(2 * Math.atan(h / 2 / f)), 40, h > w ? 100 : 82);
  }
  const dir = V3();
  function seatAim(seat, pose, yaw, pitch) {
    pose.pos.copy(seat.eye);
    pose.pos.y += seat.lift * .5;
    dir.copy(SCREEN_AIM).sub(seat.eye).normalize();
    const az = Math.atan2(dir.x, -dir.z) + yaw, el = clamp(Math.asin(dir.y) + pitch, -1.1, 1.1);
    pose.look.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).multiplyScalar(9).add(pose.pos);
  }

  function compute(pose) {
    const { w, h, free } = view;
    if (state.mode === 'seat') {
      seatAim(state.seat, pose, state.yaw, state.pitch);
      pose.fov = seatFov(w, h, free.r - free.l);
      pose.px = (free.l + free.r) / 2;
      pose.py = h > w ? lerp(free.t, free.b, .4) : (free.t + free.b) / 2;
    } else {
      const d = REDUCED ? 0 : state.drift;
      const az = state.az + Math.sin(state.clock * .11) * .085 * d;
      const el = clamp(fit.el + state.el + Math.sin(state.clock * .083) * .022 * d, .12, 1.3);
      const dist = fit.dist * state.zoom * (1 + Math.sin(state.clock * .07) * .012 * d);
      pose.look.copy(HOME).add(state.pan);
      pose.pos.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(dist).add(pose.look);
      pose.fov = 40;
      pose.px = fit.px; pose.py = fit.py;
    }
  }

  function apply(cam, pose, w, h) {
    cam.position.copy(pose.pos);
    cam.fov = pose.fov;
    cam.setViewOffset(w, h, w / 2 - pose.px, h / 2 - pose.py, w, h);
    cam.lookAt(pose.look);
    cam.updateMatrixWorld();
  }

  function fly() {
    from.pos.copy(now.pos); from.look.copy(now.look);
    from.fov = now.fov; from.px = now.px; from.py = now.py;
    flight = { t: 0, dur: REDUCED ? .35 : 2 };
    const d = from.pos.distanceTo(state.mode === 'seat' ? state.seat.eye : HOME);
    flight.arc = REDUCED ? 0 : clamp(d * .14, .5, 2.6);
  }
  function toSeat(seat) {
    state.mode = 'seat'; state.seat = seat; state.yaw = state.pitch = 0;
    fly();
  }
  function toHall() {
    state.mode = 'hall'; state.seat = null;
    state.az = state.el = 0; state.zoom = 1; state.pan.set(0, 0, 0);
    fly();
  }

  let first = true;
  function update(dt, interacting) {
    state.quiet = interacting ? 2.5 : Math.max(0, state.quiet - dt);
    state.drift += ((state.quiet > 0 ? 0 : 1) - state.drift) * (1 - Math.exp(-dt * .8));
    if (state.quiet <= 0) state.clock += dt;
    compute(goal);
    if (first) { now.pos.copy(goal.pos); now.look.copy(goal.look); now.fov = goal.fov; now.px = goal.px; now.py = goal.py; first = false; }
    if (flight) {
      flight.t += dt;
      const raw = clamp(flight.t / flight.dur, 0, 1), k = ease(raw);
      now.pos.lerpVectors(from.pos, goal.pos, k);
      now.pos.y += Math.sin(Math.PI * k) * flight.arc;
      now.look.lerpVectors(from.look, goal.look, ease(clamp(raw * 1.15, 0, 1)));
      now.fov = lerp(from.fov, goal.fov, k);
      now.px = lerp(from.px, goal.px, k); now.py = lerp(from.py, goal.py, k);
      if (raw >= 1) flight = null;
    } else {
      const k = 1 - Math.exp(-dt * 12);
      now.pos.lerp(goal.pos, k); now.look.lerp(goal.look, k);
      now.fov = lerp(now.fov, goal.fov, k);
      now.px = lerp(now.px, goal.px, k); now.py = lerp(now.py, goal.py, k);
    }
    apply(camera, now, view.w, view.h);
  }

  const moved = () => Math.abs(state.az) > .02 || Math.abs(state.el) > .02 || Math.abs(state.zoom - 1) > .02 || state.pan.lengthSq() > .05;
  return { camera, state, view, update, resize, toSeat, toHall, seatAim, moved, get flying() { return !!flight; } };
})();
