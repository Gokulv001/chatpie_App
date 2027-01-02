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

export async function recordSharePostApi(postId) {
  const { data } = await axiosInstance.post(`/users/posts/${postId}/share`);
  return data;
}

export async function recordDownloadPostApi(postId) {
  const { data } = await axiosInstance.post(`/users/posts/${postId}/download`);
  return data;
}

export async function updatePostApi(postId, payload) {
  const { data } = await axiosInstance.put(`/users/posts/${postId}`, payload);
  return data;
}

export async function deletePostApi(postId) {
  const { data } = await axiosInstance.delete(`/users/posts/${postId}`);
  return data;
}

export async function fetchPostInsightsApi(postId) {
  const { data } = await axiosInstance.get(`/users/posts/${postId}/insights`);
  return data?.insights || null;
}

/**
 * Real Backend Stories API (/api/users/stories)
 * Returns ONLY own active stories + stories from users you follow.
 */
export async function fetchStoriesApi() {
  const { data } = await axiosInstance.get('/users/stories');
  return data?.stories || [];
}

export async function createStoryApi({
  image,
  caption = '',
  filterOverlay = '',
  textOverlay = null,
  sticker = '',
}) {
  const { data } = await axiosInstance.post('/users/stories', {
    image,
    caption: caption.trim(),
    filterOverlay,
    textOverlay,
    sticker,
  });
  return data;
}

export async function markStoryViewedApi(storyId) {
  const { data } = await axiosInstance.post(`/users/stories/${storyId}/view`);
  return data;
}

export async function toggleStoryLikeApi(storyId) {
  const { data } = await axiosInstance.post(`/users/stories/${storyId}/like`);
  return data;
}

export async function addStoryCommentApi(storyId, text) {
  const { data } = await axiosInstance.post(
    `/users/stories/${storyId}/comments`,
    { text: text.trim() }
  );
  return data;
}

export async function fetchStoryInsightsApi(storyId) {
  const { data } = await axiosInstance.get(`/users/stories/${storyId}/insights`);
  return data?.insights || null;
}

export async function deleteStoryApi(storyId) {
  const { data } = await axiosInstance.delete(`/users/stories/${storyId}`);
  return data;
}
