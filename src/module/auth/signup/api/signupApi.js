import axiosInstance, { saveToken } from '../../../../api/axiosInstance';

/**
 * POST /api/users/auth/signup
 */
export async function signUpApi({ fullName, username, email, phone, password }) {
  if (!fullName?.trim() || !username?.trim() || !email?.trim() || !password?.trim()) {
    throw new Error('Please fill in all fields to create your account.');
  }

  const { data } = await axiosInstance.post('/users/auth/signup', {
    fullName: fullName.trim(),
    username: username.trim().toLowerCase(),
    email: email.trim().toLowerCase(),
    ...(phone ? { phone: phone.trim() } : {}),
    password,
  });

  if (data?.token) {
    await saveToken(data.token);
  }

  return data;
}

/**
 * GET /api/users/auth/check-username?username=...
 */
export async function checkUsernameApi(username) {
  const { data } = await axiosInstance.get('/users/auth/check-username', {
    params: { username: username.trim().toLowerCase() },
  });
  return data;
}

/**
 * POST /api/users/auth/google (Step 1: no username yet)
 * Sends real Google accessToken / idToken for backend verification.
 * Returns { needsUsername: true, googleProfile } for new users,
 * or { token, user, isNewUser: false } for existing users.
 */
export async function googleSignUpStartApi(googlePayload) {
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
 * POST /api/users/auth/google (Step 2: complete signup with chosen username)
 */
export async function googleCompleteSignUpApi({ googleProfile, username }) {
  const cleaned = (username || '').trim().toLowerCase().replace(/[^a-z0-9._]/g, '');

  if (!cleaned || cleaned.length < 3) {
    throw new Error('Username must be at least 3 characters (letters, numbers, . or _).');
  }

  const { data } = await axiosInstance.post('/users/auth/google', {
    ...(googleProfile.accessToken ? { accessToken: googleProfile.accessToken } : {}),
    ...(googleProfile.idToken ? { idToken: googleProfile.idToken } : {}),
    fullName: googleProfile.fullName,
    email: googleProfile.email,
    avatar: googleProfile.avatar,
    googleId: googleProfile.googleId,
    username: cleaned,
  });

  if (data?.token) {
    await saveToken(data.token);
  }

  return data;
}
