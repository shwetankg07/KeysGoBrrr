import { c as getCachedWords, d as setCachedWords } from './storage-Bq9HwMKl.js';

const LANG_BASE = "https://raw.githubusercontent.com/monkeytypegame/monkeytype/master/frontend/static/languages";
const QUOTE_BASE = "https://raw.githubusercontent.com/monkeytypegame/monkeytype/master/frontend/static/quotes";
const QUOTE_KEYS = /* @__PURE__ */ new Set(["quotes"]);
const QUOTE_FILE = {
  quotes: "english"
};
async function fetchWordList(name) {
  const cached = await getCachedWords(name);
  if (cached) return cached;
  let words;
  if (QUOTE_KEYS.has(name)) {
    const file = QUOTE_FILE[name] ?? name;
    const res = await fetch(`${QUOTE_BASE}/${file}.json`);
    if (!res.ok) throw new Error(`Quote list "${name}" not found (HTTP ${res.status})`);
    const data = await res.json();
    words = data.quotes.map((q) => q.text);
  } else {
    const res = await fetch(`${LANG_BASE}/${name}.json`);
    if (!res.ok) throw new Error(`Word list "${name}" not found (HTTP ${res.status})`);
    const data = await res.json();
    words = data.words;
  }
  await setCachedWords(name, words);
  return words;
}
function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.random() * (i + 1) | 0;
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function makeWordStream(pool) {
  let bag = shuffle(pool);
  return function nextWord() {
    if (!bag.length) bag = shuffle(pool);
    return bag.pop();
  };
}

export { fetchWordList as f, makeWordStream as m };
