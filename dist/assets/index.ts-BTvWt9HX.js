import { f as fetchWordList, a as fetchTheme } from './fetchTheme-Cm6-LxCF.js';
import { g as getSettings } from './storage-D-rnLahJ.js';

async function warmCache() {
  try {
    const { wordList, theme } = await getSettings();
    await Promise.all([fetchWordList(wordList), fetchTheme(theme)]);
    console.log("[bg] cache warmed:", wordList, theme);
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
