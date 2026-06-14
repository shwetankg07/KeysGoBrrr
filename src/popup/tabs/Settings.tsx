import { useEffect, useState } from 'react';
import { getSettings, setSettings } from '../../shared/storage';
import { WORD_LISTS, THEMES } from '../../shared/types';

export function Settings() {
  const [wordList, setWordList] = useState('');
  const [theme,    setTheme]    = useState('');
  const [saved,    setSaved]    = useState(false);

  useEffect(() => {
    getSettings().then(s => {
      setWordList(s.wordList);
      setTheme(s.theme);
    });
  }, []);

  async function handleChange(key: 'wordList' | 'theme', val: string) {
    if (key === 'wordList') setWordList(val);
    else                    setTheme(val);

    await setSettings({ [key]: val });
    setSaved(true);
    setTimeout(() => setSaved(false), 1200);
  }

  return (
    <div className="flex flex-col gap-5 p-4">
      <div className="flex flex-col gap-2">
        <label className="text-xs uppercase tracking-widest text-[#8888aa]">
          Word List
        </label>
        <select
          className="tm-select"
          value={wordList}
          onChange={e => handleChange('wordList', e.target.value)}
        >
          {Object.entries(WORD_LISTS).map(([k, label]) => (
            <option key={k} value={k}>{label}</option>
          ))}
        </select>
        <p className="text-[10px] text-[#555577]">
          Fetched from Monkeytype's open-source repository and cached locally.
        </p>
      </div>

      <div className="flex flex-col gap-2">
        <label className="text-xs uppercase tracking-widest text-[#8888aa]">
          Theme
        </label>
        <select
          className="tm-select"
          value={theme}
          onChange={e => handleChange('theme', e.target.value)}
        >
          {Object.entries(THEMES).map(([k, label]) => (
            <option key={k} value={k}>{label}</option>
          ))}
        </select>
        <p className="text-[10px] text-[#555577]">
          CSS variables applied live to the overlay on any tab.
        </p>
      </div>

      <div
        className="text-xs text-center text-[#50fa7b] transition-opacity duration-300"
        style={{ opacity: saved ? 1 : 0 }}
      >
        ✓ Saved — overlay will update automatically
      </div>

      <div className="glass p-3 text-[11px] text-[#8888aa] leading-relaxed">
        <span className="text-[#e94560]">Tip:</span> The overlay is always on.
        Switch tabs or reload any page to see your new word list.
        Theme changes apply instantly.
      </div>
    </div>
  );
}
