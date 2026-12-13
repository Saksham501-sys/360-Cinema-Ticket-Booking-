/* ---------- renderer, lights and the room itself ---------- */
const Hall = (() => {
  const canvas = $('#gl');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#05060b');

  const themed = [];                       // [apply(mode)] callbacks
  const onTheme = fn => themed.push(fn);
  function std(night, day) {
    const m = new THREE.MeshStandardMaterial();
    onTheme(mode => {
      const p = mode === 'light' ? day : night;
      m.color.set(p.c); m.roughness = p.r; m.metalness = p.m;
    });
    return m;
  }
  function basic(night, day, boost = 1) {
    const m = new THREE.MeshBasicMaterial();
    onTheme(mode => m.color.set(mode === 'light' ? day : night).multiplyScalar(mode === 'light' ? 1 : boost));
    return m;
  }
  function add(mesh, { cast = false, receive = false } = {}) {
    mesh.castShadow = cast; mesh.receiveShadow = receive;
    scene.add(mesh); return mesh;
  }
  const box = (w, h, d, mat, x, y, z, opts) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    return add(m, opts);
  };

  /* lights */
  const hemi = new THREE.HemisphereLight(0xffffff, 0x000000, 1);
  const sun = new THREE.DirectionalLight(0xffffff, 1);
  sun.target.position.set(0, 0, 15);
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -19, right: 19, top: 19, bottom: -19, near: 2, far: 56 });
  sun.shadow.bias = -.0004; sun.shadow.normalBias = .03;
  scene.add(hemi, sun, sun.target);
  const glowL = new THREE.PointLight(0x6080ff, 1, 20, 1.6);
  const glowR = new THREE.PointLight(0x6080ff, 1, 20, 1.6);
  glowL.position.set(-5.5, 4.4, 1.6); glowR.position.set(5.5, 4.4, 1.6);
  scene.add(glowL, glowR);
  onTheme(mode => {
    const day = mode === 'light';
    scene.background.set(day ? '#e7eaf1' : '#05060b');
    hemi.color.set(day ? '#ffffff' : '#8b98c8');
    hemi.groundColor.set(day ? '#a9adba' : '#0c0b12');
    hemi.intensity = day ? .62 : .85;
    sun.position.set(day ? 13 : 5, 22, day ? 24 : 34);
    sun.color.set(day ? '#fff2e0' : '#aab6ff');
    sun.intensity = day ? .52 : .46;
    sun.castShadow = day;
  });

  /* LED screen */
  const half = SCREEN.arc / 2 / SCREEN.R;
  const screenPoint = (u, y, inset = 0) => {
    const a = (u - .5) * 2 * half;
    return V3((SCREEN.R - inset) * Math.sin(a), y, SCREEN.R - (SCREEN.R - inset) * Math.cos(a));
  };
  function curved(y0, y1, inset, pad = 0) {
    const n = 72, pos = [], uv = [], idx = [];
    for (let i = 0; i <= n; i++) {
      const u = -pad + (i / n) * (1 + pad * 2);
      const a = screenPoint(u, y0, inset), b = screenPoint(u, y1, inset);
      pos.push(a.x, a.y, a.z, b.x, b.y, b.z);
      uv.push(u, 0, u, 1);
      if (i < n) { const k = i * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return geo;
  }
  const texture = new THREE.CanvasTexture(Trailer.canvas);
  texture.minFilter = THREE.LinearFilter; texture.generateMipmaps = false;
  texture.anisotropy = 4;
  const screenMat = new THREE.MeshBasicMaterial({ map: texture });
  onTheme(mode => screenMat.color.setScalar(mode === 'light' ? 1 : .86));
  const screenGeo = curved(SCREEN.y, SCREEN.y + SCREEN.h, 0);
  add(new THREE.Mesh(screenGeo, screenMat));
  add(new THREE.Mesh(curved(SCREEN.y - .14, SCREEN.y + SCREEN.h + .14, -.05, .008),
    new THREE.MeshBasicMaterial({ color: '#080a10' })));
  const edgeMat = basic('#cfe2ff', '#4677ff', 1.5);
  const edges = [SCREEN.y - .22, SCREEN.y + SCREEN.h + .22].map(y => {
    const curve = new THREE.CatmullRomCurve3(Array.from({ length: 25 }, (_, i) => screenPoint(i / 24, y, .02)));
    return add(new THREE.Mesh(new THREE.TubeGeometry(curve, 96, .026, 8), edgeMat));
  });

  /* walls and ceiling: single-sided, so the overview camera can sit outside them */
  const wallMat = std({ c: '#141725', r: .82, m: .15 }, { c: '#f7f8fa', r: .95, m: 0 });
  onTheme(mode => wallMat.emissive.set(mode === 'light' ? '#3b3c40' : '#000000'));
  function plane(w, h, mat, x, y, z, rx, ry, receive = true) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    m.position.set(x, y, z); m.rotation.set(rx, ry, 0);
    return add(m, { receive });
  }
  const depth = HALL.backZ + 1;
  plane(depth, HALL.ceil, wallMat, -HALL.wallX, HALL.ceil / 2, depth / 2 - 1, 0, Math.PI / 2);
  plane(depth, HALL.ceil, wallMat, HALL.wallX, HALL.ceil / 2, depth / 2 - 1, 0, -Math.PI / 2);
  plane(HALL.wallX * 2, HALL.ceil, wallMat, 0, HALL.ceil / 2, -1, 0, 0);
  plane(HALL.wallX * 2, HALL.ceil, wallMat, 0, HALL.ceil / 2, HALL.backZ, 0, Math.PI);
  plane(HALL.wallX * 2, depth, wallMat, 0, HALL.ceil, depth / 2 - 1, Math.PI / 2, 0, false);
  const ceilLine = basic('#2b3360', '#ffffff', 1);
  [-5.2, 5.2].forEach(x => plane(.07, 20, ceilLine, x, HALL.ceil - .02, 13, Math.PI / 2, 0, false));

  /* glossy floor: mirrored copies sit underneath a slightly see-through floor */
  const floorMat = std({ c: '#0b0d15', r: .34, m: .5 }, { c: '#d8dae2', r: .35, m: .05 });
  floorMat.transparent = true;
  onTheme(mode => { floorMat.opacity = mode === 'light' ? .9 : .8; });
  const floor = plane(HALL.wallX * 2, depth, floorMat, 0, 0, depth / 2 - 1, -Math.PI / 2, 0);
  floor.renderOrder = 1;
  const mirror = mesh => {
    const m = mesh.clone();
    m.scale.y = -1; m.position.y = -mesh.position.y; m.castShadow = m.receiveShadow = false;
    scene.add(m); return m;
  };
  add(new THREE.Mesh(screenGeo, screenMat)).scale.y = -1;
  edges.forEach(mirror);

  /* stepped risers */
  const riserMat = std({ c: '#12141e', r: .44, m: .5 }, { c: '#cbced8', r: .7, m: .02 });
  onTheme(mode => riserMat.emissive.set(mode === 'light' ? '#1b1c21' : '#000000'));
  const inner = HALL.centre / 2, outer = inner + HALL.aisle;
  const ledGeo = w => new THREE.BoxGeometry(w, .04, .055);
  const dotPositions = [];
  const aisleX = [inner + .09, outer - .09, outer + HALL.side + .13];
  ROWS.forEach((_, i) => {
    const front = rowFront(i), back = i === ROWS.length - 1 ? HALL.backZ : rowFront(i + 1), y = rowY(i);
    box(HALL.wallX * 2, y, back - front, riserMat, 0, y / 2, (front + back) / 2, { cast: true, receive: true });
    const cls = i < 3 ? CLASSES.classic : i < 9 ? CLASSES.prime : CLASSES.recliner;
    const led = basic(cls.night, cls.day, 1.05);
    [[-outer - HALL.side / 2, HALL.side], [0, HALL.centre], [outer + HALL.side / 2, HALL.side]].forEach(([x, w]) => {
      const m = new THREE.Mesh(ledGeo(w - .06), led);
      m.position.set(x, y + .016, front + .03);
      add(m);
    });
    // half step in each aisle
    const below = i ? rowY(i - 1) : 0, mid = (y + below) / 2;
    [-1, 1].forEach(s => box(HALL.aisle, mid, .34, riserMat, s * (inner + HALL.aisle / 2), mid / 2, front - .17, { receive: true }));
    aisleX.forEach(ax => [-1, 1].forEach(s => {
      dotPositions.push([s * ax, y + .012, front + .05]);
      dotPositions.push([s * ax, y + .012, (front + back) / 2 + .05]);
    }));
  });
  const dotMat = basic('#ffffff', '#6d7489', 1.5);
  const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(.036, 10, 8), dotMat, dotPositions.length);
  const tmp = new THREE.Object3D();
  dotPositions.forEach((p, i) => { tmp.position.set(...p); tmp.updateMatrix(); dots.setMatrixAt(i, tmp.matrix); });
  add(dots);

  /* thin vertical light bars: sides and either side of the screen */
  const floorHeight = z => { let y = 0; ROWS.forEach((_, i) => { if (z >= rowFront(i)) y = rowY(i); }); return y; };
  const bars = [];
  const barMat = () => new THREE.MeshBasicMaterial({ color: '#334' });
  function bar(x, y0, h, z, side, phase) {
    const m = box(.055, h, .055, barMat(), x, y0 + h / 2, z);
    bars.push({ mesh: m, side, phase });
    if (y0 < .7) { const r = mirror(m); bars.push({ mesh: r, side, phase }); }
    return m;
  }
  [-1, 1].forEach(s => {
    for (let z = 2.2, k = 0; z < HALL.backZ - .6; z += 2.05, k++) {
      const y0 = floorHeight(z) + .55;
      bar(s * (HALL.wallX - .06), y0, 6.4 - (y0 - .55) * .35, z, s < 0 ? 0 : 2, k * .5);
    }
    [8.55, 9.15, 9.75].forEach((x, k) => bar(s * x, .5 + k * .3, 8 - k * .6, -.92, s < 0 ? 0 : 2, k * .8));
  });

  let lightMode = false;
  const current = [[.2, .3, .6], [.2, .3, .6], [.2, .3, .6]];
  let target = current.map(c => c.slice());
  const tint = new THREE.Color(), hsl = {};
  function lift(rgb, minL, maxL) {
    tint.setRGB(rgb[0], rgb[1], rgb[2]).getHSL(hsl);
    return tint.setHSL(hsl.h, clamp(hsl.s * 1.25 + .2, 0, 1), clamp(hsl.l * 1.15 + .12, minL, maxL));
  }
  function setPalette(p) { target = p; }
  function update(dt, time) {
    const k = 1 - Math.exp(-dt * 9);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) current[i][j] += (target[i][j] - current[i][j]) * k;
    for (const b of bars) {
      const c = lift(current[b.side], lightMode ? .45 : .3, lightMode ? .66 : .68);
      const wave = .82 + .18 * Math.sin(time * 1.6 - b.phase * 1.4);
      b.mesh.material.color.copy(c).multiplyScalar(lightMode ? 1 : 1.2 * (REDUCED ? 1 : wave));
    }
    glowL.color.copy(lift(current[0], .4, .7)); glowR.color.copy(lift(current[2], .4, .7));
    const lum = (current[1][0] + current[1][1] + current[1][2]) / 3;
    glowL.intensity = glowR.intensity = lightMode ? .06 : .3 + lum * .9;
  }

  function setTheme(mode) {
    lightMode = mode === 'light';
    themed.forEach(fn => fn(mode));
    renderer.shadowMap.needsUpdate = true;
  }

  return { canvas, renderer, scene, texture, setTheme, onTheme, setPalette, update, add, get day() { return lightMode; } };
})();
