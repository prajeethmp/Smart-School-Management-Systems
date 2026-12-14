const API_BASE = import.meta.env.VITE_API_URL || '/api';

export async function apiRequest(path, options = {}) {
  const { method = 'GET', body, tokenOverride, headers = {} } = options;
  const userToken = tokenOverride || localStorage.getItem('smart_school_token');
  const schoolToken = localStorage.getItem('smart_school_gate_token');
  const token = userToken || schoolToken;

  const mergedHeaders = {
    'Content-Type': 'application/json',
    ...headers,
  };

  if (token) {
    mergedHeaders.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers: mergedHeaders,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}
