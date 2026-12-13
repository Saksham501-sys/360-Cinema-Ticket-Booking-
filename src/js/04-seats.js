/* ---------- seat pods (instanced), light strips and selection beams ---------- */
const Seats = (() => {
  const list = buildSeatList();
  const byId = new Map(list.map(s => [s.id, s]));
  const { scene } = Hall;
  const dummy = new THREE.Object3D();

  function part(w, h, d, x, y, z, rx = 0, r = .05) {
    const geo = new THREE.RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.1, h / 2.1, d / 2.1));
    dummy.position.set(x, y, z); dummy.rotation.set(rx, 0, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix();
    geo.applyMatrix4(dummy.matrix);
    return geo;
  }
  const merge = parts => THREE.BufferGeometryUtils.mergeBufferGeometries(parts);
  const pod = merge([
    part(.3, .3, .3, 0, .15, .03),
    part(.52, .16, .52, 0, .4, -.02, 0, .07),
    part(.085, .24, .5, -.295, .49, .03, 0, .035),
    part(.085, .24, .5, .295, .49, .03, 0, .035),
    part(.58, .66, .15, 0, .76, .25, .13, .075),
    part(.44, .2, .17, 0, 1.12, .3, .1, .075),
  ]);
  const recliner = merge([
    part(.46, .3, .4, 0, .15, .03),
    part(.62, .19, .62, 0, .41, -.02, 0, .085),
    part(.56, .11, .3, 0, .3, -.45, -.34, .05),
    part(.13, .28, .66, -.385, .5, .04, 0, .055),
    part(.13, .28, .66, .385, .5, .04, 0, .055),
    part(.68, .66, .18, 0, .76, .32, .27, .09),
    part(.52, .21, .2, 0, 1.11, .43, .2, .09),
  ]);
  const stripGeo = new THREE.RoundedBoxGeometry(1, .058, .19, 2, .022);
  const stripRecGeo = new THREE.RoundedBoxGeometry(1, .058, .22, 2, .022);

  const shellMat = new THREE.MeshStandardMaterial({ color: 0xffffff });
  const stripMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  Hall.onTheme(mode => {
    shellMat.roughness = mode === 'light' ? .72 : .38;
    shellMat.metalness = mode === 'light' ? .02 : .45;
    shellMat.emissive.set(mode === 'light' ? '#2b2c31' : '#000000');
  });

  const groups = [false, true].map(rec => {
    const seats = list.filter(s => s.rec === rec);
    const shell = new THREE.InstancedMesh(rec ? recliner : pod, shellMat, seats.length);
    const strip = new THREE.InstancedMesh(rec ? stripRecGeo : stripGeo, stripMat, seats.length);
    shell.castShadow = shell.receiveShadow = true;
    seats.forEach((s, i) => { s.index = i; s.shell = shell; s.strip = strip; s.yaw = Math.atan2(s.x, s.z + 6) * .45; });
    scene.add(shell, strip);
    return { seats, shell, strip };
  });

  let mode = 'dark', quality = false, hovered = null, dirtyMatrices = true;
  const C = hex => new THREE.Color(hex);
  const colours = {};
  function refreshColours() {
    const day = mode === 'light';
    colours.cls = {};
    Object.values(CLASSES).forEach(c => { colours.cls[c.key] = C(day ? c.day : c.night); });
    colours.pink = C(day ? PINK.day : PINK.night);
    colours.shell = C(day ? '#d5d8e0' : '#525a70');
    colours.shellTaken = C(day ? '#c3c6cf' : '#353a4a');
    colours.off = C(day ? '#8b8f9b' : '#090a0e');
    list.forEach(s => { s.heat = C(heatHex(s.score)); });
  }
  Hall.onTheme(m => { mode = m; refreshColours(); dirtyMatrices = true; });

  function place(s) {
    const day = mode === 'light';
    const sin = Math.sin(s.yaw), cos = Math.cos(s.yaw);
    dummy.position.set(s.x, s.y + s.lift, s.z); dummy.rotation.set(0, s.yaw, 0); dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    s.shell.setMatrixAt(s.index, dummy.matrix);
    const zz = s.rec ? .43 : .3;
    dummy.position.set(s.x + sin * zz, s.y + s.lift + (s.rec ? 1.15 : 1.165), s.z + cos * zz);
    dummy.scale.set(s.rec ? .45 : .38, day ? 2 : 1, day ? 1.03 : 1);
    dummy.updateMatrix();
    s.strip.setMatrixAt(s.index, dummy.matrix);
  }

  const shellC = new THREE.Color(), stripC = new THREE.Color(), white = C('#ffffff');
  function paint(s) {
    const day = mode === 'light';
    const base = quality ? s.heat : colours.cls[s.cls.key];
    shellC.copy(s.taken ? colours.shellTaken : colours.shell);
    if (quality) shellC.lerp(s.heat, s.taken ? (day ? .2 : .14) : (day ? .62 : .5));
    if (s.selected) {
      shellC.lerp(colours.pink, day ? .3 : .2);
      stripC.copy(colours.pink).multiplyScalar(day ? 1 : 1.6 + s.glow * .6);
    } else if (s.taken) {
      stripC.copy(colours.off);
    } else {
      stripC.copy(base).lerp(white, s.glow * .12).multiplyScalar(day ? 1 : (quality ? 1 : 1.04) + s.glow * 1.5);
    }
    if (s.glow > .001) shellC.lerp(s.taken ? white : base, s.glow * (s.taken ? .08 : .5));
    s.shell.setColorAt(s.index, shellC);
    s.strip.setColorAt(s.index, stripC);
  }

  /* beams of light above selected seats */
  const beamGeo = new THREE.CylinderGeometry(.2, .44, 3, 28, 1, true);
  const beamShader = {
    uniforms: { colour: { value: C(PINK.night) }, strength: { value: 0 } },
    vertexShader: `varying float h; varying vec3 n; varying vec3 v;
      void main(){ h = uv.y; n = normalize(normalMatrix * normal);
        vec4 p = modelViewMatrix * vec4(position,1.0); v = -p.xyz; gl_Position = projectionMatrix * p; }`,
    fragmentShader: `uniform vec3 colour; uniform float strength; varying float h; varying vec3 n; varying vec3 v;
      void main(){ float soft = pow(abs(dot(normalize(n), normalize(v))), 1.35);
        float fade = pow(max(1.0 - h, 0.0), 1.35) * smoothstep(0.0, 0.06, h);
        gl_FragColor = vec4(colour, soft * fade * strength); }`,
  };
  const beams = new Map();
  Hall.onTheme(m => beams.forEach(b => styleBeam(b, m)));
  function styleBeam(b, m) {
    b.material.blending = m === 'light' ? THREE.NormalBlending : THREE.AdditiveBlending;
    b.material.uniforms.colour.value.set(m === 'light' ? PINK.day : PINK.night);
    b.material.needsUpdate = true;
  }
  function beamFor(s) {
    let b = beams.get(s.id);
    if (!b) {
      b = new THREE.Mesh(beamGeo, new THREE.ShaderMaterial({
        ...beamShader, uniforms: THREE.UniformsUtils.clone(beamShader.uniforms),
        transparent: true, depthWrite: false, side: THREE.DoubleSide,
      }));
      b.position.set(s.x, s.y + 2.4, s.z + .1);
      b.renderOrder = 3;
      b.userData = { seat: s, level: 0 };
      styleBeam(b, mode);
      scene.add(b);
      beams.set(s.id, b);
    }
    return b;
  }
  /* Beams near a camera fade out so they never wash over a seat view. */
  function fadeBeams(camera) {
    const day = mode === 'light';
    beams.forEach(b => {
      const s = b.userData.seat;
      const d = Math.hypot(camera.position.x - s.x, camera.position.z - s.z, camera.position.y - s.eye.y);
      const near = clamp((d - .9) / 3.5, 0, 1);
      b.material.uniforms.strength.value = b.userData.level * near * (day ? .62 : 1.05);
      b.visible = b.material.uniforms.strength.value > .005;
    });
  }

  function update(dt, time) {
    let moved = false;
    const k = 1 - Math.exp(-dt * 14);
    for (const s of list) {
      const on = s === hovered;
      const lift = on ? (s.taken ? .04 : .17) : 0;
      if (Math.abs(lift - s.lift) > .0005 || dirtyMatrices) {
        s.lift += (lift - s.lift) * k; place(s); moved = true;
      }
      s.glow += ((on ? 1 : 0) - s.glow) * k;
      if (s.selected) beamFor(s);
      paint(s);
    }
    beams.forEach((b, id) => {
      const s = b.userData.seat;
      b.userData.level += ((s.selected ? 1 : 0) - b.userData.level) * (1 - Math.exp(-dt * 6));
      b.scale.y = .3 + .7 * b.userData.level;
      b.position.y = s.y + 1.05 + 1.5 * b.scale.y + (REDUCED ? 0 : Math.sin(time * 2 + s.x) * .02);
      if (!s.selected && b.userData.level < .01) { scene.remove(b); b.material.dispose(); beams.delete(id); }
    });
    for (const g of groups) {
      if (moved) g.shell.instanceMatrix.needsUpdate = g.strip.instanceMatrix.needsUpdate = true;
      if (g.shell.instanceColor) g.shell.instanceColor.needsUpdate = g.strip.instanceColor.needsUpdate = true;
    }
    if (moved) Hall.renderer.shadowMap.needsUpdate = true;
    dirtyMatrices = false;
  }

  /* picking: a box for the base and one for the backrest of every seat */
  const boxes = [];
  list.forEach(s => {
    const hw = s.w / 2 - .02;
    boxes.push([s, new THREE.Box3(V3(s.x - hw, s.y, s.z - .34), V3(s.x + hw, s.y + .62, s.z + .36))]);
    boxes.push([s, new THREE.Box3(V3(s.x - hw, s.y + .62, s.z + .14), V3(s.x + hw, s.y + 1.26, s.z + (s.rec ? .56 : .42)))]);
  });
  const hit = V3();
  function pick(ray) {
    let best = null, bestD = Infinity;
    for (const [s, b] of boxes) {
      if (ray.intersectBox(b, hit)) {
        const d = hit.distanceToSquared(ray.origin);
        if (d < bestD) { bestD = d; best = s; }
      }
    }
    return best;
  }

  return {
    list, byId, update, pick, fadeBeams,
    setHovered: s => { hovered = s; },
    get hovered() { return hovered; },
    setQuality: q => { quality = q; },
  };
})();
