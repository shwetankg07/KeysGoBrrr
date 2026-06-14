import { useState } from 'react';
import { Settings } from './tabs/Settings';
import { Stats }    from './tabs/Stats';

type Tab = 'settings' | 'stats';

export function App() {
  const [tab, setTab] = useState<Tab>('settings');

  return (
    <div className="flex flex-col" style={{ minHeight: '480px' }}>
      {/* Header */}
      <header className="px-4 pt-5 pb-3">
        <div className="flex items-end gap-2">
          <h1
            className="text-lg font-bold tracking-tight"
            style={{ color: '#e94560' }}
          >
            Treadmill Typer
          </h1>
          <span className="text-[10px] text-[#555577] mb-[2px]">v1.0</span>
        </div>
        <p className="text-[11px] text-[#8888aa] mt-0.5">
          Typing overlay for every page
        </p>
      </header>

      {/* Tab bar */}
      <div className="flex border-b border-white/10 mx-4">
        <button
          className={`tab-btn ${tab === 'settings' ? 'active' : ''}`}
          onClick={() => setTab('settings')}
        >
          Settings
        </button>
        <button
          className={`tab-btn ${tab === 'stats' ? 'active' : ''}`}
          onClick={() => setTab('stats')}
        >
          Stats
        </button>
      </div>

      {/* Content */}
      <main className="flex-1 overflow-y-auto">
        {tab === 'settings' ? <Settings /> : <Stats />}
      </main>

      {/* Footer */}
      <footer className="px-4 py-2 text-center text-[9px] text-[#333355]">
        Powered by Monkeytype word lists &amp; themes
      </footer>
    </div>
  );
}
