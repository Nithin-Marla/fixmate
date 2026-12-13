// The Spring Boot backend serves the whole API under /api/v1.
// Local default: one backend on 8081. Production: set VITE_API_URL in Vercel,
// for example https://fixmate-backend.onrender.com/api/v1.
export const API_URL = (
  import.meta.env?.VITE_API_URL || 'http://localhost:8081/api/v1'
).replace(/\/+$/, '');

// Parse a response body that may be JSON, plain text, or empty.
const parseBody = async (response) => {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
};

// Browser GPS lives in src/utils/location.js (getBrowserPosition) so both
// dashboards share one implementation with proper error reporting.

export const fetchWithAuth = async (endpoint, options = {}) => {
  const isPublicRoute = endpoint === '/auth/authenticate' || endpoint === '/auth/register';
  const token = isPublicRoute ? null : localStorage.getItem('token');
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  };

  let response;
  try {
    response = await fetch(`${API_URL}${endpoint}`, {
      ...options,
      headers,
    });
  } catch {
    throw new Error(
      'Could not connect to the server. Please make sure the backend services are running.'
    );
  }

  const data = await parseBody(response);

  // A late response must not invalidate a newer session after login or an email change.
  if (response.status === 401 && token && token === localStorage.getItem('token')) {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
  }

  if (!response.ok) {
    const message =
      (typeof data === 'object' && data?.message) ||
      `Request failed with status ${response.status}`;
    const error = new Error(message);
    error.status = response.status;
    error.data = data;
    throw error;
  }

  return { response, data };
};
