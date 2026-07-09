import { useEffect, useRef, useCallback } from 'react';
import { makeWordStream } from '../shared/fetchWords';
import { saveSession }    from '../shared/storage';

const FONT_SZ        = 26;   // px — must match TREADMILL_CSS font-size
const DECAY_RATE     = 20;   // exponential-decay constant (per second)
const SNAP_THRESHOLD = 0.01; // px — snap currentX to targetX below this delta
const CHAR_BUFFER    = 250;  // chars to keep rendered ahead of the cursor
const TRIM_BEHIND    = 50;   // prune spans more than this many chars behind cursor
const SESSION_WORDS  = 25;   // word boundary auto-save interval

interface TreadmillRefs {
  barEl:       HTMLDivElement;
  trackEl:     HTMLDivElement;
  statsEl:     HTMLDivElement;
  telemetryEl: HTMLDivElement; // TEMP DIAGNOSTIC — jitter investigation HUD, see tick()
  shadowRoot:  ShadowRoot;
}

// Engine holds only logical typing state — no animation fields.
// Physics state lives in hook-level refs so the persistent loop owns it
// exclusively and is never invalidated by engine resets.
interface Engine {
  text:        string;
  spans:       HTMLSpanElement[];
  spanOffset:  number;
  cursor:      number;
  charW:       number;
  wordBag:     () => string;
  correctKeys: number;
  totalKeys:   number;
  startTime:   number | null;
  wordsDone:   number;
  wordList:    string;
}

// ── Pure helpers (no React) ───────────────────────────────────────────────────

// getBoundingClientRect() almost never returns a whole number for real font
// metrics (e.g. 15.59375px). Rounding here means every downstream n * charW
// computation (span positions, computeTargetX) lands on an exact integer —
// no fractional cumulative drift across hundreds of characters, and no
// per-glyph sub-pixel rasterization shift as the track translates.
function measureChar(): number {
  const probe = document.createElement('span');
  Object.assign(probe.style, {
    font:       `${FONT_SZ}px 'Courier New', Courier, monospace`,
    position:   'fixed',
    top:        '-9999px',
    visibility: 'hidden',
    whiteSpace: 'pre',
  });
  probe.textContent = 'a';
  document.body.appendChild(probe);
  const w = probe.getBoundingClientRect().width;
  document.body.removeChild(probe);
  return Math.round(w);
}

// charW is forced onto every span as an explicit width (rather than letting
// each glyph's natural advance width determine layout) so the whole row sits
// on an exact integer-pixel grid — the font's own metrics no longer get a
// vote on character-cell width.
function makeSpan(ch: string, state: 'u' | 'a' | 't' | 'e', charW: number): HTMLSpanElement {
  const sp       = document.createElement('span');
  sp.className   = 'c';
  sp.dataset.s   = state;
  sp.style.width = `${charW}px`;
  // ' ' (non-breaking space) prevents inline-block collapse for space chars.
  // eng.text keeps ' ' so spacebar key comparison still works.
  sp.textContent = ch === ' ' ? ' ' : ch;
  return sp;
}

// One layout read per keypress (barEl.offsetWidth), never inside the rAF tick.
function computeTargetX(eng: Engine, barEl: HTMLDivElement): number {
  const relCursor = eng.cursor - eng.spanOffset;
  return barEl.offsetWidth / 2 - relCursor * eng.charW - eng.charW / 2;
}

// TEMP DIAGNOSTIC — Wayland DPR hypothesis test.
// devicePixelRatio-based snapping is mathematically correct, but on Wayland
// with fractional scaling the compositor can misreport what dpr actually is,
// making the snap land on the wrong physical grid. This version snaps to
// whole *logical* CSS pixels instead, bypassing dpr entirely. If jitter
// disappears with this in place, the bug is in what the platform reports for
// devicePixelRatio, not in the snapping math.
// Revert to the dpr-aware version once confirmed:
//   const dpr = window.devicePixelRatio || 1;
//   return Math.round(x * dpr) / dpr;
function snapToDevicePixel(x: number): number {
  return Math.round(x);
}

function appendText(eng: Engine, trackEl: HTMLDivElement, targetChars: number) {
  const frag = document.createDocumentFragment();
  let added  = 0;

  while (added < targetChars) {
    const sep   = eng.text.length > 0 ? ' ' : '';
    const word  = eng.wordBag();
    const chunk = sep + word;

    for (const ch of chunk) {
      const sp = makeSpan(ch, 'u', eng.charW);
      frag.appendChild(sp);
      eng.spans.push(sp);
    }

    eng.text += chunk;
    added    += chunk.length;
  }

  trackEl.appendChild(frag);
}

function trimSpans(eng: Engine) {
  const surplus = (eng.cursor - eng.spanOffset) - TRIM_BEHIND;
  if (surplus <= 0) return;
  const pruned = eng.spans.splice(0, surplus);
  for (const sp of pruned) sp.remove();
  eng.spanOffset += surplus;
}

function calcWpm(eng: Engine): number {
  if (!eng.startTime || eng.correctKeys === 0) return 0;
  return Math.round(eng.correctKeys / 5 / ((Date.now() - eng.startTime) / 60_000));
}

function calcAcc(eng: Engine): number {
  return eng.totalKeys === 0 ? 100 : Math.round((eng.correctKeys / eng.totalKeys) * 100);
}

function updateStats(eng: Engine, statsEl: HTMLDivElement) {
  statsEl.innerHTML = `<span>${calcWpm(eng)} wpm</span><span>${calcAcc(eng)}% acc</span>`;
}

async function autoSave(eng: Engine) {
  await saveSession({
    id:          crypto.randomUUID(),
    timestamp:   Date.now(),
    wpm:         calcWpm(eng),
    accuracy:    calcAcc(eng),
    durationSec: eng.startTime ? Math.round((Date.now() - eng.startTime) / 1000) : 0,
    wordList:    eng.wordList,
  });
}

// ── Hook ──────────────────────────────────────────────────────────────────────

export function useTreadmill(refs: TreadmillRefs | null): {
  resetEngine: (words: string[], wordList: string) => void;
} {
  const engRef = useRef<Engine | null>(null);

  // ── Physics refs — owned exclusively by the persistent rAF loop ─────────────
  // Stored outside the Engine so they survive engine resets and the loop
  // never needs to be restarted. There is exactly one loop per component mount.
  const targetXRef      = useRef(0);   // desired track position (set by keydown)
  const currentXRef     = useRef(0);   // actual rendered position (set by loop)
  const rafIdRef        = useRef(0);   // rAF handle — used only for cleanup on unmount
  const lastTimeRef     = useRef(0);   // performance.now() of the previous tick
  const accumulatorRef  = useRef(0);   // leftover real time (s) not yet consumed by a fixed step
  const frameCountRef   = useRef(0);   // TEMP DIAGNOSTIC — frame index shown on the telemetry HUD

  // TEMP DIAGNOSTIC — oscillation trap. Legitimate motion always moves
  // *toward* targetXRef.current and never overshoots it — true for forward
  // typing (target moves further away, current chases it down), backspace
  // (target moves back, current eases up to meet it), and ordinary
  // mid-decay settling alike. A simpler "did snappedX go up" check can't
  // tell a real math bug apart from ordinary backward easing after
  // backspace — verified by testing: backspace's own per-frame backward
  // step is only a few px, the same order of magnitude as a hypothetical
  // micro-stutter, so a magnitude threshold false-trips on it immediately.
  // Comparing distance-to-target instead of raw direction is the invariant
  // that's actually unique to a bug: correct decay can only shrink
  // |target - current| every step, never grow it, no matter which way
  // target or current is moving.
  const oscillationTrippedRef = useRef(false); // latches permanently once tripped
  const OSCILLATION_EPSILON   = 1e-6; // px — floating-point noise tolerance only

  // Fixed-timestep physics: Wayland/Chromium rAF delivery can be unevenly
  // paced frame-to-frame, especially on high-refresh displays. Feeding that
  // raw, noisy elapsed time straight into the decay exponent makes every
  // step size as noisy as the frame arrivals themselves. Decoupling
  // simulation from render clock — always advancing in identical FIXED_DT
  // increments, however ragged the real frame timing is — removes frame
  // pacing as a variable from the physics entirely. The transform is still
  // painted once per actual rendered frame, at native refresh rate.
  const FIXED_DT = 1 / 120; // seconds

  // ── Single persistent game loop — one per component lifetime ────────────────
  useEffect(() => {
    if (!refs) return;
    const { trackEl, telemetryEl } = refs;

    function tick(now: DOMHighResTimeStamp) {
      // Real elapsed time since the last *rendered* frame; capped at 100 ms
      // to absorb tab-switch / visibility gaps. On the very first tick
      // lastTimeRef = 0, so this is 0 (no movement that frame).
      const frameTime = lastTimeRef.current > 0
        ? Math.min((now - lastTimeRef.current) / 1000, 0.1)
        : 0;
      lastTimeRef.current = now;
      accumulatorRef.current += frameTime;

      const prevX = currentXRef.current;

      // TEMP DIAGNOSTIC — captured the instant the oscillation trap fires,
      // inside the loop below, so the alarm can report the exact before/
      // after/target values for that step rather than only the end-of-frame
      // position.
      let oscillationEvent: { before: number; after: number; target: number } | null = null;

      // Drain the accumulator in fixed-size steps — 0, 1, or several per
      // rendered frame depending on how much real time has actually passed.
      while (accumulatorRef.current >= FIXED_DT) {
        accumulatorRef.current -= FIXED_DT;

        const target  = targetXRef.current;
        const before  = currentXRef.current;
        const delta   = target - before;

        const after = Math.abs(delta) < SNAP_THRESHOLD
          // Sub-pixel: snap once and stop stepping until targetX changes again.
          ? target
          // Exponential decay over a constant step — frame-pacing-proof.
          // after must be a convex combination of before/target (weights
          // exp_term/1-exp_term) so it can never land on the far side of
          // target from before. target - delta*exp_term is that combination;
          // target + delta*exp_term (the previous, buggy version) instead
          // reflects across target every step — verified empirically via a
          // tick-by-tick trace showing current crossing clean through a
          // *fixed* target and back out the other side.
          : target - delta * Math.exp(-DECAY_RATE * FIXED_DT);

        // TEMP DIAGNOSTIC — oscillation trap (see OSCILLATION_EPSILON
        // comment above for why this checks distance-to-target rather than
        // raw direction/magnitude).
        if (!oscillationTrippedRef.current && !oscillationEvent) {
          const distBefore = Math.abs(target - before);
          const distAfter  = Math.abs(target - after);
          if (distAfter > distBefore + OSCILLATION_EPSILON) {
            oscillationEvent = { before, after, target };
          }
        }

        currentXRef.current = after;
      }

      const snappedX = snapToDevicePixel(currentXRef.current);

      if (currentXRef.current !== prevX) {
        trackEl.style.transform = `translate3d(${snappedX}px,0,0)`;
      }

      // TEMP DIAGNOSTIC — jitter investigation HUD. Written unconditionally,
      // every single tick, regardless of whether the position changed —
      // until the trap fires, at which point it freezes permanently.
      if (oscillationEvent && !oscillationTrippedRef.current) {
        oscillationTrippedRef.current = true;
        telemetryEl.style.backgroundColor = '#ff0000';
        telemetryEl.textContent =
          `🚨 OSCILLATION DETECTED: jumped from ` +
          `${snapToDevicePixel(oscillationEvent.before)} to ${snapToDevicePixel(oscillationEvent.after)}!\n` +
          `(distance to target grew — target was ${oscillationEvent.target.toFixed(4)})\n\n` +
          `frame    ${frameCountRef.current}\n` +
          `dt       ${(frameTime * 1000).toFixed(2)} ms\n` +
          `currentX ${currentXRef.current.toFixed(4)}\n` +
          `dpr      ${window.devicePixelRatio}`;
      } else if (!oscillationTrippedRef.current) {
        frameCountRef.current++;
        telemetryEl.textContent =
          `frame    ${frameCountRef.current}\n` +
          `dt       ${(frameTime * 1000).toFixed(2)} ms\n` +
          `currentX ${currentXRef.current.toFixed(4)}\n` +
          `snappedX ${snappedX}\n` +
          `dpr      ${window.devicePixelRatio}`;
      }
      // else: already tripped on an earlier frame — frozen, untouched.

      // Always reschedule — this loop never exits on its own.
      rafIdRef.current = requestAnimationFrame(tick);
    }

    rafIdRef.current = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafIdRef.current);
      lastTimeRef.current = 0;
      accumulatorRef.current = 0;
      frameCountRef.current = 0;
      oscillationTrippedRef.current = false;
    };
  }, [refs]); // runs exactly once: null → TreadmillRefs

  // ── Engine reset ────────────────────────────────────────────────────────────
  const resetEngine = useCallback(
    (words: string[], wordList: string) => {
      if (!refs || !words.length) return;
      const { barEl, trackEl, statsEl } = refs;

      trackEl.innerHTML = '';

      const charW = measureChar();
      const eng: Engine = {
        text:        '',
        spans:       [],
        spanOffset:  0,
        cursor:      0,
        charW,
        wordBag:     makeWordStream(words),
        correctKeys: 0,
        totalKeys:   0,
        startTime:   null,
        wordsDone:   0,
        wordList,
      };
      engRef.current = eng;

      // Compute the initial track position and snap both refs to it so the
      // persistent loop sees no delta and writes nothing until the first keypress.
      const tx = computeTargetX(eng, barEl);
      targetXRef.current     = tx;
      currentXRef.current    = tx;
      lastTimeRef.current    = 0; // reset dt so the next animation starts fresh
      accumulatorRef.current = 0;

      // Write directly here too so there's no 1-frame gap before the loop fires.
      trackEl.style.transition = 'none';
      trackEl.style.transform  = `translate3d(${snapToDevicePixel(tx)}px,0,0)`;

      appendText(eng, trackEl, CHAR_BUFFER);
      eng.spans[0].dataset.s = 'a';

      updateStats(eng, statsEl);
    },
    [refs],
  );

  // ── Keydown handler ─────────────────────────────────────────────────────────
  const handleKey = useCallback(
    (e: KeyboardEvent) => {
      const eng = engRef.current;
      if (!refs || !eng) return;
      if (e.ctrlKey || e.altKey || e.metaKey) return;

      const { barEl, trackEl, statsEl } = refs;

      // ── Backspace: retreat cursor ────────────────────────────────────────────
      if (e.key === 'Backspace') {
        e.preventDefault();
        e.stopPropagation();

        if (eng.cursor <= eng.spanOffset) return;

        const curSp = eng.spans[eng.cursor - eng.spanOffset];
        if (curSp) curSp.dataset.s = 'u';

        eng.cursor--;
        eng.spans[eng.cursor - eng.spanOffset].dataset.s = 'a';

        // Span colors updated instantly. Tell the loop where to animate to.
        targetXRef.current = computeTargetX(eng, barEl);
        return;
      }

      // ── Printable characters: always advance ─────────────────────────────────
      if (e.key.length !== 1) return;

      e.preventDefault();
      e.stopPropagation();

      const sp = eng.spans[eng.cursor - eng.spanOffset];
      if (!sp) return;

      if (!eng.startTime) eng.startTime = Date.now();
      eng.totalKeys++;

      // Span color updates are synchronous — they happen before the next rAF tick.
      if (e.key === eng.text[eng.cursor]) {
        sp.dataset.s = 't';
        eng.correctKeys++;
        if (e.key === ' ') {
          eng.wordsDone++;
          if (eng.wordsDone % SESSION_WORDS === 0) void autoSave(eng);
        }
      } else {
        sp.dataset.s = 'e';
      }

      eng.cursor++;

      if (eng.text.length - eng.cursor < CHAR_BUFFER) appendText(eng, trackEl, CHAR_BUFFER);
      trimSpans(eng);

      eng.spans[eng.cursor - eng.spanOffset].dataset.s = 'a';

      // Span colors updated instantly. Tell the loop where to animate to.
      // This is the only animation-related line in the entire keydown handler.
      targetXRef.current = computeTargetX(eng, barEl);

      updateStats(eng, statsEl);
    },
    [refs],
  );

  useEffect(() => {
    document.addEventListener('keydown', handleKey, true);
    return () => document.removeEventListener('keydown', handleKey, true);
  }, [handleKey]);

  return { resetEngine };
}
