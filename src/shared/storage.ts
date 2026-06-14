import type { SessionResult, Settings } from './types';
import { DEFAULTS } from './types';

// ── Typed wrappers around chrome.storage.local ────────────────────────────────

export async function getSettings(): Promise<Settings> {
  return new Promise((resolve) => {
    chrome.storage.local.get(['wordList', 'theme'], (data) => {
      resolve({
        wordList: data.wordList ?? DEFAULTS.wordList,
        theme:    data.theme    ?? DEFAULTS.theme,
      });
    });
  });
}

export async function setSettings(patch: Partial<Settings>): Promise<void> {
  return new Promise((resolve) => chrome.storage.local.set(patch, resolve));
}

// Sessions are stored newest-first; we keep the last MAX_SESSIONS.
const MAX_SESSIONS = 50;

export async function getSessions(): Promise<SessionResult[]> {
  return new Promise((resolve) => {
    chrome.storage.local.get('sessions', (data) => {
      resolve(data.sessions ?? []);
    });
  });
}

export async function saveSession(result: SessionResult): Promise<void> {
  const existing = await getSessions();
  const updated  = [result, ...existing].slice(0, MAX_SESSIONS);
  return new Promise((resolve) => chrome.storage.local.set({ sessions: updated }, resolve));
}

// ── Word list / theme cache ────────────────────────────────────────────────────

export async function getCachedWords(key: string): Promise<string[] | null> {
  return new Promise((resolve) => {
    chrome.storage.local.get(`words_${key}`, (data) => {
      resolve(data[`words_${key}`] ?? null);
    });
  });
}

export async function setCachedWords(key: string, words: string[]): Promise<void> {
  return new Promise((resolve) =>
    chrome.storage.local.set({ [`words_${key}`]: words }, resolve)
  );
}

export async function getCachedTheme(key: string): Promise<Record<string, string> | null> {
  return new Promise((resolve) => {
    chrome.storage.local.get(`theme_${key}`, (data) => {
      resolve(data[`theme_${key}`] ?? null);
    });
  });
}

export async function setCachedTheme(key: string, vars: Record<string, string>): Promise<void> {
  return new Promise((resolve) =>
    chrome.storage.local.set({ [`theme_${key}`]: vars }, resolve)
  );
}
