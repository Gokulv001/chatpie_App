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

export async function fetchConversationsApi({ tab = 'all', q = '' } = {}) {
  const { data } = await axiosInstance.get('/users/chat/conversations', {
    params: {
      tab,
      ...(q?.trim() ? { q: q.trim() } : {}),
    },
  });
  return {
    conversations: data?.conversations || [],
    requestCount: data?.requestCount || 0,
    archivedCount: data?.archivedCount || 0,
    unreadCount: data?.unreadCount || 0,
    totalUnread: data?.totalUnread || 0,
  };
}

export async function startConversationApi(targetUserId) {
  const { data } = await axiosInstance.post('/users/chat/conversations', {
    targetUserId,
  });
  return data?.conversation;
}

export async function createGroupApi({ name, memberIds, avatar = '' }) {
  const { data } = await axiosInstance.post('/users/chat/groups', {
    name,
    memberIds,
    avatar,
  });
  return data?.conversation;
}

export async function fetchMessagesApi(conversationId, page = 1, limit = 50) {
  const { data } = await axiosInstance.get(
    `/users/chat/conversations/${conversationId}/messages`,
    { params: { page, limit } }
  );
  return {
    messages: data?.messages || [],
    hasMore: Boolean(data?.hasMore),
    settings: data?.settings || null,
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

export async function updateConversationSettingsApi(conversationId, settings) {
  const { data } = await axiosInstance.put(
    `/users/chat/conversations/${conversationId}/settings`,
    settings
  );
  return data?.settings;
}

export async function fetchConversationMediaApi(conversationId) {
  const { data } = await axiosInstance.get(
    `/users/chat/conversations/${conversationId}/media`
  );
  return {
    media: data?.media || [],
    links: data?.links || [],
    docs: data?.docs || [],
  };
}

export async function clearChatHistoryApi(conversationId) {
  const { data } = await axiosInstance.post(
    `/users/chat/conversations/${conversationId}/clear`
  );
  return data;
}

export async function toggleBlockUserApi(conversationId) {
  const { data } = await axiosInstance.post(
    `/users/chat/conversations/${conversationId}/block`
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

export async function toggleStarMessageApi(messageId) {
  const { data } = await axiosInstance.post(
    `/users/chat/messages/${messageId}/star`
  );
  return data;
}

export async function fetchStarredMessagesApi() {
  const { data } = await axiosInstance.get('/users/chat/starred');
  return data?.messages || [];
}

export async function forwardMessageApi(messageId, conversationIds) {
  const { data } = await axiosInstance.post(
    `/users/chat/messages/${messageId}/forward`,
    { conversationIds }
  );
  return data;
}

export async function votePollMessageApi(messageId, optionIndex) {
  const { data } = await axiosInstance.post(
    `/users/chat/messages/${messageId}/vote`,
    { optionIndex }
  );
  return data?.poll;
}

export async function openViewOnceMessageApi(messageId) {
  const { data } = await axiosInstance.post(
    `/users/chat/messages/${messageId}/view-once`
  );
  return data?.mediaUrl;
}

export async function stopLiveLocationApi(messageId) {
  const { data } = await axiosInstance.post(
    `/users/chat/messages/${messageId}/stop-location`
  );
  return data;
}

export async function editMessageApi(messageId, text) {
  const { data } = await axiosInstance.put(`/users/chat/messages/${messageId}`, {
    text,
  });
  return data?.message;
}

export async function deleteMessageApi(messageId, scope = 'everyone') {
  const { data } = await axiosInstance.delete(
    `/users/chat/messages/${messageId}`,
    { params: { scope } }
  );
  return data;
}

export async function fetchNotesApi() {
  const { data } = await axiosInstance.get('/users/chat/notes');
  return data?.notes || [];
}

export async function createNoteApi({ text, emoji = '' }) {
  const { data } = await axiosInstance.post('/users/chat/notes', { text, emoji });
  return data?.note;
}

export async function deleteNoteApi(noteId) {
  const { data } = await axiosInstance.delete(`/users/chat/notes/${noteId}`);
  return data;
}

export async function fetchCallHistoryApi() {
  const { data } = await axiosInstance.get('/users/chat/calls');
  return data?.calls || [];
}
