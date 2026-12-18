import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { api, tokenStore } from '../api/client';

const AuthContext = createContext(null);
const USER_KEY = 'sdms_user';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem(USER_KEY)); } catch { return null; }
  });
  const [loading, setLoading] = useState(Boolean(tokenStore.get()));

  const clear = useCallback(() => {
    tokenStore.clear();
    localStorage.removeItem(USER_KEY);
    setUser(null);
  }, []);

  // On page load, confirm the stored token is still valid
  useEffect(() => {
  if (!tokenStore.get()) { setLoading(false); return; }
  api('/auth/me')
    .then((d) => {
      localStorage.setItem(USER_KEY, JSON.stringify(d.user)); // picks up role changes
      setUser(d.user);
    })
    .catch((e) => { if (e.status === 401) clear(); }) // a network error should not sign people out
    .finally(() => setLoading(false));
}, [clear]);

  // The API client fires this when any request returns 401 (expired token)
  useEffect(() => {
    window.addEventListener('sdms:unauthorized', clear);
    return () => window.removeEventListener('sdms:unauthorized', clear);
  }, [clear]);

  async function login(username, password) {
    const data = await api('/auth/login', { method: 'POST', body: { username, password } });
    tokenStore.set(data.token);
    localStorage.setItem(USER_KEY, JSON.stringify(data.user));
    setUser(data.user);
    return data.user;
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, logout: clear }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);