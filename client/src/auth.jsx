import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import api from './api.js';

const AuthContext = createContext(null);

export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [business, setBusiness] = useState(null);
  const [loading, setLoading] = useState(Boolean(localStorage.getItem('token')));

  useEffect(() => {
    if (!localStorage.getItem('token')) return;
    api
      .get('/business/me')
      .then((res) => setBusiness(res.data.business))
      .catch(() => localStorage.removeItem('token'))
      .finally(() => setLoading(false));
  }, []);

  const start = useCallback((data) => {
    localStorage.setItem('token', data.token);
    setBusiness(data.business);
  }, []);

  const login = useCallback(
    async (email, password) => start((await api.post('/auth/login', { email, password })).data),
    [start],
  );

  // formData: multipart with business fields + optional logo file
  const register = useCallback(async (formData) => start((await api.post('/auth/register', formData)).data), [start]);

  const logout = useCallback(() => {
    localStorage.removeItem('token');
    setBusiness(null);
  }, []);

  const value = useMemo(
    () => ({ business, loading, login, register, logout, setBusiness }),
    [business, loading, login, register, logout],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
