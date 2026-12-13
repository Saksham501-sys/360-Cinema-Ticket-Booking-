/* ---------- render pipeline and frame loop ---------- */
(() => {
  const { renderer, scene } = Hall;
  const phone = matchMedia('(max-width: 820px), (pointer: coarse)').matches;
  let ratio = Math.min(devicePixelRatio || 1, phone ? 1.5 : 1.75);

  function composerFor(camera, w, h, pr) {
    const target = new THREE.WebGLRenderTarget(w * pr, h * pr, { type: THREE.HalfFloatType, samples: phone ? 2 : 4, stencilBuffer: true });
    const composer = new THREE.EffectComposer(renderer, target);
    composer.setPixelRatio(pr);
    composer.setSize(w, h);
    composer.addPass(new THREE.RenderPass(scene, camera));
    const bloom = new THREE.UnrealBloomPass(new THREE.Vector2(w, h), .8, .55, .46);
    composer.addPass(bloom);
    return { composer, bloom };
  }

  const liveCamera = new THREE.PerspectiveCamera(56, 16 / 9, .12, 140);
  const liveCanvas = $('#liveCanvas');
  const live2d = liveCanvas.getContext('2d');
  const main = composerFor(Rig.camera, innerWidth, innerHeight, ratio);
  const LIVE = { w: 320, h: 180 };
  const liveFx = composerFor(liveCamera, LIVE.w, LIVE.h, 1);
  const livePose = { pos: V3(), look: V3() };

  /* measure the panels and hand the camera whatever space is left */
  function layout() {
    const w = innerWidth, h = innerHeight;
    renderer.setPixelRatio(ratio);
    renderer.setSize(w, h, false);
    main.composer.setPixelRatio(ratio);
    main.composer.setSize(w, h);
    const rect = id => $(id).getBoundingClientRect();
    const film = rect('#film'), when = rect('#when'), panel = rect('#panel'), live = rect('#live');
    let free;
    const root = document.documentElement.style;
    if (w <= 820 && !(h <= 520 && w >= 600)) {
      free = { l: 4, r: w - 4, t: when.bottom + 8, b: panel.top - 10 };
      root.setProperty('--sheet', Math.round(panel.height) + 'px');
    } else if (h <= 520) {
      free = { l: Math.max(live.right, 160) - 20, r: panel.left - 6, t: when.bottom + 4, b: h - 6 };
    } else {
      const edge = Math.max(film.right, live.right);
      free = { l: w > 1100 ? edge - 24 : 40, r: panel.left - 16, t: when.bottom + 14, b: h - 26 };
    }
    root.setProperty('--mid', Math.round((free.l + free.r) / 2) + 'px');
    root.setProperty('--toast', Math.round(free.t + 4) + 'px');
    Rig.resize(w, h, free);
  }
  UI.onLayout = () => requestAnimationFrame(layout);

  let last = performance.now(), frame = 0, slow = 0, frames = 0, live = null;

  function renderLive(seat) {
    Rig.seatAim(seat, livePose, 0, 0);
    liveCamera.position.copy(livePose.pos);
    liveCamera.lookAt(livePose.look);
    Seats.fadeBeams(liveCamera);
    renderer.setViewport(0, 0, LIVE.w, LIVE.h);
    if (Hall.day) renderer.render(scene, liveCamera); else liveFx.composer.render();
    // copy the corner we just drew, before the main pass paints over it
    const pw = Math.floor(LIVE.w * ratio), ph = Math.floor(LIVE.h * ratio);
    live2d.drawImage(renderer.domElement, 0, renderer.domElement.height - ph, pw, ph, 0, 0, liveCanvas.width, liveCanvas.height);
    renderer.setViewport(0, 0, Rig.view.w, Rig.view.h);
  }

  function tick(now) {
    const dt = Math.min(.05, (now - last) / 1000);
    slow += now - last; last = now; frame++; frames++;
    const time = now / 1000;

    if (frame % 2 === 0) {
      Trailer.frame(now);
      Hall.texture.needsUpdate = true;
      if (frame % 4 === 0) Hall.setPalette(Trailer.sample());
    }
    const hover = Input.update();
    Seats.update(dt, time);
    Hall.update(dt, time);
    Rig.update(dt, hover.hovering || Input.busy);

    const seat = hover.seat || Seats.byId.get('H8');
    const small = innerWidth <= 820;
    const showLive = !(small && (Rig.state.mode === 'seat' || !hover.seat));
    if ($('#live').hidden === showLive) { $('#live').hidden = !showLive; layout(); }
    if (showLive && (frame % 2 === 1 || seat !== live)) {
      if (seat !== live) {
        live = seat;
        $('#liveSeat').textContent = `Live view · ${seat.id}`;
        $('#liveHint').textContent = `${seat.score}/100`;
      }
      renderLive(seat);
    }
    $('#reset').hidden = !(Rig.state.mode === 'hall' && Rig.moved());

    Seats.fadeBeams(Rig.camera);
    renderer.setViewport(0, 0, Rig.view.w, Rig.view.h);
    if (Hall.day) renderer.render(scene, Rig.camera); else main.composer.render();

    // drop the resolution a notch on slow machines
    if (frames === 90) {
      if (slow / frames > 34 && ratio > 1) { ratio = Math.max(1, ratio - .35); layout(); }
      frames = 0; slow = 0;
    }
    requestAnimationFrame(tick);
  }

  function start() {
    UI.init();
    layout();
    addEventListener('resize', layout);
    new ResizeObserver(() => layout()).observe($('#panel'));
    requestAnimationFrame(t => { last = t; tick(t); });
    if (document.fonts) document.fonts.load('600 40px Unbounded').then(() => { UI.drawPosters(); layout(); }).catch(() => {});
  }
  start();
})();
