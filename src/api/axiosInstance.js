import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';

export const TOKEN_KEY = 'chatpie_auth_token';

const BASE_URL = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:5001/api';

const axiosInstance = axios.create({
  baseURL: BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Automatically attach saved JWT token to every request
axiosInstance.interceptors.request.use(
  async (config) => {
    const token = await AsyncStorage.getItem(TOKEN_KEY);
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Normalize API errors: never leak raw technical routes/URLs to the UI
axiosInstance.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status;
    const rawMsg = error?.response?.data?.message || '';
    const isRouteMissing =
      status === 404 && String(rawMsg).toLowerCase().includes('route not found');
    const isNetworkIssue =
      !error?.response ||
      error.code === 'ECONNABORTED' ||
      error.message === 'Network Error' ||
      status >= 500 ||
      isRouteMissing;

    const message = isNetworkIssue
      ? 'Connection lost. Please try again.'
      : rawMsg || 'Something went wrong. Please try again.';

    const normalizedError = new Error(message);
    normalizedError.status = status;
    normalizedError.isConnectionLost = isNetworkIssue;
    normalizedError.data = error?.response?.data;
    return Promise.reject(normalizedError);
  }
);

export const saveToken = async (token) => {
  if (token) {
    await AsyncStorage.setItem(TOKEN_KEY, token);
  }
};

export const getToken = async () => AsyncStorage.getItem(TOKEN_KEY);

export const removeToken = async () => {
  await AsyncStorage.removeItem(TOKEN_KEY);
};

export default axiosInstance;
