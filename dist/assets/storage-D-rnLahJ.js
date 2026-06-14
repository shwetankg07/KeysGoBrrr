const WORD_LISTS = {
  english_1k: "English 1k",
  english_5k: "English 5k",
  english_10k: "English 10k",
  quotes: "Quotes"
};
const THEMES = {
  dracula: "Dracula",
  carbon: "Carbon",
  serika_dark: "Serika Dark",
  monokai: "Monokai",
  nord: "Nord"
};
const DEFAULTS = {
  wordList: "english_1k",
  theme: "dracula"
};

async function getSettings() {
  return new Promise((resolve) => {
    chrome.storage.local.get(["wordList", "theme"], (data) => {
      resolve({
        wordList: data.wordList ?? DEFAULTS.wordList,
        theme: data.theme ?? DEFAULTS.theme
      });
    });
  });
}
async function setSettings(patch) {
  return new Promise((resolve) => chrome.storage.local.set(patch, resolve));
}
const MAX_SESSIONS = 50;
async function getSessions() {
  return new Promise((resolve) => {
    chrome.storage.local.get("sessions", (data) => {
      resolve(data.sessions ?? []);
    });
  });
}
async function saveSession(result) {
  const existing = await getSessions();
  const updated = [result, ...existing].slice(0, MAX_SESSIONS);
  return new Promise((resolve) => chrome.storage.local.set({ sessions: updated }, resolve));
}
async function getCachedWords(key) {
  return new Promise((resolve) => {
    chrome.storage.local.get(`words_${key}`, (data) => {
      resolve(data[`words_${key}`] ?? null);
    });
  });
}
async function setCachedWords(key, words) {
  return new Promise(
    (resolve) => chrome.storage.local.set({ [`words_${key}`]: words }, resolve)
  );
}
async function getCachedTheme(key) {
  return new Promise((resolve) => {
    chrome.storage.local.get(`theme_${key}`, (data) => {
      resolve(data[`theme_${key}`] ?? null);
    });
  });
}
async function setCachedTheme(key, vars) {
  return new Promise(
    (resolve) => chrome.storage.local.set({ [`theme_${key}`]: vars }, resolve)
  );
}

export { THEMES as T, WORD_LISTS as W, getSessions as a, saveSession as b, getCachedWords as c, setCachedWords as d, getCachedTheme as e, setCachedTheme as f, getSettings as g, setSettings as s };
