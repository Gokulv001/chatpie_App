import axiosInstance from '../../../../api/axiosInstance';

export async function searchChatUsersApi(query = '') {
  const { data } = await axiosInstance.get('/users/chat/users', {
    params: query?.trim() ? { q: query.trim() } : {},
  });
  return data?.users || [];
}

export async function findRandomUserApi(excludeUserId = '') {
  const { data } = await axiosInstance.get('/users/chat/random', {
    params: excludeUserId ? { exclude: excludeUserId } : {},
  });
  return data;
}

export async function fetchConversationsApi({ tab = 'primary', q = '' } = {}) {
  const { data } = await axiosInstance.get('/users/chat/conversations', {
    params: {
      tab,
      ...(q?.trim() ? { q: q.trim() } : {}),
    },
  });
  return {
    conversations: data?.conversations || [],
    requestCount: data?.requestCount || 0,
    totalUnread: data?.totalUnread || 0,
  };
}

export async function startConversationApi(targetUserId) {
  const { data } = await axiosInstance.post('/users/chat/conversations', {
    targetUserId,
  });
  return data?.conversation;
}

export async function fetchMessagesApi(conversationId, page = 1, limit = 40) {
  const { data } = await axiosInstance.get(
    `/users/chat/conversations/${conversationId}/messages`,
    { params: { page, limit } }
  );
  return {
    messages: data?.messages || [],
    hasMore: Boolean(data?.hasMore),
  };
}

export async function sendMessageApi(conversationId, payload) {
  const { data } = await axiosInstance.post(
    `/users/chat/conversations/${conversationId}/messages`,
    payload
  );
  return data?.message;
}

export async function markConversationSeenApi(conversationId) {
  const { data } = await axiosInstance.post(
    `/users/chat/conversations/${conversationId}/seen`
  );
  return data;
}

export async function toggleConversationFlagApi(conversationId, action) {
  const { data } = await axiosInstance.post(
    `/users/chat/conversations/${conversationId}/toggle/${action}`
  );
  return data;
}

export async function reactToMessageApi(messageId, emoji) {
  const { data } = await axiosInstance.post(
    `/users/chat/messages/${messageId}/react`,
    { emoji }
  );
  return data?.reactions || [];
}

export async function editMessageApi(messageId, text) {
  const { data } = await axiosInstance.put(`/users/chat/messages/${messageId}`, {
    text,
  });
  return data?.message;
}

export async function deleteMessageApi(messageId) {
  const { data } = await axiosInstance.delete(`/users/chat/messages/${messageId}`);
  return data;
}
