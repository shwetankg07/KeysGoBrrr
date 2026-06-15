import { useEffect, useRef, useCallback } from 'react';
import { makeWordStream } from '../shared/fetchWords';
import { saveSession }    from '../shared/storage';

const FONT_SZ       = 26;    // px — must match TREADMILL_CSS font-size
const LERP_FACTOR   = 0.3;   // fraction of remaining distance closed per 60fps frame
const LERP_SNAP     = 0.5;   // px — below this delta, snap and stop the loop
const CHAR_BUFFER   = 250;   // chars to keep rendered ahead of the cursor
const TRIM_BEHIND   = 50;    // prune spans more than this many chars behind cursor
const SESSION_WORDS = 25;    // word boundary auto-save interval

interface TreadmillRefs {
  barEl:      HTMLDivElement;
  trackEl:    HTMLDivElement;
  statsEl:    HTMLDivElement;
  shadowRoot: ShadowRoot;
}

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
  // ── Visual state (owned by the rAF loop) ──────────────────────────────────
  targetX:     number;  // where the track should end up (set on every cursor change)
  currentX:    number;  // where the track is right now (interpolated each frame)
  rafId:       number;  // 0 = loop stopped, >0 = pending requestAnimationFrame id
}

// ── Pure helpers (no React) ───────────────────────────────────────────────────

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
  return w;
}

function makeSpan(ch: string, state: 'u' | 'a' | 't' | 'e'): HTMLSpanElement {
  const sp     = document.createElement('span');
  sp.className = 'c';
  sp.dataset.s = state;
  // ' ' (non-breaking space) prevents inline-block collapse for space chars.
  // eng.text keeps ' ' so spacebar key comparison still works.
  sp.textContent = ch === ' ' ? ' ' : ch;
  return sp;
}

// Compute where the track must sit for the cursor character to be dead-center.
// Reads barEl.offsetWidth — call from keydown (one layout read per keypress),
// never from inside the rAF tick to avoid forced layout per frame.
function computeTargetX(eng: Engine, barEl: HTMLDivElement): number {
  const relCursor = eng.cursor - eng.spanOffset;
  return barEl.offsetWidth / 2 - relCursor * eng.charW - eng.charW / 2;
}

// Start the LERP loop if it isn't already running.
// If it IS running, updating eng.targetX is enough — the existing tick will
// chase the new value on its next frame without a restart.
function startRaf(eng: Engine, trackEl: HTMLDivElement) {
  if (eng.rafId) return;

  function tick() {
    const delta = eng.targetX - eng.currentX;

    if (Math.abs(delta) < LERP_SNAP) {
      // Sub-pixel: snap, write once, stop the loop.
      eng.currentX = eng.targetX;
      trackEl.style.transform = `translateX(${eng.currentX}px)`;
      eng.rafId = 0;
      return;
    }

    eng.currentX += delta * LERP_FACTOR;
    trackEl.style.transform = `translateX(${eng.currentX}px)`;
    eng.rafId = requestAnimationFrame(tick);
  }

  eng.rafId = requestAnimationFrame(tick);
}

function stopRaf(eng: Engine) {
  if (eng.rafId) {
    cancelAnimationFrame(eng.rafId);
    eng.rafId = 0;
  }
}

// Append words until at least `targetChars` new characters have been added.
// Words/quotes are always completed in full — never a mid-word cut.
// Uses a DocumentFragment so the single reflow happens on trackEl.appendChild.
function appendText(eng: Engine, trackEl: HTMLDivElement, targetChars: number) {
  const frag = document.createDocumentFragment();
  let added  = 0;

  while (added < targetChars) {
    const sep   = eng.text.length > 0 ? ' ' : '';
    const word  = eng.wordBag();
    const chunk = sep + word;

    for (const ch of chunk) {
      const sp = makeSpan(ch, 'u');
      frag.appendChild(sp);
      eng.spans.push(sp);
    }

    eng.text += chunk;
    added    += chunk.length;
  }

  trackEl.appendChild(frag);
}

// Remove spans that have scrolled far enough left to never be visible again.
// Adjusts spanOffset so all cursor → span index lookups remain correct.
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

  // Cancel any rAF still running when the component unmounts.
  useEffect(() => {
    return () => { if (engRef.current) stopRaf(engRef.current); };
  }, []);

  const resetEngine = useCallback(
    (words: string[], wordList: string) => {
      if (!refs || !words.length) return;
      const { barEl, trackEl, statsEl } = refs;

      // Stop the outgoing engine's loop before replacing it.
      if (engRef.current) stopRaf(engRef.current);
      trackEl.innerHTML = '';

      const initialX = barEl.offsetWidth / 2 - /* relCursor=0 */ 0 - measureChar() / 2;

      const eng: Engine = {
        text:        '',
        spans:       [],
        spanOffset:  0,
        cursor:      0,
        charW:       measureChar(),
        wordBag:     makeWordStream(words),
        correctKeys: 0,
        totalKeys:   0,
        startTime:   null,
        wordsDone:   0,
        wordList,
        targetX:     initialX,
        currentX:    initialX,
        rafId:       0,
      };
      engRef.current = eng;

      // Recompute with the real charW now that the engine is built.
      const tx = computeTargetX(eng, barEl);
      eng.targetX = tx;
      eng.currentX = tx;

      appendText(eng, trackEl, CHAR_BUFFER);
      eng.spans[0].dataset.s = 'a';

      // Apply position instantly (no animation on reset) and clear any
      // CSS transition that may have been left on the element.
      trackEl.style.transition = 'none';
      trackEl.style.transform  = `translateX(${tx}px)`;

      updateStats(eng, statsEl);
      // rAF loop stays dormant until the first keypress.
    },
    [refs],
  );

  const handleKey = useCallback(
    (e: KeyboardEvent) => {
      const eng = engRef.current;
      if (!refs || !eng) return;
      if (e.ctrlKey || e.altKey || e.metaKey) return;

      const { barEl, trackEl, statsEl } = refs;

      // ── Backspace: retreat cursor ──────────────────────────────────────────
      if (e.key === 'Backspace') {
        e.preventDefault();
        e.stopPropagation();

        if (eng.cursor <= eng.spanOffset) return; // at the trim boundary, can't go back

        const curSp = eng.spans[eng.cursor - eng.spanOffset];
        if (curSp) curSp.dataset.s = 'u';

        eng.cursor--;
        eng.spans[eng.cursor - eng.spanOffset].dataset.s = 'a';

        // Span states updated instantly ↑. Now schedule the visual position.
        eng.targetX = computeTargetX(eng, barEl);
        startRaf(eng, trackEl);
        return;
      }

      // ── Printable characters: always advance ──────────────────────────────
      if (e.key.length !== 1) return;

      e.preventDefault();
      e.stopPropagation();

      const sp = eng.spans[eng.cursor - eng.spanOffset];
      if (!sp) return;

      if (!eng.startTime) eng.startTime = Date.now();
      eng.totalKeys++;

      // Span color update is instant — happens before the rAF fires.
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

      // Span states updated instantly ↑. Schedule the visual slide.
      eng.targetX = computeTargetX(eng, barEl);
      startRaf(eng, trackEl);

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
