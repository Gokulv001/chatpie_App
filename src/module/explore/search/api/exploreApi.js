import axiosInstance from '../../../../api/axiosInstance';

/**
 * GET /api/users/posts?scope=explore&q=...
 * Returns ONLY public account posts matching location, caption, or username.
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

/**
 * GET /api/users/chat/users?q=...
 * Searches real users by username or full name.
 */
export async function searchUsersExploreApi(query = '') {
  if (!query?.trim()) return [];
  const { data } = await axiosInstance.get('/users/chat/users', {
    params: { q: query.trim() },
  });
  return data?.users || [];
}

export async function recordExplorePostViewApi(postId) {
  const { data } = await axiosInstance.post(`/users/posts/${postId}/view`);
  return data;
}
