import { r as reactExports, c as createRoot, j as jsxRuntimeExports, R as React } from './client-2fZS0xvb.js';
import { b as saveSession, g as getSettings } from './storage-Bq9HwMKl.js';
import { m as makeWordStream, f as fetchWordList } from './fetchWords-Dd_WHTY-.js';

const THEME_COLORS = {
  dracula: {
    bg: "#282a36",
    primary: "#bd93f9",
    sub: "#6272a4",
    text: "#f8f8f2",
    error: "#ff5555"
  },
  catppuccin: {
    bg: "#1e1e2e",
    primary: "#cba6f7",
    sub: "#585b70",
    text: "#cdd6f4",
    error: "#f38ba8"
  },
  tokyo_night: {
    bg: "#1a1b26",
    primary: "#7aa2f7",
    sub: "#565f89",
    text: "#a9b1d6",
    error: "#f7768e"
  },
  nord: {
    bg: "#2e3440",
    primary: "#88c0d0",
    sub: "#4c566a",
    text: "#eceff4",
    error: "#bf616a"
  },
  monokai: {
    bg: "#272822",
    primary: "#a6e22e",
    sub: "#75715e",
    text: "#f8f8f2",
    error: "#f92672"
  },
  serika_dark: {
    bg: "#323437",
    primary: "#e2b714",
    sub: "#646669",
    text: "#d1d0c5",
    error: "#ca4754"
  },
  carbon: {
    bg: "#313131",
    primary: "#f66e0d",
    sub: "#616161",
    text: "#f5e6c8",
    error: "#f44c7f"
  },
  matrix: {
    bg: "#000000",
    primary: "#15ff00",
    sub: "#006500",
    text: "#d1ffcd",
    error: "#da3333"
  },
  botanical: {
    bg: "#7b9c98",
    primary: "#eaf1f3",
    sub: "#495e5b",
    text: "#eaf1f3",
    error: "#f4cf8f"
  },
  "8008": {
    bg: "#333a45",
    primary: "#f44c7f",
    sub: "#939ea7",
    text: "#e9ecf0",
    error: "#ffb86c"
  }
};
const FALLBACK = {
  bg: "#1a1a2e",
  primary: "#e94560",
  sub: "#888888",
  text: "#ffffff",
  error: "#ff3030"
};
function fetchTheme(name) {
  return THEME_COLORS[name] ?? FALLBACK;
}
function applyTheme(el, vars) {
  el.style.setProperty("--tm-bg", vars.bg);
  el.style.setProperty("--tm-text", vars.text);
  el.style.setProperty("--tm-sub", vars.sub);
  el.style.setProperty("--tm-primary", vars.primary);
  el.style.setProperty("--tm-error", vars.error);
}

const FONT_SZ = 26;
const LERP_FACTOR = 0.3;
const LERP_SNAP = 0.5;
const CHAR_BUFFER = 250;
const TRIM_BEHIND = 50;
const SESSION_WORDS = 25;
function measureChar() {
  const probe = document.createElement("span");
  Object.assign(probe.style, {
    font: `${FONT_SZ}px 'Courier New', Courier, monospace`,
    position: "fixed",
    top: "-9999px",
    visibility: "hidden",
    whiteSpace: "pre"
  });
  probe.textContent = "a";
  document.body.appendChild(probe);
  const w = probe.getBoundingClientRect().width;
  document.body.removeChild(probe);
  return w;
}
function makeSpan(ch, state) {
  const sp = document.createElement("span");
  sp.className = "c";
  sp.dataset.s = state;
  sp.textContent = ch === " " ? " " : ch;
  return sp;
}
function computeTargetX(eng, barEl) {
  const relCursor = eng.cursor - eng.spanOffset;
  return barEl.offsetWidth / 2 - relCursor * eng.charW - eng.charW / 2;
}
function startRaf(eng, trackEl) {
  if (eng.rafId) return;
  function tick() {
    const delta = eng.targetX - eng.currentX;
    if (Math.abs(delta) < LERP_SNAP) {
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
function stopRaf(eng) {
  if (eng.rafId) {
    cancelAnimationFrame(eng.rafId);
    eng.rafId = 0;
  }
}
function appendText(eng, trackEl, targetChars) {
  const frag = document.createDocumentFragment();
  let added = 0;
  while (added < targetChars) {
    const sep = eng.text.length > 0 ? " " : "";
    const word = eng.wordBag();
    const chunk = sep + word;
    for (const ch of chunk) {
      const sp = makeSpan(ch, "u");
      frag.appendChild(sp);
      eng.spans.push(sp);
    }
    eng.text += chunk;
    added += chunk.length;
  }
  trackEl.appendChild(frag);
}
function trimSpans(eng) {
  const surplus = eng.cursor - eng.spanOffset - TRIM_BEHIND;
  if (surplus <= 0) return;
  const pruned = eng.spans.splice(0, surplus);
  for (const sp of pruned) sp.remove();
  eng.spanOffset += surplus;
}
function calcWpm(eng) {
  if (!eng.startTime || eng.correctKeys === 0) return 0;
  return Math.round(eng.correctKeys / 5 / ((Date.now() - eng.startTime) / 6e4));
}
function calcAcc(eng) {
  return eng.totalKeys === 0 ? 100 : Math.round(eng.correctKeys / eng.totalKeys * 100);
}
function updateStats(eng, statsEl) {
  statsEl.innerHTML = `<span>${calcWpm(eng)} wpm</span><span>${calcAcc(eng)}% acc</span>`;
}
async function autoSave(eng) {
  await saveSession({
    id: crypto.randomUUID(),
    timestamp: Date.now(),
    wpm: calcWpm(eng),
    accuracy: calcAcc(eng),
    durationSec: eng.startTime ? Math.round((Date.now() - eng.startTime) / 1e3) : 0,
    wordList: eng.wordList
  });
}
function useTreadmill(refs) {
  const engRef = reactExports.useRef(null);
  reactExports.useEffect(() => {
    return () => {
      if (engRef.current) stopRaf(engRef.current);
    };
  }, []);
  const resetEngine = reactExports.useCallback(
    (words, wordList) => {
      if (!refs || !words.length) return;
      const { barEl, trackEl, statsEl } = refs;
      if (engRef.current) stopRaf(engRef.current);
      trackEl.innerHTML = "";
      const initialX = barEl.offsetWidth / 2 - /* relCursor=0 */
      0 - measureChar() / 2;
      const eng = {
        text: "",
        spans: [],
        spanOffset: 0,
        cursor: 0,
        charW: measureChar(),
        wordBag: makeWordStream(words),
        correctKeys: 0,
        totalKeys: 0,
        startTime: null,
        wordsDone: 0,
        wordList,
        targetX: initialX,
        currentX: initialX,
        rafId: 0
      };
      engRef.current = eng;
      const tx = computeTargetX(eng, barEl);
      eng.targetX = tx;
      eng.currentX = tx;
      appendText(eng, trackEl, CHAR_BUFFER);
      eng.spans[0].dataset.s = "a";
      trackEl.style.transition = "none";
      trackEl.style.transform = `translateX(${tx}px)`;
      updateStats(eng, statsEl);
    },
    [refs]
  );
  const handleKey = reactExports.useCallback(
    (e) => {
      const eng = engRef.current;
      if (!refs || !eng) return;
      if (e.ctrlKey || e.altKey || e.metaKey) return;
      const { barEl, trackEl, statsEl } = refs;
      if (e.key === "Backspace") {
        e.preventDefault();
        e.stopPropagation();
        if (eng.cursor <= eng.spanOffset) return;
        const curSp = eng.spans[eng.cursor - eng.spanOffset];
        if (curSp) curSp.dataset.s = "u";
        eng.cursor--;
        eng.spans[eng.cursor - eng.spanOffset].dataset.s = "a";
        eng.targetX = computeTargetX(eng, barEl);
        startRaf(eng, trackEl);
        return;
      }
      if (e.key.length !== 1) return;
      e.preventDefault();
      e.stopPropagation();
      const sp = eng.spans[eng.cursor - eng.spanOffset];
      if (!sp) return;
      if (!eng.startTime) eng.startTime = Date.now();
      eng.totalKeys++;
      if (e.key === eng.text[eng.cursor]) {
        sp.dataset.s = "t";
        eng.correctKeys++;
        if (e.key === " ") {
          eng.wordsDone++;
          if (eng.wordsDone % SESSION_WORDS === 0) void autoSave(eng);
        }
      } else {
        sp.dataset.s = "e";
      }
      eng.cursor++;
      if (eng.text.length - eng.cursor < CHAR_BUFFER) appendText(eng, trackEl, CHAR_BUFFER);
      trimSpans(eng);
      eng.spans[eng.cursor - eng.spanOffset].dataset.s = "a";
      eng.targetX = computeTargetX(eng, barEl);
      startRaf(eng, trackEl);
      updateStats(eng, statsEl);
    },
    [refs]
  );
  reactExports.useEffect(() => {
    document.addEventListener("keydown", handleKey, true);
    return () => document.removeEventListener("keydown", handleKey, true);
  }, [handleKey]);
  return { resetEngine };
}

const FALLBACK_WORDS = [
  "the",
  "be",
  "to",
  "of",
  "and",
  "a",
  "in",
  "that",
  "have",
  "it",
  "for",
  "not",
  "on",
  "with",
  "he",
  "as",
  "you",
  "do",
  "at",
  "this",
  "but",
  "his",
  "by",
  "from",
  "they",
  "we",
  "say",
  "her",
  "she",
  "or",
  "an",
  "will",
  "my",
  "one",
  "all",
  "would",
  "there",
  "their",
  "what",
  "so",
  "up",
  "out",
  "if",
  "about",
  "who",
  "get",
  "which",
  "go",
  "me",
  "when"
];
function Treadmill() {
  const [refs, setRefs] = reactExports.useState(null);
  const themeHostRef = reactExports.useRef(null);
  const { resetEngine } = useTreadmill(refs);
  const resetEngineRef = reactExports.useRef(resetEngine);
  reactExports.useEffect(() => {
    resetEngineRef.current = resetEngine;
  }, [resetEngine]);
  reactExports.useEffect(() => {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const shadow = host.attachShadow({ mode: "open" });
    const style = document.createElement("style");
    style.textContent = TREADMILL_CSS;
    shadow.appendChild(style);
    const themeHost = document.createElement("div");
    const bar = document.createElement("div");
    bar.id = "tm-bar";
    const track = document.createElement("div");
    track.id = "tm-track";
    const stats = document.createElement("div");
    stats.id = "tm-stats";
    bar.appendChild(track);
    themeHost.appendChild(bar);
    themeHost.appendChild(stats);
    shadow.appendChild(themeHost);
    themeHostRef.current = themeHost;
    setRefs({ barEl: bar, trackEl: track, statsEl: stats, shadowRoot: shadow });
    return () => {
      host.remove();
    };
  }, []);
  reactExports.useEffect(() => {
    if (!refs) return;
    function applyThemeToShadow(themeName) {
      if (themeHostRef.current) {
        applyTheme(themeHostRef.current, fetchTheme(themeName));
      }
    }
    function applyWords(words, wordListKey) {
      resetEngineRef.current(words, wordListKey);
    }
    async function loadInitialSettings() {
      const settings = await getSettings();
      applyThemeToShadow(settings.theme);
      const words = await fetchWordList(settings.wordList).catch(() => FALLBACK_WORDS);
      applyWords(words, settings.wordList);
    }
    void loadInitialSettings();
    const listener = (changes, area) => {
      if (area !== "local") return;
      if (changes.theme?.newValue) {
        applyThemeToShadow(changes.theme.newValue);
      }
      if (changes.wordList?.newValue) {
        const newListKey = changes.wordList.newValue;
        void fetchWordList(newListKey).catch(() => FALLBACK_WORDS).then((words) => applyWords(words, newListKey));
      }
    };
    chrome.storage.onChanged.addListener(listener);
    return () => chrome.storage.onChanged.removeListener(listener);
  }, [refs]);
  return null;
}
const TREADMILL_CSS = `
:host { all: initial; display: block; }

#tm-bar {
  position: fixed; bottom: 0; left: 0;
  width: 100%; height: 48px;
  background-color: transparent !important;
  overflow: hidden;
  z-index: 2147483647; pointer-events: none;
  display: flex; align-items: center;
}

#tm-track {
  position: relative; white-space: nowrap; will-change: transform;
  font-family: 'Courier New', Courier, monospace;
  font-size: 26px; line-height: 1;
  background-color: transparent !important;
}

/* All spans: base color + typed (dimmed) state. */
.c {
  display: inline-block;
  color: var(--tm-text, #fff) !important;
  -webkit-text-fill-color: var(--tm-text, #fff) !important;
  background-color: transparent !important;
  opacity: .22 !important;
}

/* Upcoming — not yet reached. */
.c[data-s="u"] { opacity: .65 !important; }

/* Active cursor. */
.c[data-s="a"] {
  opacity: 1 !important;
  border-bottom: 2px solid var(--tm-text, #fff) !important;
}

/* Permanent error — wrong key was pressed. */
.c[data-s="e"] {
  color: var(--tm-error, #f33) !important;
  -webkit-text-fill-color: var(--tm-error, #f33) !important;
  opacity: 1 !important;
}

#tm-stats {
  position: fixed; bottom: 52px; right: 16px;
  font-family: 'Courier New', Courier, monospace; font-size: 12px;
  color: var(--tm-sub, #888) !important;
  -webkit-text-fill-color: var(--tm-sub, #888) !important;
  background-color: transparent !important;
  pointer-events: none;
  z-index: 2147483647; opacity: .7 !important; display: flex; gap: 12px;
}
#tm-stats span { white-space: nowrap; }
`;

const mount = document.createElement("div");
mount.id = "treadmill-typer-root";
document.body.appendChild(mount);
createRoot(mount).render(
  /* @__PURE__ */ jsxRuntimeExports.jsx(React.StrictMode, { children: /* @__PURE__ */ jsxRuntimeExports.jsx(Treadmill, {}) })
);
