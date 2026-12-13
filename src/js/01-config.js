'use strict';
/* ---------- helpers ---------- */
const $ = (s, el = document) => el.querySelector(s);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = t => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const money = n => 'LKR ' + n.toLocaleString('en-US');
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;

function makeRng(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  let a = h >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---------- house data ---------- */
const CLASSES = {
  classic:  { key: 'classic',  name: 'Classic',  price: 1500, rows: 'Rows A–C', night: '#b79cff', day: '#7a4fe6' },
  prime:    { key: 'prime',    name: 'Prime',    price: 2200, rows: 'Rows D–I', night: '#3fe0ff', day: '#0093c4' },
  recliner: { key: 'recliner', name: 'Recliner', price: 3500, rows: 'Rows J–L', night: '#ffb547', day: '#ee8600' },
};
const PINK = { night: '#ff4fa8', day: '#ee1178' };
const ROWS = 'ABCDEFGHIJKL'.split('');
const SHOWTIMES = ['10:30', '14:15', '18:45', '21:30'];
const MAX_TICKETS = 8;

/* ---------- hall geometry (metres) ---------- */
const HALL = {
  seatW: .72, recW: .96, aisle: 1.15, centre: 5.76, side: 2.88,
  pitch: 1.55, recPitch: 1.82, rise: .36, base: .08, firstZ: 6.6,
  wallX: 10.2, backZ: 27, ceil: 12.6,
};
const SCREEN = { R: 17, arc: 15.5, h: 6.6, y: 1.75 };
const rowZ = i => (i < 9 ? HALL.firstZ + i * HALL.pitch : HALL.firstZ + 8 * HALL.pitch + 1.95 + (i - 9) * HALL.recPitch);
const rowY = i => HALL.base + i * HALL.rise;
const rowFront = i => rowZ(i) - (i < 9 ? .98 : 1.14);
const EYE = 1.3;

/* View quality: distance from screen, how centred, how far you look up. */
function viewScore(seat) {
  const d = seat.eye.z - .8;
  const ideal = 17;
  const dist = Math.exp(-Math.pow((d - ideal) / (d < ideal ? 8.5 : 11), 2));
  const centre = 1 - .85 * Math.pow(Math.min(1, Math.abs(seat.x) / 7), 1.6);
  const up = Math.atan2(SCREEN.y + SCREEN.h / 2 - seat.eye.y, d) * 180 / Math.PI;
  const neck = clamp(1 - Math.max(0, up - 3) / 27, 0, 1);
  return clamp(Math.round(100 * (.42 * dist + .33 * centre + .25 * neck)), 1, 99);
}
function heatHex(score) {
  const t = clamp((score - 28) / 66, 0, 1);
  return '#' + new THREE.Color().setHSL(t * .36, .9, .52).getHexString();
}

function buildSeatList() {
  const seats = [];
  const inner = HALL.centre / 2;
  const outer = inner + HALL.aisle;
  ROWS.forEach((letter, row) => {
    const cls = row < 3 ? CLASSES.classic : row < 9 ? CLASSES.prime : CLASSES.recliner;
    const rec = cls === CLASSES.recliner;
    const w = rec ? HALL.recW : HALL.seatW;
    const nSide = Math.round(HALL.side / w), nMid = Math.round(HALL.centre / w);
    const blocks = [
      { id: 'left', n: nSide, x0: -outer - HALL.side },
      { id: 'centre', n: nMid, x0: -inner },
      { id: 'right', n: nSide, x0: outer },
    ];
    let num = 1;
    blocks.forEach(b => {
      for (let k = 0; k < b.n; k++, num++) {
        const seat = {
          id: letter + num, row, letter, num, cls, rec, w, block: b.id,
          x: b.x0 + w * (k + .5), y: rowY(row), z: rowZ(row),
          taken: false, selected: false, lift: 0, glow: 0,
        };
        seat.eye = V3(seat.x, seat.y + EYE, seat.z + (rec ? .06 : -.02));
        seat.score = viewScore(seat);
        seats.push(seat);
      }
    });
  });
  return seats;
}

/* About a third of the house is sold, weighted to the middle, in small groups. */
function takenFor(seats, key) {
  const rand = makeRng(key);
  const target = Math.round(seats.length * (.3 + rand() * .07));
  const weight = s => .12 + Math.exp(-Math.pow(s.x / 3.6, 2)) * Math.exp(-Math.pow((s.row - 6) / 3.2, 2)) * 1.5;
  const order = seats
    .map(s => ({ s, k: -Math.log(rand() + 1e-9) / weight(s) }))
    .sort((a, b) => a.k - b.k);
  const byId = new Map(seats.map(s => [s.id, s]));
  const taken = new Set();
  for (const { s } of order) {
    if (taken.size >= target) break;
    const group = [1, 2, 2, 2, 3, 4][Math.floor(rand() * 6)];
    for (let k = 0; k < group && taken.size < target; k++) {
      const n = byId.get(s.letter + (s.num + k));
      if (!n || n.block !== s.block) break;
      taken.add(n.id);
    }
  }
  return taken;
}

/* ---------- now showing ---------- */
const FILMS = [
  { id: 'potter', title: "Harry Potter and the Philosopher's Stone", name: 'Harry Potter', sub: "and the Philosopher's Stone",
    genre: 'Fantasy', length: '2h 32m', rating: 'PG', language: 'English',
    art: "Poster: Harry Potter and the Philosopher's Stone lettering over ribbons of light" },
  { id: 'monsoon', title: 'The Last Monsoon', lines: ['THE LAST', 'MONSOON'], genre: 'Drama', length: '2h 12m', rating: 'PG',
    language: 'Sinhala with English subtitles', art: 'Poster: a lone figure on a bridge at sunset',
    tag: 'ONLY AT REELHAUS', ink: ['#fff6e2', '#ffb877'], sky: ['#04050c', '#0c1028', '#1b1030'], glow: '255,140,90' },
  { id: 'satellites', title: 'Paper Satellites', lines: ['PAPER', 'SATELLITES'], genre: 'Sci-fi', length: '2h 18m', rating: 'PG',
    language: 'English', art: 'Poster: a folded satellite beside a ringed planet',
    tag: 'SOMEONE IS STILL LISTENING', ink: ['#eefcff', '#6fd6ff'], sky: ['#02030a', '#08122e', '#0d2350'], glow: '70,180,255' },
  { id: 'tuk', title: 'Midnight Tuk', lines: ['MIDNIGHT', 'TUK'], genre: 'Action', length: '1h 54m', rating: '15+',
    language: 'Sinhala with English subtitles', art: 'Poster: a three-wheeler in a neon city at night',
    tag: 'ONE NIGHT. NO BRAKES.', ink: ['#fff3b0', '#ff5fa8'], sky: ['#0a0312', '#210a34', '#3b0c4a'], glow: '255,60,170' },
  { id: 'turtle', title: 'Turtle Tide', lines: ['TURTLE', 'TIDE'], genre: 'Animation', length: '1h 36m', rating: 'U',
    language: 'English', art: 'Poster: a sea turtle swimming over a reef',
    tag: 'THE LONG SWIM HOME', ink: ['#f4fffb', '#7ff5d4'], sky: ['#022433', '#04485a', '#0a6f74'], glow: '90,255,210' },
  { id: 'mist', title: 'Mist Estate', lines: ['MIST', 'ESTATE'], genre: 'Mystery', length: '1h 58m', rating: '15+',
    language: 'Tamil with English subtitles', art: 'Poster: a bungalow with one lit window on a moonlit tea hill',
    tag: 'ONE LAMP IS STILL BURNING', ink: ['#f1fff0', '#a8d8a0'], sky: ['#020806', '#0a1b15', '#17332a'], glow: '130,220,150' },
];
