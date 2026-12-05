import { reddit } from '@devvit/web/server';

export const createPost = async () => {
  return await reddit.submitCustomPost({
    title: 'MYCELIUM — Build a network that survives the cut.',
  });
};
