/* ---------- booking state and panels ---------- */
const UI = (() => {
  const { list, byId } = Seats;
  const today = new Date();
  const dates = Array.from({ length: 5 }, (_, i) => new Date(today.getFullYear(), today.getMonth(), today.getDate() + i));
  const minutes = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
  const nowMin = today.getHours() * 60 + today.getMinutes();
  const passed = (d, t) => d === 0 && minutes(t) <= nowMin;
  const show = { date: 0, time: SHOWTIMES.find(t => !passed(0, t)) };
  if (!show.time) { show.date = 1; show.time = SHOWTIMES[2]; }
  const booked = new Map();
  let film = FILMS[0];
  try { film = FILMS.find(f => f.id === localStorage.getItem('reelhaus-film')) || FILMS[0]; } catch (e) { /* private window */ }
  let count = 2, selection = [], toastTimer = 0, lastFocus = null;

  const dayKey = d => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  const showKey = () => film.id + ' ' + dayKey(dates[show.date]) + ' ' + show.time;
  const longDate = d => d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
  const total = () => selection.reduce((n, s) => n + s.cls.price, 0);
  const scoreHtml = (s, label = 'View ') => `<span class="score" style="--c:${heatHex(s.score)}"><i></i>${label}${s.score}/100</span>`;

  function toast(msg) {
    const el = $('#toast');
    el.textContent = msg; el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2400);
  }

  function renderChips() {
    $('#dates').innerHTML = dates.map((d, i) =>
      `<button type="button" class="chip" data-date="${i}" aria-pressed="${i === show.date}" aria-label="${longDate(d)}"><small>${i ? d.toLocaleDateString('en-GB', { weekday: 'short' }) : 'Today'}</small>${d.getDate()} ${d.toLocaleDateString('en-GB', { month: 'short' })}</button>`).join('');
    $('#times').innerHTML = SHOWTIMES.map(t =>
      `<button type="button" class="chip" data-time="${t}" aria-pressed="${t === show.time}" ${passed(show.date, t) ? 'disabled title="This show has started"' : ''}>${t}</button>`).join('');
  }

  /* ---------- film choice ---------- */
  const facts = f => `${f.genre} · ${f.length} · ${f.rating}`;
  function renderFilm() {
    $('#filmTitle').innerHTML = film.sub ? `${film.name} <small>${film.sub}</small>` : film.title;
    $('#filmMeta').innerHTML = `${facts(film)}<br>${film.language}<br>Hall 1 · Curved LED`;
    $('#poster').setAttribute('aria-label', film.art);
    $('#filmList').querySelectorAll('[data-film]').forEach(b => b.setAttribute('aria-pressed', b.dataset.film === film.id));
  }
  function drawPosters() {
    Trailer.poster($('#poster'), film);
    $('#filmList').querySelectorAll('canvas').forEach((c, i) => Trailer.poster(c, FILMS[i]));
  }
  function buildFilmList() {
    $('#filmList').innerHTML = FILMS.map(f =>
      `<button type="button" class="filmcard" data-film="${f.id}" aria-pressed="false"><canvas width="210" height="306" aria-hidden="true"></canvas><b>${f.title}</b><span>${facts(f)}</span><span class="lang">${f.language}</span></button>`).join('');
  }
  function openFilms() {
    $('#films').hidden = false;
    $(`#filmList [data-film="${film.id}"]`).focus();
  }
  function closeFilms() {
    $('#films').hidden = true;
    $('#changeFilm').focus();
  }
  function setFilm(id) {
    closeFilms();
    if (id === film.id) return;
    const had = selection.length;
    film = FILMS.find(f => f.id === id);
    try { localStorage.setItem('reelhaus-film', id); } catch (e) { /* private window */ }
    renderFilm();
    Trailer.poster($('#poster'), film);
    Trailer.play(film);
    applyShow();
    if (Rig.state.mode === 'seat') leaveSeat();
    toast(had ? `Now booking ${film.title}. Your seat selection was cleared.` : `Now booking ${film.title}`);
  }

  function applyShow() {
    const taken = takenFor(list, showKey());
    const mine = booked.get(showKey());
    list.forEach(s => { s.taken = taken.has(s.id) || !!(mine && mine.has(s.id)); s.selected = false; });
    selection = [];
    render();
  }

  function setShow(date, time) {
    if (date === show.date && time === show.time) return;
    const had = selection.length;
    show.date = date;
    show.time = passed(date, time) ? SHOWTIMES.find(t => !passed(date, t)) || time : time;
    if (passed(date, show.time)) { show.date = 1; }
    renderChips();
    applyShow();
    if (Rig.state.mode === 'seat') leaveSeat();
    if (had) toast('New showtime, so your seat selection was cleared');
  }

  function render() {
    const free = list.filter(s => !s.taken);
    $('#paneClasses').innerHTML = Object.values(CLASSES).reverse().map(c => {
      const left = free.filter(s => s.cls === c).length;
      return `<li class="cls" style="--c:var(--${c.key})"><i></i><b>${c.name}</b><span class="price">${money(c.price)}</span><span class="rows">${c.rows}</span><span class="left">${left} left</span></li>`;
    }).join('');
    const top = free.filter(s => !s.selected).sort((a, b) => b.score - a.score)[0];
    $('#topSeat').innerHTML = top ? `Best free seat: <b>${top.id}</b> &nbsp;${scoreHtml(top, '')}` : 'This show is sold out.';
    $('#count').innerHTML = `${count}<small>ticket${count > 1 ? 's' : ''}</small>`;
    $('#less').disabled = count <= 1;
    $('#more').disabled = count >= MAX_TICKETS;
    $('#picked').innerHTML = selection.length
      ? selection.map(s => `<span class="pick"><button type="button" data-view="${s.id}" aria-label="View from seat ${s.id}">${s.id}</button><button type="button" data-remove="${s.id}" aria-label="Remove seat ${s.id}">✕</button></span>`).join('')
      : '<p class="empty">Click a seat in the hall, or let us pick.</p>';
    $('#total').textContent = money(total());
    $('#totalLabel').textContent = selection.length ? `${selection.length} seat${selection.length > 1 ? 's' : ''}` : 'Total';
    $('#book').disabled = !selection.length;
  }

  function sortSelection() { selection.sort((a, b) => a.row - b.row || a.num - b.num); }

  function deselect(s) {
    s.selected = false;
    selection = selection.filter(x => x !== s);
    render();
  }

  function viewSeat(s) {
    Rig.toSeat(s);
    $('#seatText').textContent = `Row ${s.letter} · Seat ${s.num} · ${s.cls.name} · ${money(s.cls.price)}`;
    $('#seatScore').outerHTML = scoreHtml(s).replace('class="score"', 'class="score" id="seatScore"');
    $('#seatbar').hidden = false;
    document.body.classList.add('in-seat');
  }
  function leaveSeat() {
    Rig.toHall();
    $('#seatbar').hidden = true;
    document.body.classList.remove('in-seat');
  }

  function clickSeat(s) {
    if (s.taken) { toast(`Seat ${s.id} is already taken`); return; }
    if (s.selected) { deselect(s); toast(`Seat ${s.id} removed`); return; }
    if (selection.length >= MAX_TICKETS) { toast(`You can book up to ${MAX_TICKETS} seats at once`); return; }
    s.selected = true;
    selection.push(s);
    sortSelection();
    count = Math.max(count, selection.length);
    render();
    viewSeat(s);
  }

  /* Highest average score among free runs inside one block of one row. */
  function bestSeats() {
    let best = null;
    for (const first of list) {
      const run = [];
      for (let k = 0; k < count; k++) {
        const s = byId.get(first.letter + (first.num + k));
        if (!s || s.taken || s.block !== first.block) break;
        run.push(s);
      }
      if (run.length < count) continue;
      const value = run.reduce((n, s) => n + s.score, 0) / count;
      if (!best || value > best.value) best = { run, value };
    }
    if (!best) { toast(`No ${count} free seats together for this show. Try fewer tickets.`); return; }
    selection.forEach(s => { s.selected = false; });
    selection = best.run;
    selection.forEach(s => { s.selected = true; });
    render();
    const lead = best.run.reduce((a, b) => (b.score > a.score ? b : a));
    viewSeat(lead);
    const ids = count > 1 ? `${best.run[0].id}–${best.run[count - 1].id}` : lead.id;
    toast(`${ids} selected, view score ${Math.round(best.value)}/100`);
  }

  function drawCode(text) {
    const c = $('#qr').getContext('2d'), r = makeRng(text), n = 25;
    c.fillStyle = '#fff'; c.fillRect(0, 0, 27, 27);
    c.fillStyle = '#15162a';
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (r() > .52) c.fillRect(x + 1, y + 1, 1, 1);
    for (const [x, y] of [[0, 0], [n - 7, 0], [0, n - 7]]) {
      c.fillStyle = '#fff'; c.fillRect(x, y, 9, 9);
      c.fillStyle = '#15162a'; c.fillRect(x + 1, y + 1, 7, 7);
      c.fillStyle = '#fff'; c.fillRect(x + 2, y + 2, 5, 5);
      c.fillStyle = '#15162a'; c.fillRect(x + 3, y + 3, 3, 3);
    }
  }

  /* ---------- demo payment gateway: built-in test methods only, nothing is typed or sent ---------- */
  const METHODS = {
    card:    { label: 'Test card •••• 4242', number: '••••  ••••  ••••  4242', name: 'DEMO CARDHOLDER', ok: true },
    decline: { label: 'Test card •••• 0002', number: '••••  ••••  ••••  0002', name: 'DEMO CARDHOLDER', ok: false },
    wallet:  { label: 'Demo mobile wallet', number: 'REELHAUS WALLET', name: 'DEMO ACCOUNT', ok: true },
  };
  const checkout = $('#checkout'), payForm = $('#checkout form');
  let paying = false;
  const method = () => METHODS[payForm.elements.method.value];

  function showMethod() {
    $('#cardNumber').textContent = method().number;
    $('#cardName').textContent = method().name;
    $('#payStatus').textContent = '';
  }
  function setPaying(on) {
    paying = on;
    $('#payMethods').disabled = on;
    $('#payClose').disabled = on;
    $('#payNow').disabled = on;
    $('#payNow').classList.toggle('busy', on);
    $('#payNow').textContent = on ? 'Processing…' : `Pay ${money(total())}`;
  }
  function openCheckout() {
    if (!selection.length) return;
    payForm.reset();
    $('#payFilm').textContent = film.title;
    $('#payWhen').textContent = `${longDate(dates[show.date])} · ${show.time}`;
    $('#paySeats').textContent = `${selection.length > 1 ? 'Seats' : 'Seat'} ${selection.map(s => s.id).join(', ')}`;
    $('#payTotal').textContent = money(total());
    setPaying(false);
    showMethod();
    lastFocus = document.activeElement;
    checkout.hidden = false;
    payForm.elements.method[0].focus();
  }
  function closeCheckout() {
    if (paying) return;
    checkout.hidden = true;
    (lastFocus && !lastFocus.disabled ? lastFocus : $('#gl')).focus();
  }
  function pay(e) {
    e.preventDefault();
    if (paying) return;
    const chosen = method();
    setPaying(true);
    $('#payStatus').className = '';
    $('#payStatus').textContent = 'Contacting the test bank…';
    setTimeout(() => {
      if (!chosen.ok) {
        setPaying(false);
        $('#payStatus').className = 'bad';
        $('#payStatus').textContent = 'Payment declined. Your seats are still selected, so try another method.';
        return;
      }
      $('#payStatus').className = 'good';
      $('#payStatus').textContent = 'Payment approved.';
      setTimeout(() => {
        paying = false;
        checkout.hidden = true;
        book(chosen);
      }, 700);
    }, 1600);
  }

  function book(paidWith) {
    if (!selection.length) return;
    const avg = Math.round(selection.reduce((n, s) => n + s.score, 0) / selection.length);
    const ids = selection.map(s => s.id);
    const ref = 'RH-' + Math.floor(makeRng(showKey() + ids.join())() * 36 ** 5).toString(36).toUpperCase().padStart(5, '0');
    $('#tkDate').textContent = longDate(dates[show.date]);
    $('#tkTime').textContent = show.time;
    $('#tkTitle').textContent = film.title;
    $('#tkHall').textContent = `Hall 1 · Curved LED · ${film.rating}`;
    $('#tkSeatsLabel').textContent = selection.length > 1 ? `Seats (${selection.length})` : 'Seat';
    $('#tkSeats').textContent = selection.map(s => `${s.id} ${s.cls.name}`).join(', ');
    $('#tkScore').textContent = `${avg}/100`;
    $('#tkTotal').textContent = money(total());
    $('#tkRef').textContent = ref;
    $('#tkPaid').textContent = paidWith.label;
    drawCode(ref + showKey() + ids.join());
    const mine = booked.get(showKey()) || new Set();
    ids.forEach(id => mine.add(id));
    booked.set(showKey(), mine);
    selection.forEach(s => { s.selected = false; s.taken = true; });
    selection = [];
    render();
    $('#modal').hidden = false;
    $('#done').focus();
  }
  function closeTicket() {
    $('#modal').hidden = true;
    if (Rig.state.mode === 'seat') leaveSeat();
    (lastFocus && !lastFocus.disabled ? lastFocus : $('#gl')).focus();
    toast('Booked. Those seats now show as taken.');
  }

  function setTab(quality) {
    $('#tabClasses').setAttribute('aria-selected', !quality);
    $('#tabQuality').setAttribute('aria-selected', quality);
    $('#paneClasses').hidden = quality;
    $('#paneQuality').hidden = !quality;
    Seats.setQuality(quality);
    UI.onLayout();
  }

  function setTheme(mode) {
    document.documentElement.dataset.mode = mode;
    $('#theme').setAttribute('aria-pressed', mode === 'light');
    Hall.setTheme(mode);
    try { localStorage.setItem('reelhaus-mode', mode); } catch (e) { /* private window */ }
  }

  $('#dates').addEventListener('click', e => { const b = e.target.closest('[data-date]'); if (b) setShow(+b.dataset.date, show.time); });
  $('#times').addEventListener('click', e => { const b = e.target.closest('[data-time]'); if (b) setShow(show.date, b.dataset.time); });
  $('#tabClasses').addEventListener('click', () => setTab(false));
  $('#tabQuality').addEventListener('click', () => setTab(true));
  $('#less').addEventListener('click', () => {
    count = Math.max(1, count - 1);
    while (selection.length > count) selection.pop().selected = false;
    render();
  });
  $('#more').addEventListener('click', () => { count = Math.min(MAX_TICKETS, count + 1); render(); });
  $('#best').addEventListener('click', bestSeats);
  $('#picked').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.view) viewSeat(byId.get(b.dataset.view));
    else deselect(byId.get(b.dataset.remove));
    UI.onLayout();
  });
  $('#book').addEventListener('click', openCheckout);
  $('#payClose').addEventListener('click', closeCheckout);
  $('#payMethods').addEventListener('change', showMethod);
  payForm.addEventListener('submit', pay);
  checkout.addEventListener('keydown', e => {
    if (e.key !== 'Tab') return;
    const stops = [$('#payClose'), payForm.querySelector('input:checked'), $('#payNow')];
    const i = stops.indexOf(document.activeElement);
    e.preventDefault();
    stops[(i + (e.shiftKey ? -1 : 1) + stops.length) % stops.length].focus();
  });
  $('#done').addEventListener('click', closeTicket);
  $('#back').addEventListener('click', () => { leaveSeat(); $('#gl').focus(); });
  $('#reset').addEventListener('click', () => Rig.toHall());
  $('#theme').addEventListener('click', () => setTheme(document.documentElement.dataset.mode === 'light' ? 'dark' : 'light'));
  addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    if (!$('#films').hidden) closeFilms();
    else if (!checkout.hidden) closeCheckout();
    else if (!$('#modal').hidden) closeTicket();
    else if (Rig.state.mode === 'seat') leaveSeat();
  });
  $('#changeFilm').addEventListener('click', openFilms);
  $('#closeFilms').addEventListener('click', closeFilms);
  $('#films').addEventListener('click', e => {
    const b = e.target.closest('[data-film]');
    if (b) setFilm(b.dataset.film);
    else if (e.target === $('#films')) closeFilms();
  });
  $('#films').addEventListener('keydown', e => {
    if (e.key !== 'Tab') return;
    const stops = [...$('#films').querySelectorAll('button')], i = stops.indexOf(document.activeElement);
    e.preventDefault();
    stops[(i + (e.shiftKey ? -1 : 1) + stops.length) % stops.length].focus();
  });
  $('#modal').addEventListener('keydown', e => { if (e.key === 'Tab') { e.preventDefault(); $('#done').focus(); } });

  function init() {
    let mode = 'dark';
    try { mode = localStorage.getItem('reelhaus-mode') === 'light' ? 'light' : 'dark'; } catch (e) { /* ignore */ }
    setTheme(mode);
    renderChips();
    buildFilmList();
    renderFilm();
    drawPosters();
    Trailer.play(film, 9.8);          // open on the second scene, which is the brighter one
    applyShow();
  }

  return { init, clickSeat, leaveSeat, drawPosters, onLayout: () => {} };
})();
