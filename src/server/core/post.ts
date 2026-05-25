import { redis, reddit } from '@devvit/web/server';

export const createPost = async () => {
  const post = await reddit.submitCustomPost({
    title: 'Second Opinion — Mod Queue',
  });

  await Promise.all([
    post.sticky(1),
    post.approve(),
    redis.set('queue-post-id', post.id as string),
  ]);

  return post;
};
