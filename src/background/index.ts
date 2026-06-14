import { fetchWordList } from '../shared/fetchWords';
import { fetchTheme }    from '../shared/fetchTheme';
import { getSettings }   from '../shared/storage';

// Pre-warm the cache for the user's currently selected word list & theme
// so the content script doesn't have to wait on first load.
async function warmCache(): Promise<void> {
  try {
    const { wordList, theme } = await getSettings();
    await Promise.all([fetchWordList(wordList), fetchTheme(theme)]);
    console.log('[bg] cache warmed:', wordList, theme);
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
