// ============================================================================
// Session persistence helpers (localStorage)
// ----------------------------------------------------------------------------
// Keeps the auth storage keys in one place so the rest of the app never has to
// touch localStorage keys directly.
// ============================================================================

const TOKEN_KEY = 'token';
const USER_KEY = 'user';
const USER_EMAIL_KEY = 'userEmail'; // kept for backward compatibility

function safeParse(value) {
  try {
    return value ? JSON.parse(value) : null;
  } catch {
    return null;
  }
}

export function getStoredToken() {
  return localStorage.getItem(TOKEN_KEY) || null;
}

export function getStoredUser() {
  return safeParse(localStorage.getItem(USER_KEY));
}

// Persist the login session (token + user with role)
export function saveSession(token, user) {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
  // Keeps the login id (username) under the legacy 'userEmail' key.
  const loginId = user?.username || user?.email;
  if (loginId) {
    localStorage.setItem(USER_EMAIL_KEY, loginId);
  }
}

// Wipe the whole session
export function clearStoredSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
  localStorage.removeItem(USER_EMAIL_KEY);
}