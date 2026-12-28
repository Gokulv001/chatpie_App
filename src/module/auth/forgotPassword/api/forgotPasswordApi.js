import axiosInstance from '../../../../api/axiosInstance';

/**
 * POST /api/users/auth/forgot-password
 */
export async function forgotPasswordApi({ email }) {
  if (!email?.trim() || !email.includes('@')) {
    throw new Error('Please enter a valid email address.');
  }

  const { data } = await axiosInstance.post('/users/auth/forgot-password', {
    email: email.trim().toLowerCase(),
  });

  return data;
}

/**
 * POST /api/users/auth/verify-reset-otp
 */
export async function verifyResetOtpApi({ email, otp }) {
  const { data } = await axiosInstance.post('/users/auth/verify-reset-otp', {
    email: email.trim().toLowerCase(),
    otp: String(otp).trim(),
  });

  return data;
}

/**
 * POST /api/users/auth/reset-password
 */
export async function resetPasswordApi({ email, otp, newPassword }) {
  const { data } = await axiosInstance.post('/users/auth/reset-password', {
    email: email.trim().toLowerCase(),
    otp: String(otp).trim(),
    newPassword,
  });

  return data;
}
