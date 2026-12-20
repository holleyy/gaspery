// @ts-nocheck
/* Home: Nomi runs in from behind the rail, slows to a walk and stands on the
   masthead's hairline.

   Once per visit: after the first arrival in a tab she is simply there, so
   coming back to the home page is not a show every time. A click sends her
   round again and a hover wags her tail. She stands still for anyone who has
   asked for reduced motion. The page prints her standing at build time
   (Nomi.astro), so this only ever adds movement to a dog that is already
   drawn.

   The 404 page uses the same arrival for a chase (`chase`, at the foot of
   this file): the ball rolls in ahead of her and she stops at it. */
import { Nomi as N } from './rig.js';

const SEEN = 'nomi-arrived';
const PG = 0.46; // seconds per gallop cycle
const PW = 0.9; // seconds per walk cycle

function loop(fn) {
  let last = null;
  let id = 0;
  function tick(now) {
    const dt = last === null ? 0 : Math.min(0.05, (now - last) / 1000);
    last = now;
    if (fn(dt) === false) return;
    id = requestAnimationFrame(tick);
  }
  id = requestAnimationFrame(tick);
  return () => cancelAnimationFrame(id);
}

function seen() {
  try { return sessionStorage.getItem(SEEN) === '1'; } catch (e) { return false; }
}
function remember() {
  try { sessionStorage.setItem(SEEN, '1'); } catch (e) { /* private mode: she runs in again next time */ }
}

/* opts, all optional:
     once     false to run in on every visit and leave the home page's memory alone
     inset    () => px kept clear between where she stands and the stage's right end
     runway   () => px further back she starts, so what runs ahead of her starts out of sight too
     onPlace  (x, width, phase, home) => void, called each time she is placed;
              phase is 'run', 'leave' or 'rest', home is where she stands */
export function arrive(stage, opts = {}) {
  const actor = stage.querySelector('.nomi-actor');
  const svg = stage.querySelector('svg');
  if (!actor || !svg) return;
  const once = opts.once !== false;
  const home = () => stage.clientWidth - actor.offsetWidth - (opts.inset ? opts.inset() : 0);
  const m = N.mount(svg);
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let busy = false;
  let stopWag = null; // a wag can be cut short; a run cannot

  /* The stylesheet stands her at the right-hand end; from here on this
     script places her, measured from the left. */
  stage.classList.add('is-live');
  const place = (x, phase) => {
    actor.style.transform = `translateX(${x.toFixed(1)}px)`;
    if (opts.onPlace) opts.onPlace(x, actor.offsetWidth, phase, home());
  };
  const rest = () => { place(home(), 'rest'); m.draw(N.STAND); actor.style.visibility = 'visible'; };

  function wag() {
    busy = true;
    let t = 0;
    const T = 1.4;
    stopWag = loop((dt) => {
      t += dt;
      if (t >= T) { m.draw(N.STAND); busy = false; stopWag = null; return false; }
      const env = Math.sin(Math.PI * t / T);
      const P = N.mix(N.STAND, N.STAND, 0);
      P.tail = N.STAND.tail + 15 * Math.sin(Math.PI * 2 * 3.4 * t) * env;
      P.head = -2.5 * env;
      P.ear = N.STAND.ear + 4 * env;
      m.draw(P);
    });
  }

  function run() {
    busy = true;
    const W = actor.offsetWidth;
    const sc = W / 800;
    const end = home();
    const vg = N.RUN.stride * sc / PG;
    const vw = N.STRIDE * sc / PW;
    const TB = 0.55;
    const TC = PW * 2;
    const TD = 0.45;
    const tail = TB * (vg + vw) / 2 + TC * vw + TD * vw / 2;
    const TA = Math.max(0.3, (end + W + 8 + (opts.runway ? opts.runway() : 0) - tail) / vg);
    let x = end - tail - TA * vg;
    let t = 0;
    let tg = 0;
    let tw = 0.1;
    place(x, 'run'); m.draw(N.CYCLES.gallop(0)); actor.style.visibility = 'visible';
    loop((dt) => {
      t += dt; tg += dt / PG; tw += dt / PW;
      let P;
      let v;
      let k;
      if (t < TA) { v = vg; P = N.CYCLES.gallop(tg); }
      else if (t < TA + TB) { k = N.ease((t - TA) / TB); v = vg + (vw - vg) * k; P = N.mix(N.CYCLES.gallop(tg), N.CYCLES.walk(tw), k); }
      else if (t < TA + TB + TC) { v = vw; P = N.CYCLES.walk(tw); }
      else if (t < TA + TB + TC + TD) { k = N.ease((t - TA - TB - TC) / TD); v = vw * (1 - k); P = N.mix(N.CYCLES.walk(tw), N.STAND, k); }
      else { rest(); if (once) remember(); wag(); return false; }
      x += v * dt; place(x, 'run'); m.draw(P);
    });
  }

  function leave() {
    busy = true;
    const W = actor.offsetWidth;
    const sc = W / 800;
    const vg = N.RUN.stride * sc / PG;
    let x = home();
    let t = 0;
    let tg = 0.5;
    loop((dt) => {
      t += dt; tg += dt / PG;
      const k = N.ease(Math.min(1, t / 0.3));
      x += vg * k * dt; place(x, 'leave'); m.draw(N.mix(N.STAND, N.CYCLES.gallop(tg), k));
      if (x > stage.clientWidth + 12) { run(); return false; }
    });
  }

  if (still) { rest(); return; }
  if (once && seen()) rest(); else run();
  /* Pointing at her starts a wag, so a click nearly always lands during one:
     it ends the wag and sends her off. */
  svg.addEventListener('click', () => {
    if (stopWag) { stopWag(); stopWag = null; busy = false; }
    if (!busy) leave();
  });
  svg.addEventListener('mouseenter', () => { if (!busy) wag(); });
  window.addEventListener('resize', () => { if (!busy) rest(); });
}

/* The 404 page: the ball rolls in ahead of Nomi, comes to rest near the right
   end of the line, and she runs in after it, slows and stands over it.
   Every visit, since nobody lands on a 404 often. A click sends the ball off
   again with her behind it.

   The stylesheet prints both at rest (.nomi-stage--chase in notebook.css),
   which is what a reader without JavaScript or with reduced motion sees;
   here the ball is only ever moved as an offset from that spot. */
const NOSE = 0.979; // her nose, as a share of her width from her left edge
const LEAD = 1.15; // how far ahead the ball runs, in her widths

export function chase(stage) {
  const actor = stage.querySelector('.nomi-actor');
  const ball = stage.querySelector('.nomi-ball');
  if (!actor || !ball) return;
  // Read where the stylesheet rests them, as shares of the stage's height,
  // before arrive() takes over her placement. They hold at any width.
  const H = stage.clientHeight;
  const inset = (stage.clientWidth - actor.offsetLeft - actor.offsetWidth) / H;
  const ballRight = (stage.clientWidth - ball.offsetLeft - ball.offsetWidth) / H;
  const clamp = (v) => Math.max(0, Math.min(1, v));

  arrive(stage, {
    once: false,
    inset: () => inset * stage.clientHeight,
    runway: () => LEAD * actor.offsetWidth + ball.offsetWidth,
    onPlace(x, W, phase, home) {
      const spot = stage.clientWidth - ballRight * stage.clientHeight - ball.offsetWidth; // the ball's left edge at rest
      const lead = LEAD * W;
      let left = spot;
      if (phase === 'run') left = Math.min(spot, x + NOSE * W + lead);
      if (phase === 'leave') {
        // She sets off and the ball gets away from her again.
        const gap = spot - (home + NOSE * W);
        left = spot + (x - home) + (lead - gap) * N.ease(clamp((x - home) / (0.5 * W)));
      }
      // It bounces while it travels and settles as it nears its spot.
      const far = clamp(Math.abs(left - spot) / (1.4 * W));
      const hop = -0.34 * stage.clientHeight * far * Math.abs(Math.sin(Math.PI * left / (0.62 * W)));
      ball.style.transform = `translate(${(left - spot).toFixed(1)}px, ${hop.toFixed(1)}px)`;
      ball.style.visibility = 'visible';
    },
  });
}
