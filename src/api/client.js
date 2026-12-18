const TOKEN_KEY = 'sdms_token';
const BASE = `${(import.meta.env.VITE_API_URL || '').replace(/\/$/, '')}/api`;

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (t) => localStorage.setItem(TOKEN_KEY, t),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

export async function api(path, { method = 'GET', body, signal } = {}) {
  const token = tokenStore.get();

  let res;
  try {
    res = await fetch(`${BASE}${path}`, {
      method,
      signal,
      headers: {
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    const e = new Error('Cannot reach the server. Check that the backend is running and try again.');
    e.status = 0;
    throw e;
  }

  let data = null;
  try {
    data = await res.json();
  } catch {
    /* empty or non-JSON body */
  }

  if (res.status === 401 && token) window.dispatchEvent(new Event('sdms:unauthorized'));

  // A 200 with no JSON usually means the request hit the front-end site instead of the API
  if (res.ok && data === null) {
    const e = new Error('The server sent an unexpected response. Check that VITE_API_URL points to the backend.');
    e.status = 502;
    throw e;
  }

  if (!res.ok) {
    const e = new Error(data?.message || 'Something went wrong. Please try again.');
    e.status = res.status;
    e.data = data;
    throw e;
  }
  return data;
}

export async function downloadFile(path, fallbackName = 'report.csv') {
  const token = tokenStore.get();

  let res;
  try {
    res = await fetch(`${BASE}${path}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
  } catch {
    throw new Error('Cannot reach the server. Check that the backend is running and try again.');
  }

  if (!res.ok) {
    if (res.status === 401 && token) window.dispatchEvent(new Event('sdms:unauthorized'));
    let message = 'The download failed. Please try again.';
    try {
      message = (await res.json()).message || message;
    } catch {
      /* not JSON */
    }
    const e = new Error(message);
    e.status = res.status;
    throw e;
  }

  const match = /filename="?([^";]+)"?/.exec(res.headers.get('Content-Disposition') || '');
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = match?.[1] || fallbackName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}