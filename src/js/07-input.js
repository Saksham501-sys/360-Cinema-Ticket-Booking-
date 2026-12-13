/* ---------- pointer, touch and keyboard ---------- */
const Input = (() => {
  const canvas = Hall.canvas;
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), v = V3();
  const pointers = new Map();
  const mouse = { x: 0, y: 0, inside: false };
  let dragged = 0, pinch = null, cursor = null, keySeat = null, lastTouched = null;
  let holdTimer = 0, peek = null;
  const endPeek = () => { clearTimeout(holdTimer); peek = null; };

  function seatAt(x, y, slack) {
    ndc.set((x / Rig.view.w) * 2 - 1, -(y / Rig.view.h) * 2 + 1);
    ray.setFromCamera(ndc, Rig.camera);
    let s = Seats.pick(ray.ray);
    if (!s && slack) {
      let best = slack;
      for (const seat of Seats.list) {
        v.set(seat.x, seat.y + .9, seat.z + .2).project(Rig.camera);
        if (v.z > 1) continue;
        const d = Math.hypot((v.x + 1) / 2 * Rig.view.w - x, (1 - v.y) / 2 * Rig.view.h - y);
        if (d < best) { best = d; s = seat; }
      }
    }
    return s;
  }
  function screenPos(seat) {
    v.set(seat.x, seat.y + 1.35, seat.z + .2).project(Rig.camera);
    return [(v.x + 1) / 2 * Rig.view.w, (1 - v.y) / 2 * Rig.view.h];
  }

  const tip = $('#tip');
  let tipKey = '';
  function showTip(seat, x, y) {
    const state = seat.selected ? 'Selected. Click to remove' : seat.taken ? 'Taken' : '';
    const key = seat.id + state;
    if (key !== tipKey) {
      tipKey = key;
      tip.innerHTML = `<b>${seat.id} · ${seat.cls.name}</b><div class="row"><span>${money(seat.cls.price)}</span><span class="score" style="--c:${heatHex(seat.score)}"><i></i>View ${seat.score}/100</span></div>${state ? `<div class="state">${state}</div>` : ''}`;
    }
    tip.hidden = false;
    const w = tip.offsetWidth, h = tip.offsetHeight;
    let left = x + 16, top = y - h - 12;
    if (left + w > Rig.view.w - 8) left = x - w - 16;
    if (top < 8) top = y + 20;
    tip.style.transform = `translate(${Math.round(clamp(left, 8, Rig.view.w - w - 8))}px, ${Math.round(top)}px)`;
  }

  function orbit(dx, dy) {
    const s = Rig.state;
    if (s.mode === 'seat') {
      s.yaw = clamp(s.yaw + dx * .0032, -1.3, 1.3);
      s.pitch = clamp(s.pitch + dy * .0032, -.7, .7);
    } else {
      s.az = clamp(s.az - dx * .004, -.75, .75);
      s.el = clamp(s.el + dy * .003, -.3, .55);
    }
  }
  function zoom(factor) {
    if (Rig.state.mode === 'hall') Rig.state.zoom = clamp(Rig.state.zoom * factor, .36, 1.25);
  }
  function pan(dx, dy) {
    const s = Rig.state;
    if (s.mode !== 'hall') return;
    const scale = .034 * s.zoom;
    s.pan.x = clamp(s.pan.x - dx * scale, -8, 8);
    s.pan.z = clamp(s.pan.z - dy * scale * 1.4, -9, 11);
  }

  canvas.addEventListener('pointerdown', e => {
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 1) {
      dragged = 0;
      endPeek();
      if (e.pointerType !== 'mouse') {
        const x = e.clientX, y = e.clientY;
        holdTimer = setTimeout(() => {
          const s = dragged > 10 ? null : seatAt(x, y, 24);
          if (s) { peek = { seat: s, x, y }; lastTouched = s; }
        }, 320);
      }
    } else { dragged = 99; pinch = null; endPeek(); }
  });
  canvas.addEventListener('pointermove', e => {
    if (e.pointerType === 'mouse') { mouse.x = e.clientX; mouse.y = e.clientY; mouse.inside = true; keySeat = null; }
    const p = pointers.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY;
    if (peek) {                       // slide the held finger to compare seats
      const s = seatAt(e.clientX, e.clientY, 24);
      peek = { seat: s || peek.seat, x: e.clientX, y: e.clientY };
      lastTouched = peek.seat;
    } else if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      if (pinch) { zoom(pinch.d / Math.max(20, d)); pan(mx - pinch.mx, my - pinch.my); }
      pinch = { d, mx, my };
    } else {
      dragged += Math.abs(dx) + Math.abs(dy);
      if (dragged > (e.pointerType === 'mouse' ? 5 : 10)) {
        if (e.shiftKey || e.buttons === 2) pan(dx, dy); else orbit(dx, dy);
        canvas.classList.add('dragging');
      }
    }
  });
  function end(e) {
    const had = pointers.delete(e.pointerId);
    const held = !!peek;
    endPeek();
    if (held) return;
    canvas.classList.remove('dragging');
    if (pointers.size < 2) pinch = null;
    if (!had || e.type !== 'pointerup' || pointers.size || dragged > (e.pointerType === 'mouse' ? 5 : 10) || e.button > 0 || Rig.flying) return;
    const touch = e.pointerType !== 'mouse';
    const s = seatAt(e.clientX, e.clientY, touch ? 24 : 0);
    if (!s) return;
    if (touch) lastTouched = s;
    UI.clickSeat(s);
    UI.onLayout();
  }
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);
  canvas.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') mouse.inside = false; });
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(clamp(e.deltaY, -120, 120) * .0012)); }, { passive: false });

  canvas.addEventListener('keydown', e => {
    const move = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [1, 0], ArrowDown: [-1, 0] }[e.key];
    if (move) {
      e.preventDefault();
      mouse.inside = false;
      let s = keySeat || Rig.state.seat || Seats.byId.get('F8');
      if (keySeat || Rig.state.seat) {
        const row = clamp(s.row + move[0], 0, ROWS.length - 1);
        const same = Seats.list.filter(x => x.row === row);
        if (move[0]) s = same.reduce((a, b) => (Math.abs(b.x - s.x) < Math.abs(a.x - s.x) ? b : a));
        else s = Seats.byId.get(s.letter + (s.num + move[1])) || s;
      }
      keySeat = s;
    } else if ((e.key === 'Enter' || e.key === ' ') && keySeat) {
      e.preventDefault();
      UI.clickSeat(keySeat);
    }
  });
  canvas.addEventListener('blur', () => { keySeat = null; });

  /* called once per frame, so hover stays right while the camera drifts */
  function update() {
    let s = null;
    const busy = Rig.flying || !peek && dragged > 5 && pointers.size || !$('#modal').hidden || !$('#checkout').hidden || !$('#films').hidden;
    if (!busy) {
      if (peek) { s = peek.seat; showTip(s, peek.x, peek.y - 36); }
      else if (keySeat) { s = keySeat; const [x, y] = screenPos(s); showTip(s, x, y); }
      else if (mouse.inside) { s = seatAt(mouse.x, mouse.y, 0); if (s) showTip(s, mouse.x, mouse.y); }
    }
    if (!s) tip.hidden = true;
    canvas.classList.toggle('pointing', !!s && !s.taken);
    Seats.setHovered(s);
    if (s) cursor = s;
    return { hovering: !!s, seat: s || lastTouched || cursor };
  }

  return { update, get busy() { return pointers.size > 0; } };
})();
