/* eslint-disable react-refresh/only-export-components */
import './index.css';

import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { navigateTo } from '@devvit/web/client';
import type { Collaboration, HistoryResponse, QueueResponse, SettingsResponse, VoteValue, VoteResponse } from '../shared/types';

function timeAgo(ts: number): string {
  const diff = Date.now() - ts;
  const h = Math.floor(diff / 3600000);
  const m = Math.floor(diff / 60000);
  if (h >= 24) return `${Math.floor(h / 24)}d ago`;
  if (h >= 1) return `${h}h ago`;
  if (m >= 1) return `${m}m ago`;
  return 'just now';
}

function VoteBadge({ vote }: { vote: VoteValue }) {
  const colors: Record<VoteValue, string> = {
    approve: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200',
    remove: 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200',
    skip: 'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300',
  };
  return (
    <span className={`text-xs px-1.5 py-0.5 rounded font-medium ${colors[vote]}`}>
      {vote}
    </span>
  );
}

function QueueItem({ collab, onClick }: { collab: Collaboration; onClick: () => void }) {
  const approveCt = collab.votes.filter((v) => v.vote === 'approve').length;
  const removeCt = collab.votes.filter((v) => v.vote === 'remove').length;
  return (
    <button
      onClick={onClick}
      className="w-full text-left p-3 border-b border-gray-100 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors cursor-pointer"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-gray-900 dark:text-gray-100 truncate">
            {collab.postTitle}
          </p>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
            u/{collab.flaggedBy} · {timeAgo(collab.flaggedAt)}
            {collab.reason && ` · "${collab.reason}"`}
          </p>
        </div>
        <div className="flex items-center gap-1 shrink-0 text-xs">
          {approveCt > 0 && <span className="text-green-600 font-medium">✓{approveCt}</span>}
          {removeCt > 0 && <span className="text-red-600 font-medium">✗{removeCt}</span>}
          <span className="text-gray-400">›</span>
        </div>
      </div>
    </button>
  );
}

function DetailPanel({
  collab,
  username,
  onBack,
  onVoted,
}: {
  collab: Collaboration;
  username: string;
  onBack: () => void;
  onVoted: (updated: Collaboration) => void;
}) {
  const [note, setNote] = useState('');
  const [voting, setVoting] = useState(false);
  const [error, setError] = useState('');
  const [unflagging, setUnflagging] = useState(false);

  const myVote = collab.votes.find((v) => v.mod === username)?.vote;
  const approveCt = collab.votes.filter((v) => v.vote === 'approve').length;
  const removeCt = collab.votes.filter((v) => v.vote === 'remove').length;
  const skipCt = collab.votes.filter((v) => v.vote === 'skip').length;

  const unflag = async () => {
    setUnflagging(true);
    setError('');
    try {
      const res = await fetch('/api/unflag', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ postId: collab.postId }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data: { collaboration: Collaboration } = await res.json();
      onVoted(data.collaboration);
    } catch {
      setError('Failed to unflag. Please try again.');
    } finally {
      setUnflagging(false);
    }
  };

  const submitVote = async (vote: VoteValue) => {
    setVoting(true);
    setError('');
    try {
      const res = await fetch('/api/vote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ postId: collab.postId, vote, note: note.trim() || undefined }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data: VoteResponse = await res.json();
      onVoted(data.collaboration);
    } catch {
      setError('Failed to submit vote. Please try again.');
    } finally {
      setVoting(false);
    }
  };

  return (
    <div className="flex flex-col h-screen bg-white dark:bg-gray-900">
      <div className="flex items-center gap-2 px-3 py-2.5 border-b border-gray-200 dark:border-gray-700 shrink-0">
        <button
          onClick={onBack}
          className="text-sm text-gray-500 hover:text-gray-900 dark:hover:text-gray-100 transition-colors cursor-pointer"
        >
          ← Back
        </button>
        {collab.resolveError && (
          <span className="text-xs px-2 py-0.5 rounded font-medium ml-auto bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200">
            ⚠ {collab.resolveError}
          </span>
        )}
        {collab.status === 'resolved' && !collab.resolveError && (
          <span
            className={`text-xs px-2 py-0.5 rounded font-medium ml-auto ${
              collab.resolvedAction === 'approved'
                ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200'
                : 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200'
            }`}
          >
            {collab.resolvedAction === 'approved' ? 'Approved ✓' : 'Removed ✗'}
          </span>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-5">
        <div>
          <button
            onClick={() => navigateTo('https://www.reddit.com' + collab.postPermalink)}
            className="text-base font-semibold text-[#d93900] hover:underline text-left leading-snug cursor-pointer"
          >
            {collab.postTitle} ↗
          </button>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
            Flagged by u/{collab.flaggedBy} · {timeAgo(collab.flaggedAt)}
          </p>
          {collab.reason && (
            <p className="text-sm text-gray-700 dark:text-gray-300 mt-1.5 italic bg-gray-50 dark:bg-gray-800 rounded px-3 py-2">
              "{collab.reason}"
            </p>
          )}
        </div>

        <div>
          <p className="text-xs font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wide mb-2">
            Votes · ✓{approveCt} approve · ✗{removeCt} remove · {skipCt} skip
          </p>
          {collab.votes.length === 0 ? (
            <p className="text-sm text-gray-400 dark:text-gray-500">No votes yet — be the first.</p>
          ) : (
            <div className="flex flex-col gap-2">
              {collab.votes.map((v) => (
                <div key={v.mod} className="flex items-baseline gap-2 text-sm">
                  <span className="text-gray-700 dark:text-gray-300 font-medium shrink-0">
                    u/{v.mod}
                  </span>
                  <VoteBadge vote={v.vote} />
                  {v.note && (
                    <span className="text-gray-500 dark:text-gray-400 text-xs truncate">
                      "{v.note}"
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {collab.status === 'pending' && collab.flaggedBy.toLowerCase() === username.toLowerCase() ? (
          <div>
            <p className="text-sm text-gray-400 dark:text-gray-500 italic mb-3">
              You flagged this post — another mod needs to vote.
            </p>
            <button
              onClick={() => void unflag()}
              disabled={unflagging}
              className="px-3 py-1.5 text-xs font-semibold border border-gray-300 dark:border-gray-700 text-gray-600 dark:text-gray-300 rounded hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors disabled:opacity-50 cursor-pointer"
            >
              {unflagging ? 'Unflagging...' : 'Unflag'}
            </button>
            {error && <p className="text-xs text-red-500 mt-2">{error}</p>}
          </div>
        ) : collab.status === 'pending' && (
          <div>
            <p className="text-xs font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wide mb-2">
              Your vote
              {myVote && (
                <span className="normal-case font-normal ml-1">
                  · currently <VoteBadge vote={myVote} />
                </span>
              )}
            </p>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Optional note..."
              className="w-full text-sm border border-gray-200 dark:border-gray-700 rounded px-2.5 py-1.5 mb-3 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 placeholder-gray-400 focus:outline-none focus:border-gray-400"
            />
            <div className="flex gap-2">
              <button
                onClick={() => void submitVote('approve')}
                disabled={voting}
                className="flex-1 py-2 text-sm font-semibold bg-green-600 hover:bg-green-700 text-white rounded transition-colors disabled:opacity-50 cursor-pointer"
              >
                Approve
              </button>
              <button
                onClick={() => void submitVote('remove')}
                disabled={voting}
                className="flex-1 py-2 text-sm font-semibold bg-red-600 hover:bg-red-700 text-white rounded transition-colors disabled:opacity-50 cursor-pointer"
              >
                Remove
              </button>
              <button
                onClick={() => void submitVote('skip')}
                disabled={voting}
                className="flex-1 py-2 text-sm font-semibold bg-gray-200 hover:bg-gray-300 dark:bg-gray-700 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-300 rounded transition-colors disabled:opacity-50 cursor-pointer"
              >
                Skip
              </button>
            </div>
            {error && <p className="text-xs text-red-500 mt-2">{error}</p>}
            <p className="text-xs text-gray-400 dark:text-gray-500 mt-2">
              One vote from a second mod triggers automatic action
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

function HistoryPanel({ onBack, onSelect }: { onBack: () => void; onSelect: (c: Collaboration) => void }) {
  const [collabs, setCollabs] = useState<Collaboration[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/history')
      .then((r) => r.json() as Promise<HistoryResponse>)
      .then((d) => setCollabs(d.collaborations))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const statusBadge = (c: Collaboration) => {
    if (c.status === 'cancelled') return <span className="text-xs text-gray-500">Cancelled</span>;
    if (c.status === 'expired') return <span className="text-xs text-gray-500">Expired</span>;
    if (c.resolvedAction === 'approved') return <span className="text-xs text-green-600 font-medium">✓ Approved</span>;
    if (c.resolvedAction === 'removed') return <span className="text-xs text-red-600 font-medium">✗ Removed</span>;
    return null;
  };

  return (
    <div className="flex flex-col h-screen bg-white dark:bg-gray-900">
      <div className="flex items-center gap-2 px-3 py-2.5 border-b border-gray-200 dark:border-gray-700 shrink-0">
        <button onClick={onBack} className="text-sm text-gray-500 hover:text-gray-900 dark:hover:text-gray-100 transition-colors cursor-pointer">
          ← Back
        </button>
        <span className="text-sm font-semibold text-gray-900 dark:text-gray-100 ml-1">History</span>
      </div>
      <div className="flex-1 overflow-y-auto">
        {loading ? (
          <p className="text-sm text-gray-400 p-4">Loading...</p>
        ) : collabs.length === 0 ? (
          <p className="text-sm text-gray-400 p-4">No past flags yet.</p>
        ) : (
          collabs.map((c) => (
            <button
              key={c.postId}
              onClick={() => onSelect(c)}
              className="w-full text-left p-3 border-b border-gray-100 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors cursor-pointer"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-gray-900 dark:text-gray-100 truncate">
                    {c.postTitle}
                  </p>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                    u/{c.flaggedBy} · {timeAgo(c.flaggedAt)}
                  </p>
                </div>
                <div className="shrink-0">{statusBadge(c)}</div>
              </div>
            </button>
          ))
        )}
      </div>
    </div>
  );
}

function SettingsPanel({ onBack }: { onBack: () => void }) {
  const [expiryDays, setExpiryDays] = useState<number>(7);
  const [voteThreshold, setVoteThreshold] = useState<number>(1);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    fetch('/api/settings')
      .then((r) => r.json() as Promise<SettingsResponse>)
      .then((d) => {
        setExpiryDays(d.settings.expiryDays);
        setVoteThreshold(d.settings.voteThreshold);
      })
      .catch(console.error);
  }, []);

  const save = async () => {
    setSaving(true);
    setSaved(false);
    try {
      await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ expiryDays, voteThreshold }),
      });
      setSaved(true);
    } catch (e) {
      console.error('Failed to save settings', e);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col h-screen bg-white dark:bg-gray-900">
      <div className="flex items-center gap-2 px-3 py-2.5 border-b border-gray-200 dark:border-gray-700 shrink-0">
        <button onClick={onBack} className="text-sm text-gray-500 hover:text-gray-900 dark:hover:text-gray-100 transition-colors cursor-pointer">
          ← Back
        </button>
        <span className="text-sm font-semibold text-gray-900 dark:text-gray-100 ml-1">Settings</span>
      </div>
      <div className="p-4 flex flex-col gap-4">
        <div>
          <label className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide block mb-1">
            Expiry window (days)
          </label>
          <p className="text-xs text-gray-400 dark:text-gray-500 mb-2">
            Flagged posts are removed from the queue after this many days with no resolution.
          </p>
          <input
            type="number"
            min={1}
            max={30}
            value={expiryDays}
            onChange={(e) => setExpiryDays(Math.min(30, Math.max(1, parseInt(e.target.value) || 1)))}
            className="w-24 text-sm border border-gray-200 dark:border-gray-700 rounded px-2.5 py-1.5 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:outline-none focus:border-gray-400"
          />
          <span className="text-xs text-gray-400 ml-2">days (1–30)</span>
        </div>
        <div>
          <label className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide block mb-1">
            Vote threshold
          </label>
          <p className="text-xs text-gray-400 dark:text-gray-500 mb-2">
            Number of matching votes needed to trigger automatic action.
          </p>
          <input
            type="number"
            min={1}
            max={10}
            value={voteThreshold}
            onChange={(e) => setVoteThreshold(Math.min(10, Math.max(1, parseInt(e.target.value) || 1)))}
            className="w-24 text-sm border border-gray-200 dark:border-gray-700 rounded px-2.5 py-1.5 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:outline-none focus:border-gray-400"
          />
          <span className="text-xs text-gray-400 ml-2">votes (1–10)</span>
        </div>
        <button
          onClick={() => void save()}
          disabled={saving}
          className="w-24 py-2 text-sm font-semibold bg-[#d93900] hover:bg-[#c23300] text-white rounded transition-colors disabled:opacity-50 cursor-pointer"
        >
          {saved ? 'Saved ✓' : saving ? 'Saving...' : 'Save'}
        </button>
      </div>
    </div>
  );
}

const App = () => {
  const [collaborations, setCollaborations] = useState<Collaboration[]>([]);
  const [username, setUsername] = useState('');
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Collaboration | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [showHistory, setShowHistory] = useState(false);

  const loadQueue = async () => {
    try {
      const res = await fetch('/api/queue');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data: QueueResponse = await res.json();
      setCollaborations(data.collaborations);
      setUsername(data.username);
    } catch (e) {
      console.error('Failed to load queue', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadQueue();
  }, []);

  const handleVoted = (updated: Collaboration) => {
    if (updated.status === 'pending') {
      setCollaborations((prev) => prev.map((c) => (c.postId === updated.postId ? updated : c)));
      setSelected(updated);
    } else {
      setCollaborations((prev) => prev.filter((c) => c.postId !== updated.postId));
      setSelected(null);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-white dark:bg-gray-900">
        <p className="text-sm text-gray-400">Loading queue...</p>
      </div>
    );
  }

  if (selected) {
    return (
      <DetailPanel
        collab={selected}
        username={username}
        onBack={() => setSelected(null)}
        onVoted={handleVoted}
      />
    );
  }

  if (showSettings) {
    return <SettingsPanel onBack={() => setShowSettings(false)} />;
  }

  if (showHistory) {
    return <HistoryPanel onBack={() => setShowHistory(false)} onSelect={(c) => { setShowHistory(false); setSelected(c); }} />;
  }

  return (
    <div className="min-h-screen bg-white dark:bg-gray-900">
      <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200 dark:border-gray-700">
        <div>
          <h1 className="text-base font-bold text-gray-900 dark:text-gray-100">Second Opinion</h1>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            {collaborations.length === 0
              ? 'No posts need review'
              : `${collaborations.length} post${collaborations.length === 1 ? '' : 's'} need review`}
          </p>
        </div>
        <div className="flex gap-4">
          <button
            onClick={() => void loadQueue()}
            className="text-xs text-[#d93900] hover:underline font-medium cursor-pointer"
          >
            Refresh
          </button>
          <button
            onClick={() => setShowHistory(true)}
            className="text-xs text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-colors cursor-pointer"
          >
            History
          </button>
          <button
            onClick={() => setShowSettings(true)}
            className="text-xs text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-colors cursor-pointer"
          >
            Settings
          </button>
        </div>
      </div>

      {collaborations.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 py-16">
          <p className="text-3xl">✅</p>
          <p className="text-sm font-medium text-gray-600 dark:text-gray-300">Queue is clear</p>
          <p className="text-xs text-gray-400 dark:text-gray-500 text-center px-8">
            Click the shield icon on any post → "Flag for second opinion" to add it here
          </p>
        </div>
      ) : (
        <div>
          {collaborations.map((collab) => (
            <QueueItem key={collab.postId} collab={collab} onClick={() => setSelected(collab)} />
          ))}
        </div>
      )}
    </div>
  );
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
