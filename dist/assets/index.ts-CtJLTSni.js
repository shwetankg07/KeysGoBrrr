import { f as fetchWordList } from './fetchWords-Dd_WHTY-.js';
import { g as getSettings } from './storage-Bq9HwMKl.js';

async function warmCache() {
  try {
    const { wordList } = await getSettings();
    await fetchWordList(wordList);
  } catch (e) {
    console.warn("[bg] cache warm failed:", e);
  }
}
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== "local") return;
  if (changes.wordList || changes.theme) {
    void warmCache();
  }
});
chrome.runtime.onInstalled.addListener(warmCache);
self.addEventListener("activate", warmCache);
