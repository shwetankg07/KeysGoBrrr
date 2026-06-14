/* Treadmill Typer — content.js */
(function () {
  'use strict';

  // ── CONFIG ────────────────────────────────────────────────────────────────────
  // Toggle between 'white' (video black-bar) and 'black' (light pages).
  const COLOR   = 'white';
  const FONT_SZ = 26;   // px
  const BAR_H   = 44;   // px — overlay height
  const EASE_MS = 65;   // ms — slide animation per keystroke
  const REFILL  = 200;  // chars remaining before appending more text

  // ── WORD POOL (50 common words, loops & re-shuffles infinitely) ───────────────
  const WORDS = [
    'the','be','to','of','and','a','in','that','have','it',
    'for','not','on','with','he','as','you','do','at','this',
    'but','his','by','from','they','we','say','her','she','or',
    'an','will','my','one','all','would','there','their','what','so',
    'up','out','if','about','who','get','which','go','me','when'
  ];

  // ── STATE ─────────────────────────────────────────────────────────────────────
  let text   = '';   // full char sequence built so far
  let spans  = [];   // DOM <span> per char, parallel to text[]
  let cursor = 0;    // index of char to type next
  let charW  = 0;    // monospace char width in px (measured once)
  let bag    = [];   // shuffled draw pile
  let flashT = null; // wrong-key flash timeout handle

  // ── STYLE INJECTION ───────────────────────────────────────────────────────────
  const css = document.createElement('style');
  css.textContent = `
    #tm-bar {
      position: fixed; bottom: 0; left: 0;
      width: 100%; height: ${BAR_H}px;
      background: transparent;
      overflow: hidden;
      z-index: 2147483647;
      pointer-events: none;
      display: flex;
      align-items: center;
    }
    #tm-track {
      position: relative;
      white-space: nowrap;
      will-change: transform;
      font-family: 'Courier New', Courier, monospace;
      font-size: ${FONT_SZ}px;
      line-height: 1;
    }
    /* base — typed chars */
    .t { display: inline-block; color: ${COLOR}; opacity: .22; }
    /* upcoming — not yet reached */
    .t.u { opacity: .65; }
    /* active — the locked center char */
    .t.a { opacity: 1; border-bottom: 2px solid ${COLOR}; }
    /* wrong-key flash */
    .t.x { color: #ff3030 !important; opacity: 1; }
  `;
  document.head.appendChild(css);

  // ── DOM ───────────────────────────────────────────────────────────────────────
  const bar   = document.createElement('div');
  bar.id      = 'tm-bar';
  const track = document.createElement('div');
  track.id    = 'tm-track';
  bar.appendChild(track);
  document.body.appendChild(bar);

  // ── HELPERS ───────────────────────────────────────────────────────────────────
  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = (Math.random() * (i + 1)) | 0;
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function nextWord() {
    if (!bag.length) bag = shuffle(WORDS);
    return bag.pop();
  }

  // Measure one monospace character width at our font settings.
  function measureChar() {
    const probe = document.createElement('span');
    Object.assign(probe.style, {
      font: `${FONT_SZ}px 'Courier New', Courier, monospace`,
      position: 'fixed', top: '-9999px', visibility: 'hidden', whiteSpace: 'pre',
    });
    probe.textContent = 'a';
    document.body.appendChild(probe);
    charW = probe.getBoundingClientRect().width;
    document.body.removeChild(probe);
  }

  // Append `wordCount` words as spans to the track.
  function addText(wordCount) {
    let chunk = '';
    for (let i = 0; i < wordCount; i++) {
      // Insert a separator space between words (and before the first word of a
      // subsequent batch, to join cleanly with the previous tail).
      if (text.length + chunk.length) chunk += ' ';
      chunk += nextWord();
    }

    for (const ch of chunk) {
      const sp     = document.createElement('span');
      // Spaces are rendered as non-breaking spaces so they hold their width;
      // their opacity doesn't matter visually — only the gap is seen.
      sp.className  = ch === ' ' ? 't' : 't u';
      sp.textContent = ch === ' ' ? ' ' : ch;
      track.appendChild(sp);
      spans.push(sp);
    }
    text += chunk;
  }

  // Translate the track so that spans[cursor] sits dead-center in the bar.
  // All chars are the same width (monospace), so offset = index * charW.
  function slide() {
    const tx = bar.offsetWidth / 2 - cursor * charW - charW / 2;
    track.style.transform = `translateX(${Math.round(tx)}px)`;
  }

  // ── KEY HANDLER ───────────────────────────────────────────────────────────────
  // Capture phase so we intercept before YouTube and other SPA listeners.
  document.addEventListener('keydown', (e) => {
    // Let modifier combos (Ctrl+R, Cmd+L, etc.) pass through untouched.
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    // Only handle printable single characters (letters, digits, space, punct).
    if (e.key.length !== 1) return;

    // Claim this event — suppresses spacebar scroll, YouTube shortcuts, etc.
    e.preventDefault();
    e.stopPropagation();

    const sp = spans[cursor];
    if (!sp) return;

    if (e.key === text[cursor]) {
      // ✓ Correct keystroke — advance cursor, slide track.
      sp.className = 't';   // mark as typed (dim)
      cursor++;

      if (text.length - cursor < REFILL) addText(150);

      spans[cursor].className = 't a';  // mark new active char
      track.style.transition  = `transform ${EASE_MS}ms linear`;
      slide();

    } else {
      // ✗ Wrong keystroke — brief red flash, cursor stays.
      if (flashT) clearTimeout(flashT);
      sp.classList.add('x');
      flashT = setTimeout(() => sp.classList.remove('x'), 180);
    }
  }, /* capture */ true);

  // ── INIT ──────────────────────────────────────────────────────────────────────
  measureChar();
  addText(250);               // pre-generate ~250 words of text
  spans[0].className = 't a'; // mark first char active

  // Position without animation on load, then unlock transitions.
  track.style.transition = 'none';
  slide();
  requestAnimationFrame(() => {
    track.style.transition = `transform ${EASE_MS}ms linear`;
  });

})();
