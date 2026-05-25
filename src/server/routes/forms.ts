import { Hono } from 'hono';
import type { UiResponse } from '@devvit/web/shared';
import { context, redis, reddit } from '@devvit/web/server';
import { T3 } from '@devvit/shared-types/tid.js';
import type { Collaboration } from '../../shared/types';

type FlagFormValues = {
  reason?: string;
};

export const forms = new Hono();

forms.post('/flag-submit', async (c) => {
  try {
    const [body, username] = await Promise.all([
      c.req.json<FlagFormValues>(),
      reddit.getCurrentUsername(),
    ]);

    if (!username) {
      return c.json<UiResponse>({ showToast: 'Could not verify your identity' });
    }

    // postId stored by the menu handler before showing the form
    const storedPostId = await redis.get(`pending-flag:${username}`);
    const postId = storedPostId || (context.postId as string | undefined);

    if (!postId) {
      return c.json<UiResponse>({ showToast: 'Could not identify the post — try again' });
    }

    const queuePostId = await redis.get('queue-post-id');
    if (queuePostId && postId === queuePostId) {
      return c.json<UiResponse>({ showToast: "You can't flag the queue post itself" });
    }

    const existingRaw = await redis.get(`collab:${postId}`);
    if (existingRaw) {
      const existing = JSON.parse(existingRaw) as Collaboration;
      if (existing.status === 'pending') {
        return c.json<UiResponse>({ showToast: 'Post is already in the review queue' });
      }
    }

    const post = await reddit.getPostById(T3(postId));

    const collab: Collaboration = {
      postId,
      postTitle: post.title,
      postPermalink: post.permalink,
      flaggedBy: username,
      flaggedAt: Date.now(),
      reason: body.reason?.trim() || undefined,
      status: 'pending',
      votes: [],
    };

    const listRaw = await redis.get('collab:list');
    const list: string[] = listRaw ? JSON.parse(listRaw) : [];
    if (!list.includes(postId)) list.push(postId);

    await Promise.all([
      redis.set(`collab:${postId}`, JSON.stringify(collab)),
      redis.set('collab:list', JSON.stringify(list)),
    ]);

    return c.json<UiResponse>({
      showToast: { text: 'Post flagged for second opinion', appearance: 'success' },
    });
  } catch (error) {
    console.error('Error flagging post:', error);
    return c.json<UiResponse>({ showToast: 'Failed to flag post — please try again' });
  }
});
