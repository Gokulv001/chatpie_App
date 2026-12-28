import axiosInstance, { removeToken, saveToken } from '../../../../api/axiosInstance';

/**
 * POST /api/users/auth/signin
 */
export async function signInApi({ identifier, password }) {
  if (!identifier?.trim() || !password?.trim()) {
    throw new Error('Please enter your email/username/mobile and password.');
  }

  const { data } = await axiosInstance.post('/users/auth/signin', {
    identifier: identifier.trim(),
    password,
  });

  if (data?.token) {
    await saveToken(data.token);
  }

  return data;
}

/**
 * POST /api/users/auth/google
 * Sends real Google accessToken / idToken for backend verification.
 */
export async function googleSignInApi(googlePayload) {
  if (!googlePayload?.accessToken && !googlePayload?.idToken && !googlePayload?.email) {
    throw new Error('Missing Google authentication credentials.');
  }

  const { data } = await axiosInstance.post('/users/auth/google', googlePayload);

  if (data?.token) {
    await saveToken(data.token);
  }

  return data;
}

/**
 * GET /api/users/auth/me (protected)
 */
export async function getMeApi() {
  const { data } = await axiosInstance.get('/users/auth/me');
  return data;
}

/**
 * POST /api/users/auth/signout (protected)
 */
export async function signOutApi() {
  try {
    await axiosInstance.post('/users/auth/signout');
  } finally {
    await removeToken();
  }
}
