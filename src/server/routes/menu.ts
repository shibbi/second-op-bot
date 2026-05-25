import { Hono } from 'hono';
import type { UiResponse } from '@devvit/web/shared';
import type { MenuItemRequest } from '@devvit/shared';
import { context, redis, reddit } from '@devvit/web/server';
import { T3 } from '@devvit/shared-types/tid.js';
import { createPost } from '../core/post';

export const menu = new Hono();

menu.post('/flag-post', async (c) => {
  try {
    const body = await c.req.json<MenuItemRequest>();
    const username = context.username;
    if (username && body.targetId) {
      await redis.set(`pending-flag:${username}`, body.targetId);
    }
  } catch (e) {
    console.error('Could not store pending flag targetId:', e);
  }

  return c.json<UiResponse>({
    showForm: {
      name: 'flagForm',
      form: {
        title: 'Flag for second opinion',
        description: 'Other mods will be asked to vote on this post.',
        fields: [
          {
            type: 'paragraph',
            name: 'reason',
            label: 'Reason (optional)',
            helpText: 'Why does this post need a second look?',
            required: false,
          },
        ],
        acceptLabel: 'Flag it',
        cancelLabel: 'Cancel',
      },
    },
  });
});

menu.post('/create-queue-post', async (c) => {
  try {
    const existingId = await redis.get('queue-post-id');
    if (existingId) {
      try {
        const existing = await reddit.getPostById(T3(existingId));
        if (!existing.removed) {
          return c.json<UiResponse>({
            navigateTo: `https://reddit.com/r/${context.subredditName}/comments/${existingId}`,
          });
        }
      } catch {
        // post not found, fall through to create a new one
      }
    }
    const post = await createPost();
    return c.json<UiResponse>({
      navigateTo: `https://reddit.com/r/${context.subredditName}/comments/${post.id}`,
    });
  } catch (error) {
    console.error(`Error creating queue post: ${error}`);
    return c.json<UiResponse>({ showToast: 'Failed to create queue post' });
  }
});
