// ============================================================================
// Auth service — API calls + session persistence for authentication
// ============================================================================
import axios from 'axios';
import {
  clearStoredSession,
  getStoredToken,
  getStoredUser,
  saveSession
} from '../utils/storage';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';

export class AuthError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'AuthError';
    this.status = status;
  }
}

// POST /api/login -> { status, token, user: { id, name, username, email, role } }
// The login id is the username (email is only kept for older accounts).
export async function loginUser({ username, password }) {
  try {
    const response = await axios.post(`${API_BASE_URL}/login`, { username, password });
    return response.data;
  } catch (err) {
    throw new AuthError(
      err.response?.data?.message || 'Invalid Username or Password',
      err.response?.status
    );
  }
}

// GET /api/auth/me -> { status, user: { id, name, username, email, role } }
// Used to rehydrate a session (and the role) from a stored token.
export async function fetchCurrentUser(token) {
  try {
    const response = await axios.get(`${API_BASE_URL}/auth/me`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    return response.data.user;
  } catch (err) {
    throw new AuthError(
      err.response?.data?.message || 'Session expired, please sign in again',
      err.response?.status
    );
  }
}

// Read any previously persisted session on app start
export function restoreSession() {
  return { token: getStoredToken(), user: getStoredUser() };
}

// Persist a session (token + user with role)
export function persistSession(token, user) {
  saveSession(token, user);
}

// Remove the persisted session on logout
export function removeSession() {
  clearStoredSession();
}