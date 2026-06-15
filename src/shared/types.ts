export interface SessionResult {
  id: string;             // crypto.randomUUID()
  timestamp: number;      // Date.now()
  wpm: number;
  accuracy: number;       // 0–100
  durationSec: number;
  wordList: string;       // e.g. 'english_1k'
}

export interface Settings {
  wordList: string;       // key into WORD_LISTS
  theme: string;          // key into THEMES
}

export interface ThemeVars {
  bg: string;
  text: string;
  sub: string;
  primary: string;
  error: string;
}

// Catalogue shown in the popup dropdowns.
export const WORD_LISTS: Record<string, string> = {
  english_1k:  'English 1k',
  english_5k:  'English 5k',
  english_10k: 'English 10k',
  quotes:      'Quotes',
};

export const THEMES: Record<string, string> = {
  dracula:     'Dracula',
  catppuccin:  'Catppuccin',
  tokyo_night: 'Tokyo Night',
  nord:        'Nord',
  monokai:     'Monokai',
  serika_dark: 'Serika Dark',
  carbon:      'Carbon',
  matrix:      'Matrix',
  botanical:   'Botanical',
  '8008':      '8008',
};

export const DEFAULTS: Settings = {
  wordList: 'english_1k',
  theme: 'dracula',
};
