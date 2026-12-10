import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import api from './api.js';

const AuthContext = createContext(null);

export const useAuth = () => useContext(AuthContext);

const readActive = () => {
  try {
    return localStorage.getItem('activeBusiness') || '';
  } catch {
    return '';
  }
};

// One account (user) owns many companies. `business` is the company currently selected.
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [businesses, setBusinesses] = useState([]);
  const [activeId, setActiveId] = useState(readActive());
  const [loading, setLoading] = useState(Boolean(localStorage.getItem('token')));

  useEffect(() => {
    if (!localStorage.getItem('token')) return;
    api
      .get('/businesses')
      .then((res) => {
        setUser(res.data.user);
        setBusinesses(res.data.businesses);
      })
      .catch(() => localStorage.removeItem('token'))
      .finally(() => setLoading(false));
  }, []);

  // the selected company, falling back to the first when the remembered one no longer exists
  const business = useMemo(
    () => businesses.find((b) => b.id === activeId) || businesses[0] || null,
    [businesses, activeId],
  );

  useEffect(() => {
    if (business) localStorage.setItem('activeBusiness', business.id);
    else localStorage.removeItem('activeBusiness');
  }, [business]);

  const start = useCallback((data) => {
    localStorage.setItem('token', data.token);
    setUser(data.user);
    setBusinesses(data.businesses || []);
  }, []);

  const login = useCallback(
    async (email, password) => start((await api.post('/auth/login', { email, password })).data),
    [start],
  );

  const register = useCallback(async (fields) => start((await api.post('/auth/register', fields)).data), [start]);

  const logout = useCallback(() => {
    localStorage.removeItem('token');
    localStorage.removeItem('activeBusiness');
    setUser(null);
    setBusinesses([]);
    setActiveId('');
  }, []);

  const addBusiness = useCallback((b) => {
    localStorage.setItem('activeBusiness', b.id);
    setBusinesses((list) => [...list, b]);
    setActiveId(b.id);
  }, []);
  // the header must change before any page re-requests data, so write it now rather than in an effect
  const switchBusiness = useCallback((id) => {
    localStorage.setItem('activeBusiness', id);
    setActiveId(id);
  }, []);
  const updateBusiness = useCallback((b) => setBusinesses((list) => list.map((x) => (x.id === b.id ? b : x))), []);

  const value = useMemo(
    () => ({
      user,
      businesses,
      business,
      loading,
      login,
      register,
      logout,
      addBusiness,
      updateBusiness,
      switchBusiness,
    }),
    [user, businesses, business, loading, login, register, logout, addBusiness, updateBusiness, switchBusiness],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
