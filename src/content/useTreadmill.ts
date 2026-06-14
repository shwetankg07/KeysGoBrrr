import { useEffect, useRef, useCallback } from 'react';
import { makeWordStream } from '../shared/fetchWords';
import { saveSession }    from '../shared/storage';

const FONT_SZ       = 26;   // px — must match TREADMILL_CSS font-size
const EASE_MS       = 65;   // translateX transition speed
const REFILL        = 200;  // chars ahead before appending more
const SESSION_WORDS = 25;   // word boundary auto-save interval

interface TreadmillRefs {
  barEl:      HTMLDivElement;
  trackEl:    HTMLDivElement;
  statsEl:    HTMLDivElement;
  shadowRoot: ShadowRoot;
}

interface Engine {
  text:        string;
  spans:       HTMLSpanElement[];
  cursor:      number;
  charW:       number;
  wordBag:     () => string;
  correctKeys: number;
  totalKeys:   number;
  startTime:   number | null;
  flashTimer:  ReturnType<typeof setTimeout> | null;
  wordsDone:   number;
  wordList:    string;  // stored on the engine so autoSave never needs a closure param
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

function makeSpan(ch: string, state: 'u' | 'a' | 't'): HTMLSpanElement {
  const sp     = document.createElement('span');
  sp.className = 'c';
  sp.dataset.s = state;
  // ' ' (non-breaking space) guarantees a fixed, collapsible-proof width
  // inside an inline-block span regardless of the parent's white-space mode.
  sp.textContent = ch === ' ' ? ' ' : ch;
  return sp;
}

function slide(eng: Engine, barEl: HTMLDivElement, trackEl: HTMLDivElement, animated: boolean) {
  const tx = barEl.offsetWidth / 2 - eng.cursor * eng.charW - eng.charW / 2;
  trackEl.style.transition = animated ? `transform ${EASE_MS}ms linear` : 'none';
  trackEl.style.transform  = `translateX(${Math.round(tx)}px)`;
}

function appendText(eng: Engine, trackEl: HTMLDivElement, wordCount: number) {
  let chunk = '';
  for (let i = 0; i < wordCount; i++) {
    if (eng.text.length + chunk.length) chunk += ' ';
    chunk += eng.wordBag();
  }
  for (const ch of chunk) {
    const sp = makeSpan(ch, 'u'); // spaces and letters both start as upcoming
    trackEl.appendChild(sp);
    eng.spans.push(sp);
  }
  eng.text += chunk;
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

/**
 * Manages the imperative treadmill engine.
 *
 * The hook intentionally owns NO word-list or theme state — both are driven
 * from outside via the returned `resetEngine` callback and direct DOM mutations
 * on the Shadow DOM refs. This keeps the engine reset path explicit and
 * prevents unrelated state changes from wiping typing progress.
 */
export function useTreadmill(refs: TreadmillRefs | null): {
  resetEngine: (words: string[], wordList: string) => void;
} {
  const engRef = useRef<Engine | null>(null);

  /**
   * Tear down any running engine and start fresh with a new word pool.
   * Safe to call at any time; clears the pending flash timer so no stale
   * class mutation fires after the spans are removed.
   */
  const resetEngine = useCallback(
    (words: string[], wordList: string) => {
      if (!refs || !words.length) return;
      const { barEl, trackEl, statsEl } = refs;

      // Cancel any in-flight flash from the previous engine.
      if (engRef.current?.flashTimer) clearTimeout(engRef.current.flashTimer);
      trackEl.innerHTML = '';

      const eng: Engine = {
        text:        '',
        spans:       [],
        cursor:      0,
        charW:       measureChar(),
        wordBag:     makeWordStream(words),
        correctKeys: 0,
        totalKeys:   0,
        startTime:   null,
        flashTimer:  null,
        wordsDone:   0,
        wordList,
      };
      engRef.current = eng;

      appendText(eng, trackEl, 250);
      eng.spans[0].dataset.s = 'a';

      // Position without animation, then unlock transition for subsequent slides.
      slide(eng, barEl, trackEl, false);
      requestAnimationFrame(() => {
        trackEl.style.transition = `transform ${EASE_MS}ms linear`;
      });

      updateStats(eng, statsEl);
    },
    [refs],
  );

  // Global keydown — capture phase so we intercept before YouTube et al.
  const handleKey = useCallback(
    (e: KeyboardEvent) => {
      const eng = engRef.current;
      if (!refs || !eng) return;
      if (e.ctrlKey || e.altKey || e.metaKey || e.key.length !== 1) return;

      e.preventDefault();
      e.stopPropagation();

      const { barEl, trackEl, statsEl } = refs;
      const sp = eng.spans[eng.cursor];
      if (!sp) return;

      if (e.key === eng.text[eng.cursor]) {
        // ✓ Correct keystroke
        sp.dataset.s = 't';
        eng.cursor++;
        eng.correctKeys++;
        eng.totalKeys++;
        if (!eng.startTime) eng.startTime = Date.now();

        if (e.key === ' ') {
          eng.wordsDone++;
          if (eng.wordsDone % SESSION_WORDS === 0) void autoSave(eng);
        }

        if (eng.text.length - eng.cursor < REFILL) appendText(eng, trackEl, 150);

        eng.spans[eng.cursor].dataset.s = 'a';
        slide(eng, barEl, trackEl, true);
        updateStats(eng, statsEl);

      } else {
        // ✗ Wrong — brief red flash, no advance
        eng.totalKeys++;
        if (eng.flashTimer) clearTimeout(eng.flashTimer);
        sp.dataset.s   = 'x';
        eng.flashTimer = setTimeout(() => { sp.dataset.s = 'a'; }, 180);
        updateStats(eng, statsEl);
      }
    },
    [refs],
  );

  useEffect(() => {
    document.addEventListener('keydown', handleKey, true);
    return () => document.removeEventListener('keydown', handleKey, true);
  }, [handleKey]);

  return { resetEngine };
}
