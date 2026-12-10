import axios from 'axios';

const api = axios.create({ baseURL: import.meta.env.VITE_API_URL || '/api' });

// Every request says which company it is for; the server checks the company belongs to the signed-in user.
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  const company = localStorage.getItem('activeBusiness');
  if (company) config.headers['X-Business-Id'] = company;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    const isAuthCall = err.config?.url?.startsWith('/auth/');
    if (err.response?.status === 401 && !isAuthCall) {
      localStorage.removeItem('token');
      window.location.assign('/login');
    }
    return Promise.reject(err);
  },
);

export const errorMessage = (err) =>
  err.response?.data?.message || (err.request ? 'Cannot reach the server. Is it running?' : err.message);

export default api;
