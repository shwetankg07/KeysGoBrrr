import { r as reactExports, c as createRoot, j as jsxRuntimeExports, R as React } from './client-2fZS0xvb.js';
import { b as saveSession, g as getSettings } from './storage-D-rnLahJ.js';
import { m as makeWordStream, f as fetchWordList, a as fetchTheme, b as applyTheme, t as toThemeVars } from './fetchTheme-Cm6-LxCF.js';

const FONT_SZ = 26;
const EASE_MS = 65;
const REFILL = 200;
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
function slide(eng, barEl, trackEl, animated) {
  const tx = barEl.offsetWidth / 2 - eng.cursor * eng.charW - eng.charW / 2;
  trackEl.style.transition = animated ? `transform ${EASE_MS}ms linear` : "none";
  trackEl.style.transform = `translateX(${Math.round(tx)}px)`;
}
function appendText(eng, trackEl, wordCount) {
  let chunk = "";
  for (let i = 0; i < wordCount; i++) {
    if (eng.text.length + chunk.length) chunk += " ";
    chunk += eng.wordBag();
  }
  for (const ch of chunk) {
    const sp = makeSpan(ch, "u");
    trackEl.appendChild(sp);
    eng.spans.push(sp);
  }
  eng.text += chunk;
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
  const resetEngine = reactExports.useCallback(
    (words, wordList) => {
      if (!refs || !words.length) return;
      const { barEl, trackEl, statsEl } = refs;
      if (engRef.current?.flashTimer) clearTimeout(engRef.current.flashTimer);
      trackEl.innerHTML = "";
      const eng = {
        text: "",
        spans: [],
        cursor: 0,
        charW: measureChar(),
        wordBag: makeWordStream(words),
        correctKeys: 0,
        totalKeys: 0,
        startTime: null,
        flashTimer: null,
        wordsDone: 0,
        wordList
      };
      engRef.current = eng;
      appendText(eng, trackEl, 250);
      eng.spans[0].dataset.s = "a";
      slide(eng, barEl, trackEl, false);
      requestAnimationFrame(() => {
        trackEl.style.transition = `transform ${EASE_MS}ms linear`;
      });
      updateStats(eng, statsEl);
    },
    [refs]
  );
  const handleKey = reactExports.useCallback(
    (e) => {
      const eng = engRef.current;
      if (!refs || !eng) return;
      if (e.ctrlKey || e.altKey || e.metaKey || e.key.length !== 1) return;
      e.preventDefault();
      e.stopPropagation();
      const { barEl, trackEl, statsEl } = refs;
      const sp = eng.spans[eng.cursor];
      if (!sp) return;
      if (e.key === eng.text[eng.cursor]) {
        sp.dataset.s = "t";
        eng.cursor++;
        eng.correctKeys++;
        eng.totalKeys++;
        if (!eng.startTime) eng.startTime = Date.now();
        if (e.key === " ") {
          eng.wordsDone++;
          if (eng.wordsDone % SESSION_WORDS === 0) void autoSave(eng);
        }
        if (eng.text.length - eng.cursor < REFILL) appendText(eng, trackEl, 150);
        eng.spans[eng.cursor].dataset.s = "a";
        slide(eng, barEl, trackEl, true);
        updateStats(eng, statsEl);
      } else {
        eng.totalKeys++;
        if (eng.flashTimer) clearTimeout(eng.flashTimer);
        sp.dataset.s = "x";
        eng.flashTimer = setTimeout(() => {
          sp.dataset.s = "a";
        }, 180);
        updateStats(eng, statsEl);
      }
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
    function applyThemeToShadow(rawVars) {
      if (themeHostRef.current) {
        applyTheme(themeHostRef.current, toThemeVars(rawVars));
      }
    }
    function applyWords(words, wordListKey) {
      resetEngineRef.current(words, wordListKey);
    }
    async function loadInitialSettings() {
      const settings = await getSettings();
      const [words, rawVars] = await Promise.all([
        fetchWordList(settings.wordList).catch(() => FALLBACK_WORDS),
        fetchTheme(settings.theme).catch(() => ({}))
      ]);
      applyThemeToShadow(rawVars);
      applyWords(words, settings.wordList);
    }
    void loadInitialSettings();
    const listener = (changes, area) => {
      if (area !== "local") return;
      if (changes.theme?.newValue) {
        const newThemeKey = changes.theme.newValue;
        void fetchTheme(newThemeKey).catch(() => ({})).then(applyThemeToShadow);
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
  background: transparent; overflow: hidden;
  z-index: 2147483647; pointer-events: none;
  display: flex; align-items: center;
}

#tm-track {
  position: relative; white-space: nowrap; will-change: transform;
  font-family: 'Courier New', Courier, monospace;
  font-size: 26px; line-height: 1;
}

.c             { display: inline-block; color: var(--tm-text, #fff); opacity: .22; }
.c[data-s="u"] { opacity: .65; }
.c[data-s="a"] { opacity: 1; border-bottom: 2px solid var(--tm-text, #fff); }
.c[data-s="x"] { color: var(--tm-error, #f33) !important; opacity: 1; }

#tm-stats {
  position: fixed; bottom: 52px; right: 16px;
  font-family: 'Courier New', Courier, monospace; font-size: 12px;
  color: var(--tm-sub, #888); pointer-events: none;
  z-index: 2147483647; opacity: .7; display: flex; gap: 12px;
}
#tm-stats span { white-space: nowrap; }
`;

const mount = document.createElement("div");
mount.id = "treadmill-typer-root";
document.body.appendChild(mount);
createRoot(mount).render(
  /* @__PURE__ */ jsxRuntimeExports.jsx(React.StrictMode, { children: /* @__PURE__ */ jsxRuntimeExports.jsx(Treadmill, {}) })
);
