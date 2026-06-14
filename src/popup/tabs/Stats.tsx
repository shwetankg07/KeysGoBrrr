import { useEffect, useState } from 'react';
import { getSessions } from '../../shared/storage';
import type { SessionResult } from '../../shared/types';
import { WORD_LISTS } from '../../shared/types';

function formatDate(ts: number): string {
  const d   = new Date(ts);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function formatDur(sec: number): string {
  if (sec < 60) return `${sec}s`;
  return `${Math.floor(sec / 60)}m ${sec % 60}s`;
}

export function Stats() {
  const [sessions, setSessions] = useState<SessionResult[]>([]);

  useEffect(() => {
    getSessions().then(setSessions);
  }, []);

  const recent = sessions.slice(0, 5);
  const avgWpm = sessions.length
    ? Math.round(sessions.reduce((a, s) => a + s.wpm, 0) / sessions.length)
    : 0;
  const topWpm = sessions.length ? Math.max(...sessions.map(s => s.wpm)) : 0;
  const avgAcc = sessions.length
    ? Math.round(sessions.reduce((a, s) => a + s.accuracy, 0) / sessions.length)
    : 0;

  if (!sessions.length) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 p-8 text-center">
        <div className="text-4xl opacity-30">⌨</div>
        <p className="text-xs text-[#8888aa]">
          No sessions yet.<br />Start typing on any page to record your first result.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 p-4">
      {/* Summary cards */}
      <div className="grid grid-cols-3 gap-2">
        <div className="stat-card">
          <span className="stat-label">Avg WPM</span>
          <span className="stat-value">{avgWpm}</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Top WPM</span>
          <span className="stat-value">{topWpm}</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Avg Acc</span>
          <span className="stat-value" style={{ fontSize: '20px' }}>{avgAcc}%</span>
        </div>
      </div>

      {/* Recent sessions */}
      <div className="flex flex-col gap-1">
        <p className="text-[10px] uppercase tracking-widest text-[#8888aa] mb-1">
          Last {recent.length} sessions
        </p>

        {/* Header */}
        <div
          className="grid gap-2 px-3 pb-1 text-[9px] uppercase tracking-widest text-[#555577]"
          style={{ gridTemplateColumns: '1fr 64px 52px 80px' }}
        >
          <span>List</span>
          <span>WPM</span>
          <span>Acc</span>
          <span>When</span>
        </div>

        {recent.map(s => (
          <div key={s.id} className="session-row">
            <span className="text-[#8888aa] truncate">
              {WORD_LISTS[s.wordList] ?? s.wordList}
            </span>
            <span className="wpm">{s.wpm}</span>
            <span className="acc">{s.accuracy}%</span>
            <span className="ts">{formatDate(s.timestamp)}</span>
          </div>
        ))}
      </div>

      <p className="text-[10px] text-[#444466] text-center">
        Storing last {Math.min(sessions.length, 50)} of {sessions.length} session
        {sessions.length !== 1 ? 's' : ''}
      </p>
    </div>
  );
}
