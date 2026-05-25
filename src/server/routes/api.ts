import { Hono } from 'hono';
import { redis, reddit } from '@devvit/web/server';
import { T3 } from '@devvit/shared-types/tid.js';
import type { AppSettings, Collaboration, HistoryResponse, InitResponse, QueueResponse, SettingsRequest, SettingsResponse, UnflagRequest, UnflagResponse, VoteRequest, VoteResponse } from '../../shared/types';

const DEFAULT_VOTE_THRESHOLD = 1;
const DEFAULT_EXPIRY_DAYS = 7;
const SETTINGS_KEY = 'app:settings';

async function getSettings(): Promise<AppSettings> {
  const raw = await redis.get(SETTINGS_KEY);
  return raw ? (JSON.parse(raw) as AppSettings) : { expiryDays: DEFAULT_EXPIRY_DAYS, voteThreshold: DEFAULT_VOTE_THRESHOLD };
}

type ErrorResponse = { status: 'error'; message: string };

export const api = new Hono();

async function loadCollab(postId: string): Promise<Collaboration | null> {
  const raw = await redis.get(`collab:${postId}`);
  return raw ? (JSON.parse(raw) as Collaboration) : null;
}

async function saveCollab(collab: Collaboration): Promise<void> {
  await redis.set(`collab:${collab.postId}`, JSON.stringify(collab));
}

async function removeFromList(postId: string): Promise<void> {
  const raw = await redis.get('collab:list');
  const list: string[] = raw ? JSON.parse(raw) : [];
  await redis.set('collab:list', JSON.stringify(list.filter((id) => id !== postId)));
  // Add to history (newest first)
  const historyRaw = await redis.get('collab:history');
  const history: string[] = historyRaw ? JSON.parse(historyRaw) : [];
  await redis.set('collab:history', JSON.stringify([postId, ...history.filter((id) => id !== postId)]));
}

api.get('/init', async (c) => {
  try {
    const [username, raw] = await Promise.all([
      reddit.getCurrentUsername(),
      redis.get('collab:list'),
    ]);
    const list: string[] = raw ? JSON.parse(raw) : [];
    return c.json<InitResponse>({ pendingCount: list.length, username: username ?? 'anonymous' });
  } catch (error) {
    console.error('Error in init:', error);
    return c.json<ErrorResponse>({ status: 'error', message: 'Failed to initialize' }, 400);
  }
});

api.get('/queue', async (c) => {
  try {
    const [username, raw] = await Promise.all([
      reddit.getCurrentUsername(),
      redis.get('collab:list'),
    ]);
    const list: string[] = raw ? JSON.parse(raw) : [];
    const collabs = await Promise.all(list.map(loadCollab));
    const now = Date.now();
    const active: Collaboration[] = [];
    const expiredIds: string[] = [];

    const { expiryDays } = await getSettings();
    const expiryMs = expiryDays * 24 * 60 * 60 * 1000;

    for (const collab of collabs) {
      if (!collab) continue;
      if (collab.status === 'pending' && now - collab.flaggedAt > expiryMs) {
        collab.status = 'expired';
        expiredIds.push(collab.postId);
        await saveCollab(collab);
      } else if (collab.status === 'pending') {
        active.push(collab);
      }
    }

    if (expiredIds.length > 0) {
      const updatedList = list.filter((id) => !expiredIds.includes(id));
      await redis.set('collab:list', JSON.stringify(updatedList));
    }

    return c.json<QueueResponse>({ collaborations: active, username: username ?? 'anonymous' });
  } catch (error) {
    console.error('Error fetching queue:', error);
    return c.json<ErrorResponse>({ status: 'error', message: 'Failed to fetch queue' }, 400);
  }
});

api.get('/settings', async (c) => {
  try {
    const settings = await getSettings();
    return c.json<SettingsResponse>({ settings });
  } catch (error) {
    return c.json<ErrorResponse>({ status: 'error', message: 'Failed to load settings' }, 400);
  }
});

api.post('/settings', async (c) => {
  try {
    const body = await c.req.json<SettingsRequest>();
    const expiryDays = Math.min(30, Math.max(1, Math.round(body.expiryDays)));
    const voteThreshold = Math.min(10, Math.max(1, Math.round(body.voteThreshold)));
    const settings: AppSettings = { expiryDays, voteThreshold };
    await redis.set(SETTINGS_KEY, JSON.stringify(settings));
    return c.json<SettingsResponse>({ settings });
  } catch (error) {
    return c.json<ErrorResponse>({ status: 'error', message: 'Failed to save settings' }, 400);
  }
});

api.post('/unflag', async (c) => {
  try {
    const username = await reddit.getCurrentUsername();
    if (!username) return c.json<ErrorResponse>({ status: 'error', message: 'Not authenticated' }, 401);

    const body = await c.req.json<UnflagRequest>();
    const collab = await loadCollab(body.postId);
    if (!collab) return c.json<ErrorResponse>({ status: 'error', message: 'Collaboration not found' }, 404);
    if (collab.status !== 'pending') return c.json<ErrorResponse>({ status: 'error', message: 'Already resolved' }, 400);
    if (collab.flaggedBy.toLowerCase() !== username.toLowerCase()) {
      return c.json<ErrorResponse>({ status: 'error', message: 'Only the mod who flagged this post can unflag it' }, 403);
    }

    collab.status = 'cancelled';
    await saveCollab(collab);
    await removeFromList(body.postId);
    return c.json<UnflagResponse>({ collaboration: collab });
  } catch (error) {
    console.error('Error unflagging:', error);
    return c.json<ErrorResponse>({ status: 'error', message: 'Failed to unflag' }, 400);
  }
});

api.get('/history', async (c) => {
  try {
    const [username, raw] = await Promise.all([
      reddit.getCurrentUsername(),
      redis.get('collab:history'),
    ]);
    const ids: string[] = raw ? JSON.parse(raw) : [];
    const collabs = await Promise.all(ids.slice(0, 50).map(loadCollab));
    const valid = collabs.filter((c): c is Collaboration => c !== null);
    return c.json<HistoryResponse>({ collaborations: valid, username: username ?? 'anonymous' });
  } catch (error) {
    console.error('Error fetching history:', error);
    return c.json<ErrorResponse>({ status: 'error', message: 'Failed to fetch history' }, 400);
  }
});

api.get('/collab/:postId', async (c) => {
  try {
    const postId = c.req.param('postId');
    const collab = await loadCollab(postId);
    if (!collab) return c.json<ErrorResponse>({ status: 'error', message: 'Not found' }, 404);
    return c.json({ collaboration: collab });
  } catch (error) {
    console.error('Error fetching collab:', error);
    return c.json<ErrorResponse>({ status: 'error', message: 'Failed to fetch' }, 400);
  }
});



api.post('/vote', async (c) => {
  try {
    const username = await reddit.getCurrentUsername();
    if (!username) return c.json<ErrorResponse>({ status: 'error', message: 'Not authenticated' }, 401);

    const body = await c.req.json<VoteRequest>();
    const collab = await loadCollab(body.postId);
    if (!collab) return c.json<ErrorResponse>({ status: 'error', message: 'Collaboration not found' }, 404);
    if (collab.status !== 'pending') return c.json<ErrorResponse>({ status: 'error', message: 'Already resolved' }, 400);

    if (collab.flaggedBy === username) {
      return c.json<ErrorResponse>({ status: 'error', message: 'You cannot vote on a post you flagged' }, 400);
    }

    const newVote = { mod: username, vote: body.vote, note: body.note, timestamp: Date.now() };
    const existingIdx = collab.votes.findIndex((v) => v.mod === username);
    if (existingIdx >= 0) {
      collab.votes[existingIdx] = newVote;
    } else {
      collab.votes.push(newVote);
    }

    const approveCt = collab.votes.filter((v) => v.vote === 'approve').length;
    const removeCt = collab.votes.filter((v) => v.vote === 'remove').length;
    const { voteThreshold } = await getSettings();

    if (approveCt >= voteThreshold) {
      try {
        await reddit.approve(T3(collab.postId));
        collab.status = 'resolved';
        collab.resolvedAction = 'approved';
        collab.resolvedAt = Date.now();
        await removeFromList(body.postId);
      } catch (e) {
        console.error('Approve failed:', e);
        collab.resolveError = 'Auto-approve failed — please approve manually';
      }
    } else if (removeCt >= voteThreshold) {
      try {
        await reddit.remove(T3(collab.postId), false);
        collab.status = 'resolved';
        collab.resolvedAction = 'removed';
        collab.resolvedAt = Date.now();
        await removeFromList(body.postId);
      } catch (e) {
        console.error('Remove failed:', e);
        collab.resolveError = 'Auto-remove failed — please remove manually';
      }
    }

    await saveCollab(collab);
    return c.json<VoteResponse>({ collaboration: collab });
  } catch (error) {
    console.error('Error submitting vote:', error);
    return c.json<ErrorResponse>({ status: 'error', message: 'Failed to submit vote' }, 400);
  }
});
