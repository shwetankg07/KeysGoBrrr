import { fetchWordList } from '../shared/fetchWords';
import { getSettings }   from '../shared/storage';

// Pre-warm the word-list cache for the user's currently selected list.
// Theme colours are now a local lookup table (no network call needed).
async function warmCache(): Promise<void> {
  try {
    const { wordList } = await getSettings();
    await fetchWordList(wordList);
  } catch (e) {
    console.warn('[bg] cache warm failed:', e);
  }
}

// Re-warm when the user changes settings in the popup.
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local') return;
  if (changes.wordList || changes.theme) {
    void warmCache();
  }
});

// Warm on install / service-worker restart.
chrome.runtime.onInstalled.addListener(warmCache);
self.addEventListener('activate', warmCache);
