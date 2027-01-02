import axiosInstance, { removeToken } from '../../../../api/axiosInstance';

/**
 * GET /api/users/profile (protected)
 */
export async function getProfileApi() {
  const { data } = await axiosInstance.get('/users/profile');
  return data;
}

/**
 * GET /api/users/profile/:targetUserId (protected)
 */
export async function getUserProfileApi(targetUserId) {
  const { data } = await axiosInstance.get(`/users/profile/${targetUserId}`);
  return data;
}

/**
 * GET /api/users/profile/:targetUserId/connections (protected)
 */
export async function getUserConnectionsApi(targetUserId) {
  const { data } = await axiosInstance.get(
    `/users/profile/${targetUserId}/connections`
  );
  return data;
}

/**
 * PUT /api/users/profile (protected)
 */
export async function updateProfileApi(updates) {
  const { data } = await axiosInstance.put('/users/profile', updates);
  return data;
}

/**
 * GET /api/users/settings (protected)
 */
export async function getSettingsApi() {
  const { data } = await axiosInstance.get('/users/settings');
  return data;
}

/**
 * PUT /api/users/settings (protected)
 */
export async function updateSettingsApi(updates) {
  const { data } = await axiosInstance.put('/users/settings', updates);
  return data;
}

/**
 * POST /api/users/auth/signout (protected)
 */
export async function logoutApi() {
  try {
    await axiosInstance.post('/users/auth/signout');
  } finally {
    await removeToken();
  }
}
