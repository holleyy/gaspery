// @ts-nocheck
/* Home: Nomi runs in from behind the rail, slows to a walk and stands on the
   masthead's hairline.

   Once per visit: after the first arrival in a tab she is simply there, so
   coming back to the home page is not a show every time. A click sends her
   round again and a hover wags her tail. She stands still for anyone who has
   asked for reduced motion. The page prints her standing at build time
   (Nomi.astro), so this only ever adds movement to a dog that is already
   drawn. */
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

export function arrive(stage) {
  const actor = stage.querySelector('.nomi-actor');
  const svg = stage.querySelector('svg');
  if (!actor || !svg) return;
  const m = N.mount(svg);
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let busy = false;

  /* The stylesheet stands her at the right-hand end; from here on this
     script places her, measured from the left. */
  stage.classList.add('is-live');
  const place = (x) => { actor.style.transform = `translateX(${x.toFixed(1)}px)`; };
  const rest = () => { place(stage.clientWidth - actor.offsetWidth); m.draw(N.STAND); actor.style.visibility = 'visible'; };

  function wag() {
    busy = true;
    let t = 0;
    const T = 1.4;
    loop((dt) => {
      t += dt;
      if (t >= T) { m.draw(N.STAND); busy = false; return false; }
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
    const end = stage.clientWidth - W;
    const vg = N.RUN.stride * sc / PG;
    const vw = N.STRIDE * sc / PW;
    const TB = 0.55;
    const TC = PW * 2;
    const TD = 0.45;
    const tail = TB * (vg + vw) / 2 + TC * vw + TD * vw / 2;
    const TA = Math.max(0.3, (end + W + 8 - tail) / vg);
    let x = end - tail - TA * vg;
    let t = 0;
    let tg = 0;
    let tw = 0.1;
    place(x); m.draw(N.CYCLES.gallop(0)); actor.style.visibility = 'visible';
    loop((dt) => {
      t += dt; tg += dt / PG; tw += dt / PW;
      let P;
      let v;
      let k;
      if (t < TA) { v = vg; P = N.CYCLES.gallop(tg); }
      else if (t < TA + TB) { k = N.ease((t - TA) / TB); v = vg + (vw - vg) * k; P = N.mix(N.CYCLES.gallop(tg), N.CYCLES.walk(tw), k); }
      else if (t < TA + TB + TC) { v = vw; P = N.CYCLES.walk(tw); }
      else if (t < TA + TB + TC + TD) { k = N.ease((t - TA - TB - TC) / TD); v = vw * (1 - k); P = N.mix(N.CYCLES.walk(tw), N.STAND, k); }
      else { rest(); remember(); wag(); return false; }
      x += v * dt; place(x); m.draw(P);
    });
  }

  function leave() {
    busy = true;
    const W = actor.offsetWidth;
    const sc = W / 800;
    const vg = N.RUN.stride * sc / PG;
    let x = stage.clientWidth - W;
    let t = 0;
    let tg = 0.5;
    loop((dt) => {
      t += dt; tg += dt / PG;
      const k = N.ease(Math.min(1, t / 0.3));
      x += vg * k * dt; place(x); m.draw(N.mix(N.STAND, N.CYCLES.gallop(tg), k));
      if (x > stage.clientWidth + 12) { run(); return false; }
    });
  }

  if (still) { rest(); return; }
  if (seen()) rest(); else run();
  svg.addEventListener('click', () => { if (!busy) leave(); });
  svg.addEventListener('mouseenter', () => { if (!busy) wag(); });
  window.addEventListener('resize', () => { if (!busy) rest(); });
}
