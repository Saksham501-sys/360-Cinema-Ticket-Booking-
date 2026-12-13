# Reelhaus: cinema seat booking

Six films to choose from: Harry Potter and the Philosopher's Stone, plus five invented ones.

A demo booking page with a 3D cinema hall built in Three.js. This is a demo and the cinema is fictional.
No payment is taken and bookings reset when the page reloads.

## Payment
Book seats opens a simulated gateway with three built-in test methods. It never asks for card details and sends
nothing anywhere. A real gateway needs a merchant account and a small server that holds the secret key, creates each
order and confirms the payment before a ticket is issued. Do not put a secret key in this page.

## Run it
Unzip, then double-click `index.html`. It needs no server and no internet connection.
Use a recent Chrome, Edge, Firefox or Safari with WebGL turned on.

To put it online, upload `index.html` to any static web host.

## Controls
- Hover a seat to preview it, click to select it and fly there.
- Drag to look around, scroll to zoom, shift-drag to pan.
- Phone: press and hold a seat to preview, tap to select, pinch to zoom.
- Keyboard: click the hall or Tab to it, then arrow keys and Enter. Esc goes back.

## Edit it
The source is in `src/`. After a change, rebuild (needs Python and Node):

    npm install
    python3 build.py

This writes `dist/index.html` (the standalone page) and `dist/reelhaus.html`
(a smaller version that loads Three.js and fonts from a CDN, without the outer HTML tags).

| File | What is in it |
|---|---|
| `src/js/01-config.js` | Films, prices, showtimes, layout, view score, taken seats |
| `src/js/02-trailer.js` | The animated trailers and posters |
| `src/js/03-hall.js` | Screen, walls, floor, risers, lights |
| `src/js/04-seats.js` | Seat pods, headrest lights, pink beams |
| `src/js/05-camera.js` | Overview, seat views, flights |
| `src/js/06-ui.js` | Booking panels, demo payment and e-ticket |
| `src/js/07-input.js` | Mouse, touch and keyboard |
| `src/js/08-main.js` | Bloom, live view and the frame loop |
| `src/style.css`, `src/body.html` | Look and layout of the panels |

## Credits
Three.js (MIT licence). Figtree and Unbounded fonts (SIL Open Font Licence).
