/**
 * Lightweight module-scoped call session controller (keeps WebRTC alive while minimized).
 * Allows minimizing/restoring the active call smoothly across any screen in the app.
 */
let currentSession = null;
const listeners = new Set();

const notify = () => {
  const snapshot = currentSession ? { ...currentSession } : null;
  listeners.forEach((fn) => {
    try {
      fn(snapshot);
    } catch {}
  });
};

export function subscribeCallSession(listener) {
  listeners.add(listener);
  listener(currentSession ? { ...currentSession } : null);
  return () => {
    listeners.delete(listener);
  };
}

export function getCallSession() {
  return currentSession ? { ...currentSession } : null;
}

export function startCallSession(params = {}) {
  // If already in a call with same user, just restore to full screen
  if (
    currentSession &&
    currentSession.otherUser?.userId &&
    currentSession.otherUser.userId === params.otherUser?.userId
  ) {
    currentSession = { ...currentSession, minimized: false };
    notify();
    return;
  }

  currentSession = {
    ...params,
    sessionKey: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    minimized: false,
  };
  notify();
}

export function minimizeCallSession() {
  if (!currentSession) return;
  currentSession = { ...currentSession, minimized: true };
  notify();
}

export function restoreCallSession() {
  if (!currentSession) return;
  currentSession = { ...currentSession, minimized: false };
  notify();
}

export function endCallSession() {
  currentSession = null;
  notify();
}
