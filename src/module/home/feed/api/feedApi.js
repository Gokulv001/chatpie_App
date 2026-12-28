import axiosInstance from '../../../../api/axiosInstance';

/**
 * Real Backend Posts API (/api/users/posts)
 */
export async function fetchFeedApi({ category = 'For You', scope = 'feed' } = {}) {
  const { data } = await axiosInstance.get('/users/posts', {
    params: {
      scope,
      ...(category && category !== 'For You' ? { category } : {}),
    },
  });

  return {
    posts: data?.posts || [],
  };
}

export async function toggleLikePostApi(postId) {
  const { data } = await axiosInstance.post(`/users/posts/${postId}/like`);
  return data;
}

export async function toggleSavePostApi(postId) {
  const { data } = await axiosInstance.post(`/users/posts/${postId}/save`);
  return data;
}

export async function addCommentApi(postId, text) {
  const { data } = await axiosInstance.post(`/users/posts/${postId}/comments`, {
    text: text.trim(),
  });
  return data;
}

export async function notInterestedPostApi(postId) {
  const { data } = await axiosInstance.post(`/users/posts/${postId}/not-interested`);
  return data;
}

export async function reportPostApi(postId, reason) {
  const { data } = await axiosInstance.post(`/users/posts/${postId}/report`, {
    reason,
  });
  return data;
}

export async function recordPostViewApi(postId) {
  const { data } = await axiosInstance.post(`/users/posts/${postId}/view`);
  return data;
}

/**
 * Real Backend Stories API (/api/users/stories)
 * Returns ONLY own active stories + stories from users you follow.
 */
export async function fetchStoriesApi() {
  const { data } = await axiosInstance.get('/users/stories');
  return data?.stories || [];
}

export async function createStoryApi({ image, caption = '' }) {
  const { data } = await axiosInstance.post('/users/stories', {
    image,
    caption: caption.trim(),
  });
  return data;
}

export async function markStoryViewedApi(storyId) {
  const { data } = await axiosInstance.post(`/users/stories/${storyId}/view`);
  return data;
}
