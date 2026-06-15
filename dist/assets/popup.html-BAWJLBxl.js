import { r as reactExports, j as jsxRuntimeExports, c as createRoot, R as React } from './client-2fZS0xvb.js';
import { g as getSettings, W as WORD_LISTS, T as THEMES, s as setSettings, a as getSessions } from './storage-Bq9HwMKl.js';

true&&(function polyfill() {
  const relList = document.createElement("link").relList;
  if (relList && relList.supports && relList.supports("modulepreload")) {
    return;
  }
  for (const link of document.querySelectorAll('link[rel="modulepreload"]')) {
    processPreload(link);
  }
  new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      if (mutation.type !== "childList") {
        continue;
      }
      for (const node of mutation.addedNodes) {
        if (node.tagName === "LINK" && node.rel === "modulepreload")
          processPreload(node);
      }
    }
  }).observe(document, { childList: true, subtree: true });
  function getFetchOpts(link) {
    const fetchOpts = {};
    if (link.integrity) fetchOpts.integrity = link.integrity;
    if (link.referrerPolicy) fetchOpts.referrerPolicy = link.referrerPolicy;
    if (link.crossOrigin === "use-credentials")
      fetchOpts.credentials = "include";
    else if (link.crossOrigin === "anonymous") fetchOpts.credentials = "omit";
    else fetchOpts.credentials = "same-origin";
    return fetchOpts;
  }
  function processPreload(link) {
    if (link.ep)
      return;
    link.ep = true;
    const fetchOpts = getFetchOpts(link);
    fetch(link.href, fetchOpts);
  }
}());

function Settings() {
  const [wordList, setWordList] = reactExports.useState("");
  const [theme, setTheme] = reactExports.useState("");
  const [saved, setSaved] = reactExports.useState(false);
  reactExports.useEffect(() => {
    getSettings().then((s) => {
      setWordList(s.wordList);
      setTheme(s.theme);
    });
  }, []);
  async function handleChange(key, val) {
    if (key === "wordList") setWordList(val);
    else setTheme(val);
    await setSettings({ [key]: val });
    setSaved(true);
    setTimeout(() => setSaved(false), 1200);
  }
  return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "flex flex-col gap-5 p-4", children: [
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "flex flex-col gap-2", children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("label", { className: "text-xs uppercase tracking-widest text-[#8888aa]", children: "Word List" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx(
        "select",
        {
          className: "tm-select",
          value: wordList,
          onChange: (e) => handleChange("wordList", e.target.value),
          children: Object.entries(WORD_LISTS).map(([k, label]) => /* @__PURE__ */ jsxRuntimeExports.jsx("option", { value: k, children: label }, k))
        }
      ),
      /* @__PURE__ */ jsxRuntimeExports.jsx("p", { className: "text-[10px] text-[#555577]", children: "Fetched from Monkeytype's open-source repository and cached locally." })
    ] }),
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "flex flex-col gap-2", children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("label", { className: "text-xs uppercase tracking-widest text-[#8888aa]", children: "Theme" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx(
        "select",
        {
          className: "tm-select",
          value: theme,
          onChange: (e) => handleChange("theme", e.target.value),
          children: Object.entries(THEMES).map(([k, label]) => /* @__PURE__ */ jsxRuntimeExports.jsx("option", { value: k, children: label }, k))
        }
      ),
      /* @__PURE__ */ jsxRuntimeExports.jsx("p", { className: "text-[10px] text-[#555577]", children: "CSS variables applied live to the overlay on any tab." })
    ] }),
    /* @__PURE__ */ jsxRuntimeExports.jsx(
      "div",
      {
        className: "text-xs text-center text-[#50fa7b] transition-opacity duration-300",
        style: { opacity: saved ? 1 : 0 },
        children: "✓ Saved — overlay will update automatically"
      }
    ),
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "glass p-3 text-[11px] text-[#8888aa] leading-relaxed", children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "text-[#e94560]", children: "Tip:" }),
      " The overlay is always on. Switch tabs or reload any page to see your new word list. Theme changes apply instantly."
    ] })
  ] });
}

function formatDate(ts) {
  const d = new Date(ts);
  const pad = (n) => String(n).padStart(2, "0");
  return `${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
function Stats() {
  const [sessions, setSessions] = reactExports.useState([]);
  reactExports.useEffect(() => {
    getSessions().then(setSessions);
  }, []);
  const recent = sessions.slice(0, 5);
  const avgWpm = sessions.length ? Math.round(sessions.reduce((a, s) => a + s.wpm, 0) / sessions.length) : 0;
  const topWpm = sessions.length ? Math.max(...sessions.map((s) => s.wpm)) : 0;
  const avgAcc = sessions.length ? Math.round(sessions.reduce((a, s) => a + s.accuracy, 0) / sessions.length) : 0;
  if (!sessions.length) {
    return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "flex flex-col items-center justify-center gap-3 p-8 text-center", children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "text-4xl opacity-30", children: "⌨" }),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("p", { className: "text-xs text-[#8888aa]", children: [
        "No sessions yet.",
        /* @__PURE__ */ jsxRuntimeExports.jsx("br", {}),
        "Start typing on any page to record your first result."
      ] })
    ] });
  }
  return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "flex flex-col gap-4 p-4", children: [
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "grid grid-cols-3 gap-2", children: [
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "stat-card", children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "stat-label", children: "Avg WPM" }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "stat-value", children: avgWpm })
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "stat-card", children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "stat-label", children: "Top WPM" }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "stat-value", children: topWpm })
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "stat-card", children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "stat-label", children: "Avg Acc" }),
        /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { className: "stat-value", style: { fontSize: "20px" }, children: [
          avgAcc,
          "%"
        ] })
      ] })
    ] }),
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "flex flex-col gap-1", children: [
      /* @__PURE__ */ jsxRuntimeExports.jsxs("p", { className: "text-[10px] uppercase tracking-widest text-[#8888aa] mb-1", children: [
        "Last ",
        recent.length,
        " sessions"
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsxs(
        "div",
        {
          className: "grid gap-2 px-3 pb-1 text-[9px] uppercase tracking-widest text-[#555577]",
          style: { gridTemplateColumns: "1fr 64px 52px 80px" },
          children: [
            /* @__PURE__ */ jsxRuntimeExports.jsx("span", { children: "List" }),
            /* @__PURE__ */ jsxRuntimeExports.jsx("span", { children: "WPM" }),
            /* @__PURE__ */ jsxRuntimeExports.jsx("span", { children: "Acc" }),
            /* @__PURE__ */ jsxRuntimeExports.jsx("span", { children: "When" })
          ]
        }
      ),
      recent.map((s) => /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "session-row", children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "text-[#8888aa] truncate", children: WORD_LISTS[s.wordList] ?? s.wordList }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "wpm", children: s.wpm }),
        /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { className: "acc", children: [
          s.accuracy,
          "%"
        ] }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "ts", children: formatDate(s.timestamp) })
      ] }, s.id))
    ] }),
    /* @__PURE__ */ jsxRuntimeExports.jsxs("p", { className: "text-[10px] text-[#444466] text-center", children: [
      "Storing last ",
      Math.min(sessions.length, 50),
      " of ",
      sessions.length,
      " session",
      sessions.length !== 1 ? "s" : ""
    ] })
  ] });
}

function App() {
  const [tab, setTab] = reactExports.useState("settings");
  return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "flex flex-col", style: { minHeight: "480px" }, children: [
    /* @__PURE__ */ jsxRuntimeExports.jsxs("header", { className: "px-4 pt-5 pb-3", children: [
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "flex items-end gap-2", children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx(
          "h1",
          {
            className: "text-lg font-bold tracking-tight",
            style: { color: "#e94560" },
            children: "Treadmill Typer"
          }
        ),
        /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "text-[10px] text-[#555577] mb-[2px]", children: "v1.0" })
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("p", { className: "text-[11px] text-[#8888aa] mt-0.5", children: "Typing overlay for every page" })
    ] }),
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "flex border-b border-white/10 mx-4", children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx(
        "button",
        {
          className: `tab-btn ${tab === "settings" ? "active" : ""}`,
          onClick: () => setTab("settings"),
          children: "Settings"
        }
      ),
      /* @__PURE__ */ jsxRuntimeExports.jsx(
        "button",
        {
          className: `tab-btn ${tab === "stats" ? "active" : ""}`,
          onClick: () => setTab("stats"),
          children: "Stats"
        }
      )
    ] }),
    /* @__PURE__ */ jsxRuntimeExports.jsx("main", { className: "flex-1 overflow-y-auto", children: tab === "settings" ? /* @__PURE__ */ jsxRuntimeExports.jsx(Settings, {}) : /* @__PURE__ */ jsxRuntimeExports.jsx(Stats, {}) }),
    /* @__PURE__ */ jsxRuntimeExports.jsx("footer", { className: "px-4 py-2 text-center text-[9px] text-[#333355]", children: "Powered by Monkeytype word lists & themes" })
  ] });
}

createRoot(document.getElementById("root")).render(
  /* @__PURE__ */ jsxRuntimeExports.jsx(React.StrictMode, { children: /* @__PURE__ */ jsxRuntimeExports.jsx(App, {}) })
);
