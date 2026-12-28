import axiosInstance from '../../../../api/axiosInstance';

/**
 * GET /api/users/posts?scope=explore&q=...
 * Returns ONLY public account posts from MongoDB.
 */
export async function fetchExploreApi(query = '') {
  const { data } = await axiosInstance.get('/users/posts', {
    params: {
      scope: 'explore',
      ...(query?.trim() ? { q: query.trim() } : {}),
    },
  });

  return {
    items: data?.posts || [],
  };
}

export async function recordExplorePostViewApi(postId) {
  const { data } = await axiosInstance.post(`/users/posts/${postId}/view`);
  return data;
}
