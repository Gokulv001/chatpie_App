import axiosInstance from '../../../../api/axiosInstance';

/**
 * GET /api/users/notifications (protected)
 */
export async function fetchNotificationsApi() {
  const { data } = await axiosInstance.get('/users/notifications');
  return {
    notifications: data?.notifications || [],
    unreadCount: data?.unreadCount || 0,
  };
}

/**
 * POST /api/users/notifications/read-all (protected)
 */
export async function markAllNotificationsReadApi() {
  const { data } = await axiosInstance.post('/users/notifications/read-all');
  return data;
}

/**
 * POST /api/users/notifications/follow/:targetUserId (protected)
 */
export async function toggleFollowUserApi(targetUserId) {
  const { data } = await axiosInstance.post(
    `/users/notifications/follow/${targetUserId}`
  );
  return data;
}

/**
 * POST /api/users/notifications/follow-requests/:requesterId/accept (protected)
 */
export async function acceptFollowRequestApi(requesterId) {
  const { data } = await axiosInstance.post(
    `/users/notifications/follow-requests/${requesterId}/accept`
  );
  return data;
}

/**
 * POST /api/users/notifications/follow-requests/:requesterId/delete (protected)
 */
export async function deleteFollowRequestApi(requesterId) {
  const { data } = await axiosInstance.post(
    `/users/notifications/follow-requests/${requesterId}/delete`
  );
  return data;
}

/**
 * POST /api/users/notifications/register-token (protected)
 */
export async function registerPushTokenApi(token) {
  const { data } = await axiosInstance.post(
    '/users/notifications/register-token',
    { token }
  );
  return data;
}

/**
 * POST /api/users/notifications/unregister-token (protected)
 */
export async function unregisterPushTokenApi(token) {
  const { data } = await axiosInstance.post(
    '/users/notifications/unregister-token',
    { token }
  );
  return data;
}
